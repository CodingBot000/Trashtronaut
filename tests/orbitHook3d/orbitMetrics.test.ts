import { describe, expect, it } from "vitest";
import { calculateOrbitMetrics3D } from "../../src/gameplay/orbitHook3d/OrbitMetrics3D";

const ORBIT_RADIUS = 145;
const ORBIT_PERIOD_SECONDS = 90;
const MU =
  (4 * Math.PI * Math.PI * ORBIT_RADIUS ** 3) /
  ORBIT_PERIOD_SECONDS ** 2;

const expectFiniteMetrics = (
  metrics: ReturnType<typeof calculateOrbitMetrics3D>,
): void => {
  expect(Number.isFinite(metrics.specificEnergy)).toBe(true);
  expect(Number.isFinite(metrics.angularMomentum)).toBe(true);
  expect(Number.isFinite(metrics.eccentricity)).toBe(true);
  expect(Number.isFinite(metrics.periapsis)).toBe(true);
  if (metrics.apoapsis !== null) {
    expect(Number.isFinite(metrics.apoapsis)).toBe(true);
  }
  if (metrics.semiMajorAxis !== null) {
    expect(Number.isFinite(metrics.semiMajorAxis)).toBe(true);
  }
};

describe("instantaneous 3D orbit metrics", () => {
  it("identifies the 145 GU reference circular orbit", () => {
    const circularSpeed = Math.sqrt(MU / ORBIT_RADIUS);
    const metrics = calculateOrbitMetrics3D(
      { x: ORBIT_RADIUS, y: 0, z: 0 },
      { x: 0, y: circularSpeed, z: 0 },
      MU,
    );

    expect(metrics.specificEnergy).toBeCloseTo(
      -MU / (2 * ORBIT_RADIUS),
      10,
    );
    expect(metrics.angularMomentum).toBeCloseTo(
      ORBIT_RADIUS * circularSpeed,
      10,
    );
    expect(metrics.eccentricity).toBeCloseTo(0, 12);
    expect(metrics.bound).toBe(true);
    expect(metrics.periapsis).toBeCloseTo(ORBIT_RADIUS, 10);
    expect(metrics.apoapsis).toBeCloseTo(ORBIT_RADIUS, 10);
    expect(metrics.semiMajorAxis).toBeCloseTo(ORBIT_RADIUS, 10);
    expectFiniteMetrics(metrics);
  });

  it("returns both apsides for an elliptical orbit", () => {
    const expectedPeriapsis = 120;
    const expectedApoapsis = 180;
    const expectedSemiMajorAxis =
      (expectedPeriapsis + expectedApoapsis) / 2;
    const periapsisSpeed = Math.sqrt(
      MU * (2 / expectedPeriapsis - 1 / expectedSemiMajorAxis),
    );
    const metrics = calculateOrbitMetrics3D(
      { x: expectedPeriapsis, y: 0, z: 0 },
      { x: 0, y: 0, z: periapsisSpeed },
      MU,
    );

    expect(metrics.bound).toBe(true);
    expect(metrics.eccentricity).toBeCloseTo(0.2, 12);
    expect(metrics.periapsis).toBeCloseTo(expectedPeriapsis, 10);
    expect(metrics.apoapsis).toBeCloseTo(expectedApoapsis, 10);
    expect(metrics.semiMajorAxis).toBeCloseTo(expectedSemiMajorAxis, 10);
    expectFiniteMetrics(metrics);
  });

  it("marks a faster-than-escape trajectory as unbound", () => {
    const escapeSpeed = Math.sqrt((2 * MU) / ORBIT_RADIUS);
    const metrics = calculateOrbitMetrics3D(
      { x: ORBIT_RADIUS, y: 0, z: 0 },
      { x: 0, y: escapeSpeed * 1.1, z: 0 },
      MU,
    );

    expect(metrics.specificEnergy).toBeGreaterThan(0);
    expect(metrics.eccentricity).toBeGreaterThan(1);
    expect(metrics.bound).toBe(false);
    expect(metrics.periapsis).toBeCloseTo(ORBIT_RADIUS, 10);
    expect(metrics.apoapsis).toBeNull();
    expect(metrics.semiMajorAxis).toBeNull();
    expectFiniteMetrics(metrics);
  });

  it("keeps nearly radial and zero-velocity degenerate orbits finite", () => {
    const nearlyRadial = calculateOrbitMetrics3D(
      { x: ORBIT_RADIUS, y: 0, z: 0 },
      { x: -5, y: 1e-10, z: 0 },
      MU,
    );
    const zeroVelocity = calculateOrbitMetrics3D(
      { x: ORBIT_RADIUS, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
      MU,
    );

    expect(nearlyRadial.bound).toBe(true);
    expect(nearlyRadial.eccentricity).toBeCloseTo(1, 10);
    expect(nearlyRadial.periapsis).toBeGreaterThanOrEqual(0);
    expect(nearlyRadial.periapsis).toBeLessThan(1e-12);
    expectFiniteMetrics(nearlyRadial);

    expect(zeroVelocity.bound).toBe(true);
    expect(zeroVelocity.angularMomentum).toBe(0);
    expect(zeroVelocity.eccentricity).toBe(1);
    expect(zeroVelocity.periapsis).toBe(0);
    expect(zeroVelocity.apoapsis).toBeCloseTo(ORBIT_RADIUS, 10);
    expect(zeroVelocity.semiMajorAxis).toBeCloseTo(ORBIT_RADIUS / 2, 10);
    expectFiniteMetrics(zeroVelocity);
  });

  it("rejects an undefined orbit at the gravity center", () => {
    expect(() =>
      calculateOrbitMetrics3D(
        { x: 0, y: 0, z: 0 },
        { x: 0, y: 0, z: 0 },
        MU,
      ),
    ).toThrow(/position must be non-zero/i);
  });
});
