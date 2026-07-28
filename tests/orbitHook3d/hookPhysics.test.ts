import { describe, expect, it } from "vitest";
import {
  attachHook,
  computeHookForcePair,
  createOrbitHookPhysicsConfig,
  createOrbitSimulation,
  magnitudeVector3,
  releaseHook,
  stepOrbitSimulation,
  subtractVector3,
  type HookConstraint,
  type OrbitBody3D,
} from "../../src/gameplay/orbitHook3d";
import { ORBIT_HOOK_3D_TUNING } from "../../src/gameplay/orbitHook3d/OrbitHookTuning";

const bodyA: OrbitBody3D = {
  id: "drone",
  mass: 2,
  position: { x: 230, y: -12, z: -16 },
  velocity: { x: 0, y: 0, z: 0 },
};

const bodyB: OrbitBody3D = {
  id: "cargo",
  mass: 8,
  position: { x: 230, y: 12, z: 16 },
  velocity: { x: 0, y: 3, z: 4 },
};

describe("3D two-body hook", () => {
  it("scales hook acceleration for boundary guard tension limiting", () => {
    const config = createOrbitHookPhysicsConfig({
      earthRadius: 100,
      orbitRadius: 145,
      orbitPeriodSeconds: 60,
      maxStepSeconds: 1 / 240,
    });
    const hooked = attachHook(
      createOrbitSimulation([bodyA, bodyB]),
      {
        bodyAId: bodyA.id,
        bodyBId: bodyB.id,
        length: 20,
        minLength: 5,
        reelSpeed: 0,
        stiffness: 20,
        damping: 2,
      },
    );
    const withoutHook = stepOrbitSimulation(
      hooked,
      0.01,
      { hookForceMultiplier: 0 },
      config,
    );
    const half = stepOrbitSimulation(
      hooked,
      0.01,
      { hookForceMultiplier: 0.5 },
      config,
    );
    const full = stepOrbitSimulation(
      hooked,
      0.01,
      { hookForceMultiplier: 1 },
      config,
    );
    const velocity = (state: typeof hooked) =>
      state.bodies.find((body) => body.id === bodyA.id)!.velocity;
    const halfDelta = magnitudeVector3(
      subtractVector3(velocity(half), velocity(withoutHook)),
    );
    const fullDelta = magnitudeVector3(
      subtractVector3(velocity(full), velocity(withoutHook)),
    );
    expect(halfDelta / fullDelta).toBeCloseTo(0.5, 2);
  });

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
    expect(result.forceOnA.z + result.forceOnB.z).toBeCloseTo(0, 12);
    expect(result.forceOnA.y).toBeGreaterThan(0);
    expect(result.forceOnA.z).toBeGreaterThan(0);
  });

  it("adds momentum-balanced food capture force only across the rope", () => {
    const player: OrbitBody3D = {
      id: "capture-player",
      mass: 2,
      position: { x: 0, y: 0, z: 0 },
      velocity: { x: 1, y: -2, z: 1 },
    };
    const food: OrbitBody3D = {
      id: "capture-food",
      mass: 3,
      position: { x: 10, y: 0, z: 0 },
      velocity: { x: 3, y: 2, z: -5 },
    };
    const result = computeHookForcePair(player, food, {
      bodyAId: player.id,
      bodyBId: food.id,
      length: 9,
      minLength: 5,
      reelSpeed: 0,
      stiffness: 10,
      damping: 0,
      tangentialCapture: {
        timeConstantSeconds: 0.4,
        range: 8,
      },
    });

    // Relative velocity is (2, 4, -6): x remains the rope-axis component,
    // while the y/z component receives an equal-and-opposite capture force.
    expect(result.separationSpeed).toBe(2);
    expect(result.tangentialSpeed).toBeCloseTo(Math.sqrt(52), 12);
    expect(result.captureBlend).toBeCloseTo(0.5, 12);
    expect(result.tension).toBe(10);
    expect(result.captureForceMagnitude).toBeCloseTo(
      Math.hypot(6, 9),
      12,
    );
    expect(result.forceOnA.x).toBeCloseTo(10, 12);
    expect(result.forceOnA.y).toBeCloseTo(6, 12);
    expect(result.forceOnA.z).toBeCloseTo(-9, 12);
    expect(result.forceOnB.x).toBeCloseTo(-10, 12);
    expect(result.forceOnB.y).toBeCloseTo(-6, 12);
    expect(result.forceOnB.z).toBeCloseTo(9, 12);
    expect(result.forceOnA.x + result.forceOnB.x).toBe(0);
    expect(result.forceOnA.y + result.forceOnB.y).toBe(0);
    expect(result.forceOnA.z + result.forceOnB.z).toBe(0);
  });

  it("leaves anchor swing physics unchanged when capture is not enabled", () => {
    const player: OrbitBody3D = {
      id: "anchor-player",
      mass: 2,
      position: { x: 0, y: 0, z: 0 },
      velocity: { x: 1, y: -2, z: 1 },
    };
    const anchor: OrbitBody3D = {
      id: "anchor",
      mass: 6,
      position: { x: 10, y: 0, z: 0 },
      velocity: { x: 3, y: 2, z: -5 },
    };
    const result = computeHookForcePair(player, anchor, {
      bodyAId: player.id,
      bodyBId: anchor.id,
      length: 9,
      minLength: 5,
      reelSpeed: 0,
      stiffness: 10,
      damping: 0,
    });

    expect(result.tangentialSpeed).toBeCloseTo(Math.sqrt(52), 12);
    expect(result.captureBlend).toBe(0);
    expect(result.captureForceMagnitude).toBe(0);
    expect(result.forceOnA.x).toBe(10);
    expect(result.forceOnA.y).toBe(0);
    expect(result.forceOnA.z).toBe(0);
    expect(result.forceOnB.x).toBe(-10);
    expect(result.forceOnB.y).toBeCloseTo(0, 12);
    expect(result.forceOnB.z).toBeCloseTo(0, 12);
  });

  it("ramps food capture smoothly over the configured final rope range", () => {
    const player: OrbitBody3D = {
      id: "range-player",
      mass: 1,
      position: { x: 0, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
    };
    const food: OrbitBody3D = {
      id: "range-food",
      mass: 1,
      position: { x: 14, y: 0, z: 0 },
      velocity: { x: 0, y: 8, z: 0 },
    };
    const forceAtLength = (length: number) =>
      computeHookForcePair(player, food, {
        bodyAId: player.id,
        bodyBId: food.id,
        length,
        minLength: 5,
        reelSpeed: 0,
        stiffness: 1,
        damping: 0,
        tangentialCapture: {
          timeConstantSeconds: 0.4,
          range: 8,
        },
      });

    const outside = forceAtLength(13);
    const halfway = forceAtLength(9);
    const fullyReeled = forceAtLength(5);

    expect(outside.captureBlend).toBe(0);
    expect(outside.captureForceMagnitude).toBe(0);
    expect(halfway.captureBlend).toBeCloseTo(0.5, 12);
    expect(halfway.captureForceMagnitude).toBeGreaterThan(0);
    expect(fullyReeled.captureBlend).toBe(1);
    expect(fullyReeled.captureForceMagnitude).toBeCloseTo(
      halfway.captureForceMagnitude * 2,
      12,
    );
  });

  it("pulls both masses with inverse-mass acceleration in all three axes", () => {
    const config = createOrbitHookPhysicsConfig({
      gravityMu: 1e-9,
      maxStepSeconds: 1 / 1000,
    });
    const stationaryB = { ...bodyB, velocity: { x: 0, y: 0, z: 0 } };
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
    expect(drone.velocity.z).toBeGreaterThan(0);
    expect(cargo.velocity.y).toBeLessThan(0);
    expect(cargo.velocity.z).toBeLessThan(0);
    expect(
      drone.mass * drone.velocity.y + cargo.mass * cargo.velocity.y,
    ).toBeCloseTo(0, 8);
    expect(
      drone.mass * drone.velocity.z + cargo.mass * cargo.velocity.z,
    ).toBeCloseTo(0, 8);
    expect(
      Math.abs(drone.velocity.y / cargo.velocity.y),
    ).toBeCloseTo(cargo.mass / drone.mass, 6);
    expect(
      Math.abs(drone.velocity.z / cargo.velocity.z),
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

  it.each([
    { targetMass: 0.25, minimumPlayerSpeed: 1.8 },
    { targetMass: 1, minimumPlayerSpeed: 3.3 },
    { targetMass: 6, minimumPlayerSpeed: 4 },
  ])(
    "produces a fast, momentum-balanced pull against a $targetMass× target",
    ({ targetMass, minimumPlayerSpeed }) => {
      const config = createOrbitHookPhysicsConfig({
        gravityMu: 1e-9,
        maxStepSeconds: 1 / 240,
      });
      const player: OrbitBody3D = {
        id: "rhythm-player",
        mass: 1,
        position: { x: 230, y: 0, z: 0 },
        velocity: { x: 0, y: 0, z: 0 },
      };
      const target: OrbitBody3D = {
        id: "rhythm-target",
        mass: targetMass,
        position: { x: 230, y: 20, z: 0 },
        velocity: { x: 0, y: 0, z: 0 },
      };
      const hookTuning = ORBIT_HOOK_3D_TUNING.hook;
      let state = createOrbitSimulation([player, target]);
      state = attachHook(state, {
        bodyAId: player.id,
        bodyBId: target.id,
        length: 20,
        minLength: 5,
        reelSpeed: hookTuning.reelSpeed,
        stiffness: hookTuning.stiffness,
        damping: hookTuning.damping,
      });

      state = stepOrbitSimulation(state, 0.5, { reelIn: true }, config);
      const pulledPlayer = state.bodies.find((body) => body.id === player.id);
      const pulledTarget = state.bodies.find((body) => body.id === target.id);
      if (pulledPlayer === undefined || pulledTarget === undefined) {
        throw new Error("Expected both rhythm-test bodies");
      }

      expect(state.hook?.length).toBeCloseTo(
        Math.max(5, 20 - hookTuning.reelSpeed * 0.5),
        8,
      );
      expect(magnitudeVector3(pulledPlayer.velocity)).toBeGreaterThan(
        minimumPlayerSpeed,
      );
      expect(pulledPlayer.velocity.y).toBeGreaterThan(0);
      expect(pulledTarget.velocity.y).toBeLessThan(0);
      expect(
        pulledPlayer.mass * pulledPlayer.velocity.y +
          pulledTarget.mass * pulledTarget.velocity.y,
      ).toBeCloseTo(0, 8);
    },
  );

  it("captures a sideways-moving food body while the legacy anchor keeps swinging", () => {
    const config = createOrbitHookPhysicsConfig({
      gravityMu: 1e-30,
      maxStepSeconds: 1 / 240,
    });
    const player: OrbitBody3D = {
      id: "capture-run-player",
      mass: 2,
      position: { x: 230, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
    };
    const target: OrbitBody3D = {
      id: "capture-run-target",
      mass: 0.25,
      position: { x: 240, y: 0, z: 0 },
      velocity: { x: 0, y: 12, z: -4 },
    };
    const initialMomentum = {
      x:
        player.mass * player.velocity.x +
        target.mass * target.velocity.x,
      y:
        player.mass * player.velocity.y +
        target.mass * target.velocity.y,
      z:
        player.mass * player.velocity.z +
        target.mass * target.velocity.z,
    };
    const run = (capture: boolean) => {
      let state = attachHook(
        createOrbitSimulation([player, target]),
        {
          bodyAId: player.id,
          bodyBId: target.id,
          length: 10,
          minLength: 5,
          reelSpeed: 12,
          stiffness: 4,
          damping: 1.2,
          ...(capture
            ? {
                tangentialCapture: {
                  timeConstantSeconds: 0.4,
                  range: 8,
                },
              }
            : {}),
        },
      );
      for (let step = 0; step < 480; step += 1) {
        state = stepOrbitSimulation(
          state,
          1 / 240,
          { reelIn: true },
          config,
        );
      }
      const nextPlayer = state.bodies.find(
        (candidate) => candidate.id === player.id,
      );
      const nextTarget = state.bodies.find(
        (candidate) => candidate.id === target.id,
      );
      if (nextPlayer === undefined || nextTarget === undefined) {
        throw new Error("Expected both capture-run bodies");
      }
      return {
        state,
        player: nextPlayer,
        target: nextTarget,
        distance: magnitudeVector3(
          subtractVector3(nextTarget.position, nextPlayer.position),
        ),
        relativeSpeed: magnitudeVector3(
          subtractVector3(nextTarget.velocity, nextPlayer.velocity),
        ),
      };
    };

    const anchorRun = run(false);
    const foodRun = run(true);

    expect(foodRun.state.hook?.length).toBe(5);
    expect(foodRun.distance).toBeLessThan(anchorRun.distance);
    expect(foodRun.relativeSpeed).toBeLessThan(anchorRun.relativeSpeed);
    expect(foodRun.distance).toBeLessThan(6);
    expect(anchorRun.distance).toBeGreaterThan(foodRun.distance + 1.5);

    const foodMomentum = {
      x:
        foodRun.player.mass * foodRun.player.velocity.x +
        foodRun.target.mass * foodRun.target.velocity.x,
      y:
        foodRun.player.mass * foodRun.player.velocity.y +
        foodRun.target.mass * foodRun.target.velocity.y,
      z:
        foodRun.player.mass * foodRun.player.velocity.z +
        foodRun.target.mass * foodRun.target.velocity.z,
    };
    expect(foodMomentum.x).toBeCloseTo(initialMomentum.x, 10);
    expect(foodMomentum.y).toBeCloseTo(initialMomentum.y, 10);
    expect(foodMomentum.z).toBeCloseTo(initialMomentum.z, 10);
  });

  it("releases without changing either body's position or velocity", () => {
    const config = createOrbitHookPhysicsConfig({
      gravityMu: 1e-9,
      maxStepSeconds: 1 / 1000,
    });
    let state = createOrbitSimulation([
      bodyA,
      { ...bodyB, velocity: { x: 0, y: 0, z: 0 } },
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
  });
});
