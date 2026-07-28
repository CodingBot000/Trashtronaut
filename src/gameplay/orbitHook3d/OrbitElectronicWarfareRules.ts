import {
  addVector3,
  magnitudeVector3,
  scaleVector3,
  subtractVector3,
  type Vector3,
} from "./Vector3";

const EPSILON = 1e-9;

export interface OrbitElectronicWarfareTuning {
  readonly firstWarningSeconds: number;
  readonly warningSeconds: number;
  readonly activeSeconds: number;
  readonly intervalSeconds: number;
  readonly zoneRadius: number;
  readonly predictionLeadSeconds: number;
  readonly maximumStepSeconds: number;
}

export const DEFAULT_ORBIT_ELECTRONIC_WARFARE_TUNING: OrbitElectronicWarfareTuning =
  Object.freeze({
    firstWarningSeconds: 22,
    warningSeconds: 1.4,
    activeSeconds: 4.5,
    intervalSeconds: 25,
    zoneRadius: 17,
    predictionLeadSeconds: 1.25,
    maximumStepSeconds: 1 / 120,
  });

export interface OrbitElectronicWarfareState {
  readonly elapsedSeconds: number;
  readonly phase: "waiting" | "warning" | "active" | "cooldown";
  readonly nextWarningAtSeconds: number;
  readonly sequence: number;
  readonly zone: null | {
    readonly id: string;
    readonly center: Vector3;
    readonly radius: number;
    readonly activatesAtSeconds: number;
    readonly endsAtSeconds: number;
  };
  readonly inside: boolean;
  readonly stats: {
    readonly warnings: number;
    readonly activations: number;
    readonly entries: number;
    readonly completed: number;
  };
}

export type OrbitElectronicWarfareEvent =
  | {
      readonly type: "warning-started";
      readonly zoneId: string;
      readonly atSeconds: number;
      readonly center: Vector3;
      readonly activatesAtSeconds: number;
    }
  | {
      readonly type: "activated";
      readonly zoneId: string;
      readonly atSeconds: number;
    }
  | {
      readonly type: "entered";
      readonly zoneId: string;
      readonly atSeconds: number;
    }
  | {
      readonly type: "exited";
      readonly zoneId: string;
      readonly atSeconds: number;
    }
  | {
      readonly type: "ended";
      readonly zoneId: string;
      readonly atSeconds: number;
    };

export const createOrbitElectronicWarfareState = (
  tuning: OrbitElectronicWarfareTuning =
    DEFAULT_ORBIT_ELECTRONIC_WARFARE_TUNING,
): OrbitElectronicWarfareState => ({
  elapsedSeconds: 0,
  phase: "waiting",
  nextWarningAtSeconds: tuning.firstWarningSeconds,
  sequence: 1,
  zone: null,
  inside: false,
  stats: { warnings: 0, activations: 0, entries: 0, completed: 0 },
});

export const advanceOrbitElectronicWarfare = (
  state: OrbitElectronicWarfareState,
  input: {
    readonly deltaSeconds: number;
    readonly playerPosition: Vector3;
    readonly playerVelocity: Vector3;
    readonly suppressNewWarnings?: boolean;
  },
  tuning: OrbitElectronicWarfareTuning =
    DEFAULT_ORBIT_ELECTRONIC_WARFARE_TUNING,
): {
  readonly state: OrbitElectronicWarfareState;
  readonly events: readonly OrbitElectronicWarfareEvent[];
} => {
  if (!Number.isFinite(input.deltaSeconds) || input.deltaSeconds < 0) {
    throw new Error("EW deltaSeconds must be finite and non-negative");
  }
  let next = state;
  const events: OrbitElectronicWarfareEvent[] = [];
  let remaining = input.deltaSeconds;
  while (remaining > EPSILON) {
    const step = Math.min(remaining, tuning.maximumStepSeconds);
    const elapsedSeconds = next.elapsedSeconds + step;
    if (
      (next.phase === "waiting" || next.phase === "cooldown") &&
      elapsedSeconds + EPSILON >= next.nextWarningAtSeconds &&
      input.suppressNewWarnings !== true
    ) {
      const id = `ew-zone-${next.sequence}`;
      const center = addVector3(
        input.playerPosition,
        scaleVector3(
          input.playerVelocity,
          tuning.predictionLeadSeconds,
        ),
      );
      const activatesAtSeconds =
        elapsedSeconds + tuning.warningSeconds;
      next = {
        ...next,
        elapsedSeconds,
        phase: "warning",
        zone: {
          id,
          center,
          radius: tuning.zoneRadius,
          activatesAtSeconds,
          endsAtSeconds:
            activatesAtSeconds + tuning.activeSeconds,
        },
        stats: { ...next.stats, warnings: next.stats.warnings + 1 },
      };
      events.push({
        type: "warning-started",
        zoneId: id,
        atSeconds: elapsedSeconds,
        center,
        activatesAtSeconds,
      });
    } else if (
      next.phase === "warning" &&
      next.zone !== null &&
      elapsedSeconds + EPSILON >= next.zone.activatesAtSeconds
    ) {
      const zoneId = next.zone.id;
      next = {
        ...next,
        elapsedSeconds,
        phase: "active",
        stats: {
          ...next.stats,
          activations: next.stats.activations + 1,
        },
      };
      events.push({
        type: "activated",
        zoneId,
        atSeconds: elapsedSeconds,
      });
    } else if (
      next.phase === "active" &&
      next.zone !== null &&
      elapsedSeconds + EPSILON >= next.zone.endsAtSeconds
    ) {
      const zoneId = next.zone.id;
      if (next.inside) {
        events.push({ type: "exited", zoneId, atSeconds: elapsedSeconds });
      }
      events.push({ type: "ended", zoneId, atSeconds: elapsedSeconds });
      next = {
        ...next,
        elapsedSeconds,
        phase: "cooldown",
        nextWarningAtSeconds:
          elapsedSeconds + tuning.intervalSeconds,
        sequence: next.sequence + 1,
        zone: null,
        inside: false,
        stats: { ...next.stats, completed: next.stats.completed + 1 },
      };
    } else {
      next = { ...next, elapsedSeconds };
    }

    if (next.phase === "active" && next.zone !== null) {
      const inside =
        magnitudeVector3(
          subtractVector3(input.playerPosition, next.zone.center),
        ) <= next.zone.radius;
      if (inside !== next.inside) {
        events.push({
          type: inside ? "entered" : "exited",
          zoneId: next.zone.id,
          atSeconds: elapsedSeconds,
        });
        next = {
          ...next,
          inside,
          stats: inside
            ? { ...next.stats, entries: next.stats.entries + 1 }
            : next.stats,
        };
      }
    }
    remaining -= step;
  }
  return { state: next, events };
};
