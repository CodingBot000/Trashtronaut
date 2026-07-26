import {
  addVector3,
  crossVector3,
  dotVector3,
  isFiniteVector3,
  magnitudeVector3,
  normalizeVector3,
  scaleVector3,
  subtractVector3,
  type Vector3,
} from "./Vector3";

const DEGREES_TO_RADIANS = Math.PI / 180;
const VECTOR_EPSILON = 1e-9;

export type OrbitMissilePhase =
  | "waiting"
  | "warning"
  | "homing"
  | "coasting"
  | "detonating"
  | "cooldown";

export type OrbitMissileDetonationReason =
  | "impact"
  | "expired"
  | "earth";

export interface OrbitMissileTuning {
  /** Absolute gameplay time of the first launch. */
  readonly firstLaunchSeconds: number;
  /** Full warning duration before every launch. */
  readonly warningSeconds: number;
  /** Launch-to-launch cadence. Only one missile can be active at a time. */
  readonly launchIntervalSeconds: number;
  /** Linear player-velocity prediction used when the warning begins. */
  readonly warningPredictionLeadSeconds: number;
  /** Earth-centered radius of the launch point. */
  readonly launchRadius: number;
  readonly earthRadius: number;
  readonly speed: number;
  /** Duration for which the missile may turn after launch. */
  readonly guidanceSeconds: number;
  /** Short lead used by active guidance. */
  readonly guidancePredictionLeadSeconds: number;
  readonly maximumTurnRadiansPerSecond: number;
  readonly maximumFlightSeconds: number;
  readonly maximumWorldRadius: number;
  readonly collisionRadius: number;
  readonly nearMissRadius: number;
  /** Distance the missile must open after closest approach to confirm a pass. */
  readonly nearMissExitDistance: number;
  readonly detonationSeconds: number;
  /** Physical impulse vector magnitude emitted by an impact event. */
  readonly impactImpulse: number;
  readonly impactDamage: number;
  /** Internal deterministic integration bound. */
  readonly maximumStepSeconds: number;
}

/**
 * P1 prototype values for the 100 GU Earth / 145 GU reference orbit.
 *
 * At 30 GU/s and 40 degrees/s, the minimum turn radius is about 43 GU,
 * intentionally close to the 42 GU hook range. A timely grapple can therefore
 * move the player outside the missile's turn circle.
 */
export const DEFAULT_ORBIT_MISSILE_TUNING: OrbitMissileTuning =
  Object.freeze({
    firstLaunchSeconds: 11.25,
    warningSeconds: 1.25,
    launchIntervalSeconds: 14,
    warningPredictionLeadSeconds: 2,
    launchRadius: 102.5,
    earthRadius: 100,
    speed: 30,
    guidanceSeconds: 0.9,
    guidancePredictionLeadSeconds: 0.3,
    maximumTurnRadiansPerSecond: 40 * DEGREES_TO_RADIANS,
    maximumFlightSeconds: 3.2,
    maximumWorldRadius: 260,
    collisionRadius: 0.75,
    nearMissRadius: 8,
    nearMissExitDistance: 0.5,
    detonationSeconds: 0.28,
    impactImpulse: 1.2,
    impactDamage: 1,
    maximumStepSeconds: 1 / 120,
  });

export interface OrbitMissilePlayerSample {
  readonly position: Vector3;
  readonly velocity: Vector3;
  readonly collisionRadius: number;
}

export interface OrbitMissileWarning {
  readonly missileId: string;
  readonly startedAtSeconds: number;
  readonly launchAtSeconds: number;
  readonly launchPosition: Vector3;
  readonly predictedInterceptPosition: Vector3;
}

export interface ActiveOrbitMissile {
  readonly id: string;
  readonly position: Vector3;
  readonly velocity: Vector3;
  readonly ageSeconds: number;
  readonly closestApproach: number;
  readonly nearMissReported: boolean;
}

