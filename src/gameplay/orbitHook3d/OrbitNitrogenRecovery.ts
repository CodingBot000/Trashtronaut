import {
  calculateOrbitMetrics3D,
  type OrbitMetrics3D,
} from "./OrbitMetrics3D";
import type { NitrogenRecoveryTuning, NumericRange } from "./OrbitHookTuning";
import {
  addVector3,
  dotVector3,
  isFiniteVector3,
  magnitudeVector3,
  normalizeVector3,
  scaleVector3,
  type Vector3,
  ZERO_VECTOR_3,
} from "./Vector3";

const MIN_RADIUS = 1e-9;
const RISK_EPSILON = 1e-6;

export type OrbitForecastKind =
  | "safe"
  | "inner-risk"
  | "outer-risk"
  | "unbound";

export type OrbitActualZone =
  | "inner-exposed"
  | "nominal"
  | "outer-exposed"
  | "collision";

export type OrbitRecoveryPhase = "none" | "improving" | "committed";

export interface OrbitSafetySnapshot {
  readonly forecast: OrbitForecastKind;
  readonly actualZone: OrbitActualZone;
  readonly recoveryPhase: OrbitRecoveryPhase;
  readonly radius: number;
  readonly radialSpeed: number;
  readonly risk: number;
  readonly metrics: OrbitMetrics3D;
  readonly predictedBoundaryCrossingSeconds: number | null;
}

export interface OrbitSafetyInput {
  readonly position: Vector3;
  readonly velocity: Vector3;
  readonly gravityMu: number;
  readonly earthCollisionRadius: number;
  readonly activityRadius: NumericRange;
  readonly innerDangerRadius: number;
  readonly outerDangerRadius: number;
  readonly tuning: NitrogenRecoveryTuning;
  readonly previousRisk?: number | null;
}

export interface OrbitReturnPrediction {
  readonly crossesBoundary: boolean;
  readonly collisionBeforeBoundary: boolean;
  readonly crossingSeconds: number | null;
}

export interface DangerExposureInput {
  readonly currentExposureSeconds: number;
  readonly deltaSeconds: number;
  readonly elapsedBeforeStepSeconds: number;
  readonly actualZone: OrbitActualZone;
  readonly recoveryPhase: OrbitRecoveryPhase;
  readonly radius: number;
  readonly activityRadius: NumericRange;
  readonly tuning: NitrogenRecoveryTuning;
}

export interface DangerExposureResult {
  readonly exposureSeconds: number;
  readonly expired: boolean;
  readonly change: "increase" | "freeze" | "recover";
}

export type NitrogenPhase =
  | "idle"
  | "burning"
  | "cooldown"
  | "blocked"
  | "empty";

export type NitrogenStopReason =
  | "input-release"
  | "safe-orbit"
  | "fuel-empty"
  | "max-burst"
  | "ineffective"
  | "low-speed"
  | "inner-risk";

export interface NitrogenState {
  readonly fuel: number;
  readonly maxFuel: number;
  readonly phase: NitrogenPhase;
  readonly continuousBurnSeconds: number;
  readonly cooldownRemainingSeconds: number;
  readonly lastStopReason: NitrogenStopReason | null;
}

export interface NitrogenBurnEligibility {
  readonly allowed: boolean;
  readonly stopReason: NitrogenStopReason | null;
  readonly riskBefore: number;
  readonly riskAfterProbe: number;
}

export interface AdvanceNitrogenInput {
  readonly deltaSeconds: number;
  readonly inputHeld: boolean;
  readonly eligibility: NitrogenBurnEligibility;
  readonly tuning: NitrogenRecoveryTuning;
}

export interface AdvanceNitrogenResult {
  readonly state: NitrogenState;
  readonly appliedBurnSeconds: number;
  readonly started: boolean;
  readonly stopped: boolean;
}

const requireNonNegativeFinite = (value: number, label: string): number => {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be finite and non-negative`);
  }
  return value;
};

const requirePositiveFinite = (value: number, label: string): number => {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be finite and positive`);
  }
  return value;
};

const gravityAcceleration = (
  position: Vector3,
  gravityMu: number,
): Vector3 => {
  const radius = magnitudeVector3(position);
  if (radius <= MIN_RADIUS) return ZERO_VECTOR_3;
  return scaleVector3(position, -gravityMu / radius ** 3);
};

