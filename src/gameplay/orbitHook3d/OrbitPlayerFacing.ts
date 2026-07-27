import {
  isFiniteVector3,
  magnitudeVector3,
  normalizeVector3,
  subtractVector3,
  type Vector3,
} from "./Vector3";

export type OrbitPlayerFacingMode = "inertial" | "grapple";

export interface OrbitPlayerFacingState {
  readonly direction: Vector3;
  readonly mode: OrbitPlayerFacingMode;
  readonly targetId: string | null;
}

export interface OrbitPlayerFacingTarget {
  readonly id: string;
  readonly position: Vector3;
}

const DEFAULT_FACING_DIRECTION: Vector3 = Object.freeze({
  x: 0,
  y: 0,
  z: -1,
});

const normalizedOrFallback = (
  value: Vector3,
  fallback: Vector3,
): Vector3 => {
  if (!isFiniteVector3(value) || magnitudeVector3(value) <= 1e-9) {
    return fallback;
  }
  return normalizeVector3(value);
};

export const createOrbitPlayerFacingState = (
  initialDirection: Vector3 = DEFAULT_FACING_DIRECTION,
): OrbitPlayerFacingState => ({
  direction: normalizedOrFallback(
    initialDirection,
    DEFAULT_FACING_DIRECTION,
  ),
  mode: "inertial",
  targetId: null,
});

export const resolveOrbitPlayerFacingState = (
  previous: OrbitPlayerFacingState,
  playerPosition: Vector3,
  playerVelocity: Vector3,
  grappleTarget: OrbitPlayerFacingTarget | null,
): OrbitPlayerFacingState => {
  if (grappleTarget === null) {
    return {
      direction: normalizedOrFallback(
        playerVelocity,
        previous.direction,
      ),
      mode: "inertial",
      targetId: null,
    };
  }

  const pullDirection = subtractVector3(
    grappleTarget.position,
    playerPosition,
  );
  return {
    direction: normalizedOrFallback(
      pullDirection,
      previous.direction,
    ),
    mode: "grapple",
    targetId: grappleTarget.id,
  };
};
