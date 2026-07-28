import type { OrbitSafetySnapshot } from "./OrbitNitrogenRecovery";
import {
  addVector3,
  crossVector3,
  dotVector3,
  magnitudeVector3,
  normalizeVector3,
  scaleVector3,
  subtractVector3,
  type Vector3,
  ZERO_VECTOR_3,
} from "./Vector3";

const EPSILON = 1e-9;

export type OrbitGuardrailPhase =
  | "free"
  | "assist"
  | "guard"
  | "rescue";

export interface OrbitGuardrailTuning {
  readonly innerGuardRadius: number;
  readonly outerGuardRadius: number;
  readonly assistMaximumAcceleration: number;
  readonly guardMaximumAcceleration: number;
  readonly tangentConvergenceSeconds: number;
  readonly releaseGraceSeconds: number;
  readonly rescueAfterSeconds: number;
  readonly rescueProtectionSeconds: number;
  readonly rescueCollisionLookAheadSeconds: number;
  readonly maximumGuardRadialSpeed: number;
  readonly safeInputCorrectionMultiplier: number;
  readonly rescueActivityRadiusMin: number;
  readonly rescueActivityRadiusMax: number;
}

export const DEFAULT_ORBIT_GUARDRAIL_TUNING: OrbitGuardrailTuning =
  Object.freeze({
    innerGuardRadius: 120,
    outerGuardRadius: 190,
    assistMaximumAcceleration: 3,
    guardMaximumAcceleration: 10,
    tangentConvergenceSeconds: 1.6,
    releaseGraceSeconds: 0.35,
    rescueAfterSeconds: 0.8,
    rescueProtectionSeconds: 1.2,
    rescueCollisionLookAheadSeconds: 0.45,
    maximumGuardRadialSpeed: 3,
    safeInputCorrectionMultiplier: 0.35,
    rescueActivityRadiusMin: 125,
    rescueActivityRadiusMax: 185,
  });

export interface OrbitGuardrailState {
  readonly phase: OrbitGuardrailPhase;
  readonly phaseElapsedSeconds: number;
  readonly risk: number;
  readonly correctionAcceleration: Vector3;
  readonly releaseGraceRemainingSeconds: number;
  readonly rescueProtectionRemainingSeconds: number;
  readonly rescueCount: number;
  readonly lastRescueAtSeconds: number | null;
  readonly boundaryRedirectCount: number;
  readonly lastBoundaryRedirectAtSeconds: number | null;
  readonly lastBoundaryRedirectSide: "inner" | "outer" | null;
}

export interface OrbitGuardrailInput {
  readonly deltaSeconds: number;
  readonly elapsedSeconds: number;
  readonly position: Vector3;
  readonly velocity: Vector3;
  readonly safety: OrbitSafetySnapshot;
  readonly gravityMu: number;
  readonly earthCollisionRadius: number;
  readonly releaseGraceTriggered?: boolean;
}

export interface OrbitGuardrailRescue {
  readonly position: Vector3;
  readonly velocity: Vector3;
  readonly targetRadius: number;
}

export interface OrbitBoundaryRedirect {
  readonly position: Vector3;
  readonly velocity: Vector3;
  readonly boundaryRadius: number;
  readonly side: "inner" | "outer";
  readonly redirectedOutwardMotion: boolean;
}

export interface AdvanceOrbitGuardrailResult {
  readonly state: OrbitGuardrailState;
  readonly correctedVelocity: Vector3;
  readonly rescue: OrbitGuardrailRescue | null;
  readonly boundaryRedirect: OrbitBoundaryRedirect | null;
}

const requireFiniteNonNegative = (
  value: number,
  label: string,
): number => {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be finite and non-negative`);
  }
  return value;
};

const requirePositiveFinite = (
  value: number,
  label: string,
): number => {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be finite and positive`);
  }
  return value;
};

const clamp01 = (value: number): number =>
  Math.max(0, Math.min(1, value));

const normalizedRisk = (
  safety: OrbitSafetySnapshot,
  tuning: OrbitGuardrailTuning,
): number => {
  if (safety.actualZone === "collision") return 1;
  const innerCorridorExposed =
    safety.radius < tuning.innerGuardRadius;
  const outerCorridorExposed =
    safety.radius > tuning.outerGuardRadius;
  if (
    innerCorridorExposed ||
    outerCorridorExposed ||
    safety.actualZone !== "nominal"
  ) {
    const exposedDistance =
      innerCorridorExposed ||
      safety.actualZone === "inner-exposed"
        ? Math.max(
            0,
            tuning.innerGuardRadius - safety.radius,
          )
        : Math.max(
            0,
            safety.radius -
              tuning.outerGuardRadius,
          );
    return clamp01(0.65 + exposedDistance / 30);
  }
  if (safety.forecast === "safe") return 0;
  if (safety.forecast === "unbound") return 0.62;
  return clamp01(0.18 + safety.risk / 320);
};