export const orbitRiskScore = (
  metrics: OrbitMetrics3D,
  tuning: NitrogenRecoveryTuning,
): number => {
  const unboundPenalty = metrics.bound
    ? 0
    : 1000 + Math.max(0, metrics.specificEnergy) * 10;
  const innerPenalty =
    Math.max(0, tuning.safePeriapsis - metrics.periapsis) * 4;
  const apoapsisExcess =
    metrics.bound && metrics.apoapsis !== null
      ? Math.max(0, metrics.apoapsis - tuning.safeApoapsis)
      : 0;
  // Approaches the unbound penalty continuously as apoapsis tends to
  // infinity, avoiding a false risk spike at the parabolic boundary.
  const outerPenalty =
    (1000 * apoapsisExcess) /
    (apoapsisExcess + tuning.safeApoapsis);
  return unboundPenalty + innerPenalty + outerPenalty;
};

export const classifyOrbitForecast = (
  metrics: OrbitMetrics3D,
  tuning: NitrogenRecoveryTuning,
): OrbitForecastKind => {
  if (metrics.periapsis < tuning.safePeriapsis) return "inner-risk";
  if (!metrics.bound) return "unbound";
  if (
    metrics.apoapsis !== null &&
    metrics.apoapsis > tuning.safeApoapsis
  ) {
    return "outer-risk";
  }
  return "safe";
};

export const classifyOrbitActualZone = (
  radius: number,
  earthCollisionRadius: number,
  innerDangerRadius: number,
  outerDangerRadius: number,
): OrbitActualZone => {
  requireNonNegativeFinite(radius, "radius");
  requireNonNegativeFinite(earthCollisionRadius, "earthCollisionRadius");
  requirePositiveFinite(innerDangerRadius, "innerDangerRadius");
  requirePositiveFinite(outerDangerRadius, "outerDangerRadius");
  if (
    earthCollisionRadius >= innerDangerRadius ||
    innerDangerRadius >= outerDangerRadius
  ) {
    throw new Error(
      "Orbit danger radii must satisfy collision < inner < outer",
    );
  }
  if (radius <= earthCollisionRadius) return "collision";
  if (radius < innerDangerRadius) return "inner-exposed";
  if (radius > outerDangerRadius) return "outer-exposed";
  return "nominal";
};

/**
 * Predicts whether a released player crosses the relevant actual danger
 * boundary under central gravity alone. This deliberately excludes the hook:
 * a committed recovery means the player survives even after releasing input.
 */
export const predictOrbitReturn = (
  position: Vector3,
  velocity: Vector3,
  actualZone: OrbitActualZone,
  gravityMu: number,
  earthCollisionRadius: number,
  innerDangerRadius: number,
  outerDangerRadius: number,
  horizonSeconds: number,
  stepSeconds = 1 / 30,
): OrbitReturnPrediction => {
  if (!isFiniteVector3(position) || !isFiniteVector3(velocity)) {
    throw new Error("Orbit return prediction vectors must be finite");
  }
  requirePositiveFinite(gravityMu, "gravityMu");
  requireNonNegativeFinite(earthCollisionRadius, "earthCollisionRadius");
  requirePositiveFinite(horizonSeconds, "horizonSeconds");
  requirePositiveFinite(stepSeconds, "stepSeconds");

  if (
    actualZone !== "inner-exposed" &&
    actualZone !== "outer-exposed"
  ) {
    return {
      crossesBoundary: false,
      collisionBeforeBoundary: false,
      crossingSeconds: null,
    };
  }

  let nextPosition = { ...position };
  let nextVelocity = { ...velocity };
  let elapsedSeconds = 0;

  while (elapsedSeconds < horizonSeconds - 1e-9) {
    const deltaSeconds = Math.min(
      stepSeconds,
      horizonSeconds - elapsedSeconds,
    );
    const accelerationNow = gravityAcceleration(
      nextPosition,
      gravityMu,
    );
    const halfVelocity = addVector3(
      nextVelocity,
      scaleVector3(accelerationNow, deltaSeconds * 0.5),
    );
    nextPosition = addVector3(
      nextPosition,
      scaleVector3(halfVelocity, deltaSeconds),
    );
    const accelerationNext = gravityAcceleration(
      nextPosition,
      gravityMu,
    );
    nextVelocity = addVector3(
      halfVelocity,
      scaleVector3(accelerationNext, deltaSeconds * 0.5),
    );
    elapsedSeconds += deltaSeconds;

    const radius = magnitudeVector3(nextPosition);
    if (radius <= earthCollisionRadius) {
      return {
        crossesBoundary: false,
        collisionBeforeBoundary: true,
        crossingSeconds: null,
      };
    }
    const crossed =
      actualZone === "outer-exposed"
        ? radius <= outerDangerRadius
        : radius >= innerDangerRadius;
    if (crossed) {
      return {
        crossesBoundary: true,
        collisionBeforeBoundary: false,
        crossingSeconds: elapsedSeconds,
      };
    }
  }

  return {
    crossesBoundary: false,
    collisionBeforeBoundary: false,
    crossingSeconds: null,
  };
};