export interface OrbitMissileDetonation {
  readonly missileId: string;
  readonly position: Vector3;
  readonly reason: OrbitMissileDetonationReason;
  readonly remainingSeconds: number;
}

export interface OrbitMissileStats {
  readonly warnings: number;
  readonly launches: number;
  readonly impacts: number;
  readonly nearMisses: number;
  readonly expired: number;
  readonly despawned: number;
}

interface OrbitMissileEventBase {
  readonly missileId: string;
  readonly atSeconds: number;
}

export type OrbitMissileEvent =
  | (OrbitMissileEventBase & {
      readonly type: "warning-started";
      readonly launchAtSeconds: number;
      readonly launchPosition: Vector3;
      readonly predictedInterceptPosition: Vector3;
    })
  | (OrbitMissileEventBase & {
      readonly type: "launched";
      readonly position: Vector3;
      readonly velocity: Vector3;
    })
  | (OrbitMissileEventBase & {
      readonly type: "near-miss";
      readonly position: Vector3;
      readonly closestApproach: number;
    })
  | (OrbitMissileEventBase & {
      readonly type: "impact";
      readonly position: Vector3;
      readonly relativeSpeed: number;
      readonly impulse: Vector3;
      readonly damage: number;
    })
  | (OrbitMissileEventBase & {
      readonly type: "expired";
      readonly position: Vector3;
      readonly reason: Exclude<OrbitMissileDetonationReason, "impact">;
    })
  | (OrbitMissileEventBase & {
      readonly type: "despawned";
      readonly position: Vector3;
      readonly reason: OrbitMissileDetonationReason;
    });

export interface OrbitMissileState {
  readonly elapsedSeconds: number;
  readonly phase: OrbitMissilePhase;
  readonly nextSequence: number;
  /**
   * Scheduled launch time. If warning creation is suppressed past this time,
   * the full warning duration is restored before the delayed launch.
   */
  readonly nextLaunchAtSeconds: number;
  readonly warning: OrbitMissileWarning | null;
  readonly missile: ActiveOrbitMissile | null;
  readonly detonation: OrbitMissileDetonation | null;
  readonly stats: OrbitMissileStats;
  readonly lastEvent: OrbitMissileEvent | null;
}

export interface AdvanceOrbitMissileInput {
  readonly deltaSeconds: number;
  readonly playerStart: OrbitMissilePlayerSample;
  /** Defaults to playerStart when the player did not move during the step. */
  readonly playerEnd?: OrbitMissilePlayerSample;
  /**
   * Prevents only a new warning. An already warned or launched missile is
   * never silently cancelled.
   */
  readonly suppressNewWarnings?: boolean;
}

export interface AdvanceOrbitMissileResult {
  readonly state: OrbitMissileState;
  /** All one-shot transitions crossed during this call, in time order. */
  readonly events: readonly OrbitMissileEvent[];
}

const EMPTY_STATS: OrbitMissileStats = Object.freeze({
  warnings: 0,
  launches: 0,
  impacts: 0,
  nearMisses: 0,
  expired: 0,
  despawned: 0,
});

const requireNonNegativeFinite = (value: number, label: string): number => {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be a non-negative finite number`);
  }
  return value;
};

const requirePositiveFinite = (value: number, label: string): number => {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be a positive finite number`);
  }
  return value;
};

