import { describe, expect, it } from "vitest";
import { vec3d } from "../../src/core/math/Vec3d";
import { calculateAggregateMass } from "../../src/gameplay/attachment/AggregateMassModel";

describe("calculateAggregateMass", () => {
  it("includes the astronaut and shifts COM toward attached mass", () => {
    const aggregate = calculateAggregateMass(90, [
      { massKg: 10, localPosition: vec3d(2, 0, 0) },
    ]);

    expect(aggregate.totalMassKg).toBe(100);
    expect(aggregate.centerOfMass.x).toBeCloseTo(0.2);
    expect(aggregate.scalarInertia).toBeGreaterThan(0);
  });
});
