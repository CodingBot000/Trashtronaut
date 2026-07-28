export interface OrbitSafetyTelemetrySample {
  readonly atSeconds: number;
  readonly radius: number;
  readonly periapsis: number;
  readonly apoapsis: number;
}

export interface OrbitReleaseTrace {
  readonly releasedAtSeconds: number;
  readonly targetId: string;
  readonly baseline: OrbitSafetyTelemetrySample;
  readonly completedAtSeconds: number | null;
  readonly deltaRadius: number | null;
  readonly deltaPeriapsis: number | null;
  readonly deltaApoapsis: number | null;
}

export interface OrbitSafetyTelemetryState {
  readonly recentSamples: readonly OrbitSafetyTelemetrySample[];
  readonly recentRadiusMinimum: number;
  readonly recentRadiusMaximum: number;
  readonly innerRiskEntries: number;
  readonly outerRiskEntries: number;
  readonly unboundEntries: number;
  readonly previousForecast: string;
  readonly outsideActivitySinceSeconds: number | null;
  readonly lastActivityReturnSeconds: number | null;
  readonly nitrogenConsumed: number;
  readonly rescueCount: number;
  readonly rescueHullLost: number;
  readonly pendingRelease: OrbitReleaseTrace | null;
  readonly lastRelease: OrbitReleaseTrace | null;
}

export const createOrbitSafetyTelemetryState =
  (): OrbitSafetyTelemetryState => ({
    recentSamples: [],
    recentRadiusMinimum: 0,
    recentRadiusMaximum: 0,
    innerRiskEntries: 0,
    outerRiskEntries: 0,
    unboundEntries: 0,
    previousForecast: "safe",
    outsideActivitySinceSeconds: null,
    lastActivityReturnSeconds: null,
    nitrogenConsumed: 0,
    rescueCount: 0,
    rescueHullLost: 0,
    pendingRelease: null,
    lastRelease: null,
  });

export const advanceOrbitSafetyTelemetry = (
  state: OrbitSafetyTelemetryState,
  input: {
    readonly sample: OrbitSafetyTelemetrySample;
    readonly forecast: string;
    readonly insideActivityBand: boolean;
    readonly nitrogenConsumed?: number;
    readonly rescueHullLost?: number;
    readonly rescueTriggered?: boolean;
    readonly release?: { readonly targetId: string };
  },
): OrbitSafetyTelemetryState => {
  const at = input.sample.atSeconds;
  const samples = [...state.recentSamples, input.sample].filter(
    (sample) => at - sample.atSeconds <= 5,
  );
  let pendingRelease = state.pendingRelease;
  let lastRelease = state.lastRelease;
  if (input.release !== undefined) {
    pendingRelease = {
      releasedAtSeconds: at,
      targetId: input.release.targetId,
      baseline: input.sample,
      completedAtSeconds: null,
      deltaRadius: null,
      deltaPeriapsis: null,
      deltaApoapsis: null,
    };
  } else if (
    pendingRelease !== null &&
    at - pendingRelease.releasedAtSeconds >= 3
  ) {
    lastRelease = {
      ...pendingRelease,
      completedAtSeconds: at,
      deltaRadius: input.sample.radius - pendingRelease.baseline.radius,
      deltaPeriapsis:
        input.sample.periapsis - pendingRelease.baseline.periapsis,
      deltaApoapsis:
        input.sample.apoapsis - pendingRelease.baseline.apoapsis,
    };
    pendingRelease = null;
  }
  const outsideActivitySinceSeconds = input.insideActivityBand
    ? null
    : (state.outsideActivitySinceSeconds ?? at);
  const returned =
    input.insideActivityBand &&
    state.outsideActivitySinceSeconds !== null;
  return {
    ...state,
    recentSamples: samples,
    recentRadiusMinimum: Math.min(
      ...samples.map((sample) => sample.radius),
    ),
    recentRadiusMaximum: Math.max(
      ...samples.map((sample) => sample.radius),
    ),
    innerRiskEntries:
      state.innerRiskEntries +
      (input.forecast === "inner-risk" &&
      state.previousForecast !== "inner-risk"
        ? 1
        : 0),
    outerRiskEntries:
      state.outerRiskEntries +
      (input.forecast === "outer-risk" &&
      state.previousForecast !== "outer-risk"
        ? 1
        : 0),
    unboundEntries:
      state.unboundEntries +
      (input.forecast === "unbound" &&
      state.previousForecast !== "unbound"
        ? 1
        : 0),
    previousForecast: input.forecast,
    outsideActivitySinceSeconds,
    lastActivityReturnSeconds: returned
      ? at - state.outsideActivitySinceSeconds!
      : state.lastActivityReturnSeconds,
    nitrogenConsumed:
      state.nitrogenConsumed +
      Math.max(0, input.nitrogenConsumed ?? 0),
    rescueCount:
      state.rescueCount +
      (input.rescueTriggered || (input.rescueHullLost ?? 0) > 0
        ? 1
        : 0),
    rescueHullLost:
      state.rescueHullLost + Math.max(0, input.rescueHullLost ?? 0),
    pendingRelease,
    lastRelease,
  };
};
