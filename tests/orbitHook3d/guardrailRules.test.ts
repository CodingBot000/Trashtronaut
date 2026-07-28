import { describe, expect, it } from "vitest";
import {
  DEFAULT_ORBIT_HOOK_CONFIG,
  advanceOrbitGuardrail,
  calculateOrbitSafety,
  createOrbitGuardrailState,
  magnitudeVector3,
  type OrbitSafetySnapshot,
  type Vector3,
} from "../../src/gameplay/orbitHook3d";
import { ORBIT_HOOK_3D_TUNING } from "../../src/gameplay/orbitHook3d/OrbitHookTuning";

const safety = (
  position: Vector3,
  velocity: Vector3,
  previousRisk: number | null = null,
): OrbitSafetySnapshot =>
  calculateOrbitSafety({
    position,
    velocity,
    gravityMu: DEFAULT_ORBIT_HOOK_CONFIG.gravityMu,
    earthCollisionRadius: 101.75,
    activityRadius: ORBIT_HOOK_3D_TUNING.orbit.activityRadius,
    innerDangerRadius:
      ORBIT_HOOK_3D_TUNING.orbit.innerDangerRadius,
    outerDangerRadius:
      ORBIT_HOOK_3D_TUNING.orbit.outerDangerRadius,
    tuning: ORBIT_HOOK_3D_TUNING.nitrogenRecovery,
    previousRisk,
  });