const tangentDirectionFor = (
  position: Vector3,
  velocity: Vector3,
): Vector3 => {
  const radial = normalizeVector3(position);
  const radialVelocity = scaleVector3(
    radial,
    dotVector3(velocity, radial),
  );
  const tangentVelocity = subtractVector3(velocity, radialVelocity);
  if (magnitudeVector3(tangentVelocity) > EPSILON) {
    return normalizeVector3(tangentVelocity);
  }
  const reference =
    Math.abs(radial.y) < 0.9
      ? { x: 0, y: 1, z: 0 }
      : { x: 1, y: 0, z: 0 };
  return normalizeVector3(crossVector3(reference, radial));
};

const rescueOrbit = (
  position: Vector3,
  velocity: Vector3,
  gravityMu: number,
  tuning: OrbitGuardrailTuning,
): OrbitGuardrailRescue => {
  const radius = magnitudeVector3(position);
  const targetRadius =
    radius < tuning.rescueActivityRadiusMin
      ? tuning.rescueActivityRadiusMin
      : radius > tuning.rescueActivityRadiusMax
        ? tuning.rescueActivityRadiusMax
        : Math.max(
            tuning.rescueActivityRadiusMin,
            Math.min(tuning.rescueActivityRadiusMax, radius),
          );
  const radial =
    radius > EPSILON
      ? normalizeVector3(position)
      : { x: 1, y: 0, z: 0 };
  const tangent = tangentDirectionFor(radial, velocity);
  return {
    position: scaleVector3(radial, targetRadius),
    velocity: scaleVector3(
      tangent,
      Math.sqrt(gravityMu / targetRadius),
    ),
    targetRadius,
  };
};

const correctionFor = (
  input: OrbitGuardrailInput,
  phase: Exclude<OrbitGuardrailPhase, "free" | "rescue">,
  tuning: OrbitGuardrailTuning,
): { velocity: Vector3; acceleration: Vector3 } => {
  const radius = magnitudeVector3(input.position);
  const radial = normalizeVector3(input.position);
  const radialSpeed = dotVector3(input.velocity, radial);
  const tangentDirection = tangentDirectionFor(
    input.position,
    input.velocity,
  );
  const tangentSpeed = dotVector3(
    input.velocity,
    tangentDirection,
  );
  const circularSpeed = Math.sqrt(input.gravityMu / radius);
  const innerRisk =
    radius < tuning.innerGuardRadius ||
    input.safety.forecast === "inner-risk" ||
    input.safety.actualZone === "inner-exposed" ||
    input.safety.actualZone === "collision";
  const outerRisk =
    radius > tuning.outerGuardRadius ||
    input.safety.forecast === "outer-risk" ||
    input.safety.forecast === "unbound" ||
    input.safety.actualZone === "outer-exposed";
  const guardDepth =
    innerRisk
      ? Math.max(0, tuning.innerGuardRadius - radius)
      : outerRisk
        ? Math.max(0, radius - tuning.outerGuardRadius)
        : 0;
  const guardRadialTarget =
    phase === "guard"
      ? innerRisk
        ? Math.min(
            tuning.maximumGuardRadialSpeed,
            0.5 + guardDepth * 0.35,
          )
        : outerRisk
          ? -Math.min(
              tuning.maximumGuardRadialSpeed,
              0.5 + guardDepth * 0.35,
            )
          : 0
      : 0;
  const desiredRadialSpeed = innerRisk
    ? Math.max(radialSpeed, guardRadialTarget)
    : outerRisk
      ? Math.min(radialSpeed, guardRadialTarget)
      : radialSpeed;
  const targetTangentSpeed =
    circularSpeed * (outerRisk ? 0.96 : 1);
  const tangentBlend = clamp01(
    input.deltaSeconds / tuning.tangentConvergenceSeconds,
  );
  const desiredTangentSpeed =
    tangentSpeed +
    (targetTangentSpeed - tangentSpeed) * tangentBlend;
  const desiredVelocity = addVector3(
    scaleVector3(radial, desiredRadialSpeed),
    scaleVector3(tangentDirection, desiredTangentSpeed),
  );
  const requestedDelta = subtractVector3(
    desiredVelocity,
    input.velocity,
  );
  const requestedMagnitude = magnitudeVector3(requestedDelta);
  const maximumAcceleration =
    phase === "guard"
      ? tuning.guardMaximumAcceleration
      : tuning.assistMaximumAcceleration;
  const recovering =
    input.safety.recoveryPhase === "improving" ||
    input.safety.recoveryPhase === "committed";
  const effectiveAcceleration =
    maximumAcceleration *
    (recovering ? tuning.safeInputCorrectionMultiplier : 1);
  const maximumDelta = effectiveAcceleration * input.deltaSeconds;
  const appliedDelta =
    requestedMagnitude <= maximumDelta || requestedMagnitude <= EPSILON
      ? requestedDelta
      : scaleVector3(requestedDelta, maximumDelta / requestedMagnitude);
  const inputSpeed = magnitudeVector3(input.velocity);
  const redirectedVelocity = addVector3(input.velocity, appliedDelta);
  const redirectedSpeed = magnitudeVector3(redirectedVelocity);
  const velocity =
    inputSpeed <= EPSILON || redirectedSpeed <= EPSILON
      ? redirectedVelocity
      : scaleVector3(redirectedVelocity, inputSpeed / redirectedSpeed);
  const speedPreservingDelta = subtractVector3(
    velocity,
    input.velocity,
  );
  return {
    velocity,
    acceleration:
      input.deltaSeconds <= EPSILON
        ? ZERO_VECTOR_3
        : scaleVector3(
            speedPreservingDelta,
            1 / input.deltaSeconds,
          ),
  };
};

