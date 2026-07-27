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
  tension: number,
  latchedToSatellite = true,
) =>
  advanceMilitarySatelliteState(state, {
    deltaSeconds,
    tension,
    latchedToSatellite,
  });

const removeCurrentPart = (
  state: MilitarySatelliteState,
): MilitarySatelliteState => {
  const strained = advance(state, 1.2, 32);
  expect(strained.event?.type).toBe("part-removed");
  return strained.state;
};

describe("military satellite dismantling", () => {
  it("ignores slack and below-threshold tension", () => {
    const initial = createMilitarySatelliteState();
    const slack = advance(
      initial,
      20,
      DEFAULT_MILITARY_SATELLITE_TUNING.minimumTension,
    );
    const detached = advance(initial, 20, 32, false);

    expect(slack.state).toMatchObject({
      removedParts: 0,
      currentPartExcessImpulse: 0,
      sustainedTensionSeconds: 0,
    });
    expect(detached.state).toMatchObject({
      removedParts: 0,
      currentPartExcessImpulse: 0,
      sustainedTensionSeconds: 0,
    });
  });

  it("requires sustained excess tension before progress begins", () => {
    const initial = createMilitarySatelliteState();
    const spike = advance(initial, 0.1, 32);
    const sustained = advance(spike.state, 0.2, 32);

    expect(spike.state.currentPartExcessImpulse).toBe(0);
    expect(militarySatelliteTearProgress(spike.state)).toBe(0);
    expect(sustained.state.currentPartExcessImpulse).toBeCloseTo(1, 8);
    expect(militarySatelliteTearProgress(sustained.state)).toBeGreaterThan(0);
  });

  it("persists current-part progress across releases", () => {
    const initial = createMilitarySatelliteState();
    const partial = advance(initial, 0.3, 8);
    const released = advance(partial.state, 1, 0, false);

    expect(partial.state.currentPartExcessImpulse).toBeGreaterThan(0);
    expect(released.state.currentPartExcessImpulse).toBe(
      partial.state.currentPartExcessImpulse,
    );
    expect(released.state.sustainedTensionSeconds).toBe(0);
  });

  it("removes at most one part per latch and requests an automatic release", () => {
    const result = advance(createMilitarySatelliteState(), 10, 100);

    expect(result.event).toMatchObject({
      type: "part-removed",
      removedParts: 1,
      remainingParts: 4,
      captured: false,
    });
    expect(result.state.removedParts).toBe(1);
    expect(result.state.currentPartExcessImpulse).toBe(0);
    expect(result.shouldReleaseHook).toBe(true);
  });

  it("blocks progress during the reattach cooldown", () => {
    const removed = removeCurrentPart(createMilitarySatelliteState());
    const blocked = advance(removed, 0.4, 32);
    const ready = advance(blocked.state, 0.6, 0, false);

    expect(blocked.state.removedParts).toBe(1);
    expect(blocked.state.currentPartExcessImpulse).toBe(0);
    expect(blocked.state.reattachCooldownSeconds).toBeCloseTo(0.5, 8);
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
      const result = advance(state, 1.2, 32);
      expect(result.event).not.toBeNull();
      removedIds.push(result.event?.part.id ?? "");
      state = advance(result.state, 1, 0, false).state;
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
