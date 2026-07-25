import { describe, expect, it } from "vitest";
import { vec3d } from "../../src/core/math/Vec3d";
import { calculateOrbitMetrics, applyImpulse } from "../../src/orbit/OrbitMetrics";
import { createCircularOrbit } from "../../src/orbit/ReferenceOrbit";

describe("orbital impulse changes", () => {
  it("raises apoapsis after a prograde impulse", () => {
    const initial = createCircularOrbit();
    const boosted = applyImpulse(initial, vec3d(0, 100, 0));
    const metrics = calculateOrbitMetrics(boosted);

    expect(metrics.apoapsisAltitudeM).not.toBeNull();
    expect(metrics.apoapsisAltitudeM ?? 0).toBeGreaterThan(500_000);
    expect(metrics.periapsisAltitudeM).toBeCloseTo(400_000, -2);
  });

  it("creates radial motion without immediate escape", () => {
    const initial = createCircularOrbit();
    const outward = applyImpulse(initial, vec3d(10, 0, 0));
    const metrics = calculateOrbitMetrics(outward);

    expect(metrics.specificEnergyJkg).toBeLessThan(0);
    expect(metrics.eccentricity).toBeGreaterThan(0);
    expect(metrics.apoapsisAltitudeM).not.toBeNull();
  });
});
