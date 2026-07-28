const EPSILON = 1e-9;

export interface OrbitTetherDisruptionTuning {
  readonly firstPulseSeconds: number;
  readonly warningSeconds: number;
  readonly intervalSeconds: number;
  readonly cooldownSeconds: number;
  readonly maximumStepSeconds: number;
}

export const DEFAULT_ORBIT_TETHER_DISRUPTION_TUNING: OrbitTetherDisruptionTuning =
  Object.freeze({
    firstPulseSeconds: 12,
    warningSeconds: 1,
    intervalSeconds: 17,
    cooldownSeconds: 2.5,
    maximumStepSeconds: 1 / 120,
  });

export type OrbitTetherDisruptionPhase =
  | "waiting"
  | "warning"
  | "cooldown";

export interface OrbitTetherDisruptionState {
  readonly elapsedSeconds: number;
  readonly phase: OrbitTetherDisruptionPhase;
  readonly nextPulseAtSeconds: number;
  readonly warningStartedAtSeconds: number | null;
  readonly warningEndsAtSeconds: number | null;
  readonly targetId: string | null;
  readonly sequence: number;
  readonly stats: {
    readonly warnings: number;
    readonly cuts: number;
    readonly avoided: number;
  };
}

export type OrbitTetherDisruptionEvent =
  | {
      readonly type: "warning-started";
      readonly targetId: string;
      readonly atSeconds: number;
      readonly endsAtSeconds: number;
    }
  | {
      readonly type: "cut";
      readonly targetId: string;
      readonly atSeconds: number;
    }
  | {
      readonly type: "avoided";
      readonly targetId: string;
      readonly atSeconds: number;
    };

export interface AdvanceOrbitTetherDisruptionInput {
  readonly deltaSeconds: number;
  readonly grappleTargetId: string | null;
  readonly suppressNewWarnings?: boolean;
  readonly cancelActiveWarning?: boolean;
}

export const createOrbitTetherDisruptionState = (
  tuning: OrbitTetherDisruptionTuning =
    DEFAULT_ORBIT_TETHER_DISRUPTION_TUNING,
): OrbitTetherDisruptionState => ({
  elapsedSeconds: 0,
  phase: "waiting",
  nextPulseAtSeconds: tuning.firstPulseSeconds,
  warningStartedAtSeconds: null,
  warningEndsAtSeconds: null,
  targetId: null,
  sequence: 1,
  stats: { warnings: 0, cuts: 0, avoided: 0 },
});

export const advanceOrbitTetherDisruption = (
  state: OrbitTetherDisruptionState,
  input: AdvanceOrbitTetherDisruptionInput,
  tuning: OrbitTetherDisruptionTuning =
    DEFAULT_ORBIT_TETHER_DISRUPTION_TUNING,
): {
  readonly state: OrbitTetherDisruptionState;
  readonly events: readonly OrbitTetherDisruptionEvent[];
} => {
  if (!Number.isFinite(input.deltaSeconds) || input.deltaSeconds < 0) {
    throw new Error(
      "tether disruption deltaSeconds must be finite and non-negative",
    );
  }
  let next = state;
  const events: OrbitTetherDisruptionEvent[] = [];
  let remaining = input.deltaSeconds;
  while (remaining > EPSILON) {
    const step = Math.min(remaining, tuning.maximumStepSeconds);
    const elapsedSeconds = next.elapsedSeconds + step;
    if (next.phase === "warning" && next.targetId !== null) {
      const released =
        input.grappleTargetId !== next.targetId ||
        input.cancelActiveWarning === true;
      if (released) {
        events.push({
          type: "avoided",
          targetId: next.targetId,
          atSeconds: elapsedSeconds,
        });
        next = {
          ...next,
          elapsedSeconds,
          phase: "cooldown",
          nextPulseAtSeconds:
            elapsedSeconds + tuning.intervalSeconds,
          warningStartedAtSeconds: null,
          warningEndsAtSeconds: null,
          targetId: null,
          stats: {
            ...next.stats,
            avoided: next.stats.avoided + 1,
          },
        };
      } else if (
        next.warningEndsAtSeconds !== null &&
        elapsedSeconds + EPSILON >= next.warningEndsAtSeconds
      ) {
        events.push({
          type: "cut",
          targetId: next.targetId,
          atSeconds: elapsedSeconds,
        });
        next = {
          ...next,
          elapsedSeconds,
          phase: "cooldown",
          nextPulseAtSeconds:
            elapsedSeconds +
            tuning.intervalSeconds +
            tuning.cooldownSeconds,
          warningStartedAtSeconds: null,
          warningEndsAtSeconds: null,
          targetId: null,
          sequence: next.sequence + 1,
          stats: { ...next.stats, cuts: next.stats.cuts + 1 },
        };
      } else {
        next = { ...next, elapsedSeconds };
      }
    } else if (
      elapsedSeconds + EPSILON >= next.nextPulseAtSeconds &&
      input.grappleTargetId !== null &&
      input.suppressNewWarnings !== true
    ) {
      const endsAtSeconds = elapsedSeconds + tuning.warningSeconds;
      events.push({
        type: "warning-started",
        targetId: input.grappleTargetId,
        atSeconds: elapsedSeconds,
        endsAtSeconds,
      });
      next = {
        ...next,
        elapsedSeconds,
        phase: "warning",
        warningStartedAtSeconds: elapsedSeconds,
        warningEndsAtSeconds: endsAtSeconds,
        targetId: input.grappleTargetId,
        stats: { ...next.stats, warnings: next.stats.warnings + 1 },
      };
    } else {
      next = {
        ...next,
        elapsedSeconds,
        phase:
          next.phase === "cooldown" &&
          elapsedSeconds + EPSILON >= next.nextPulseAtSeconds
            ? "waiting"
            : next.phase,
      };
    }
    remaining -= step;
  }
  return { state: next, events };
};
