import { describe, expect, it } from "vitest";
import {
  DEFAULT_MILITARY_SATELLITE_TUNING,
  advanceMilitarySatelliteState,
  createMilitarySatelliteState,
  militarySatelliteAttackModifiers,
  militarySatelliteCurrentPart,
  militarySatelliteTearProgress,
  type MilitarySatelliteState,
} from "../../src/gameplay/orbitHook3d";

const advance = (
  state: MilitarySatelliteState,
  deltaSeconds: number,
  orbitAngleDeltaRadians: number,
  latchedToSatellite = true,
) =>
  advanceMilitarySatelliteState(state, {
    deltaSeconds,
    orbitAngleDeltaRadians,
    latchedToSatellite,
  });

const removeCurrentPart = (
  state: MilitarySatelliteState,
): MilitarySatelliteState => {
  const orbited = advance(
    state,
    3,
    DEFAULT_MILITARY_SATELLITE_TUNING.requiredOrbitRadians,
  );
  expect(orbited.event?.type).toBe("part-removed");
  return orbited.state;
};

describe("military satellite dismantling", () => {
  it("ignores angular travel while detached", () => {
    const initial = createMilitarySatelliteState();
    const detached = advance(
      initial,
      3,
      DEFAULT_MILITARY_SATELLITE_TUNING.requiredOrbitRadians,
      false,
    );

    expect(detached.state).toMatchObject({
      removedParts: 0,
      currentPartOrbitRadians: 0,
      sustainedLatchSeconds: 0,
    });
  });

  it("requires a sustained latch before orbit progress begins", () => {
    const initial = createMilitarySatelliteState();
    const tap = advance(initial, 0.05, 0.4);
    const sustained = advance(tap.state, 0.1, 0.4);

    expect(tap.state.currentPartOrbitRadians).toBe(0);
    expect(militarySatelliteTearProgress(tap.state)).toBe(0);
    expect(sustained.state.currentPartOrbitRadians).toBeCloseTo(0.4, 8);
    expect(militarySatelliteTearProgress(sustained.state)).toBeGreaterThan(0);
  });

  it("persists current-part progress across releases", () => {
    const initial = createMilitarySatelliteState();
    const partial = advance(initial, 0.3, Math.PI);
    const released = advance(partial.state, 1, 0, false);

    expect(partial.state.currentPartOrbitRadians).toBeGreaterThan(0);
    expect(released.state.currentPartOrbitRadians).toBe(
      partial.state.currentPartOrbitRadians,
    );
    expect(released.state.sustainedLatchSeconds).toBe(0);
  });

  it("requires a full 360 degree orbit for each part", () => {
    const almost = advance(
      createMilitarySatelliteState(),
      3,
      DEFAULT_MILITARY_SATELLITE_TUNING.requiredOrbitRadians - 0.01,
    );
    const complete = advance(almost.state, 0.1, 0.01);

    expect(almost.event).toBeNull();
    expect(complete.event).toMatchObject({
      type: "part-removed",
      removedParts: 1,
      remainingParts: 4,
      captured: false,
    });
    expect(complete.state.removedParts).toBe(1);
    expect(complete.state.currentPartOrbitRadians).toBe(0);
    expect(complete.shouldReleaseHook).toBe(true);
  });

  it("blocks progress during the reattach cooldown", () => {
    const removed = removeCurrentPart(createMilitarySatelliteState());
    const blocked = advance(removed, 0.3, Math.PI);
    const ready = advance(blocked.state, 0.4, 0, false);

    expect(blocked.state.removedParts).toBe(1);
    expect(blocked.state.currentPartOrbitRadians).toBe(0);
    expect(blocked.state.reattachCooldownSeconds).toBeCloseTo(0.35, 8);
    expect(ready.state.reattachCooldownSeconds).toBe(0);
  });

  it("removes five sequential virtual parts and captures the core", () => {
    let state = createMilitarySatelliteState();
    const removedIds: string[] = [];

    for (
      let index = 0;
      index < DEFAULT_MILITARY_SATELLITE_TUNING.totalParts;
      index += 1
    ) {
      const result = advance(
        state,
        3,
        DEFAULT_MILITARY_SATELLITE_TUNING.requiredOrbitRadians,
      );
      expect(result.event).not.toBeNull();
      removedIds.push(result.event?.part.id ?? "");
      state = advance(result.state, 0.7, 0, false).state;
    }

    expect(removedIds).toEqual([
      "sensor-panel",
      "outer-armor",
      "missile-pod",
      "attitude-control",
      "central-core",
    ]);
    expect(state).toMatchObject({
      removedParts: 5,
      captured: true,
      lastRemovedPartId: "central-core",
    });
    expect(militarySatelliteCurrentPart(state)).toBeNull();
    expect(militarySatelliteTearProgress(state)).toBe(1);
  });

  it("weakens missile pressure at the documented part milestones", () => {
    const initial = createMilitarySatelliteState();
    const sensorRemoved = {
      ...initial,
      removedParts: 1,
    };
    const missilePodRemoved = {
      ...initial,
      removedParts: 3,
    };
    const attitudeRemoved = {
      ...initial,
      removedParts: 4,
    };

    expect(militarySatelliteAttackModifiers(initial)).toEqual({
      warningSeconds: 1.25,
      warningPredictionLeadSeconds: 2,
      launchIntervalSeconds: 14,
      maximumTurnMultiplier: 1,
    });
    expect(militarySatelliteAttackModifiers(sensorRemoved)).toMatchObject({
      warningSeconds: 1.65,
      warningPredictionLeadSeconds: 1.4,
    });
    expect(militarySatelliteAttackModifiers(missilePodRemoved))
      .toMatchObject({
        launchIntervalSeconds: 19,
      });
    expect(militarySatelliteAttackModifiers(attitudeRemoved))
      .toMatchObject({
        maximumTurnMultiplier: 0.68,
      });
  });
});
