import { describe, expect, it } from "vitest";
import { Vector3 } from "@babylonjs/core";
import {
  alignmentAngleRadians,
  emergencyBrakeForceN,
  retrogradeDirection,
  retrogradeSteering,
  trajectoryHorizonSeconds,
  trajectoryPoints,
} from "../../src/gameplay/player/FlightAssist";

describe("flight assist", () => {
  it("targets the direction opposite current velocity", () => {
    const target = retrogradeDirection(new Vector3(3, 0, 4));
    expect(target?.x).toBeCloseTo(-0.6);
    expect(target?.y).toBeCloseTo(0);
    expect(target?.z).toBeCloseTo(-0.8);
    expect(retrogradeDirection(new Vector3(0.01, 0, 0))).toBeNull();
  });

  it("produces a valid rotation axis for an exact 180 degree turn", () => {
    const steering = retrogradeSteering(
      Vector3.Forward(),
      Vector3.Up(),
      Vector3.Backward(),
    );
    expect(steering.angleRadians).toBeCloseTo(Math.PI);
    expect(steering.angularVelocity.length()).toBeCloseTo(2.2);
    expect(Number.isFinite(steering.angularVelocity.x)).toBe(true);
    expect(Number.isFinite(steering.angularVelocity.y)).toBe(true);
    expect(Number.isFinite(steering.angularVelocity.z)).toBe(true);
  });

  it("reports alignment and stops steering at the target", () => {
    expect(
      alignmentAngleRadians(Vector3.Forward(), Vector3.Forward()),
    ).toBeCloseTo(0);
    expect(
      retrogradeSteering(
        Vector3.Forward(),
        Vector3.Up(),
        Vector3.Forward(),
      ).angularVelocity.length(),
    ).toBe(0);
  });

  it("limits trajectory preview distance at high speed", () => {
    expect(trajectoryHorizonSeconds(2)).toBe(6);
    expect(trajectoryHorizonSeconds(24)).toBe(2);
    const points = trajectoryPoints(Vector3.Zero(), new Vector3(0, 0, 24));
    expect(points.at(-1)?.z).toBeCloseTo(48);
  });

  it("uses full nitrogen thrust until the final non-overshooting frame", () => {
    expect(emergencyBrakeForceN(4, 96, 1 / 60, 165)).toBe(165);
    expect(emergencyBrakeForceN(0.01, 96, 1 / 60, 165)).toBeCloseTo(57.6);
    expect(emergencyBrakeForceN(0, 96, 1 / 60, 165)).toBe(0);
  });
});
