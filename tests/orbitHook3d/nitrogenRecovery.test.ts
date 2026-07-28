import { describe, expect, it } from "vitest";
import {
  advanceDangerExposure,
  advanceNitrogenState,
  calculateOrbitSafety,
  createNitrogenState,
  createOrbitHookPhysicsConfig,
  createOrbitSimulation,
  dotVector3,
  evaluateNitrogenBurnAtState,
  magnitudeVector3,
  nitrogenAccelerationForVelocity,
  nitrogenDeltaVRemaining,
  normalizeVector3,
  stepOrbitSimulation,
  type NitrogenBurnEligibility,
  type OrbitBody3D,
  type OrbitSafetySnapshot,
} from "../../src/gameplay/orbitHook3d";
import { ORBIT_HOOK_3D_TUNING } from "../../src/gameplay/orbitHook3d/OrbitHookTuning";

const TUNING = ORBIT_HOOK_3D_TUNING;
const RECOVERY = TUNING.nitrogenRecovery;
const PHYSICS = createOrbitHookPhysicsConfig({
  earthRadius: TUNING.orbit.earthRadius,
  orbitRadius: TUNING.orbit.referenceRadius,
  orbitPeriodSeconds: TUNING.orbit.referencePeriodSeconds,
  maxStepSeconds: 1 / 120,
});
const COLLISION_RADIUS =
  PHYSICS.earthRadius +
  TUNING.objectScales.playerDrone.collisionRadius;

const safetyFor = (
  body: OrbitBody3D,
  previousRisk: number | null = null,
): OrbitSafetySnapshot =>
  calculateOrbitSafety({
    position: body.position,
    velocity: body.velocity,
    gravityMu: PHYSICS.gravityMu,
    earthCollisionRadius: COLLISION_RADIUS,
    activityRadius: TUNING.orbit.activityRadius,
    innerDangerRadius: TUNING.orbit.innerDangerRadius,
    outerDangerRadius: TUNING.orbit.outerDangerRadius,
    tuning: RECOVERY,
    previousRisk,
  });

const allowedEligibility: NitrogenBurnEligibility = {
  allowed: true,
  stopReason: null,
  riskBefore: 10,
  riskAfterProbe: 9,
};

const simulateRecovery = (
  radius: number,
  tangentialSpeed: number,
): {
  readonly burnSeconds: number;
  readonly fuelUsed: number;
  readonly safety: OrbitSafetySnapshot;
} => {
  let simulation = createOrbitSimulation([
    {
      id: "player",
      mass: 1,
      position: { x: radius, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: tangentialSpeed },
    },
  ]);
  let burnSeconds = 0;
  let snapshot = safetyFor(simulation.bodies[0] as OrbitBody3D);

  while (snapshot.forecast !== "safe" && burnSeconds < 3.34) {
    const player = simulation.bodies[0] as OrbitBody3D;
    const eligibility = evaluateNitrogenBurnAtState(
      player.position,
      player.velocity,
      snapshot,
      PHYSICS.gravityMu,
      RECOVERY,
    );
    if (!eligibility.allowed) {
      throw new Error(
        JSON.stringify({
          burnSeconds,
          forecast: snapshot.forecast,
          risk: snapshot.risk,
          periapsis: snapshot.metrics.periapsis,
          apoapsis: snapshot.metrics.apoapsis,
          eligibility,
        }),
      );
    }
    const deltaSeconds = 1 / 120;
    simulation = stepOrbitSimulation(
      simulation,
      deltaSeconds,
      {
        velocityOpposingAcceleration: {
          bodyId: "player",
          accelerationMagnitude: RECOVERY.acceleration,
          lowSpeedCutoff: RECOVERY.lowSpeedCutoff,
        },
      },
      PHYSICS,
    );
    burnSeconds += deltaSeconds;
    snapshot = safetyFor(simulation.bodies[0] as OrbitBody3D);
  }

  return {
    burnSeconds,
    fuelUsed: burnSeconds * RECOVERY.burnRatePerSecond,
    safety: snapshot,
  };
};

