import { describe, expect, it } from "vitest";
import { magnitudeVec3d, vec3d } from "../../src/core/math/Vec3d";
import { calculatePropulsionResponse } from "../../src/gameplay/propulsion/PropulsionMath";

describe("calculatePropulsionResponse", () => {
  it("creates more torque when the same thruster is farther from COM", () => {
    const force = vec3d(0, 0, 100);
    const centerOfMass = vec3d();
    const near = calculatePropulsionResponse(
      force,
      vec3d(0.5, 0, 0),
      centerOfMass,
    );
    const far = calculatePropulsionResponse(
      force,
      vec3d(2, 0, 0),
      centerOfMass,
    );

    expect(magnitudeVec3d(far.torqueNm)).toBeGreaterThan(
      magnitudeVec3d(near.torqueNm),
    );
    expect(far.torqueNm.y).toBe(-200);
  });
});
