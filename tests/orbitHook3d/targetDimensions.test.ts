import { describe, expect, it } from "vitest";
import { ORBIT_HOOK_3D_TUNING } from "../../src/gameplay/orbitHook3d/OrbitHookTuning";
import {
  DEFAULT_ORBIT_TARGET_DIMENSION_MINIMUMS,
  computeOrbitTargetDimensions,
} from "../../src/gameplay/orbitHook3d/OrbitTargetDimensions";

describe("orbit target instance dimensions", () => {
  it("uses the same size multiplier for visual and collision dimensions", () => {
    const base = ORBIT_HOOK_3D_TUNING.objectScales.cargo;
    const dimensions = computeOrbitTargetDimensions(base, 0.6);

    expect(dimensions.visualDiameter).toBeCloseTo(
      base.visualDiameter * 0.6,
      12,
    );
    expect(dimensions.collisionRadius).toBeCloseTo(
      base.collisionRadius * 0.6,
      12,
    );
    expect(dimensions.pickRadius).toBeCloseTo(
      base.pickRadius * 0.6,
      12,
    );
    expect(Object.isFrozen(dimensions)).toBe(true);
  });

  it("keeps very small debris easy to hook without inflating its body collision", () => {
    const base = ORBIT_HOOK_3D_TUNING.objectScales.smallScrap;
    const dimensions = computeOrbitTargetDimensions(base, 0.42);

    expect(dimensions.visualDiameter).toBeCloseTo(1.26, 12);
    expect(dimensions.collisionRadius).toBe(
      DEFAULT_ORBIT_TARGET_DIMENSION_MINIMUMS.collisionRadius,
    );
    expect(dimensions.pickRadius).toBe(
      DEFAULT_ORBIT_TARGET_DIMENSION_MINIMUMS.pickRadius,
    );
  });

  it("rejects invalid instance multipliers", () => {
    const base = ORBIT_HOOK_3D_TUNING.objectScales.cargo;

    expect(() => computeOrbitTargetDimensions(base, 0)).toThrow(
      "sizeMultiplier",
    );
    expect(() => computeOrbitTargetDimensions(base, Number.NaN)).toThrow(
      "sizeMultiplier",
    );
  });
});
