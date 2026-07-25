import { describe, expect, it } from "vitest";
import { magnitudeVec3d } from "../../src/core/math/Vec3d";
import {
  DEFAULT_ORBIT_RADIUS_M,
  orbitalPeriod,
} from "../../src/orbit/OrbitalConstants";
import { createCircularOrbit } from "../../src/orbit/ReferenceOrbit";
import { integrateVelocityVerlet } from "../../src/orbit/VelocityVerletIntegrator";

describe("400 km circular orbit", () => {
  it("stays within 0.01% radius error over ten orbits", () => {
    let state = createCircularOrbit();
    const totalSeconds = Math.round(orbitalPeriod() * 10);
    let maximumError = 0;

    for (let second = 0; second < totalSeconds; second += 1) {
      state = integrateVelocityVerlet(state, 1);
      maximumError = Math.max(
        maximumError,
        Math.abs(magnitudeVec3d(state.positionM) - DEFAULT_ORBIT_RADIUS_M),
      );
    }

    expect(maximumError / DEFAULT_ORBIT_RADIUS_M).toBeLessThan(0.0001);
    expect(state.reentered).toBe(false);
  });
});
