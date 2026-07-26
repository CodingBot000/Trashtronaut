import type { OrbitObjectScale } from "./OrbitHookTuning";

export interface OrbitTargetDimensions {
  readonly visualDiameter: number;
  readonly collisionRadius: number;
  readonly pickRadius: number;
}

export interface OrbitTargetDimensionMinimums {
  readonly collisionRadius: number;
  readonly pickRadius: number;
}

export const DEFAULT_ORBIT_TARGET_DIMENSION_MINIMUMS: OrbitTargetDimensionMinimums =
  Object.freeze({
    collisionRadius: 0.55,
    pickRadius: 3,
  });

/**
 * Scales one spawned target consistently for rendering and gameplay.
 *
 * Collision geometry follows the visible body while the pick radius keeps a
 * forgiving floor so the smallest debris remains comfortable to hook.
 */
export const computeOrbitTargetDimensions = (
  baseScale: OrbitObjectScale,
  sizeMultiplier: number,
  minimums = DEFAULT_ORBIT_TARGET_DIMENSION_MINIMUMS,
): OrbitTargetDimensions => {
  if (!Number.isFinite(sizeMultiplier) || sizeMultiplier <= 0) {
    throw new Error("sizeMultiplier must be a positive finite number");
  }
  if (
    !Number.isFinite(minimums.collisionRadius) ||
    minimums.collisionRadius <= 0 ||
    !Number.isFinite(minimums.pickRadius) ||
    minimums.pickRadius <= 0
  ) {
    throw new Error("target dimension minimums must be positive and finite");
  }

  return Object.freeze({
    visualDiameter: baseScale.visualDiameter * sizeMultiplier,
    collisionRadius: Math.max(
      minimums.collisionRadius,
      baseScale.collisionRadius * sizeMultiplier,
    ),
    pickRadius: Math.max(
      minimums.pickRadius,
      baseScale.pickRadius * sizeMultiplier,
    ),
  });
};
