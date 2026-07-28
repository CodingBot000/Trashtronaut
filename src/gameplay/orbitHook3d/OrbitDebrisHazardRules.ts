import {
  addVector3,
  crossVector3,
  magnitudeVector3,
  normalizeVector3,
  scaleVector3,
  subtractVector3,
  type Vector3,
} from "./Vector3";

const EPSILON = 1e-9;

export type OrbitDebrisPhase =
  | "waiting"
  | "warning"
  | "active"
  | "cooldown";
export type OrbitDebrisKind = "light" | "panel" | "cluster";

export interface OrbitDebrisTuning {
  readonly firstWarningSeconds: number;
  readonly warningSeconds: number;
  readonly intervalSeconds: number;
  readonly predictionLeadSeconds: number;
  readonly flightToInterceptSeconds: number;
  readonly speed: number;
  readonly maximumFlightSeconds: number;
  readonly collisionRadius: number;
  readonly evadeRadius: number;
  readonly maximumStepSeconds: number;
  readonly impactDamage: number;
  readonly impactImpulse: number;
}

export const DEFAULT_ORBIT_DEBRIS_TUNING: OrbitDebrisTuning =
  Object.freeze({
    firstWarningSeconds: 5,
    warningSeconds: 1.5,
    intervalSeconds: 18,
    predictionLeadSeconds: 2,
    flightToInterceptSeconds: 0.5,
    speed: 40,
    maximumFlightSeconds: 1.8,
    collisionRadius: 1.2,
    evadeRadius: 8,
    maximumStepSeconds: 1 / 120,
    impactDamage: 1,
    impactImpulse: 0.8,
  });

export interface OrbitDebrisPlayerSample {
  readonly position: Vector3;
  readonly velocity: Vector3;
  readonly collisionRadius: number;
}

export interface OrbitDebrisWarning {
  readonly debrisId: string;
  readonly kind: OrbitDebrisKind;
  readonly startedAtSeconds: number;
  readonly launchAtSeconds: number;
  readonly pathStart: Vector3;
  readonly interceptPosition: Vector3;
  readonly pathEnd: Vector3;
}

export interface ActiveOrbitDebris {
  readonly id: string;
  readonly kind: OrbitDebrisKind;
  readonly position: Vector3;
  readonly velocity: Vector3;
  readonly ageSeconds: number;
  readonly closestApproach: number;
}

export type OrbitDebrisEvent =
  | {
      readonly type: "warning-started";
      readonly debrisId: string;
      readonly kind: OrbitDebrisKind;
      readonly atSeconds: number;
      readonly launchAtSeconds: number;
      readonly pathStart: Vector3;
      readonly interceptPosition: Vector3;
      readonly pathEnd: Vector3;
    }
  | {
      readonly type: "launched";
      readonly debrisId: string;
      readonly kind: OrbitDebrisKind;
      readonly atSeconds: number;
      readonly position: Vector3;
      readonly velocity: Vector3;
    }
  | {
      readonly type: "evaded";
      readonly debrisId: string;
      readonly kind: OrbitDebrisKind;
      readonly atSeconds: number;
      readonly closestApproach: number;
    }
  | {
      readonly type: "impact";
      readonly debrisId: string;
      readonly kind: OrbitDebrisKind;
      readonly atSeconds: number;
      readonly position: Vector3;
      readonly relativeSpeed: number;
      readonly impulse: Vector3;
      readonly damage: number;
    }
  | {
      readonly type: "expired";
      readonly debrisId: string;
      readonly kind: OrbitDebrisKind;
      readonly atSeconds: number;
      readonly position: Vector3;
      readonly closestApproach: number;
    };

export interface OrbitDebrisStats {
  readonly warnings: number;
  readonly launches: number;
  readonly impacts: number;
  readonly evaded: number;
  readonly expired: number;
}

export interface OrbitDebrisState {
  readonly elapsedSeconds: number;
  readonly phase: OrbitDebrisPhase;
  readonly nextSequence: number;
  readonly nextWarningAtSeconds: number;
  readonly warning: OrbitDebrisWarning | null;
  readonly debris: ActiveOrbitDebris | null;
  readonly stats: OrbitDebrisStats;
  readonly lastEvent: OrbitDebrisEvent | null;
}