export const calculateOrbitSafety = (
  input: OrbitSafetyInput,
): OrbitSafetySnapshot => {
  if (!isFiniteVector3(input.position) || !isFiniteVector3(input.velocity)) {
    throw new Error("Orbit safety vectors must be finite");
  }
  const radius = magnitudeVector3(input.position);
  if (radius <= MIN_RADIUS) {
    throw new Error("Orbit safety position must be non-zero");
  }
  const metrics = calculateOrbitMetrics3D(
    input.position,
    input.velocity,
    input.gravityMu,
  );
  const forecast = classifyOrbitForecast(metrics, input.tuning);
  const actualZone = classifyOrbitActualZone(
    radius,
    input.earthCollisionRadius,
    input.innerDangerRadius,
    input.outerDangerRadius,
  );
  const radialSpeed =
    dotVector3(input.position, input.velocity) / radius;
  const risk = orbitRiskScore(metrics, input.tuning);
  const isOuterReturnCandidate =
    actualZone === "outer-exposed" &&
    metrics.bound &&
    radialSpeed < 0;
  const isInnerReturnCandidate =
    actualZone === "inner-exposed" && radialSpeed > 0;
  const returnPrediction =
    isOuterReturnCandidate || isInnerReturnCandidate
      ? predictOrbitReturn(
          input.position,
          input.velocity,
          actualZone,
          input.gravityMu,
          input.earthCollisionRadius,
          input.innerDangerRadius,
          input.outerDangerRadius,
          actualZone === "outer-exposed"
            ? input.tuning.outerRecoveryHorizonSeconds
            : input.tuning.innerRecoveryHorizonSeconds,
        )
      : null;
  const committed =
    returnPrediction?.crossesBoundary === true &&
    !returnPrediction.collisionBeforeBoundary;
  const improving =
    input.previousRisk !== undefined &&
    input.previousRisk !== null &&
    risk < input.previousRisk - RISK_EPSILON;

  return {
    forecast,
    actualZone,
    recoveryPhase: committed
      ? "committed"
      : improving
        ? "improving"
        : "none",
    radius,
    radialSpeed,
    risk,
    metrics,
    predictedBoundaryCrossingSeconds:
      returnPrediction?.crossingSeconds ?? null,
  };
};

export const advanceDangerExposure = (
  input: DangerExposureInput,
): DangerExposureResult => {
  const current = requireNonNegativeFinite(
    input.currentExposureSeconds,
    "currentExposureSeconds",
  );
  const deltaSeconds = requireNonNegativeFinite(
    input.deltaSeconds,
    "deltaSeconds",
  );
  const elapsedBeforeStepSeconds = requireNonNegativeFinite(
    input.elapsedBeforeStepSeconds,
    "elapsedBeforeStepSeconds",
  );
  let exposureSeconds = current;
  let change: DangerExposureResult["change"] = "freeze";
  const exposed =
    input.actualZone === "inner-exposed" ||
    input.actualZone === "outer-exposed";
  const insideActivityBand =
    input.radius >= input.activityRadius.min &&
    input.radius <= input.activityRadius.max;

  if (exposed && input.recoveryPhase !== "committed") {
    const protectedSeconds = Math.max(
      0,
      Math.min(
        deltaSeconds,
        input.tuning.earlyRunProtectionSeconds -
          elapsedBeforeStepSeconds,
      ),
    );
    const normalSeconds = deltaSeconds - protectedSeconds;
    exposureSeconds +=
      protectedSeconds * input.tuning.earlyRunExposureMultiplier +
      normalSeconds;
    change = "increase";
  } else if (insideActivityBand) {
    exposureSeconds = Math.max(
      0,
      exposureSeconds -
        deltaSeconds * input.tuning.activityBandRecoveryMultiplier,
    );
    change = "recover";
  }

  return {
    exposureSeconds,
    expired:
      exposureSeconds + RISK_EPSILON >=
      input.tuning.dangerGraceSeconds,
    change,
  };
};