describe("orbit guardrail", () => {
  it("does not alter a safe circular orbit", () => {
    const position = { x: 145, y: 0, z: 0 };
    const velocity = {
      x: 0,
      y: 0,
      z: DEFAULT_ORBIT_HOOK_CONFIG.gravityMu ** 0.5 / 145 ** 0.5,
    };
    const result = advanceOrbitGuardrail(
      createOrbitGuardrailState(),
      {
        deltaSeconds: 1 / 60,
        elapsedSeconds: 1,
        position,
        velocity,
        safety: safety(position, velocity),
        gravityMu: DEFAULT_ORBIT_HOOK_CONFIG.gravityMu,
        earthCollisionRadius: 101.75,
      },
    );

    expect(result.state.phase).toBe("free");
    expect(result.correctedVelocity).toEqual(velocity);
    expect(magnitudeVector3(result.state.correctionAcceleration)).toBe(0);
  });

  it("uses weak assist acceleration for a forecast outer risk", () => {
    const position = { x: 145, y: 0, z: 0 };
    const velocity = { x: 4, y: 0, z: 12 };
    const result = advanceOrbitGuardrail(
      createOrbitGuardrailState(),
      {
        deltaSeconds: 0.1,
        elapsedSeconds: 2,
        position,
        velocity,
        safety: safety(position, velocity),
        gravityMu: DEFAULT_ORBIT_HOOK_CONFIG.gravityMu,
        earthCollisionRadius: 101.75,
      },
    );

    expect(result.state.phase).toBe("assist");
    expect(
      magnitudeVector3(result.state.correctionAcceleration),
    ).toBeLessThanOrEqual(3 + 1e-9);
    expect(result.correctedVelocity.x).toBeLessThan(velocity.x);
    expect(magnitudeVector3(result.correctedVelocity)).toBeCloseTo(
      magnitudeVector3(velocity),
      10,
    );
  });

  it("honors release grace in the nominal zone", () => {
    const position = { x: 145, y: 0, z: 0 };
    const velocity = { x: 4, y: 0, z: 12 };
    const result = advanceOrbitGuardrail(
      createOrbitGuardrailState(),
      {
        deltaSeconds: 0.1,
        elapsedSeconds: 2,
        position,
        velocity,
        safety: safety(position, velocity),
        gravityMu: DEFAULT_ORBIT_HOOK_CONFIG.gravityMu,
        earthCollisionRadius: 101.75,
        releaseGraceTriggered: true,
      },
    );

    expect(result.state.phase).toBe("free");
    expect(result.state.releaseGraceRemainingSeconds).toBeCloseTo(0.35);
    expect(result.correctedVelocity).toEqual(velocity);
  });

  it("redirects an outer escape onto the boundary without losing speed", () => {
    const position = { x: 244, y: 0, z: 0 };
    const velocity = { x: 8, y: 0, z: 8 };
    const result = advanceOrbitGuardrail(
      createOrbitGuardrailState(),
      {
        deltaSeconds: 0.1,
        elapsedSeconds: 2,
        position,
        velocity,
        safety: safety(position, velocity),
        gravityMu: DEFAULT_ORBIT_HOOK_CONFIG.gravityMu,
        earthCollisionRadius: 101.75,
      },
    );

    expect(result.state.phase).toBe("guard");
    expect(result.boundaryRedirect?.side).toBe("outer");
    expect(result.boundaryRedirect?.boundaryRadius).toBe(190);
    expect(result.boundaryRedirect?.position.x).toBeCloseTo(190, 10);
    expect(result.correctedVelocity.x).toBeCloseTo(0, 10);
    expect(result.correctedVelocity.z).toBeGreaterThan(0);
    expect(magnitudeVector3(result.correctedVelocity)).toBeCloseTo(
      magnitudeVector3(velocity),
      10,
    );
    expect(result.state.boundaryRedirectCount).toBe(1);
    expect(result.rescue).toBeNull();
  });

  it("guards the playable corridor before the old danger boundary", () => {
    const position = { x: 195, y: 0, z: 0 };
    const velocity = { x: 2, y: 0, z: 9 };
    const snapshot = safety(position, velocity);
    expect(snapshot.actualZone).toBe("nominal");

    const result = advanceOrbitGuardrail(
      createOrbitGuardrailState(),
      {
        deltaSeconds: 0.1,
        elapsedSeconds: 2,
        position,
        velocity,
        safety: snapshot,
        gravityMu: DEFAULT_ORBIT_HOOK_CONFIG.gravityMu,
        earthCollisionRadius: 101.75,
      },
    );

    expect(result.state.phase).toBe("guard");
    expect(result.boundaryRedirect?.position.x).toBeCloseTo(190, 10);
    expect(result.correctedVelocity.x).toBeCloseTo(0, 10);
    expect(magnitudeVector3(result.correctedVelocity)).toBeCloseTo(
      magnitudeVector3(velocity),
      10,
    );
  });

  it("redirects an inner fall onto the inner boundary without losing speed", () => {
    const position = { x: 115, y: 0, z: 0 };
    const velocity = { x: -6, y: 0, z: 8 };
    const result = advanceOrbitGuardrail(
      createOrbitGuardrailState(),
      {
        deltaSeconds: 0.1,
        elapsedSeconds: 2,
        position,
        velocity,
        safety: safety(position, velocity),
        gravityMu: DEFAULT_ORBIT_HOOK_CONFIG.gravityMu,
        earthCollisionRadius: 101.75,
      },
    );

    expect(result.boundaryRedirect?.side).toBe("inner");
    expect(result.boundaryRedirect?.position.x).toBeCloseTo(120, 10);
    expect(result.correctedVelocity.x).toBeCloseTo(0, 10);
    expect(result.correctedVelocity.z).toBeGreaterThan(0);
    expect(magnitudeVector3(result.correctedVelocity)).toBeCloseTo(10, 10);
  });

  it("preserves a high grapple-speed escape while turning it onto the rail", () => {
    const position = { x: 191, y: 0, z: 0 };
    const velocity = { x: 30, y: 0, z: 40 };
    const result = advanceOrbitGuardrail(
      createOrbitGuardrailState(),
      {
        deltaSeconds: 1 / 60,
        elapsedSeconds: 3,
        position,
        velocity,
        safety: safety(position, velocity),
        gravityMu: DEFAULT_ORBIT_HOOK_CONFIG.gravityMu,
        earthCollisionRadius: 101.75,
      },
    );

    expect(result.boundaryRedirect?.side).toBe("outer");
    expect(result.correctedVelocity.x).toBeCloseTo(0, 10);
    expect(result.correctedVelocity.z).toBeGreaterThan(0);
    expect(magnitudeVector3(result.correctedVelocity)).toBeCloseTo(50, 10);
    expect(result.rescue).toBeNull();
  });

  it("rescues an imminent collision onto the inner activity radius", () => {
    const position = { x: 102, y: 0, z: 0 };
    const velocity = { x: -4, y: 0, z: 2 };
    const result = advanceOrbitGuardrail(
      createOrbitGuardrailState(),
      {
        deltaSeconds: 0.1,
        elapsedSeconds: 7,
        position,
        velocity,
        safety: safety(position, velocity),
        gravityMu: DEFAULT_ORBIT_HOOK_CONFIG.gravityMu,
        earthCollisionRadius: 101.75,
      },
    );

    expect(result.state.phase).toBe("rescue");
    expect(result.state.rescueCount).toBe(1);
    expect(result.rescue?.targetRadius).toBe(125);
    expect(magnitudeVector3(result.rescue!.position)).toBeCloseTo(125, 9);
    expect(magnitudeVector3(result.rescue!.velocity)).toBeCloseTo(
      Math.sqrt(DEFAULT_ORBIT_HOOK_CONFIG.gravityMu / 125),
      9,
    );
  });

  it("keeps an ordinary outer exposure on the rail instead of rescuing", () => {
    const position = { x: 244, y: 0, z: 0 };
    const velocity = { x: 8, y: 0, z: 8 };
    const state = {
      ...createOrbitGuardrailState(),
      phase: "guard" as const,
      phaseElapsedSeconds: 0.75,
    };
    const result = advanceOrbitGuardrail(state, {
      deltaSeconds: 0.1,
      elapsedSeconds: 9,
      position,
      velocity,
      safety: safety(position, velocity),
      gravityMu: DEFAULT_ORBIT_HOOK_CONFIG.gravityMu,
      earthCollisionRadius: 101.75,
    });

    expect(result.state.phase).toBe("guard");
    expect(result.rescue).toBeNull();
    expect(result.boundaryRedirect?.side).toBe("outer");
    expect(result.boundaryRedirect?.boundaryRadius).toBe(190);
    expect(magnitudeVector3(result.correctedVelocity)).toBeCloseTo(
      magnitudeVector3(velocity),
      10,
    );
  });
});
