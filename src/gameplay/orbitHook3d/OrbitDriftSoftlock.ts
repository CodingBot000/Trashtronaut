import {
  stepOrbitSimulation,
  type OrbitBody3D,
  type OrbitSimulationState,
} from "./OrbitHookPhysics";
import type { OrbitHookPhysicsConfig } from "./OrbitHookConfig";
import {
  distanceVector3,
  dotVector3,
  magnitudeSquaredVector3,
  scaleVector3,
  subtractVector3,
  type Vector3,
} from "./Vector3";

const EPSILON = 1e-9;

export type DriftTargetRole = "food" | "anchor";
export type TargetReachabilityKind =
  | "reachable-now"
  | "approaching"
  | "unreachable";
export type DriftRescueStage =
  | "idle"
  | "scanning"
  | "rebase-pending"
  | "rescue-offer"
  | "cooldown";
export type DriftRescueAction =
  | "start-scan"
  | "schedule-rebase"
  | "schedule-hard-rescue";

export interface DriftSoftlockTuning {
  readonly hookRange: number;
  readonly predictionSeconds: number;
  readonly predictionSampleSeconds: number;
  readonly hookFlightMaximumSeconds: number;
  readonly scanAfterSeconds: number;
  readonly rebaseAfterSeconds: number;
  readonly hardRescueAfterSeconds: number;
  readonly telegraphSeconds: number;
  readonly cooldownSeconds: number;
  readonly minimumReachableTargets: number;
}

export interface DriftReachabilityTargetInput {
  readonly id: string;
  readonly role: DriftTargetRole;
  readonly active: boolean;
  readonly communicated: boolean;
}

export interface TargetReachability {
  readonly targetId: string;
  readonly role: DriftTargetRole;
  readonly kind: TargetReachabilityKind;
  readonly currentDistance: number;
  readonly predictedClosestDistance: number;
  readonly predictedClosestTimeSeconds: number | null;
  readonly earthOccludedAtIntercept: boolean;
  readonly communicated: boolean;
  readonly actionable: boolean;
}

export interface DriftReachabilitySummary {
  readonly targets: readonly TargetReachability[];
  readonly reachableNow: number;
  readonly approachingWithinPrediction: number;
  readonly reachableFood: number;
  readonly reachableAnchor: number;
  readonly actionableTotal: number;
}

export interface DriftSoftlockState {
  readonly reachableNow: number;
  readonly approachingWithinPrediction: number;
  readonly reachableFood: number;
  readonly reachableAnchor: number;
  readonly strandedSeconds: number;
  readonly stage: DriftRescueStage;
  readonly lastRescueAtSeconds: number | null;
  readonly rebaseCount: number;
  readonly attemptsThisIncident: number;
}

export interface AdvanceDriftSoftlockInput {
  readonly deltaSeconds: number;
  readonly elapsedSeconds: number;
  readonly eligible: boolean;
  readonly grappleActive: boolean;
  readonly reachability: DriftReachabilitySummary;
  readonly tuning: DriftSoftlockTuning;
}

export interface AdvanceDriftSoftlockResult {
  readonly state: DriftSoftlockState;
  readonly action: DriftRescueAction | null;
}

export interface DriftRescueCandidate {
  readonly id: string;
  readonly role: DriftTargetRole;
  readonly active: boolean;
  readonly reserve: boolean;
  readonly visible: boolean;
  readonly occluded: boolean;
  readonly protected: boolean;
  readonly distance: number;
}

export const DEFAULT_DRIFT_SOFTLOCK_TUNING: DriftSoftlockTuning =
  Object.freeze({
    hookRange: 42,
    predictionSeconds: 3,
    predictionSampleSeconds: 0.1,
    hookFlightMaximumSeconds: 0.25,
    scanAfterSeconds: 0.1,
    rebaseAfterSeconds: 0.35,
    hardRescueAfterSeconds: 0.85,
    telegraphSeconds: 0.22,
    cooldownSeconds: 0.75,
    minimumReachableTargets: 2,
  });