const boundaryRedirectFor = (
  input: OrbitGuardrailInput,
  tuning: OrbitGuardrailTuning,
): OrbitBoundaryRedirect | null => {
  const radius = magnitudeVector3(input.position);
  const side =
    radius < tuning.innerGuardRadius
      ? "inner"
      : radius > tuning.outerGuardRadius
        ? "outer"
        : null;
  if (side === null || radius <= EPSILON) return null;

  const radial = normalizeVector3(input.position);
  const radialSpeed = dotVector3(input.velocity, radial);
  const redirectedOutwardMotion =
    side === "inner" ? radialSpeed < 0 : radialSpeed > 0;
  const speed = magnitudeVector3(input.velocity);
  const velocity =
    redirectedOutwardMotion && speed > EPSILON
      ? scaleVector3(
          tangentDirectionFor(input.position, input.velocity),
          speed,
        )
      : { ...input.velocity };
  const boundaryRadius =
    side === "inner"
      ? tuning.innerGuardRadius
      : tuning.outerGuardRadius;
  return {
    position: scaleVector3(radial, boundaryRadius),
    velocity,
    boundaryRadius,
    side,
    redirectedOutwardMotion,
  };
};

export const createOrbitGuardrailState = (): OrbitGuardrailState => ({
  phase: "free",
  phaseElapsedSeconds: 0,
  risk: 0,
  correctionAcceleration: ZERO_VECTOR_3,
  releaseGraceRemainingSeconds: 0,
  rescueProtectionRemainingSeconds: 0,
  rescueCount: 0,
  lastRescueAtSeconds: null,
  boundaryRedirectCount: 0,
  lastBoundaryRedirectAtSeconds: null,
  lastBoundaryRedirectSide: null,
});