const validateTuning = (tuning: OrbitMissileTuning): void => {
  requireNonNegativeFinite(
    tuning.firstLaunchSeconds,
    "firstLaunchSeconds",
  );
  requirePositiveFinite(tuning.warningSeconds, "warningSeconds");
  requirePositiveFinite(
    tuning.launchIntervalSeconds,
    "launchIntervalSeconds",
  );
  requireNonNegativeFinite(
    tuning.warningPredictionLeadSeconds,
    "warningPredictionLeadSeconds",
  );
  requirePositiveFinite(tuning.launchRadius, "launchRadius");
  requirePositiveFinite(tuning.earthRadius, "earthRadius");
  requirePositiveFinite(tuning.speed, "speed");
  requireNonNegativeFinite(tuning.guidanceSeconds, "guidanceSeconds");
  requireNonNegativeFinite(
    tuning.guidancePredictionLeadSeconds,
    "guidancePredictionLeadSeconds",
  );
  requireNonNegativeFinite(
    tuning.maximumTurnRadiansPerSecond,
    "maximumTurnRadiansPerSecond",
  );
  requirePositiveFinite(
    tuning.maximumFlightSeconds,
    "maximumFlightSeconds",
  );
  requirePositiveFinite(
    tuning.maximumWorldRadius,
    "maximumWorldRadius",
  );
  requireNonNegativeFinite(tuning.collisionRadius, "collisionRadius");
  requirePositiveFinite(tuning.nearMissRadius, "nearMissRadius");
  requireNonNegativeFinite(
    tuning.nearMissExitDistance,
    "nearMissExitDistance",
  );
  requirePositiveFinite(
    tuning.detonationSeconds,
    "detonationSeconds",
  );
  requireNonNegativeFinite(tuning.impactImpulse, "impactImpulse");
  requireNonNegativeFinite(tuning.impactDamage, "impactDamage");
  requirePositiveFinite(
    tuning.maximumStepSeconds,
    "maximumStepSeconds",
  );

  if (tuning.firstLaunchSeconds < tuning.warningSeconds) {
    throw new Error(
      "firstLaunchSeconds must leave room for the full warning",
    );
  }
  if (
    tuning.launchRadius <=
    tuning.earthRadius + tuning.collisionRadius
  ) {
    throw new Error("launchRadius must place the missile above Earth");
  }
  if (tuning.maximumWorldRadius <= tuning.launchRadius) {
    throw new Error("maximumWorldRadius must exceed launchRadius");
  }
  if (tuning.guidanceSeconds > tuning.maximumFlightSeconds) {
    throw new Error("guidanceSeconds cannot exceed maximumFlightSeconds");
  }
  if (tuning.nearMissRadius <= tuning.collisionRadius) {
    throw new Error("nearMissRadius must exceed collisionRadius");
  }
}

const validatePlayerSample = (
  player: OrbitMissilePlayerSample,
  label: string,
): void => {
  if (
    !isFiniteVector3(player.position) ||
    !isFiniteVector3(player.velocity)
  ) {
    throw new Error(`${label} position and velocity must be finite`);
  }
  requireNonNegativeFinite(
    player.collisionRadius,
    `${label} collisionRadius`,
  );
};

const missileIdFor = (sequence: number): string =>
  `earth-defense-${sequence.toString().padStart(3, "0")}`;

const lerp = (start: number, end: number, amount: number): number =>
  start + (end - start) * amount;

const lerpVector = (
  start: Vector3,
  end: Vector3,
  amount: number,
): Vector3 => ({
  x: lerp(start.x, end.x, amount),
  y: lerp(start.y, end.y, amount),
  z: lerp(start.z, end.z, amount),
});

const lerpPlayer = (
  start: OrbitMissilePlayerSample,
  end: OrbitMissilePlayerSample,
  amount: number,
): OrbitMissilePlayerSample => ({
  position: lerpVector(start.position, end.position, amount),
  velocity: lerpVector(start.velocity, end.velocity, amount),
  collisionRadius: lerp(
    start.collisionRadius,
    end.collisionRadius,
    amount,
  ),
});

const incrementStats = (
  stats: OrbitMissileStats,
  key: keyof OrbitMissileStats,
): OrbitMissileStats => ({
  ...stats,
  [key]: stats[key] + 1,
});

const recordEvent = (
  state: OrbitMissileState,
  event: OrbitMissileEvent,
  events: OrbitMissileEvent[],
): OrbitMissileState => {
  events.push(event);
  return { ...state, lastEvent: event };
};