export interface AdvanceOrbitDebrisInput {
  readonly deltaSeconds: number;
  readonly playerStart: OrbitDebrisPlayerSample;
  readonly playerEnd?: OrbitDebrisPlayerSample;
  readonly suppressNewWarnings?: boolean;
  readonly variant?: OrbitDebrisKind;
}

export interface AdvanceOrbitDebrisResult {
  readonly state: OrbitDebrisState;
  readonly events: readonly OrbitDebrisEvent[];
}

const EMPTY_STATS: OrbitDebrisStats = Object.freeze({
  warnings: 0,
  launches: 0,
  impacts: 0,
  evaded: 0,
  expired: 0,
});

const debrisProfile = (
  kind: OrbitDebrisKind,
  tuning: OrbitDebrisTuning,
) => {
  if (kind === "panel") {
    return {
      speed: tuning.speed * 0.72,
      collisionRadius: tuning.collisionRadius * 1.9,
      maximumFlightSeconds: tuning.maximumFlightSeconds * 1.2,
      impactImpulse: tuning.impactImpulse * 1.25,
    };
  }
  if (kind === "cluster") {
    return {
      speed: tuning.speed * 0.88,
      collisionRadius: tuning.collisionRadius * 2.5,
      maximumFlightSeconds: tuning.maximumFlightSeconds * 1.1,
      impactImpulse: tuning.impactImpulse * 1.15,
    };
  }
  return {
    speed: tuning.speed,
    collisionRadius: tuning.collisionRadius,
    maximumFlightSeconds: tuning.maximumFlightSeconds,
    impactImpulse: tuning.impactImpulse,
  };
};

const pathDirectionFor = (
  intercept: Vector3,
  playerVelocity: Vector3,
  sequence: number,
): Vector3 => {
  const radial = normalizeVector3(intercept);
  let path = crossVector3(radial, playerVelocity);
  if (magnitudeVector3(path) <= EPSILON) {
    const reference =
      Math.abs(radial.y) < 0.9
        ? { x: 0, y: 1, z: 0 }
        : { x: 1, y: 0, z: 0 };
    path = crossVector3(radial, reference);
  }
  const direction = normalizeVector3(path);
  return sequence % 2 === 0
    ? direction
    : scaleVector3(direction, -1);
};

const closestRelativeApproach = (
  debrisStart: Vector3,
  debrisEnd: Vector3,
  playerStart: Vector3,
  playerEnd: Vector3,
): { distance: number; amount: number; position: Vector3 } => {
  const relativeStart = subtractVector3(debrisStart, playerStart);
  const relativeEnd = subtractVector3(debrisEnd, playerEnd);
  const relativeDelta = subtractVector3(
    relativeEnd,
    relativeStart,
  );
  const lengthSquared =
    relativeDelta.x ** 2 +
    relativeDelta.y ** 2 +
    relativeDelta.z ** 2;
  const amount =
    lengthSquared <= EPSILON
      ? 0
      : Math.max(
          0,
          Math.min(
            1,
            -(
              relativeStart.x * relativeDelta.x +
              relativeStart.y * relativeDelta.y +
              relativeStart.z * relativeDelta.z
            ) / lengthSquared,
          ),
        );
  const relative = addVector3(
    relativeStart,
    scaleVector3(relativeDelta, amount),
  );
  return {
    distance: magnitudeVector3(relative),
    amount,
    position: addVector3(
      debrisStart,
      scaleVector3(
        subtractVector3(debrisEnd, debrisStart),
        amount,
      ),
    ),
  };
};

export const createOrbitDebrisState = (
  tuning: OrbitDebrisTuning = DEFAULT_ORBIT_DEBRIS_TUNING,
): OrbitDebrisState => ({
  elapsedSeconds: 0,
  phase: "waiting",
  nextSequence: 1,
  nextWarningAtSeconds: tuning.firstWarningSeconds,
  warning: null,
  debris: null,
  stats: EMPTY_STATS,
  lastEvent: null,
});