export const advanceOrbitGuardrail = (
  state: OrbitGuardrailState,
  input: OrbitGuardrailInput,
  tuning: OrbitGuardrailTuning = DEFAULT_ORBIT_GUARDRAIL_TUNING,
): AdvanceOrbitGuardrailResult => {
  const deltaSeconds = requireFiniteNonNegative(
    input.deltaSeconds,
    "guardrail deltaSeconds",
  );
  requireFiniteNonNegative(
    input.elapsedSeconds,
    "guardrail elapsedSeconds",
  );
  requirePositiveFinite(input.gravityMu, "guardrail gravityMu");
  requirePositiveFinite(
    input.earthCollisionRadius,
    "guardrail earthCollisionRadius",
  );

  const protectionRemaining = Math.max(
    0,
    state.rescueProtectionRemainingSeconds - deltaSeconds,
  );
  let releaseGraceRemaining = input.releaseGraceTriggered
    ? tuning.releaseGraceSeconds
    : Math.max(0, state.releaseGraceRemainingSeconds - deltaSeconds);
  const radius = magnitudeVector3(input.position);
  const inwardSpeed = Math.max(0, -input.safety.radialSpeed);
  const collisionLookAhead =
    inwardSpeed > EPSILON
      ? (radius - input.earthCollisionRadius) / inwardSpeed
      : Number.POSITIVE_INFINITY;

  if (state.phase === "rescue" && protectionRemaining > 0) {
    return {
      state: {
        ...state,
        phaseElapsedSeconds: state.phaseElapsedSeconds + deltaSeconds,
        risk: 0,
        correctionAcceleration: ZERO_VECTOR_3,
        releaseGraceRemainingSeconds: releaseGraceRemaining,
        rescueProtectionRemainingSeconds: protectionRemaining,
      },
      correctedVelocity: input.velocity,
      rescue: null,
      boundaryRedirect: null,
    };
  }

  const corridorExposed =
    radius < tuning.innerGuardRadius ||
    radius > tuning.outerGuardRadius;
  const actualExposed =
    corridorExposed ||
    input.safety.actualZone === "inner-exposed" ||
    input.safety.actualZone === "outer-exposed" ||
    input.safety.actualZone === "collision";
  let nextPhase: OrbitGuardrailPhase =
    actualExposed
      ? "guard"
      : input.safety.forecast !== "safe" &&
          releaseGraceRemaining <= 0
        ? "assist"
        : "free";
  const phaseElapsedSeconds =
    nextPhase === state.phase
      ? state.phaseElapsedSeconds + deltaSeconds
      : deltaSeconds;
  const collisionRescueRequired =
    input.safety.actualZone === "collision" ||
    collisionLookAhead <= tuning.rescueCollisionLookAheadSeconds;

  if (collisionRescueRequired) {
    const rescue = rescueOrbit(
      input.position,
      input.velocity,
      input.gravityMu,
      tuning,
    );
    releaseGraceRemaining = 0;
    return {
      state: {
        ...state,
        phase: "rescue",
        phaseElapsedSeconds: 0,
        risk: 1,
        correctionAcceleration: ZERO_VECTOR_3,
        releaseGraceRemainingSeconds: 0,
        rescueProtectionRemainingSeconds:
          tuning.rescueProtectionSeconds,
        rescueCount: state.rescueCount + 1,
        lastRescueAtSeconds: input.elapsedSeconds,
      },
      correctedVelocity: rescue.velocity,
      rescue,
      boundaryRedirect: null,
    };
  }

  const boundaryRedirect = boundaryRedirectFor(input, tuning);
  if (boundaryRedirect !== null) {
    return {
      state: {
        ...state,
        phase: "guard",
        phaseElapsedSeconds,
        risk: normalizedRisk(input.safety, tuning),
        correctionAcceleration: ZERO_VECTOR_3,
        releaseGraceRemainingSeconds: 0,
        rescueProtectionRemainingSeconds: 0,
        boundaryRedirectCount: state.boundaryRedirectCount + 1,
        lastBoundaryRedirectAtSeconds: input.elapsedSeconds,
        lastBoundaryRedirectSide: boundaryRedirect.side,
      },
      correctedVelocity: boundaryRedirect.velocity,
      rescue: null,
      boundaryRedirect,
    };
  }

  const timedRescueRequired =
    nextPhase === "guard" &&
    phaseElapsedSeconds >= tuning.rescueAfterSeconds;
  if (timedRescueRequired) {
    const rescue = rescueOrbit(
      input.position,
      input.velocity,
      input.gravityMu,
      tuning,
    );
    return {
      state: {
        ...state,
        phase: "rescue",
        phaseElapsedSeconds: 0,
        risk: 1,
        correctionAcceleration: ZERO_VECTOR_3,
        releaseGraceRemainingSeconds: 0,
        rescueProtectionRemainingSeconds:
          tuning.rescueProtectionSeconds,
        rescueCount: state.rescueCount + 1,
        lastRescueAtSeconds: input.elapsedSeconds,
      },
      correctedVelocity: rescue.velocity,
      rescue,
      boundaryRedirect: null,
    };
  }

  if (nextPhase === "free") {
    return {
      state: {
        ...state,
        phase: nextPhase,
        phaseElapsedSeconds,
        risk: 0,
        correctionAcceleration: ZERO_VECTOR_3,
        releaseGraceRemainingSeconds: releaseGraceRemaining,
        rescueProtectionRemainingSeconds: 0,
      },
      correctedVelocity: input.velocity,
      rescue: null,
      boundaryRedirect: null,
    };
  }

  const correction = correctionFor(
    input,
    nextPhase,
    tuning,
  );
  return {
    state: {
      ...state,
      phase: nextPhase,
      phaseElapsedSeconds,
      risk: normalizedRisk(input.safety, tuning),
      correctionAcceleration: correction.acceleration,
      releaseGraceRemainingSeconds: releaseGraceRemaining,
      rescueProtectionRemainingSeconds: 0,
    },
    correctedVelocity: correction.velocity,
    rescue: null,
    boundaryRedirect: null,
  };
};