const fallbackPerpendicular = (direction: Vector3): Vector3 => {
  const preferred =
    Math.abs(direction.x) < 0.8
      ? { x: 1, y: 0, z: 0 }
      : { x: 0, y: 1, z: 0 };
  return normalizeVector3(crossVector3(direction, preferred));
};

const rotateToward = (
  currentDirection: Vector3,
  desiredDirection: Vector3,
  maximumAngle: number,
): Vector3 => {
  if (
    magnitudeVector3(desiredDirection) <= VECTOR_EPSILON ||
    maximumAngle <= 0
  ) {
    return currentDirection;
  }

  const current = normalizeVector3(currentDirection);
  const desired = normalizeVector3(desiredDirection);
  const cosine = Math.max(-1, Math.min(1, dotVector3(current, desired)));
  const angle = Math.acos(cosine);
  if (angle <= maximumAngle) return desired;

  let axis = crossVector3(current, desired);
  if (magnitudeVector3(axis) <= VECTOR_EPSILON) {
    axis = fallbackPerpendicular(current);
  } else {
    axis = normalizeVector3(axis);
  }

  const cosineStep = Math.cos(maximumAngle);
  const sineStep = Math.sin(maximumAngle);
  return normalizeVector3(
    addVector3(
      addVector3(
        scaleVector3(current, cosineStep),
        scaleVector3(crossVector3(axis, current), sineStep),
      ),
      scaleVector3(
        axis,
        dotVector3(axis, current) * (1 - cosineStep),
      ),
    ),
  );
};

interface SweptApproach {
  readonly closestDistance: number;
  readonly closestAmount: number;
  readonly relativeEnd: Vector3;
}

const sweptApproach = (
  missileStart: Vector3,
  missileEnd: Vector3,
  playerStart: Vector3,
  playerEnd: Vector3,
): SweptApproach => {
  const relativeStart = subtractVector3(missileStart, playerStart);
  const relativeEnd = subtractVector3(missileEnd, playerEnd);
  const relativeTravel = subtractVector3(relativeEnd, relativeStart);
  const travelSquared = dotVector3(relativeTravel, relativeTravel);
  const closestAmount =
    travelSquared <= VECTOR_EPSILON
      ? 0
      : Math.max(
          0,
          Math.min(
            1,
            -dotVector3(relativeStart, relativeTravel) / travelSquared,
          ),
        );
  const closestRelative = addVector3(
    relativeStart,
    scaleVector3(relativeTravel, closestAmount),
  );
  return {
    closestDistance: magnitudeVector3(closestRelative),
    closestAmount,
    relativeEnd,
  };
};

const createWarning = (
  state: OrbitMissileState,
  player: OrbitMissilePlayerSample,
  tuning: OrbitMissileTuning,
  events: OrbitMissileEvent[],
): OrbitMissileState => {
  const missileId = missileIdFor(state.nextSequence);
  const predictedIntercept = addVector3(
    player.position,
    scaleVector3(
      player.velocity,
      tuning.warningPredictionLeadSeconds,
    ),
  );
  const fallbackDirection =
    magnitudeVector3(player.position) > VECTOR_EPSILON
      ? normalizeVector3(player.position)
      : magnitudeVector3(player.velocity) > VECTOR_EPSILON
        ? normalizeVector3(player.velocity)
        : { x: 1, y: 0, z: 0 };
  const predictedInterceptPosition =
    magnitudeVector3(predictedIntercept) > VECTOR_EPSILON
      ? predictedIntercept
      : scaleVector3(
          fallbackDirection,
          Math.max(
            tuning.launchRadius + tuning.collisionRadius + 1,
            magnitudeVector3(player.position),
          ),
        );

  const launchPosition = scaleVector3(
    normalizeVector3(predictedInterceptPosition),
    tuning.launchRadius,
  );
  const launchAtSeconds = Math.max(
    state.nextLaunchAtSeconds,
    state.elapsedSeconds + tuning.warningSeconds,
  );
  const warning: OrbitMissileWarning = {
    missileId,
    startedAtSeconds: state.elapsedSeconds,
    launchAtSeconds,
    launchPosition,
    predictedInterceptPosition,
  };
  const event: OrbitMissileEvent = {
    type: "warning-started",
    missileId,
    atSeconds: state.elapsedSeconds,
    launchAtSeconds,
    launchPosition,
    predictedInterceptPosition,
  };
  return recordEvent(
    {
      ...state,
      phase: "warning",
      nextSequence: state.nextSequence + 1,
      nextLaunchAtSeconds: launchAtSeconds,
      warning,
      stats: incrementStats(state.stats, "warnings"),
    },
    event,
    events,
  );
};

