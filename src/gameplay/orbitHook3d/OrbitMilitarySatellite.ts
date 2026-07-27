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
  /** Tension at or below this value never contributes to dismantling. */
  readonly minimumTension: number;
  /** Prevents a one-frame tension spike from removing a part. */
  readonly minimumSustainedTensionSeconds: number;
  /** Caps progress from extreme physics spikes. */
  readonly maximumEffectiveTension: number;
  /** Excess-tension impulse required before the armor modifier. */
  readonly requiredExcessImpulse: number;
  /** Applied after the second virtual part, outer armor, is removed. */
  readonly armorRemovedRequirementMultiplier: number;
  readonly reattachCooldownSeconds: number;
}

export const DEFAULT_MILITARY_SATELLITE_TUNING: MilitarySatelliteTuning =
  Object.freeze({
    totalParts: MILITARY_SATELLITE_PARTS.length,
    minimumTension: 4,
    minimumSustainedTensionSeconds: 0.2,
    maximumEffectiveTension: 14,
    requiredExcessImpulse: 2.2,
    armorRemovedRequirementMultiplier: 0.75,
    reattachCooldownSeconds: 0.9,
  });

export interface MilitarySatelliteState {
  readonly removedParts: number;
  readonly currentPartExcessImpulse: number;
  readonly sustainedTensionSeconds: number;
  readonly reattachCooldownSeconds: number;
  readonly captured: boolean;
  readonly lastRemovedPartId: MilitarySatellitePartId | null;
}

export interface AdvanceMilitarySatelliteInput {
  readonly deltaSeconds: number;
  readonly latchedToSatellite: boolean;
  readonly tension: number;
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
  requireFiniteNonNegative(tuning.minimumTension, "minimumTension");
  requireFiniteNonNegative(
    tuning.minimumSustainedTensionSeconds,
    "minimumSustainedTensionSeconds",
  );
  requireFinitePositive(
    tuning.maximumEffectiveTension,
    "maximumEffectiveTension",
  );
  if (tuning.maximumEffectiveTension <= tuning.minimumTension) {
    throw new Error(
      "maximumEffectiveTension must exceed minimumTension",
    );
  }
  requireFinitePositive(
    tuning.requiredExcessImpulse,
    "requiredExcessImpulse",
  );
  requireFinitePositive(
    tuning.armorRemovedRequirementMultiplier,
    "armorRemovedRequirementMultiplier",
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
    currentPartExcessImpulse: 0,
    sustainedTensionSeconds: 0,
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

export const militarySatelliteRequiredExcessImpulse = (
  state: MilitarySatelliteState,
  tuning: MilitarySatelliteTuning =
    DEFAULT_MILITARY_SATELLITE_TUNING,
): number => {
  validateTuning(tuning);
  return (
    tuning.requiredExcessImpulse *
    (state.removedParts >= 2
      ? tuning.armorRemovedRequirementMultiplier
      : 1)
  );
};

export const militarySatelliteTearProgress = (
  state: MilitarySatelliteState,
  tuning: MilitarySatelliteTuning =
    DEFAULT_MILITARY_SATELLITE_TUNING,
): number =>
  state.captured
    ? 1
    : clamp(
        state.currentPartExcessImpulse /
          militarySatelliteRequiredExcessImpulse(state, tuning),
        0,
        1,
      );

/**
 * Advances one sequential, virtual military-satellite part.
 *
 * Progress persists when the hook is released. Low or slack tension only
 * resets the continuous high-tension timer. A single call can remove at most
 * one part, even when a large deterministic time step is supplied.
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
  const tension = requireFiniteNonNegative(input.tension, "tension");
  const cooldownSeconds = Math.max(
    0,
    state.reattachCooldownSeconds - deltaSeconds,
  );

  if (state.captured) {
    return {
      state: {
        ...state,
        sustainedTensionSeconds: 0,
        reattachCooldownSeconds: cooldownSeconds,
      },
      event: null,
      shouldReleaseHook: false,
    };
  }

  if (
    !input.latchedToSatellite ||
    cooldownSeconds > 0 ||
    tension <= tuning.minimumTension
  ) {
    return {
      state: {
        ...state,
        sustainedTensionSeconds: 0,
        reattachCooldownSeconds: cooldownSeconds,
      },
      event: null,
      shouldReleaseHook: false,
    };
  }

  const previousSustained = state.sustainedTensionSeconds;
  const sustainedTensionSeconds = previousSustained + deltaSeconds;
  const eligibleSeconds =
    Math.max(
      0,
      sustainedTensionSeconds -
        tuning.minimumSustainedTensionSeconds,
    ) -
    Math.max(
      0,
      previousSustained - tuning.minimumSustainedTensionSeconds,
    );
  const effectiveTension = Math.min(
    tension,
    tuning.maximumEffectiveTension,
  );
  const currentPartExcessImpulse =
    state.currentPartExcessImpulse +
    Math.max(0, effectiveTension - tuning.minimumTension) *
      eligibleSeconds;
  const requiredImpulse = militarySatelliteRequiredExcessImpulse(
    state,
    tuning,
  );

  if (currentPartExcessImpulse < requiredImpulse) {
    return {
      state: {
        ...state,
        currentPartExcessImpulse,
        sustainedTensionSeconds,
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
    currentPartExcessImpulse: 0,
    sustainedTensionSeconds: 0,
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
