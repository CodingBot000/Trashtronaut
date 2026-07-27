import { describe, expect, it } from "vitest";
import {
  activateOrbitStageBossEarly,
  advanceOrbitAssembly,
  advanceOrbitStageBoss,
  applyOrbitBlueprintChoice,
  bankOrbitNextStageAssemblyBonus,
  captureOrbitStageBoss,
  createOrbitRunProgressionState,
  createOrbitStageBossState,
  installOrbitMilitaryModule,
  orbitAssemblyRequirement,
  orbitRunUpgradeModifiers,
  selectOrbitBlueprintCandidates,
} from "../../src/gameplay/orbitHook3d";

describe("orbit run progression", () => {
  it("uses the documented 4, 4, 5, 5 assembly curve", () => {
    expect([0, 1, 2, 3, 4].map(orbitAssemblyRequirement)).toEqual([
      4, 4, 5, 5, 6,
    ]);
  });

  it("carries excess progress and queues one choice per gained level", () => {
    const result = advanceOrbitAssembly(
      createOrbitRunProgressionState(),
      {
        progress: 9,
        affinity: "circuit",
      },
    );

    expect(result.levelsGained).toBe(2);
    expect(result.state.assemblyLevel).toBe(2);
    expect(result.state.assemblyProgress).toBe(1);
    expect(result.state.pendingBlueprintChoices).toBe(2);
    expect(result.state.materialAffinities.circuit).toBe(9);
  });

  it("offers two different non-maxed blueprints and consumes one choice", () => {
    const gained = advanceOrbitAssembly(
      createOrbitRunProgressionState(),
      {
        progress: 4,
        affinity: "propellant",
      },
    ).state;
    const candidates = selectOrbitBlueprintCandidates(gained);

    expect(candidates).not.toBeNull();
    expect(candidates?.[0].id).not.toBe(candidates?.[1].id);
    expect(candidates?.[0].family).toBe("propellant");

    const upgraded = applyOrbitBlueprintChoice(
      gained,
      candidates![0].id,
    );
    expect(upgraded.pendingBlueprintChoices).toBe(0);
    expect(upgraded.upgradeRanks[candidates![0].id]).toBe(1);
  });

  it("derives blueprint and military-module gameplay modifiers", () => {
    let state = advanceOrbitAssembly(
      createOrbitRunProgressionState(),
      { progress: 4, affinity: "structure" },
    ).state;
    state = applyOrbitBlueprintChoice(state, "longshot-hook");
    state = installOrbitMilitaryModule(state, "outer-armor");
    state = installOrbitMilitaryModule(state, "attitude-control");
    const modifiers = orbitRunUpgradeModifiers(state);

    expect(modifiers.hookRangeMultiplier).toBeCloseTo(1 + 4 / 42);
    expect(modifiers.hullBonus).toBe(1);
    expect(modifiers.attitudeControl).toBe(true);
  });

  it("banks the optional 20-resource bonus for the next stage", () => {
    const initial = createOrbitRunProgressionState();

    expect(
      bankOrbitNextStageAssemblyBonus(initial, 19)
        .nextStageAssemblyBonus,
    ).toBe(0);
    expect(
      bankOrbitNextStageAssemblyBonus(initial, 20)
        .nextStageAssemblyBonus,
    ).toBe(2);
  });
});

describe("orbit stage boss", () => {
  it("unlocks an early signal at assembly level 3", () => {
    const result = advanceOrbitStageBoss(
      createOrbitStageBossState(),
      60,
      3,
    );

    expect(result.becameSignalReady).toBe(true);
    expect(result.shouldSpawnBoss).toBe(false);
    expect(result.state.phase).toBe("signal-ready");
  });

  it("can activate early from the signal and be captured", () => {
    const ready = advanceOrbitStageBoss(
      createOrbitStageBossState(),
      60,
      3,
    ).state;
    const active = activateOrbitStageBossEarly(ready, 61);
    const captured = captureOrbitStageBoss(active);

    expect(active.phase).toBe("active");
    expect(active.activationReason).toBe("early-signal");
    expect(captured.phase).toBe("captured");
  });

  it("automatically spawns at the configured time", () => {
    const result = advanceOrbitStageBoss(
      createOrbitStageBossState(12),
      12,
      0,
    );

    expect(result.shouldSpawnBoss).toBe(true);
    expect(result.state.phase).toBe("active");
    expect(result.state.activationReason).toBe("timer");
  });
});