const launchWarningMissile = (
  state: OrbitMissileState,
  tuning: OrbitMissileTuning,
  events: OrbitMissileEvent[],
): OrbitMissileState => {
  const warning = state.warning;
  if (warning === null) {
    throw new Error("Cannot launch without an active missile warning");
  }
  const interceptDirection = subtractVector3(
    warning.predictedInterceptPosition,
    warning.launchPosition,
  );
  const direction =
    magnitudeVector3(interceptDirection) > VECTOR_EPSILON
      ? normalizeVector3(interceptDirection)
      : normalizeVector3(warning.predictedInterceptPosition);
  const missile: ActiveOrbitMissile = {
    id: warning.missileId,
    position: warning.launchPosition,
    velocity: scaleVector3(direction, tuning.speed),
    ageSeconds: 0,
    closestApproach: Number.POSITIVE_INFINITY,
    nearMissReported: false,
  };
  const event: OrbitMissileEvent = {
    type: "launched",
    missileId: missile.id,
    atSeconds: state.elapsedSeconds,
    position: missile.position,
    velocity: missile.velocity,
  };
  return recordEvent(
    {
      ...state,
      phase: tuning.guidanceSeconds > 0 ? "homing" : "coasting",
      nextLaunchAtSeconds:
        state.elapsedSeconds + tuning.launchIntervalSeconds,
      warning: null,
      missile,
      stats: incrementStats(state.stats, "launches"),
    },
    event,
    events,
  );
};

const beginDetonation = (
  state: OrbitMissileState,
  missileId: string,
  position: Vector3,
  reason: OrbitMissileDetonationReason,
  tuning: OrbitMissileTuning,
): OrbitMissileState => ({
  ...state,
  phase: "detonating",
  missile: null,
  detonation: {
    missileId,
    position,
    reason,
    remainingSeconds: tuning.detonationSeconds,
  },
});

