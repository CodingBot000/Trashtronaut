import { describe, expect, it } from "vitest";
import { magnitudeVec3d, vec3d } from "../../src/core/math/Vec3d";
import { earthGravityAcceleration } from "../../src/orbit/GravityModel";
import {
  DEFAULT_ORBIT_RADIUS_M,
  EARTH,
} from "../../src/orbit/OrbitalConstants";

describe("earthGravityAcceleration", () => {
  it("points toward Earth with the inverse-square magnitude", () => {
    const acceleration = earthGravityAcceleration(
      vec3d(DEFAULT_ORBIT_RADIUS_M, 0, 0),
    );

    expect(acceleration.x).toBeLessThan(0);
    expect(acceleration.y).toBeCloseTo(0, 12);
    expect(magnitudeVec3d(acceleration)).toBeCloseTo(
      EARTH.muM3S2 / DEFAULT_ORBIT_RADIUS_M ** 2,
      10,
    );
  });

  it("rejects an invalid orbital position", () => {
    expect(() => earthGravityAcceleration(vec3d())).toThrow();
  });
});
