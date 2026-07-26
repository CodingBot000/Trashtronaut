import { describe, expect, it } from "vitest";
import {
  DEFAULT_ORBIT_HOOK_CONFIG,
  centralGravityAcceleration,
  circularOrbitSpeed,
  createCircularOrbitBody,
  createOrbitHookPhysicsConfig,
  createOrbitSimulation,
  magnitudeVector2,
  stepOrbitSimulation,
} from "../../src/gameplay/orbitHook";

describe("game-scale central gravity", () => {
  it("derives the requested 230-unit, 20-second reference orbit", () => {
    const config = DEFAULT_ORBIT_HOOK_CONFIG;
    const expectedSpeed = (Math.PI * 2 * 230) / 20;
    const gravity = centralGravityAcceleration(
      { x: config.orbitRadius, y: 0 },
      config,
    );

    expect(config.earthRadius).toBe(100);
    expect(config.orbitRadius).toBe(230);
    expect(config.orbitPeriodSeconds).toBe(20);
    expect(circularOrbitSpeed(config.orbitRadius, config)).toBeCloseTo(
      expectedSpeed,
      10,
    );
    expect(gravity.x).toBeCloseTo(
      -(expectedSpeed * expectedSpeed) / config.orbitRadius,
      10,
    );
    expect(gravity.y).toBeCloseTo(0, 12);
  });

  it("keeps a circular orbit stable for ten revolutions", () => {
    const config = DEFAULT_ORBIT_HOOK_CONFIG;
    const initialBody = createCircularOrbitBody(
      { id: "drone", mass: 4 },
      config,
    );
    let state = createOrbitSimulation([initialBody]);
    let maximumRadiusError = 0;
    const frameSeconds = 1 / 30;
    const frameCount = Math.round(
      (config.orbitPeriodSeconds * 10) / frameSeconds,
    );

    for (let frame = 0; frame < frameCount; frame += 1) {
      state = stepOrbitSimulation(state, frameSeconds, {}, config);
      const body = state.bodies[0];
      if (body === undefined) {
        throw new Error("Expected the drone body");
      }
      maximumRadiusError = Math.max(
        maximumRadiusError,
        Math.abs(magnitudeVector2(body.position) - config.orbitRadius),
      );
    }

    const finalBody = state.bodies[0];
    if (finalBody === undefined) {
      throw new Error("Expected the drone body");
    }
    expect(maximumRadiusError / config.orbitRadius).toBeLessThan(0.00001);
    expect(
      Math.hypot(
        finalBody.position.x - initialBody.position.x,
        finalBody.position.y - initialBody.position.y,
      ),
    ).toBeLessThan(0.05);
  });

  it("allows the game-scale orbit to be retuned from parameters", () => {
    const config = createOrbitHookPhysicsConfig({
      earthRadius: 80,
      orbitRadius: 180,
      orbitPeriodSeconds: 12,
      maxStepSeconds: 1 / 240,
    });
    const body = createCircularOrbitBody(
      {
        id: "clockwise",
        mass: 2,
        angleRadians: Math.PI / 2,
        direction: "clockwise",
      },
      config,
    );

    expect(magnitudeVector2(body.position)).toBeCloseTo(180, 12);
    expect(magnitudeVector2(body.velocity)).toBeCloseTo(
      (Math.PI * 2 * 180) / 12,
      10,
    );
    expect(body.velocity.x).toBeGreaterThan(0);
    expect(body.velocity.y).toBeCloseTo(0, 10);
  });
});