const requireFiniteNonNegative = (
  value: number,
  label: string,
): void => {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be finite and non-negative`);
  }
};

const validateTuning = (tuning: DriftSoftlockTuning): void => {
  requireFiniteNonNegative(tuning.hookRange, "hookRange");
  requireFiniteNonNegative(
    tuning.predictionSeconds,
    "predictionSeconds",
  );
  requireFiniteNonNegative(
    tuning.predictionSampleSeconds,
    "predictionSampleSeconds",
  );
  requireFiniteNonNegative(
    tuning.hookFlightMaximumSeconds,
    "hookFlightMaximumSeconds",
  );
  requireFiniteNonNegative(tuning.scanAfterSeconds, "scanAfterSeconds");
  requireFiniteNonNegative(
    tuning.rebaseAfterSeconds,
    "rebaseAfterSeconds",
  );
  requireFiniteNonNegative(
    tuning.hardRescueAfterSeconds,
    "hardRescueAfterSeconds",
  );
  requireFiniteNonNegative(
    tuning.telegraphSeconds,
    "telegraphSeconds",
  );
  requireFiniteNonNegative(tuning.cooldownSeconds, "cooldownSeconds");
  if (
    tuning.predictionSampleSeconds <= 0 ||
    tuning.hookRange <= 0 ||
    tuning.predictionSeconds < tuning.predictionSampleSeconds
  ) {
    throw new Error("Drift reachability prediction tuning is invalid");
  }
  if (
    tuning.scanAfterSeconds > tuning.rebaseAfterSeconds ||
    tuning.rebaseAfterSeconds > tuning.hardRescueAfterSeconds
  ) {
    throw new Error("Drift rescue thresholds must be ordered");
  }
  if (
    !Number.isInteger(tuning.minimumReachableTargets) ||
    tuning.minimumReachableTargets < 1
  ) {
    throw new Error("minimumReachableTargets must be a positive integer");
  }
};

const bodyById = (
  state: OrbitSimulationState,
  id: string,
): OrbitBody3D | null =>
  state.bodies.find((candidate) => candidate.id === id) ?? null;

/**
 * The hook line cannot pass through Earth. Camera occlusion is intentionally
 * excluded: this is a world-space gameplay test from player to target.
 */
export const isDriftTargetEarthOccluded = (
  playerPosition: Vector3,
  targetPosition: Vector3,
  earthOcclusionRadius: number,
): boolean => {
  requireFiniteNonNegative(
    earthOcclusionRadius,
    "earthOcclusionRadius",
  );
  const segment = subtractVector3(targetPosition, playerPosition);
  const lengthSquared = magnitudeSquaredVector3(segment);
  if (lengthSquared <= EPSILON) return false;
  const closestAmount = Math.max(
    0,
    Math.min(
      1,
      -dotVector3(playerPosition, segment) / lengthSquared,
    ),
  );
  if (
    closestAmount <= EPSILON ||
    closestAmount >= 1 - EPSILON
  ) {
    return false;
  }
  const closest = {
    x: playerPosition.x + segment.x * closestAmount,
    y: playerPosition.y + segment.y * closestAmount,
    z: playerPosition.z + segment.z * closestAmount,
  };
  return (
    magnitudeSquaredVector3(closest) <
    earthOcclusionRadius * earthOcclusionRadius
  );
};

interface ReachabilitySample {
  readonly timeSeconds: number;
  readonly playerPosition: Vector3;
  readonly targetPosition: Vector3;
  readonly distance: number;
  readonly earthOccluded: boolean;
}

const sampleReachability = (
  state: OrbitSimulationState,
  playerId: string,
  targetId: string,
  timeSeconds: number,
  earthOcclusionRadius: number,
): ReachabilitySample | null => {
  const player = bodyById(state, playerId);
  const target = bodyById(state, targetId);
  if (player === null || target === null) return null;
  return {
    timeSeconds,
    playerPosition: player.position,
    targetPosition: target.position,
    distance: distanceVector3(player.position, target.position),
    earthOccluded: isDriftTargetEarthOccluded(
      player.position,
      target.position,
      earthOcclusionRadius,
    ),
  };
};

const remainsHookableThroughFlight = (
  samples: readonly ReachabilitySample[],
  startIndex: number,
  tuning: DriftSoftlockTuning,
): boolean => {
  const startSample = samples[startIndex];
  if (startSample === undefined) return false;
  const minimumEndTime =
    startSample.timeSeconds +
    tuning.hookFlightMaximumSeconds;
  const endSample = samples.find(
    (sample, index) =>
      index >= startIndex && sample.timeSeconds + EPSILON >= minimumEndTime,
  );
  return (
    endSample !== undefined &&
    endSample.distance <= tuning.hookRange &&
    !endSample.earthOccluded
  );
};

export const evaluateDriftReachability = (
  simulation: OrbitSimulationState,
  playerId: string,
  targets: readonly DriftReachabilityTargetInput[],
  earthOcclusionRadius: number,
  tuning: DriftSoftlockTuning,
  physics: OrbitHookPhysicsConfig,
): DriftReachabilitySummary => {
  validateTuning(tuning);
  requireFiniteNonNegative(
    earthOcclusionRadius,
    "earthOcclusionRadius",
  );

  const activeTargets = targets.filter(
    (target) =>
      target.active && bodyById(simulation, target.id) !== null,
  );
  const samplesByTarget = new Map<string, ReachabilitySample[]>();
  for (const target of activeTargets) {
    const sample = sampleReachability(
      simulation,
      playerId,
      target.id,
      0,
      earthOcclusionRadius,
    );
    if (sample !== null) samplesByTarget.set(target.id, [sample]);
  }

  let predicted = simulation;
  let elapsed = 0;
  while (elapsed + EPSILON < tuning.predictionSeconds) {
    const stepSeconds = Math.min(
      tuning.predictionSampleSeconds,
      tuning.predictionSeconds - elapsed,
    );
    predicted = stepOrbitSimulation(predicted, stepSeconds, {}, physics);
    elapsed = Math.min(
      tuning.predictionSeconds,
      elapsed + stepSeconds,
    );
    for (const target of activeTargets) {
      const sample = sampleReachability(
        predicted,
        playerId,
        target.id,
        elapsed,
        earthOcclusionRadius,
      );
      if (sample !== null) {
        samplesByTarget.get(target.id)?.push(sample);
      }
    }
  }

  const reachability = targets.map<TargetReachability>((target) => {
    const samples = samplesByTarget.get(target.id) ?? [];
    if (!target.active || samples.length === 0) {
      return {
        targetId: target.id,
        role: target.role,
        kind: "unreachable",
        currentDistance: Number.POSITIVE_INFINITY,
        predictedClosestDistance: Number.POSITIVE_INFINITY,
        predictedClosestTimeSeconds: null,
        earthOccludedAtIntercept: false,
        communicated: target.communicated,
        actionable: false,
      };
    }

    const firstSample = samples[0];
    if (firstSample === undefined) {
      throw new Error("Active drift target is missing its initial sample");
    }
    let closest = firstSample;
    for (const sample of samples.slice(1)) {
      if (sample.distance < closest.distance) closest = sample;
    }
    const hookableIndex = samples.findIndex(
      (sample, index) =>
        sample.distance <= tuning.hookRange &&
        !sample.earthOccluded &&
        remainsHookableThroughFlight(samples, index, tuning),
    );
    const hookable =
      hookableIndex < 0 ? null : (samples[hookableIndex] ?? null);
    const kind: TargetReachabilityKind =
      hookable === null
        ? "unreachable"
        : hookable.timeSeconds <= EPSILON
          ? "reachable-now"
          : "approaching";
    return {
      targetId: target.id,
      role: target.role,
      kind,
      currentDistance: firstSample.distance,
      predictedClosestDistance: closest.distance,
      predictedClosestTimeSeconds:
        hookable?.timeSeconds ?? closest.timeSeconds,
      earthOccludedAtIntercept: hookable?.earthOccluded ?? closest.earthOccluded,
      communicated: target.communicated,
      actionable: kind !== "unreachable" && target.communicated,
    };
  });

  const actionable = reachability.filter((target) => target.actionable);
  return {
    targets: reachability,
    reachableNow: actionable.filter(
      (target) => target.kind === "reachable-now",
    ).length,
    approachingWithinPrediction: actionable.filter(
      (target) => target.kind === "approaching",
    ).length,
    reachableFood: actionable.filter(
      (target) => target.role === "food",
    ).length,
    reachableAnchor: actionable.filter(
      (target) => target.role === "anchor",
    ).length,
    actionableTotal: actionable.length,
  };
};

export const createDriftSoftlockState = (): DriftSoftlockState => ({
  reachableNow: 0,
  approachingWithinPrediction: 0,
  reachableFood: 0,
  reachableAnchor: 0,
  strandedSeconds: 0,
  stage: "idle",
  lastRescueAtSeconds: null,
  rebaseCount: 0,
  attemptsThisIncident: 0,
});

const withReachability = (
  state: DriftSoftlockState,
  summary: DriftReachabilitySummary,
): DriftSoftlockState => ({
  ...state,
  reachableNow: summary.reachableNow,
  approachingWithinPrediction:
    summary.approachingWithinPrediction,
  reachableFood: summary.reachableFood,
  reachableAnchor: summary.reachableAnchor,
});

export const advanceDriftSoftlock = (
  state: DriftSoftlockState,
  input: AdvanceDriftSoftlockInput,
): AdvanceDriftSoftlockResult => {
  validateTuning(input.tuning);
  requireFiniteNonNegative(input.deltaSeconds, "deltaSeconds");
  requireFiniteNonNegative(input.elapsedSeconds, "elapsedSeconds");
  const current = withReachability(state, input.reachability);
  const rescueCooldownActive =
    current.lastRescueAtSeconds !== null &&
    input.elapsedSeconds - current.lastRescueAtSeconds <
      input.tuning.cooldownSeconds;
  const hasMinimumPlaySet =
    input.reachability.actionableTotal >=
      input.tuning.minimumReachableTargets &&
    input.reachability.reachableFood >=
      input.tuning.minimumReachableTargets;

  if (
    !input.eligible ||
    input.grappleActive ||
    hasMinimumPlaySet
  ) {
    return {
      state: {
        ...current,
        strandedSeconds: 0,
        stage: rescueCooldownActive ? "cooldown" : "idle",
        attemptsThisIncident: 0,
      },
      action: null,
    };
  }

  const strandedSeconds =
    current.strandedSeconds + input.deltaSeconds;
  if (
    strandedSeconds + EPSILON >= input.tuning.hardRescueAfterSeconds &&
    current.attemptsThisIncident === 1
  ) {
    return {
      state: {
        ...current,
        strandedSeconds,
        stage: "rebase-pending",
        attemptsThisIncident: 2,
      },
      action: "schedule-hard-rescue",
    };
  }
  if (
    strandedSeconds + EPSILON >= input.tuning.rebaseAfterSeconds &&
    current.attemptsThisIncident === 0
  ) {
    return {
      state: {
        ...current,
        strandedSeconds,
        stage: "rebase-pending",
        attemptsThisIncident: 1,
      },
      action: "schedule-rebase",
    };
  }
  if (
    strandedSeconds + EPSILON >= input.tuning.scanAfterSeconds
  ) {
    const rebasePending = current.attemptsThisIncident > 0;
    return {
      state: {
        ...current,
        strandedSeconds,
        stage: rebasePending ? "rebase-pending" : "scanning",
      },
      action:
        !rebasePending &&
        current.stage !== "scanning"
          ? "start-scan"
          : null,
    };
  }
  return {
    state: {
      ...current,
      strandedSeconds,
      stage: "idle",
    },
    action: null,
  };
};

export const markDriftRescueActivated = (
  state: DriftSoftlockState,
  elapsedSeconds: number,
  activatedTargetCount: number,
): DriftSoftlockState => {
  requireFiniteNonNegative(elapsedSeconds, "elapsedSeconds");
  if (
    !Number.isInteger(activatedTargetCount) ||
    activatedTargetCount < 1
  ) {
    throw new Error("activatedTargetCount must be a positive integer");
  }
  return {
    ...state,
    stage: "rescue-offer",
    lastRescueAtSeconds: elapsedSeconds,
    rebaseCount: state.rebaseCount + activatedTargetCount,
  };
};

const candidatePriority = (
  candidate: DriftRescueCandidate,
): readonly number[] => [
  candidate.reserve ? 1 : 0,
  candidate.occluded ? 0 : 1,
  candidate.visible ? 1 : 0,
  -candidate.distance,
];

const compareCandidate = (
  left: DriftRescueCandidate,
  right: DriftRescueCandidate,
): number => {
  const leftPriority = candidatePriority(left);
  const rightPriority = candidatePriority(right);
  for (let index = 0; index < leftPriority.length; index += 1) {
    const leftValue = leftPriority[index];
    const rightValue = rightPriority[index];
    if (leftValue === undefined || rightValue === undefined) continue;
    const difference = leftValue - rightValue;
    if (Math.abs(difference) > EPSILON) return difference;
  }
  return left.id.localeCompare(right.id);
};

export const selectDriftRescueCandidates = (
  candidates: readonly DriftRescueCandidate[],
  allowReserve: boolean,
  minimumTargets = 2,
): readonly DriftRescueCandidate[] => {
  if (!Number.isInteger(minimumTargets) || minimumTargets < 1) {
    throw new Error("minimumTargets must be a positive integer");
  }
  const eligible = candidates
    .filter(
      (candidate) =>
        !candidate.protected &&
        ((!candidate.reserve &&
          candidate.active &&
          (!candidate.visible || candidate.occluded)) ||
          (allowReserve && candidate.reserve && !candidate.active)),
    )
    .sort(compareCandidate);
  const selected: DriftRescueCandidate[] = [];
  for (const candidate of eligible) {
    if (
      selected.length >= minimumTargets ||
      candidate.role !== "food"
    ) {
      continue;
    }
    selected.push(candidate);
  }
  for (const candidate of eligible) {
    if (selected.length >= minimumTargets) break;
    if (!selected.some(({ id }) => id === candidate.id)) {
      selected.push(candidate);
    }
  }
  return selected.slice(0, minimumTargets);
};

export const driftRescuePlacement = (
  player: OrbitBody3D,
  role: DriftTargetRole,
  physics: OrbitHookPhysicsConfig,
  laneIndex = 0,
): OrbitBody3D => {
  if (!Number.isInteger(laneIndex) || laneIndex < 0) {
    throw new Error("laneIndex must be a non-negative integer");
  }
  const radius = Math.sqrt(magnitudeSquaredVector3(player.position));
  const radialDirection =
    radius <= EPSILON
      ? { x: 1, y: 0, z: 0 }
      : scaleVector3(player.position, 1 / radius);
  const angularMomentum = {
    x:
      player.position.y * player.velocity.z -
      player.position.z * player.velocity.y,
    y:
      player.position.z * player.velocity.x -
      player.position.x * player.velocity.z,
    z:
      player.position.x * player.velocity.y -
      player.position.y * player.velocity.x,
  };
  const angularMomentumMagnitude = Math.sqrt(
    magnitudeSquaredVector3(angularMomentum),
  );
  const orbitNormal =
    angularMomentumMagnitude <= EPSILON
      ? { x: 0, y: 1, z: 0 }
      : scaleVector3(
          angularMomentum,
          1 / angularMomentumMagnitude,
        );
  const foodLane = laneIndex % 2;
  const angleRadians =
    (role === "food"
      ? foodLane === 0
        ? 12
        : 16
      : -14) *
    (Math.PI / 180);
  const placementRadius = Math.max(
    physics.earthRadius + 8,
    radius +
      (role === "food"
        ? foodLane === 0
          ? 10
          : -10
        : -10),
  );
  return {
    id: "",
    mass: 1,
    ...createCircularPlacement(
      placementRadius,
      angleRadians,
      orbitNormal,
      radialDirection,
      physics,
    ),
  };
};

const createCircularPlacement = (
  radius: number,
  angleRadians: number,
  orbitNormal: Vector3,
  radialDirection: Vector3,
  physics: OrbitHookPhysicsConfig,
): Pick<OrbitBody3D, "position" | "velocity"> => {
  const normalLength = Math.sqrt(magnitudeSquaredVector3(orbitNormal));
  const normal =
    normalLength <= EPSILON
      ? { x: 0, y: 1, z: 0 }
      : scaleVector3(orbitNormal, 1 / normalLength);
  const radialProjection = subtractVector3(
    radialDirection,
    scaleVector3(normal, dotVector3(radialDirection, normal)),
  );
  const radialLength = Math.sqrt(
    magnitudeSquaredVector3(radialProjection),
  );
  const radial =
    radialLength <= EPSILON
      ? { x: 1, y: 0, z: 0 }
      : scaleVector3(radialProjection, 1 / radialLength);
  const tangent = {
    x: normal.y * radial.z - normal.z * radial.y,
    y: normal.z * radial.x - normal.x * radial.z,
    z: normal.x * radial.y - normal.y * radial.x,
  };
  const rotatedRadial = {
    x:
      radial.x * Math.cos(angleRadians) +
      tangent.x * Math.sin(angleRadians),
    y:
      radial.y * Math.cos(angleRadians) +
      tangent.y * Math.sin(angleRadians),
    z:
      radial.z * Math.cos(angleRadians) +
      tangent.z * Math.sin(angleRadians),
  };
  const rotatedTangent = {
    x:
      tangent.x * Math.cos(angleRadians) -
      radial.x * Math.sin(angleRadians),
    y:
      tangent.y * Math.cos(angleRadians) -
      radial.y * Math.sin(angleRadians),
    z:
      tangent.z * Math.cos(angleRadians) -
      radial.z * Math.sin(angleRadians),
  };
  const speed = Math.sqrt(physics.gravityMu / radius);
  return {
    position: scaleVector3(rotatedRadial, radius),
    velocity: scaleVector3(rotatedTangent, speed),
  };
};