describe("orbit departure and recovery state", () => {
  it("separates forecast risk from actual danger exposure", () => {
    const unbound = safetyFor({
      id: "player",
      mass: 1,
      position: { x: 157.329, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 14.966 },
    });

    expect(unbound.forecast).toBe("unbound");
    expect(unbound.actualZone).toBe("nominal");
    expect(unbound.recoveryPhase).toBe("none");
    expect(unbound.radius).toBeCloseTo(157.329, 6);
  });

  it("commits outer and inner returns only when the boundary is reachable without collision", () => {
    const outer = safetyFor({
      id: "outer",
      mass: 1,
      position: { x: 245, y: 0, z: 0 },
      velocity: { x: -3, y: 0, z: 7 },
    });
    const inner = safetyFor({
      id: "inner",
      mass: 1,
      position: { x: 105, y: 0, z: 0 },
      velocity: { x: 2.4, y: 0, z: 11.5 },
    });

    expect(outer.actualZone).toBe("outer-exposed");
    expect(outer.recoveryPhase).toBe("committed");
    expect(outer.predictedBoundaryCrossingSeconds).toBeLessThan(8);
    expect(inner.actualZone).toBe("inner-exposed");
    expect(inner.recoveryPhase).toBe("committed");
    expect(inner.predictedBoundaryCrossingSeconds).toBeLessThan(3);
  });

  it("freezes committed recovery, decays in the activity band, and halves only the first 40 seconds", () => {
    const committed = advanceDangerExposure({
      currentExposureSeconds: 2,
      deltaSeconds: 1,
      elapsedBeforeStepSeconds: 50,
      actualZone: "outer-exposed",
      recoveryPhase: "committed",
      radius: 250,
      activityRadius: TUNING.orbit.activityRadius,
      tuning: RECOVERY,
    });
    const recovered = advanceDangerExposure({
      currentExposureSeconds: 2,
      deltaSeconds: 0.75,
      elapsedBeforeStepSeconds: 50,
      actualZone: "nominal",
      recoveryPhase: "none",
      radius: 145,
      activityRadius: TUNING.orbit.activityRadius,
      tuning: RECOVERY,
    });
    const crossingFortySeconds = advanceDangerExposure({
      currentExposureSeconds: 0,
      deltaSeconds: 1,
      elapsedBeforeStepSeconds: 39.5,
      actualZone: "outer-exposed",
      recoveryPhase: "none",
      radius: 250,
      activityRadius: TUNING.orbit.activityRadius,
      tuning: RECOVERY,
    });

    expect(committed.exposureSeconds).toBe(2);
    expect(committed.change).toBe("freeze");
    expect(recovered.exposureSeconds).toBe(0.5);
    expect(recovered.change).toBe("recover");
    expect(crossingFortySeconds.exposureSeconds).toBeCloseTo(0.75, 10);
  });
});