const stepFlight = (
  state: OrbitMissileState,
  deltaSeconds: number,
  playerStart: OrbitMissilePlayerSample,
  playerEnd: OrbitMissilePlayerSample,
  tuning: OrbitMissileTuning,
  events: OrbitMissileEvent[],
): OrbitMissileState => {
  const missile = state.missile;
  if (missile === null) {
    throw new Error("Missile flight phase requires an active missile");
  }

  let direction = normalizeVector3(missile.velocity);
  if (missile.ageSeconds < tuning.guidanceSeconds) {
    const desiredPosition = addVector3(
      playerEnd.position,
      scaleVector3(
        playerEnd.velocity,
        tuning.guidancePredictionLeadSeconds,
      ),
    );
    direction = rotateToward(
      direction,
      subtractVector3(desiredPosition, missile.position),
      tuning.maximumTurnRadiansPerSecond * deltaSeconds,
    );
  }

  const velocity = scaleVector3(direction, tuning.speed);
  const position = addVector3(
    missile.position,
    scaleVector3(velocity, deltaSeconds),
  );
  const ageSeconds = missile.ageSeconds + deltaSeconds;
  const approach = sweptApproach(
    missile.position,
    position,
    playerStart.position,
    playerEnd.position,
  );
  const closestApproach = Math.min(
    missile.closestApproach,
    approach.closestDistance,
  );
  const combinedCollisionRadius =
    tuning.collisionRadius +
    Math.max(playerStart.collisionRadius, playerEnd.collisionRadius);

  if (approach.closestDistance <= combinedCollisionRadius) {
    const impactPosition = lerpVector(
      missile.position,
      position,
      approach.closestAmount,
    );
    const playerVelocityAtImpact = lerpVector(
      playerStart.velocity,
      playerEnd.velocity,
      approach.closestAmount,
    );
    const relativeSpeed = magnitudeVector3(
      subtractVector3(velocity, playerVelocityAtImpact),
    );
    const event: OrbitMissileEvent = {
      type: "impact",
      missileId: missile.id,
      atSeconds:
        state.elapsedSeconds -
        deltaSeconds +
        deltaSeconds * approach.closestAmount,
      position: impactPosition,
      relativeSpeed,
      impulse: scaleVector3(direction, tuning.impactImpulse),
      damage: tuning.impactDamage,
    };
    return recordEvent(
      {
        ...beginDetonation(
          state,
          missile.id,
          impactPosition,
          "impact",
          tuning,
        ),
        stats: incrementStats(state.stats, "impacts"),
      },
      event,
      events,
    );
  }

  let nearMissReported = missile.nearMissReported;
  let nextState = state;
  const separationAtEnd = magnitudeVector3(approach.relativeEnd);
  const relativeVelocityAtEnd = subtractVector3(
    velocity,
    playerEnd.velocity,
  );
  const movingApart =
    dotVector3(approach.relativeEnd, relativeVelocityAtEnd) > 0;
  if (
    !nearMissReported &&
    closestApproach <= tuning.nearMissRadius &&
    separationAtEnd >=
      closestApproach + tuning.nearMissExitDistance &&
    movingApart
  ) {
    nearMissReported = true;
    const event: OrbitMissileEvent = {
      type: "near-miss",
      missileId: missile.id,
      atSeconds: state.elapsedSeconds,
      position,
      closestApproach,
    };
    nextState = recordEvent(
      {
        ...nextState,
        stats: incrementStats(nextState.stats, "nearMisses"),
      },
      event,
      events,
    );
  }

  const nextMissile: ActiveOrbitMissile = {
    ...missile,
    position,
    velocity,
    ageSeconds,
    closestApproach,
    nearMissReported,
  };
  const earthContactRadius =
    tuning.earthRadius + tuning.collisionRadius;
  const radius = magnitudeVector3(position);
  const expirationReason: Exclude<
    OrbitMissileDetonationReason,
    "impact"
  > | null =
    radius <= earthContactRadius
      ? "earth"
      : ageSeconds >= tuning.maximumFlightSeconds ||
          radius >= tuning.maximumWorldRadius
        ? "expired"
        : null;

  if (expirationReason !== null) {
    const event: OrbitMissileEvent = {
      type: "expired",
      missileId: missile.id,
      atSeconds: state.elapsedSeconds,
      position,
      reason: expirationReason,
    };
    return recordEvent(
      {
        ...beginDetonation(
          nextState,
          missile.id,
          position,
          expirationReason,
          tuning,
        ),
        stats: incrementStats(nextState.stats, "expired"),
      },
      event,
      events,
    );
  }

  return {
    ...nextState,
    phase:
      ageSeconds < tuning.guidanceSeconds ? "homing" : "coasting",
    missile: nextMissile,
  };
};

