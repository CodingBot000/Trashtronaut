import { describe, expect, it } from "vitest";
import {
  attachHook,
  computeHookForcePair,
  createOrbitHookPhysicsConfig,
  createOrbitSimulation,
  releaseHook,
  stepOrbitSimulation,
  type HookConstraint,
  type OrbitBody2D,
} from "../../src/gameplay/orbitHook";

const bodyA: OrbitBody2D = {
  id: "drone",
  mass: 2,
  position: { x: 230, y: -20 },
  velocity: { x: 0, y: 0 },
};

const bodyB: OrbitBody2D = {
  id: "cargo",
  mass: 8,
  position: { x: 230, y: 20 },
  velocity: { x: 0, y: 5 },
};

describe("two-body hook", () => {
  it("applies exactly equal and opposite damped-spring forces", () => {
    const hook: HookConstraint = {
      bodyAId: bodyA.id,
      bodyBId: bodyB.id,
      length: 20,
      minLength: 5,
      reelSpeed: 10,
      stiffness: 100,
      damping: 10,
    };
    const result = computeHookForcePair(bodyA, bodyB, hook);

    expect(result.distance).toBe(40);
    expect(result.extension).toBe(20);
    expect(result.separationSpeed).toBe(5);
    expect(result.tension).toBe(2050);
    expect(result.forceOnA.x + result.forceOnB.x).toBeCloseTo(0, 12);
    expect(result.forceOnA.y + result.forceOnB.y).toBeCloseTo(0, 12);
    expect(result.forceOnA.y).toBeGreaterThan(0);
    expect(result.forceOnB.y).toBeLessThan(0);
  });

  it("pulls both masses while conserving their hook-axis momentum", () => {
    const config = createOrbitHookPhysicsConfig({
      gravityMu: 1e-9,
      maxStepSeconds: 1 / 1000,
    });
    const stationaryB = { ...bodyB, velocity: { x: 0, y: 0 } };
    let state = createOrbitSimulation([bodyA, stationaryB]);
    state = attachHook(state, {
      bodyAId: bodyA.id,
      bodyBId: stationaryB.id,
      length: 20,
      minLength: 5,
      reelSpeed: 10,
      stiffness: 20,
      damping: 2,
    });
    state = stepOrbitSimulation(state, 0.05, {}, config);

    const drone = state.bodies.find((body) => body.id === bodyA.id);
    const cargo = state.bodies.find((body) => body.id === stationaryB.id);
    if (drone === undefined || cargo === undefined) {
      throw new Error("Expected both hook bodies");
    }

    expect(drone.velocity.y).toBeGreaterThan(0);
    expect(cargo.velocity.y).toBeLessThan(0);
    expect(
      drone.mass * drone.velocity.y + cargo.mass * cargo.velocity.y,
    ).toBeCloseTo(0, 8);
    expect(
      Math.abs(drone.velocity.y / cargo.velocity.y),
    ).toBeCloseTo(cargo.mass / drone.mass, 6);
  });

  it("reels to the configured minimum length", () => {
    const config = createOrbitHookPhysicsConfig({
      gravityMu: 1e-9,
      maxStepSeconds: 1 / 240,
    });
    let state = createOrbitSimulation([bodyA, bodyB]);
    state = attachHook(state, {
      bodyAId: bodyA.id,
      bodyBId: bodyB.id,
      length: 40,
      minLength: 30,
      reelSpeed: 10,
      stiffness: 5,
      damping: 1,
    });

    state = stepOrbitSimulation(state, 0.5, { reelIn: true }, config);
    expect(state.hook?.length).toBeCloseTo(35, 10);

    state = stepOrbitSimulation(state, 1, { reelIn: true }, config);
    expect(state.hook?.length).toBe(30);
  });

  it("releases without changing either body's position or velocity", () => {
    const config = createOrbitHookPhysicsConfig({
      gravityMu: 1e-9,
      maxStepSeconds: 1 / 1000,
    });
    let state = createOrbitSimulation([
      bodyA,
      { ...bodyB, velocity: { x: 0, y: 0 } },
    ]);
    state = attachHook(state, {
      bodyAId: bodyA.id,
      bodyBId: bodyB.id,
      length: 20,
      stiffness: 20,
      damping: 2,
    });
    state = stepOrbitSimulation(state, 0.05, {}, config);
    const beforeRelease = state.bodies;
    const released = releaseHook(state);

    expect(released.hook).toBeNull();
    expect(released.bodies).toEqual(beforeRelease);

    const droneBeforeCoast = released.bodies.find(
      (body) => body.id === bodyA.id,
    );
    const coasted = stepOrbitSimulation(released, 0.05, {}, config);
    const droneAfterCoast = coasted.bodies.find(
      (body) => body.id === bodyA.id,
    );
    if (droneBeforeCoast === undefined || droneAfterCoast === undefined) {
      throw new Error("Expected the drone body");
    }
    expect(droneAfterCoast.position.y).toBeGreaterThan(
      droneBeforeCoast.position.y,
    );
  });
});