export const createNitrogenState = (
  tuning: NitrogenRecoveryTuning,
  initialFuel = tuning.startFuel,
): NitrogenState => ({
  fuel: Math.max(0, Math.min(tuning.maxFuel, initialFuel)),
  maxFuel: tuning.maxFuel,
  phase: initialFuel <= 0 ? "empty" : "idle",
  continuousBurnSeconds: 0,
  cooldownRemainingSeconds: 0,
  lastStopReason: initialFuel <= 0 ? "fuel-empty" : null,
});

export const refillNitrogen = (
  state: NitrogenState,
  amount: number,
): NitrogenState => {
  requireNonNegativeFinite(amount, "nitrogen refill amount");
  const fuel = Math.min(state.maxFuel, state.fuel + amount);
  return {
    ...state,
    fuel,
    phase: state.phase === "empty" && fuel > 0 ? "idle" : state.phase,
    lastStopReason:
      state.phase === "empty" && fuel > 0 ? null : state.lastStopReason,
  };
};

export const nitrogenDeltaVRemaining = (
  state: NitrogenState,
  tuning: NitrogenRecoveryTuning,
): number =>
  (state.fuel / tuning.burnRatePerSecond) * tuning.acceleration;

export const nitrogenAccelerationForVelocity = (
  velocity: Vector3,
  accelerationMagnitude: number,
  lowSpeedCutoff = 0,
): Vector3 => {
  requireNonNegativeFinite(
    accelerationMagnitude,
    "nitrogen acceleration magnitude",
  );
  requireNonNegativeFinite(lowSpeedCutoff, "nitrogen lowSpeedCutoff");
  const speed = magnitudeVector3(velocity);
  if (
    speed <= Math.max(MIN_RADIUS, lowSpeedCutoff) ||
    accelerationMagnitude === 0
  ) {
    return ZERO_VECTOR_3;
  }
  return scaleVector3(
    normalizeVector3(velocity),
    -accelerationMagnitude,
  );
};

export const evaluateNitrogenBurnAtState = (
  position: Vector3,
  velocity: Vector3,
  snapshot: OrbitSafetySnapshot,
  gravityMu: number,
  tuning: NitrogenRecoveryTuning,
  probeSeconds = 1 / 60,
): NitrogenBurnEligibility => {
  requirePositiveFinite(probeSeconds, "nitrogen probeSeconds");
  const speed = magnitudeVector3(velocity);
  if (speed <= tuning.lowSpeedCutoff) {
    return {
      allowed: false,
      stopReason: "low-speed",
      riskBefore: snapshot.risk,
      riskAfterProbe: snapshot.risk,
    };
  }
  if (snapshot.forecast === "safe") {
    return {
      allowed: false,
      stopReason: "safe-orbit",
      riskBefore: snapshot.risk,
      riskAfterProbe: snapshot.risk,
    };
  }
  if (snapshot.forecast === "inner-risk") {
    return {
      allowed: false,
      stopReason: "inner-risk",
      riskBefore: snapshot.risk,
      riskAfterProbe: snapshot.risk,
    };
  }

  const acceleration = nitrogenAccelerationForVelocity(
    velocity,
    tuning.acceleration,
    tuning.lowSpeedCutoff,
  );
  const candidateVelocity = addVector3(
    velocity,
    scaleVector3(acceleration, probeSeconds),
  );
  const candidateMetrics = calculateOrbitMetrics3D(
    position,
    candidateVelocity,
    gravityMu,
  );
  const riskAfterProbe = orbitRiskScore(candidateMetrics, tuning);
  const preservesSafePeriapsis =
    candidateMetrics.periapsis + RISK_EPSILON >= tuning.safePeriapsis;
  const allowed =
    preservesSafePeriapsis &&
    riskAfterProbe < snapshot.risk - RISK_EPSILON;
  return {
    allowed,
    stopReason: allowed ? null : "ineffective",
    riskBefore: snapshot.risk,
    riskAfterProbe,
  };
};