describe("limited nitrogen retro-burn", () => {
  it("allows manual burn on safe, inner-risk, outer-risk, and unbound orbits", () => {
    const cases = [
      {
        position: { x: 145, y: 0, z: 0 },
        velocity: { x: 0, y: 0, z: -10.123 },
        expectedForecast: "safe",
      },
      {
        position: { x: 145, y: 0, z: 0 },
        velocity: { x: 0, y: 0, z: -7 },
        expectedForecast: "inner-risk",
      },
      {
        position: { x: 145, y: 0, z: 0 },
        velocity: { x: 0, y: 0, z: -11.5 },
        expectedForecast: "outer-risk",
      },
      {
        position: { x: 145, y: 0, z: 0 },
        velocity: { x: 0, y: 0, z: -15 },
        expectedForecast: "unbound",
      },
    ] as const;

    for (const testCase of cases) {
      const body: OrbitBody3D = {
        id: "player",
        mass: 1,
        position: testCase.position,
        velocity: testCase.velocity,
      };
      const snapshot = safetyFor(body);
      const eligibility = evaluateNitrogenBurnAtState(
        body.position,
        body.velocity,
        snapshot,
        PHYSICS.gravityMu,
        RECOVERY,
      );

      expect(snapshot.forecast).toBe(testCase.expectedForecast);
      expect(eligibility.allowed).toBe(true);
      expect(eligibility.stopReason).toBeNull();
    }
  });

  it("always accelerates opposite velocity and never falls below the low-speed cutoff", () => {
    const velocity = { x: 3, y: -4, z: 12 };
    const acceleration = nitrogenAccelerationForVelocity(
      velocity,
      RECOVERY.acceleration,
      RECOVERY.lowSpeedCutoff,
    );

    expect(
      dotVector3(
        normalizeVector3(acceleration),
        normalizeVector3(velocity),
      ),
    ).toBeLessThanOrEqual(-0.999999);

    const slowed = stepOrbitSimulation(
      createOrbitSimulation([
        {
          id: "player",
          mass: 1,
          position: { x: 145, y: 0, z: 0 },
          velocity: { x: 0, y: 0, z: 2.1 },
        },
      ]),
      1,
      {
        velocityOpposingAcceleration: {
          bodyId: "player",
          accelerationMagnitude: 100,
          lowSpeedCutoff: RECOVERY.lowSpeedCutoff,
        },
      },
      PHYSICS,
    );
    expect(
      magnitudeVector3((slowed.bodies[0] as OrbitBody3D).velocity),
    ).toBeGreaterThanOrEqual(RECOVERY.lowSpeedCutoff - 1e-9);
  });

  it("applies the same retrograde delta-v after collection increases mass", () => {
    const deltaSpeedForMass = (mass: number): number => {
      const body: OrbitBody3D = {
        id: "player",
        mass,
        position: { x: 145, y: 0, z: 0 },
        velocity: { x: 0, y: 0, z: 16 },
      };
      const coast = stepOrbitSimulation(
        createOrbitSimulation([body]),
        0.25,
        {},
        PHYSICS,
      );
      const burned = stepOrbitSimulation(
        createOrbitSimulation([body]),
        0.25,
        {
          velocityOpposingAcceleration: {
            bodyId: "player",
            accelerationMagnitude: RECOVERY.acceleration,
            lowSpeedCutoff: RECOVERY.lowSpeedCutoff,
          },
        },
        PHYSICS,
      );
      return (
        magnitudeVector3((coast.bodies[0] as OrbitBody3D).velocity) -
        magnitudeVector3((burned.bodies[0] as OrbitBody3D).velocity)
      );
    };

    const lightDelta = deltaSpeedForMass(1);
    const heavyDelta = deltaSpeedForMass(8);
    expect(lightDelta).toBeGreaterThan(1.45);
    expect(Math.abs(lightDelta - heavyDelta) / lightDelta).toBeLessThan(
      0.01,
    );
  });

  it("consumes finite fuel, enforces the burst limit, and exposes remaining delta-v", () => {
    let state = createNitrogenState(RECOVERY);
    const first = advanceNitrogenState(state, {
      deltaSeconds: 2,
      inputHeld: true,
      eligibility: allowedEligibility,
      tuning: RECOVERY,
    });
    state = first.state;
    const second = advanceNitrogenState(state, {
      deltaSeconds: 1,
      inputHeld: true,
      eligibility: allowedEligibility,
      tuning: RECOVERY,
    });

    expect(first.started).toBe(true);
    expect(first.appliedBurnSeconds).toBe(2);
    expect(second.appliedBurnSeconds).toBe(0.5);
    expect(second.state.phase).toBe("cooldown");
    expect(second.state.fuel).toBeCloseTo(25, 10);
    expect(nitrogenDeltaVRemaining(second.state, RECOVERY)).toBeCloseTo(
      15,
      10,
    );
  });

  it("automatically recharges five percent per second while input is released", () => {
    const burned = advanceNitrogenState(
      createNitrogenState(RECOVERY),
      {
        deltaSeconds: 1,
        inputHeld: true,
        eligibility: allowedEligibility,
        tuning: RECOVERY,
      },
    );
    const recharged = advanceNitrogenState(burned.state, {
      deltaSeconds: 2,
      inputHeld: false,
      eligibility: allowedEligibility,
      tuning: RECOVERY,
    });

    expect(burned.state.fuel).toBeCloseTo(70, 10);
    expect(recharged.state.fuel).toBeCloseTo(80, 10);
    expect(recharged.state.phase).toBe("idle");
  });

  it("caps automatic recharge at maximum and revives an empty tank", () => {
    const capped = advanceNitrogenState(
      createNitrogenState(RECOVERY, 99),
      {
        deltaSeconds: 1,
        inputHeld: false,
        eligibility: allowedEligibility,
        tuning: RECOVERY,
      },
    );
    const revived = advanceNitrogenState(
      createNitrogenState(RECOVERY, 0),
      {
        deltaSeconds: 1,
        inputHeld: false,
        eligibility: allowedEligibility,
        tuning: RECOVERY,
      },
    );

    expect(capped.state.fuel).toBe(100);
    expect(revived.state.fuel).toBeCloseTo(5, 10);
    expect(revived.state.phase).toBe("idle");
    expect(revived.state.lastStopReason).toBeNull();
  });

  it("does not auto-recharge while the retro-burn input is held", () => {
    const first = advanceNitrogenState(
      createNitrogenState(RECOVERY),
      {
        deltaSeconds: 2.5,
        inputHeld: true,
        eligibility: allowedEligibility,
        tuning: RECOVERY,
      },
    );
    const heldThroughCooldown = advanceNitrogenState(first.state, {
      deltaSeconds: 0.1,
      inputHeld: true,
      eligibility: allowedEligibility,
      tuning: RECOVERY,
    });

    expect(first.state.fuel).toBeCloseTo(25, 10);
    expect(heldThroughCooldown.state.fuel).toBeCloseTo(25, 10);
  });

  it("pauses automatic recharge while electronic warfare is active", () => {
    const result = advanceNitrogenState(
      createNitrogenState(RECOVERY, 50),
      {
        deltaSeconds: 2,
        inputHeld: false,
        autoRechargeEnabled: false,
        eligibility: allowedEligibility,
        tuning: RECOVERY,
      },
    );
    expect(result.state.fuel).toBe(50);
    expect(result.state.phase).toBe("idle");
  });

  it("recovers the measured general-food departure within the easy budget", () => {
    const result = simulateRecovery(157.329, 14.966);

    expect(result.safety.forecast).toBe("safe");
    expect(result.burnSeconds).toBeLessThanOrEqual(0.9);
    expect(result.fuelUsed).toBeLessThanOrEqual(27);
  });

  it("recovers the measured heavy-anchor departure with one full tank", () => {
    const result = simulateRecovery(140.77, 24.779);

    expect(result.safety.forecast).toBe("safe");
    expect(result.burnSeconds).toBeLessThanOrEqual(2.4);
    expect(result.fuelUsed).toBeLessThanOrEqual(70);
  });
});
