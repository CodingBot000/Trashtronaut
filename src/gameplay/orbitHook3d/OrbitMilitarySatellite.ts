const MILITARY_PART_IDS = Object.freeze([
  "sensor-panel",
  "outer-armor",
  "missile-pod",
  "attitude-control",
  "central-core",
] as const);

export type MilitarySatellitePartId =
  (typeof MILITARY_PART_IDS)[number];

export interface MilitarySatellitePartDefinition {
  readonly id: MilitarySatellitePartId;
  readonly label: string;
  readonly message: string;
}

export const MILITARY_SATELLITE_PARTS: readonly MilitarySatellitePartDefinition[] =
  Object.freeze([
    Object.freeze({
      id: "sensor-panel",
      label: "센서 패널",
      message: "SENSOR REMOVED",
    }),
    Object.freeze({
      id: "outer-armor",
      label: "외부 장갑",
      message: "ARMOR REMOVED",
    }),
    Object.freeze({
      id: "missile-pod",
      label: "미사일 포드",
      message: "MISSILE POD REMOVED",
    }),
    Object.freeze({
      id: "attitude-control",
      label: "자세 제어기",
      message: "ATTITUDE CONTROL REMOVED",
    }),
    Object.freeze({
      id: "central-core",
      label: "중앙 코어",
      message: "CORE CAPTURED",
    }),
  ]);

export interface MilitarySatelliteTuning {
  readonly totalParts: number;
  /** One complete assisted orbit is required for every virtual part. */
  readonly requiredOrbitRadians: number;
  /** Prevents a tap or hook-flight completion frame from advancing a part. */
  readonly minimumSustainedLatchSeconds: number;
  readonly reattachCooldownSeconds: number;
}

export const DEFAULT_MILITARY_SATELLITE_TUNING: MilitarySatelliteTuning =
  Object.freeze({
    totalParts: MILITARY_SATELLITE_PARTS.length,
    requiredOrbitRadians: Math.PI * 2,
    minimumSustainedLatchSeconds: 0.12,
    reattachCooldownSeconds: 0.65,
  });

export interface MilitarySatelliteState {
  readonly removedParts: number;
  readonly currentPartOrbitRadians: number;
  readonly sustainedLatchSeconds: number;
  readonly reattachCooldownSeconds: number;
  readonly captured: boolean;
  readonly lastRemovedPartId: MilitarySatellitePartId | null;
}

export interface AdvanceMilitarySatelliteInput {
  readonly deltaSeconds: number;
  readonly latchedToSatellite: boolean;
  /** Forward angular travel around the satellite during this frame. */
  readonly orbitAngleDeltaRadians: number;
}

export interface MilitarySatellitePartRemovedEvent {
  readonly type: "part-removed";
  readonly part: MilitarySatellitePartDefinition;
  readonly removedParts: number;
  readonly remainingParts: number;
  readonly captured: boolean;
}

export interface AdvanceMilitarySatelliteResult {
  readonly state: MilitarySatelliteState;
  readonly event: MilitarySatellitePartRemovedEvent | null;
  /** The scene should release the active hook when a part is removed. */
  readonly shouldReleaseHook: boolean;
}

export interface MilitarySatelliteAttackModifiers {
  readonly warningSeconds: number;
  readonly warningPredictionLeadSeconds: number;
  readonly launchIntervalSeconds: number;
  readonly maximumTurnMultiplier: number;
}

const requireFiniteNonNegative = (
  value: number,
  label: string,
): number => {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be a non-negative finite number`);
  }
  return value;
};

const requireFinitePositive = (
  value: number,
  label: string,
): number => {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be a positive finite number`);
  }
  return value;
};

const validateTuning = (tuning: MilitarySatelliteTuning): void => {
  requireFinitePositive(tuning.totalParts, "totalParts");
  if (
    !Number.isInteger(tuning.totalParts) ||
    tuning.totalParts !== MILITARY_SATELLITE_PARTS.length
  ) {
    throw new Error(
      `totalParts must equal ${MILITARY_SATELLITE_PARTS.length}`,
    );
  }
  requireFinitePositive(
    tuning.requiredOrbitRadians,
    "requiredOrbitRadians",
  );
  requireFiniteNonNegative(
    tuning.minimumSustainedLatchSeconds,
    "minimumSustainedLatchSeconds",
  );
  requireFiniteNonNegative(
    tuning.reattachCooldownSeconds,
    "reattachCooldownSeconds",
  );
};

const clamp = (value: number, minimum: number, maximum: number): number =>
  Math.max(minimum, Math.min(maximum, value));

