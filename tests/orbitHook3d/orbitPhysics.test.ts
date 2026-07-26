import { describe, expect, it } from "vitest";
import {
  DEFAULT_ORBIT_HOOK_CONFIG,
  centralGravityAcceleration,
  circularOrbitSpeed,
  createCircularOrbitBody,
  createOrbitHookPhysicsConfig,
  createOrbitSimulation,
  dotVector3,
  magnitudeVector3,
  normalizeVector3,
  stepOrbitSimulation,
  subtractVector3,
} from "../../src/gameplay/orbitHook3d";

describe("3D game-scale central gravity", () => {
  it("derives the requested 145-unit, 90-second reference orbit", () => {
    const config = DEFAULT_ORBIT_HOOK_CONFIG;
    const expectedSpeed = (Math.PI * 2 * 145) / 90;
    const gravity = centralGravityAcceleration(
      { x: config.orbitRadius, y: 0, z: 0 },
      config,
    );

    expect(config.earthRadius).toBe(100);
    expect(config.orbitRadius).toBe(145);
    expect(config.orbitPeriodSeconds).toBe(90);
    expect(config.gravityMu).toBeCloseTo(14_858.6285, 3);
    expect(circularOrbitSpeed(config.orbitRadius, config)).toBeCloseTo(
      expectedSpeed,
      10,
    );
    expect(gravity.x).toBeCloseTo(
      -(expectedSpeed * expectedSpeed) / config.orbitRadius,
      10,
    );
    expect(gravity.y).toBeCloseTo(0, 12);
    expect(gravity.z).toBeCloseTo(0, 12);
  });

  it("keeps a circular orbit stable in an arbitrary 3D plane", () => {
    const config = DEFAULT_ORBIT_HOOK_CONFIG;
    const normal = normalizeVector3({ x: 1, y: 2, z: -3 });
    const initialBody = createCircularOrbitBody(
      {
        id: "drone",
        mass: 4,
        orbitNormal: normal,
        radialDirection: { x: 3, y: -1, z: 0.5 },
      },
      config,
    );
    let state = createOrbitSimulation([initialBody]);
    let maximumRadiusError = 0;
    let maximumPlaneError = 0;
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
        Math.abs(magnitudeVector3(body.position) - config.orbitRadius),
      );
      maximumPlaneError = Math.max(
        maximumPlaneError,
        Math.abs(dotVector3(body.position, normal)),
      );
    }

    const finalBody = state.bodies[0];
    if (finalBody === undefined) {
      throw new Error("Expected the drone body");
    }
    expect(maximumRadiusError / config.orbitRadius).toBeLessThan(0.00001);
    expect(maximumPlaneError).toBeLessThan(1e-9);
    expect(
      magnitudeVector3(subtractVector3(finalBody.position, initialBody.position)),
    ).toBeLessThan(0.05);
  });

  it("creates clockwise and counterclockwise motion around a supplied normal", () => {
    const config = createOrbitHookPhysicsConfig({
      earthRadius: 80,
      orbitRadius: 180,
      orbitPeriodSeconds: 12,
    });
    const common = {
      mass: 2,
      angleRadians: Math.PI / 2,
      orbitNormal: { x: 0, y: 0, z: 1 },
      radialDirection: { x: 1, y: 0, z: 0 },
    } as const;
    const counterclockwise = createCircularOrbitBody(
      { ...common, id: "counterclockwise" },
      config,
    );
    const clockwise = createCircularOrbitBody(
      { ...common, id: "clockwise", direction: "clockwise" },
      config,
    );

    expect(counterclockwise.position.y).toBeCloseTo(180, 10);
    expect(counterclockwise.velocity.x).toBeLessThan(0);
    expect(clockwise.position.y).toBeCloseTo(180, 10);
    expect(clockwise.velocity.x).toBeGreaterThan(0);
    expect(magnitudeVector3(clockwise.velocity)).toBeCloseTo(
      (Math.PI * 2 * 180) / 12,
      10,
    );
  });

  it("rejects a radial direction parallel to the orbit normal", () => {
    expect(() =>
      createCircularOrbitBody({
        id: "invalid",
        mass: 1,
        orbitNormal: { x: 0, y: 1, z: 0 },
        radialDirection: { x: 0, y: 10, z: 0 },
      }),
    ).toThrow(/parallel/);
  });
});