export const advanceNitrogenState = (
  state: NitrogenState,
  input: AdvanceNitrogenInput,
): AdvanceNitrogenResult => {
  const deltaSeconds = requireNonNegativeFinite(
    input.deltaSeconds,
    "nitrogen deltaSeconds",
  );
  const previousBurning = state.phase === "burning";
  const cooledSeconds = Math.max(
    0,
    state.cooldownRemainingSeconds - deltaSeconds,
  );

  if (!input.inputHeld) {
    const nextState: NitrogenState = {
      ...state,
      phase: cooledSeconds > 0 ? "cooldown" : state.fuel > 0 ? "idle" : "empty",
      continuousBurnSeconds: 0,
      cooldownRemainingSeconds: cooledSeconds,
      lastStopReason: previousBurning
        ? "input-release"
        : state.lastStopReason,
    };
    return {
      state: nextState,
      appliedBurnSeconds: 0,
      started: false,
      stopped: previousBurning,
    };
  }

  if (state.fuel <= RISK_EPSILON) {
    return {
      state: {
        ...state,
        fuel: 0,
        phase: "empty",
        continuousBurnSeconds: 0,
        cooldownRemainingSeconds: 0,
        lastStopReason: "fuel-empty",
      },
      appliedBurnSeconds: 0,
      started: false,
      stopped: previousBurning,
    };
  }

  if (cooledSeconds > 0) {
    return {
      state: {
        ...state,
        phase: "cooldown",
        continuousBurnSeconds: 0,
        cooldownRemainingSeconds: cooledSeconds,
      },
      appliedBurnSeconds: 0,
      started: false,
      stopped: previousBurning,
    };
  }

  if (!input.eligibility.allowed) {
    return {
      state: {
        ...state,
        phase: "blocked",
        continuousBurnSeconds: 0,
        cooldownRemainingSeconds: 0,
        lastStopReason:
          input.eligibility.stopReason ?? "ineffective",
      },
      appliedBurnSeconds: 0,
      started: false,
      stopped: previousBurning,
    };
  }

  const remainingBurstSeconds = Math.max(
    0,
    input.tuning.maximumContinuousBurnSeconds -
      state.continuousBurnSeconds,
  );
  const fuelSeconds = state.fuel / input.tuning.burnRatePerSecond;
  const appliedBurnSeconds = Math.min(
    deltaSeconds,
    remainingBurstSeconds,
    fuelSeconds,
  );
  const nextFuel = Math.max(
    0,
    state.fuel -
      appliedBurnSeconds * input.tuning.burnRatePerSecond,
  );
  const nextContinuous =
    state.continuousBurnSeconds + appliedBurnSeconds;
  const fuelEmpty = nextFuel <= RISK_EPSILON;
  const burstComplete =
    nextContinuous + RISK_EPSILON >=
    input.tuning.maximumContinuousBurnSeconds;
  const nextPhase: NitrogenPhase = fuelEmpty
    ? "empty"
    : burstComplete
      ? "cooldown"
      : "burning";
  const nextReason: NitrogenStopReason | null = fuelEmpty
    ? "fuel-empty"
    : burstComplete
      ? "max-burst"
      : null;
  const nextState: NitrogenState = {
    ...state,
    fuel: fuelEmpty ? 0 : nextFuel,
    phase: nextPhase,
    continuousBurnSeconds:
      nextPhase === "burning" ? nextContinuous : 0,
    cooldownRemainingSeconds:
      nextPhase === "cooldown"
        ? input.tuning.reignitionCooldownSeconds
        : 0,
    lastStopReason: nextReason,
  };

  return {
    state: nextState,
    appliedBurnSeconds,
    started: appliedBurnSeconds > 0 && !previousBurning,
    stopped:
      previousBurning &&
      (appliedBurnSeconds <= 0 || nextPhase !== "burning"),
  };
};
