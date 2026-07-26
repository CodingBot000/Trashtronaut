import { describe, expect, it } from "vitest";
import {
  DEFAULT_ORBIT_HOOK_CONFIG,
  createCircularOrbitBody,
  createOrbitSimulation,
  magnitudeVector2,
  predictTrajectory,
  stepOrbitSimulation,
} from "../../src/gameplay/orbitHook";

describe("trajectory prediction", () => {
  it("returns an immutable three-second look-ahead by default", () => {
    const config = DEFAULT_ORBIT_HOOK_CONFIG;
    const initialBody = createCircularOrbitBody(
      { id: "drone", mass: 4 },
      config,
    );
    const state = createOrbitSimulation([initialBody]);
    const snapshot = structuredClone(state);
    const samples = predictTrajectory(state, initialBody.id, {}, config);
    const finalSample = samples.at(-1);

    expect(samples).toHaveLength(31);
    expect(samples[0]?.timeSeconds).toBe(0);
    expect(finalSample?.timeSeconds).toBe(3);
    expect(state).toEqual(snapshot);
    expect(
      magnitudeVector2(finalSample?.position ?? { x: 0, y: 0 }),
    ).toBeCloseTo(config.orbitRadius, 3);
  });

  it("matches a normal simulation step at the prediction endpoint", () => {
    const config = DEFAULT_ORBIT_HOOK_CONFIG;
    const body = createCircularOrbitBody({ id: "drone", mass: 4 }, config);
    const state = createOrbitSimulation([body]);
    const samples = predictTrajectory(
      state,
      body.id,
      { seconds: 3, sampleSeconds: 0.25 },
      config,
    );
    const endpoint = samples.at(-1);
    const stepped = stepOrbitSimulation(state, 3, {}, config);
    const steppedBody = stepped.bodies[0];

    if (endpoint === undefined || steppedBody === undefined) {
      throw new Error("Expected trajectory endpoint");
    }

    expect(endpoint.position.x).toBeCloseTo(steppedBody.position.x, 8);
    expect(endpoint.position.y).toBeCloseTo(steppedBody.position.y, 8);
    expect(endpoint.velocity.x).toBeCloseTo(steppedBody.velocity.x, 8);
    expect(endpoint.velocity.y).toBeCloseTo(steppedBody.velocity.y, 8);
  });
});

