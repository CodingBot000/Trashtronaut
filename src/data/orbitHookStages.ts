import {
  createNumericRange,
  isWithinNumericRange,
  type NumericRange,
} from "../gameplay/orbitHook3d/OrbitHookTuning";

const TAU = Math.PI * 2;
const VECTOR_EPSILON = 1e-12;
const LAP_EPSILON = 1e-10;

export type OrbitHookStageId = "short" | "medium" | "long";

export interface OrbitHookStageProfile {
  readonly id: OrbitHookStageId;
  readonly displayName: string;
  readonly durationSeconds: number;
  readonly durationRangeSeconds: NumericRange;
  readonly expectedLapRange: NumericRange;
  readonly purpose: "tutorial" | "core-loop" | "vertical-slice";
}

export interface OrbitVector3Like {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface OrbitLapProgress {
  /**
   * Net signed angle from the stage start. Reverse motion subtracts from it.
   */
  readonly signedAngleRadians: number;
  /**
   * Greatest positive net angle reached. This prevents reversing over an
   * already crossed boundary from emitting the same lap event twice.
   */
  readonly furthestForwardAngleRadians: number;
  readonly completedLaps: number;
  readonly currentLapFraction: number;
}

export interface OrbitLapAdvance {
  readonly progress: OrbitLapProgress;
  readonly signedDeltaRadians: number;
  readonly newlyCompletedLaps: number;
}

const stageProfile = (
  id: OrbitHookStageId,
  displayName: string,
  durationSeconds: number,
  durationRangeSeconds: NumericRange,
  expectedLapRange: NumericRange,
  purpose: OrbitHookStageProfile["purpose"],
): OrbitHookStageProfile => {
  if (!isWithinNumericRange(durationSeconds, durationRangeSeconds)) {
    throw new Error(`${id} duration must be within its supported range`);
  }
  return Object.freeze({
    id,
    displayName,
    durationSeconds,
    durationRangeSeconds,
    expectedLapRange,
    purpose,
  });
};

export const SHORT_ORBIT_HOOK_STAGE = stageProfile(
  "short",
  "SHORT",
  45,
  createNumericRange(35, 55),
  createNumericRange(0.4, 0.6),
  "tutorial",
);

export const MEDIUM_ORBIT_HOOK_STAGE = stageProfile(
  "medium",
  "MEDIUM",
  90,
  createNumericRange(80, 120),
  createNumericRange(0.8, 1.35),
  "core-loop",
);

export const LONG_ORBIT_HOOK_STAGE = stageProfile(
  "long",
  "LONG",
  300,
  createNumericRange(180, 300),
  createNumericRange(2, 4),
  "vertical-slice",
);

export const ORBIT_HOOK_STAGE_PROFILES: Readonly<
  Record<OrbitHookStageId, OrbitHookStageProfile>
> = Object.freeze({
  short: SHORT_ORBIT_HOOK_STAGE,
  medium: MEDIUM_ORBIT_HOOK_STAGE,
  long: LONG_ORBIT_HOOK_STAGE,
});

export const DEFAULT_ORBIT_HOOK_STAGE_ID: OrbitHookStageId = "long";

export const resolveOrbitHookStageProfile = (
  requested: string | null | undefined,
): OrbitHookStageProfile =>
  requested === "short" ||
  requested === "medium" ||
  requested === "long"
    ? ORBIT_HOOK_STAGE_PROFILES[requested]
    : ORBIT_HOOK_STAGE_PROFILES[DEFAULT_ORBIT_HOOK_STAGE_ID];

export const isStageDurationSupported = (
  profile: OrbitHookStageProfile,
  durationSeconds: number,
): boolean =>
  isWithinNumericRange(durationSeconds, profile.durationRangeSeconds);

const requireFiniteVector = (
  vector: OrbitVector3Like,
  label: string,
): void => {
  if (
    !Number.isFinite(vector.x) ||
    !Number.isFinite(vector.y) ||
    !Number.isFinite(vector.z)
  ) {
    throw new Error(`${label} must be finite`);
  }
};

const vectorMagnitude = (vector: OrbitVector3Like): number =>
  Math.hypot(vector.x, vector.y, vector.z);

const normalize = (
  vector: OrbitVector3Like,
  label: string,
): OrbitVector3Like => {
  requireFiniteVector(vector, label);
  const magnitude = vectorMagnitude(vector);
  if (magnitude <= VECTOR_EPSILON) {
    throw new Error(`${label} cannot be a zero vector`);
  }
  return {
    x: vector.x / magnitude,
    y: vector.y / magnitude,
    z: vector.z / magnitude,
  };
};

const dot = (
  left: OrbitVector3Like,
  right: OrbitVector3Like,
): number => left.x * right.x + left.y * right.y + left.z * right.z;

const cross = (
  left: OrbitVector3Like,
  right: OrbitVector3Like,
): OrbitVector3Like => ({
  x: left.y * right.z - left.z * right.y,
  y: left.z * right.x - left.x * right.z,
  z: left.x * right.y - left.y * right.x,
});

/**
 * Returns the shortest signed angle from one radial direction to the next,
 * using the right-hand rule around orbitNormal. Call this at fixed simulation
 * steps so a single delta never aliases motion greater than PI radians.
 */
export const signedOrbitAngleDelta = (
  previousRadial: OrbitVector3Like,
  currentRadial: OrbitVector3Like,
  orbitNormal: OrbitVector3Like,
): number => {
  const previous = normalize(previousRadial, "previousRadial");
  const current = normalize(currentRadial, "currentRadial");
  const normal = normalize(orbitNormal, "orbitNormal");
  const cosine = Math.max(-1, Math.min(1, dot(previous, current)));
  const sine = dot(normal, cross(previous, current));
  return Math.atan2(sine, cosine);
};

const progressFrom = (
  signedAngleRadians: number,
  furthestForwardAngleRadians: number,
): OrbitLapProgress => {
  if (
    !Number.isFinite(signedAngleRadians) ||
    !Number.isFinite(furthestForwardAngleRadians) ||
    furthestForwardAngleRadians < 0
  ) {
    throw new Error("Orbit lap angles must be finite and forward angle >= 0");
  }
  const completedLaps = Math.floor(
    (furthestForwardAngleRadians + LAP_EPSILON) / TAU,
  );
  const currentLapAngle =
    furthestForwardAngleRadians - completedLaps * TAU;
  const currentLapFraction =
    currentLapAngle < LAP_EPSILON ? 0 : currentLapAngle / TAU;

  return Object.freeze({
    signedAngleRadians,
    furthestForwardAngleRadians,
    completedLaps,
    currentLapFraction,
  });
};

export const createOrbitLapProgress = (): OrbitLapProgress =>
  progressFrom(0, 0);

/**
 * Adds a signed angular delta and emits only newly crossed forward lap
 * boundaries. Reverse travel lowers the net signed angle but cannot increase
 * the lap count or cause an already crossed boundary to fire again.
 */
export const advanceOrbitLapProgress = (
  previous: OrbitLapProgress,
  signedDeltaRadians: number,
): OrbitLapAdvance => {
  if (!Number.isFinite(signedDeltaRadians)) {
    throw new Error("signedDeltaRadians must be finite");
  }
  const signedAngleRadians =
    previous.signedAngleRadians + signedDeltaRadians;
  const furthestForwardAngleRadians = Math.max(
    previous.furthestForwardAngleRadians,
    signedAngleRadians,
  );
  const progress = progressFrom(
    signedAngleRadians,
    furthestForwardAngleRadians,
  );

  return Object.freeze({
    progress,
    signedDeltaRadians,
    newlyCompletedLaps: Math.max(
      0,
      progress.completedLaps - previous.completedLaps,
    ),
  });
};

export const orbitLapCountFromAccumulatedAngle = (
  accumulatedAngleRadians: number,
): number => {
  if (!Number.isFinite(accumulatedAngleRadians)) {
    throw new Error("accumulatedAngleRadians must be finite");
  }
  return Math.floor(
    (Math.max(0, accumulatedAngleRadians) + LAP_EPSILON) / TAU,
  );
};
