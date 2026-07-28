import { describe, expect, it } from "vitest";
import {
  advanceOrbitSafetyTelemetry,
  createOrbitSafetyTelemetryState,
} from "../../src/gameplay/orbitHook3d";

const sample = (atSeconds: number, radius: number) => ({
  atSeconds,
  radius,
  periapsis: radius - 10,
  apoapsis: radius + 10,
});

describe("orbit safety telemetry", () => {
  it("keeps a five second radius window and counts transitions", () => {
    let state = createOrbitSafetyTelemetryState();
    state = advanceOrbitSafetyTelemetry(state, {
      sample: sample(0, 145),
      forecast: "safe",
      insideActivityBand: true,
    });
    state = advanceOrbitSafetyTelemetry(state, {
      sample: sample(2, 135),
      forecast: "inner-risk",
      insideActivityBand: false,
      nitrogenConsumed: 5,
    });
    state = advanceOrbitSafetyTelemetry(state, {
      sample: sample(8, 150),
      forecast: "safe",
      insideActivityBand: true,
      rescueHullLost: 1,
    });
    expect(state.recentSamples).toHaveLength(1);
    expect(state.innerRiskEntries).toBe(1);
    expect(state.lastActivityReturnSeconds).toBe(6);
    expect(state.nitrogenConsumed).toBe(5);
    expect(state.rescueHullLost).toBe(1);
  });

  it("counts a cost-free automatic orbit rescue", () => {
    const state = advanceOrbitSafetyTelemetry(
      createOrbitSafetyTelemetryState(),
      {
        sample: sample(1, 145),
        forecast: "safe",
        insideActivityBand: true,
        rescueTriggered: true,
      },
    );

    expect(state.rescueCount).toBe(1);
    expect(state.rescueHullLost).toBe(0);
  });

  it("captures orbit changes three seconds after release", () => {
    let state = advanceOrbitSafetyTelemetry(
      createOrbitSafetyTelemetryState(),
      {
        sample: sample(1, 145),
        forecast: "safe",
        insideActivityBand: true,
        release: { targetId: "anchor" },
      },
    );
    state = advanceOrbitSafetyTelemetry(state, {
      sample: sample(4, 150),
      forecast: "safe",
      insideActivityBand: true,
    });
    expect(state.lastRelease?.targetId).toBe("anchor");
    expect(state.lastRelease?.deltaRadius).toBe(5);
  });
});