export const advanceOrbitDebrisState = (
  state: OrbitDebrisState,
  input: AdvanceOrbitDebrisInput,
  tuning: OrbitDebrisTuning = DEFAULT_ORBIT_DEBRIS_TUNING,
): AdvanceOrbitDebrisResult => {
  if (!Number.isFinite(input.deltaSeconds) || input.deltaSeconds < 0) {
    throw new Error("debris deltaSeconds must be finite and non-negative");
  }
  let next = state;
  const events: OrbitDebrisEvent[] = [];
  let remaining = input.deltaSeconds;
  const playerEnd = input.playerEnd ?? input.playerStart;

  while (remaining > EPSILON) {
    const step = Math.min(remaining, tuning.maximumStepSeconds);
    const beforeElapsed = next.elapsedSeconds;
    const afterElapsed = beforeElapsed + step;
    const totalDelta = Math.max(input.deltaSeconds, EPSILON);
    const startAmount =
      (input.deltaSeconds - remaining) / totalDelta;
    const endAmount =
      (input.deltaSeconds - remaining + step) / totalDelta;
    const playerAt = (amount: number): OrbitDebrisPlayerSample => ({
      position: addVector3(
        input.playerStart.position,
        scaleVector3(
          subtractVector3(
            playerEnd.position,
            input.playerStart.position,
          ),
          amount,
        ),
      ),
      velocity: addVector3(
        input.playerStart.velocity,
        scaleVector3(
          subtractVector3(
            playerEnd.velocity,
            input.playerStart.velocity,
          ),
          amount,
        ),
      ),
      collisionRadius:
        input.playerStart.collisionRadius +
        (playerEnd.collisionRadius -
          input.playerStart.collisionRadius) *
          amount,
    });

    if (
      next.phase === "waiting" &&
      afterElapsed + EPSILON >= next.nextWarningAtSeconds &&
      !input.suppressNewWarnings
    ) {
      const sample = playerAt(endAmount);
      const kind = input.variant ?? "light";
      const profile = debrisProfile(kind, tuning);
      let interceptPosition = addVector3(
        sample.position,
        scaleVector3(
          sample.velocity,
          tuning.predictionLeadSeconds,
        ),
      );
      if (magnitudeVector3(interceptPosition) < 105) {
        interceptPosition = { ...sample.position };
      }
      const pathDirection = pathDirectionFor(
        interceptPosition,
        sample.velocity,
        next.nextSequence,
      );
      const startDistance =
        profile.speed * tuning.flightToInterceptSeconds;
      const pathStart = addVector3(
        interceptPosition,
        scaleVector3(pathDirection, -startDistance),
      );
      const pathEnd = addVector3(
        interceptPosition,
        scaleVector3(pathDirection, startDistance),
      );
      const event: OrbitDebrisEvent = {
        type: "warning-started",
        debrisId: `orbital-debris-${String(next.nextSequence).padStart(3, "0")}`,
        kind,
        atSeconds: afterElapsed,
        launchAtSeconds: afterElapsed + tuning.warningSeconds,
        pathStart,
        interceptPosition,
        pathEnd,
      };
      events.push(event);
      next = {
        ...next,
        elapsedSeconds: afterElapsed,
        phase: "warning",
        warning: {
          debrisId: event.debrisId,
          kind,
          startedAtSeconds: event.atSeconds,
          launchAtSeconds: event.launchAtSeconds,
          pathStart,
          interceptPosition,
          pathEnd,
        },
        stats: {
          ...next.stats,
          warnings: next.stats.warnings + 1,
        },
        lastEvent: event,
      };
      remaining -= step;
      continue;
    }

    if (
      next.phase === "warning" &&
      next.warning !== null &&
      afterElapsed + EPSILON >= next.warning.launchAtSeconds
    ) {
      const direction = normalizeVector3(
        subtractVector3(
          next.warning.pathEnd,
          next.warning.pathStart,
        ),
      );
      const profile = debrisProfile(next.warning.kind, tuning);
      const event: OrbitDebrisEvent = {
        type: "launched",
        debrisId: next.warning.debrisId,
        kind: next.warning.kind,
        atSeconds: afterElapsed,
        position: next.warning.pathStart,
        velocity: scaleVector3(direction, profile.speed),
      };
      events.push(event);
      next = {
        ...next,
        elapsedSeconds: afterElapsed,
        phase: "active",
        warning: null,
        debris: {
          id: event.debrisId,
          kind: event.kind,
          position: event.position,
          velocity: event.velocity,
          ageSeconds: 0,
          closestApproach: Number.POSITIVE_INFINITY,
        },
        stats: {
          ...next.stats,
          launches: next.stats.launches + 1,
        },
        lastEvent: event,
      };
      remaining -= step;
      continue;
    }

    if (next.phase === "active" && next.debris !== null) {
      const profile = debrisProfile(next.debris.kind, tuning);
      const playerStepStart = playerAt(startAmount);
      const playerStepEnd = playerAt(endAmount);
      const debrisStart = next.debris.position;
      const debrisEnd = addVector3(
        debrisStart,
        scaleVector3(next.debris.velocity, step),
      );
      const approach = closestRelativeApproach(
        debrisStart,
        debrisEnd,
        playerStepStart.position,
        playerStepEnd.position,
      );
      const closestApproach = Math.min(
        next.debris.closestApproach,
        approach.distance,
      );
      const collisionDistance =
        profile.collisionRadius +
        Math.max(
          playerStepStart.collisionRadius,
          playerStepEnd.collisionRadius,
        );
      const ageSeconds = next.debris.ageSeconds + step;
      if (approach.distance <= collisionDistance) {
        const relativeVelocity = subtractVector3(
          next.debris.velocity,
          playerStepEnd.velocity,
        );
        const impactDirection =
          magnitudeVector3(relativeVelocity) > EPSILON
            ? normalizeVector3(relativeVelocity)
            : normalizeVector3(next.debris.velocity);
        const event: OrbitDebrisEvent = {
          type: "impact",
          debrisId: next.debris.id,
          kind: next.debris.kind,
          atSeconds: afterElapsed,
          position: approach.position,
          relativeSpeed: magnitudeVector3(relativeVelocity),
          impulse: scaleVector3(
            impactDirection,
            profile.impactImpulse,
          ),
          damage: tuning.impactDamage,
        };
        events.push(event);
        next = {
          ...next,
          elapsedSeconds: afterElapsed,
          phase: "cooldown",
          nextSequence: next.nextSequence + 1,
          nextWarningAtSeconds:
            afterElapsed + tuning.intervalSeconds,
          debris: null,
          stats: {
            ...next.stats,
            impacts: next.stats.impacts + 1,
          },
          lastEvent: event,
        };
      } else if (ageSeconds >= profile.maximumFlightSeconds) {
        const event: OrbitDebrisEvent = {
          type: "evaded",
          debrisId: next.debris.id,
          kind: next.debris.kind,
          atSeconds: afterElapsed,
          closestApproach,
        };
        events.push(event);
        next = {
          ...next,
          elapsedSeconds: afterElapsed,
          phase: "cooldown",
          nextSequence: next.nextSequence + 1,
          nextWarningAtSeconds:
            afterElapsed + tuning.intervalSeconds,
          debris: null,
          stats: {
            ...next.stats,
            evaded: next.stats.evaded + 1,
          },
          lastEvent: event,
        };
      } else {
        next = {
          ...next,
          elapsedSeconds: afterElapsed,
          debris: {
            ...next.debris,
            position: debrisEnd,
            ageSeconds,
            closestApproach,
          },
        };
      }
      remaining -= step;
      continue;
    }

    next = {
      ...next,
      elapsedSeconds: afterElapsed,
      phase:
        next.phase === "cooldown" &&
        afterElapsed + EPSILON >= next.nextWarningAtSeconds
          ? "waiting"
          : next.phase,
    };
    remaining -= step;
  }

  return { state: next, events };
};