export const createMilitarySatelliteState =
  (): MilitarySatelliteState => ({
    removedParts: 0,
    currentPartOrbitRadians: 0,
    sustainedLatchSeconds: 0,
    reattachCooldownSeconds: 0,
    captured: false,
    lastRemovedPartId: null,
  });

export const militarySatelliteCurrentPart = (
  state: MilitarySatelliteState,
): MilitarySatellitePartDefinition | null =>
  state.captured
    ? null
    : (MILITARY_SATELLITE_PARTS[state.removedParts] ?? null);

export const militarySatelliteTearProgress = (
  state: MilitarySatelliteState,
  tuning: MilitarySatelliteTuning =
    DEFAULT_MILITARY_SATELLITE_TUNING,
): number =>
  state.captured
    ? 1
    : clamp(
        state.currentPartOrbitRadians /
          tuning.requiredOrbitRadians,
        0,
        1,
      );

/**
 * Advances one sequential, virtual military-satellite part.
 *
 * Progress persists when the hook is released. A complete forward orbit
 * removes one part and requests an automatic release, so the player must
 * release and press again for the next part.
 */
export const advanceMilitarySatelliteState = (
  state: MilitarySatelliteState,
  input: AdvanceMilitarySatelliteInput,
  tuning: MilitarySatelliteTuning =
    DEFAULT_MILITARY_SATELLITE_TUNING,
): AdvanceMilitarySatelliteResult => {
  validateTuning(tuning);
  const deltaSeconds = requireFiniteNonNegative(
    input.deltaSeconds,
    "deltaSeconds",
  );
  const orbitAngleDeltaRadians = requireFiniteNonNegative(
    input.orbitAngleDeltaRadians,
    "orbitAngleDeltaRadians",
  );
  const cooldownSeconds = Math.max(
    0,
    state.reattachCooldownSeconds - deltaSeconds,
  );

  if (state.captured) {
    return {
      state: {
        ...state,
        sustainedLatchSeconds: 0,
        reattachCooldownSeconds: cooldownSeconds,
      },
      event: null,
      shouldReleaseHook: false,
    };
  }

  if (
    !input.latchedToSatellite ||
    cooldownSeconds > 0
  ) {
    return {
      state: {
        ...state,
        sustainedLatchSeconds: 0,
        reattachCooldownSeconds: cooldownSeconds,
      },
      event: null,
      shouldReleaseHook: false,
    };
  }

  const sustainedLatchSeconds =
    state.sustainedLatchSeconds + deltaSeconds;
  const currentPartOrbitRadians =
    state.currentPartOrbitRadians +
    (sustainedLatchSeconds + Number.EPSILON >=
    tuning.minimumSustainedLatchSeconds
      ? orbitAngleDeltaRadians
      : 0);

  if (
    currentPartOrbitRadians + Number.EPSILON <
    tuning.requiredOrbitRadians
  ) {
    return {
      state: {
        ...state,
        currentPartOrbitRadians,
        sustainedLatchSeconds,
        reattachCooldownSeconds: cooldownSeconds,
      },
      event: null,
      shouldReleaseHook: false,
    };
  }

  const part =
    militarySatelliteCurrentPart(state) ??
    MILITARY_SATELLITE_PARTS[MILITARY_SATELLITE_PARTS.length - 1]!;
  const removedParts = Math.min(
    tuning.totalParts,
    state.removedParts + 1,
  );
  const captured = removedParts >= tuning.totalParts;
  const nextState: MilitarySatelliteState = {
    removedParts,
    currentPartOrbitRadians: 0,
    sustainedLatchSeconds: 0,
    reattachCooldownSeconds: tuning.reattachCooldownSeconds,
    captured,
    lastRemovedPartId: part.id,
  };
  return {
    state: nextState,
    event: {
      type: "part-removed",
      part,
      removedParts,
      remainingParts: tuning.totalParts - removedParts,
      captured,
    },
    shouldReleaseHook: true,
  };
};

/**
 * The first four removed parts progressively weaken the existing missile
 * director while keeping its one-projectile, orbit-change pressure role.
 */
export const militarySatelliteAttackModifiers = (
  state: MilitarySatelliteState,
): MilitarySatelliteAttackModifiers => ({
  warningSeconds: state.removedParts >= 1 ? 1.65 : 1.25,
  warningPredictionLeadSeconds: state.removedParts >= 1 ? 1.4 : 2,
  launchIntervalSeconds: state.removedParts >= 3 ? 19 : 14,
  maximumTurnMultiplier: state.removedParts >= 4 ? 0.68 : 1,
});