const advanceSubstep = (
  state: OrbitMissileState,
  deltaSeconds: number,
  playerStart: OrbitMissilePlayerSample,
  playerEnd: OrbitMissilePlayerSample,
  suppressNewWarnings: boolean,
  tuning: OrbitMissileTuning,
  events: OrbitMissileEvent[],
): OrbitMissileState => {
  let next: OrbitMissileState = {
    ...state,
    elapsedSeconds: state.elapsedSeconds + deltaSeconds,
  };

  if (state.phase === "waiting" || state.phase === "cooldown") {
    const warningAtSeconds =
      next.nextLaunchAtSeconds - tuning.warningSeconds;
    if (
      !suppressNewWarnings &&
      next.elapsedSeconds + VECTOR_EPSILON >= warningAtSeconds
    ) {
      next = createWarning(next, playerEnd, tuning, events);
    }
    return next;
  }

  if (state.phase === "warning") {
    if (
      next.warning !== null &&
      next.elapsedSeconds + VECTOR_EPSILON >=
        next.warning.launchAtSeconds
    ) {
      next = launchWarningMissile(next, tuning, events);
    }
    return next;
  }

  if (state.phase === "homing" || state.phase === "coasting") {
    return stepFlight(
      next,
      deltaSeconds,
      playerStart,
      playerEnd,
      tuning,
      events,
    );
  }

  if (state.phase === "detonating") {
    const detonation = state.detonation;
    if (detonation === null) {
      throw new Error("Detonation phase requires detonation state");
    }
    const remainingSeconds =
      detonation.remainingSeconds - deltaSeconds;
    if (remainingSeconds > VECTOR_EPSILON) {
      return {
        ...next,
        detonation: { ...detonation, remainingSeconds },
      };
    }

    const event: OrbitMissileEvent = {
      type: "despawned",
      missileId: detonation.missileId,
      atSeconds: next.elapsedSeconds,
      position: detonation.position,
      reason: detonation.reason,
    };
    return recordEvent(
      {
        ...next,
        phase: "cooldown",
        detonation: null,
        stats: incrementStats(next.stats, "despawned"),
      },
      event,
      events,
    );
  }

  return next;
};

export const createOrbitMissileState = (
  tuning: OrbitMissileTuning = DEFAULT_ORBIT_MISSILE_TUNING,
): OrbitMissileState => {
  validateTuning(tuning);
  return {
    elapsedSeconds: 0,
    phase: "waiting",
    nextSequence: 1,
    nextLaunchAtSeconds: tuning.firstLaunchSeconds,
    warning: null,
    missile: null,
    detonation: null,
    stats: EMPTY_STATS,
    lastEvent: null,
  };
};

/**
 * Advances the Earth-defense missile director without reading Babylon state.
 *
 * Player motion is interpolated between the two supplied samples and missile
 * collision uses a swept relative segment, so a fast projectile cannot tunnel
 * through the player between rendered frames.
 */
export const advanceOrbitMissileState = (
  state: OrbitMissileState,
  input: AdvanceOrbitMissileInput,
  tuning: OrbitMissileTuning = DEFAULT_ORBIT_MISSILE_TUNING,
): AdvanceOrbitMissileResult => {
  validateTuning(tuning);
  const deltaSeconds = requireNonNegativeFinite(
    input.deltaSeconds,
    "deltaSeconds",
  );
  validatePlayerSample(input.playerStart, "playerStart");
  const playerEnd = input.playerEnd ?? input.playerStart;
  validatePlayerSample(playerEnd, "playerEnd");

  if (deltaSeconds === 0) {
    return { state, events: [] };
  }

  const stepCount = Math.ceil(
    deltaSeconds / tuning.maximumStepSeconds,
  );
  const stepSeconds = deltaSeconds / stepCount;
  const events: OrbitMissileEvent[] = [];
  let next = state;
  for (let index = 0; index < stepCount; index += 1) {
    const startAmount = index / stepCount;
    const endAmount = (index + 1) / stepCount;
    next = advanceSubstep(
      next,
      stepSeconds,
      lerpPlayer(input.playerStart, playerEnd, startAmount),
      lerpPlayer(input.playerStart, playerEnd, endAmount),
      input.suppressNewWarnings === true,
      tuning,
      events,
    );
  }

  return { state: next, events };
};
