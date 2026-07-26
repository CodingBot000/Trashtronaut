import { describe, expect, it } from "vitest";
import {
  computeMoonSceneryState,
  MOON_SCENERY_TUNING,
} from "../../src/celestial/MoonSceneryOrbit";

const radialDistance = (value: {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}): number => Math.hypot(value.x, value.y, value.z);

describe("visual-only Moon scenery orbit", () => {
  it("starts on the configured inclined circular orbit", () => {
    const state = computeMoonSceneryState(0);

    expect(radialDistance(state.position)).toBeCloseTo(
      MOON_SCENERY_TUNING.orbitRadius,
      10,
    );
    expect(state.position.x).toBeCloseTo(0, 10);
    expect(state.position.y).toBeGreaterThan(0);
    expect(state.position.z).toBeLessThan(0);
  });

  it("keeps a constant Earth-centred radius while advancing", () => {
    const quarterOrbit = computeMoonSceneryState(
      MOON_SCENERY_TUNING.orbitPeriodSeconds / 4,
    );
    const halfOrbit = computeMoonSceneryState(
      MOON_SCENERY_TUNING.orbitPeriodSeconds / 2,
    );

    expect(radialDistance(quarterOrbit.position)).toBeCloseTo(
      MOON_SCENERY_TUNING.orbitRadius,
      10,
    );
    expect(radialDistance(halfOrbit.position)).toBeCloseTo(
      MOON_SCENERY_TUNING.orbitRadius,
      10,
    );
    expect(quarterOrbit.position.x).toBeCloseTo(
      -MOON_SCENERY_TUNING.orbitRadius,
      10,
    );
    expect(halfOrbit.position.z).toBeGreaterThan(0);
  });

  it("returns to its starting position after one visual orbit", () => {
    const start = computeMoonSceneryState(0);
    const fullOrbit = computeMoonSceneryState(
      MOON_SCENERY_TUNING.orbitPeriodSeconds,
    );

    expect(fullOrbit.position.x).toBeCloseTo(start.position.x, 10);
    expect(fullOrbit.position.y).toBeCloseTo(start.position.y, 10);
    expect(fullOrbit.position.z).toBeCloseTo(start.position.z, 10);
    expect(fullOrbit.orbitAngleRadians).toBeCloseTo(
      start.orbitAngleRadians,
      10,
    );
  });

  it("keeps rotating and wraps without stopping", () => {
    const start = computeMoonSceneryState(0);
    const quarterRotation = computeMoonSceneryState(
      MOON_SCENERY_TUNING.rotationPeriodSeconds / 4,
    );
    const fullRotation = computeMoonSceneryState(
      MOON_SCENERY_TUNING.rotationPeriodSeconds,
    );

    expect(quarterRotation.rotationAngleRadians).toBeCloseTo(
      start.rotationAngleRadians + Math.PI / 2,
      10,
    );
    expect(fullRotation.rotationAngleRadians).toBeCloseTo(
      start.rotationAngleRadians,
      10,
    );
  });

  it("rejects non-finite time", () => {
    expect(() => computeMoonSceneryState(Number.NaN)).toThrow(
      /elapsedSeconds must be finite/,
    );
    expect(() =>
      computeMoonSceneryState(Number.POSITIVE_INFINITY),
    ).toThrow(/elapsedSeconds must be finite/);
  });
});
