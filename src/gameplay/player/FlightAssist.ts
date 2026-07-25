import { Vector3 } from "@babylonjs/core";

export interface RetrogradeSteering {
  readonly angleRadians: number;
  readonly angularVelocity: Vector3;
}

export const retrogradeDirection = (
  velocity: Vector3,
  minimumSpeedMps = 0.2,
): Vector3 | null =>
  velocity.lengthSquared() < minimumSpeedMps * minimumSpeedMps
    ? null
    : velocity.normalizeToNew().scale(-1);

export const alignmentAngleRadians = (
  thrustDirection: Vector3,
  targetDirection: Vector3,
): number =>
  Math.acos(
    Math.min(
      1,
      Math.max(
        -1,
        Vector3.Dot(
          thrustDirection.normalizeToNew(),
          targetDirection.normalizeToNew(),
        ),
      ),
    ),
  );

export const retrogradeSteering = (
  thrustDirection: Vector3,
  currentUp: Vector3,
  targetDirection: Vector3,
  maxAngularSpeed = 2.2,
): RetrogradeSteering => {
  const forward = thrustDirection.normalizeToNew();
  const target = targetDirection.normalizeToNew();
  const angleRadians = alignmentAngleRadians(forward, target);
  if (angleRadians < 0.002) {
    return { angleRadians, angularVelocity: Vector3.Zero() };
  }

  let axis = Vector3.Cross(forward, target);
  if (axis.lengthSquared() < 1e-6) {
    axis = currentUp.subtract(
      forward.scale(Vector3.Dot(currentUp, forward)),
    );
    if (axis.lengthSquared() < 1e-6) {
      axis = Math.abs(Vector3.Dot(forward, Vector3.Up())) < 0.9
        ? Vector3.Cross(forward, Vector3.Up())
        : Vector3.Cross(forward, Vector3.Right());
    }
  }
  axis.normalize();
  const angularSpeed = Math.min(
    maxAngularSpeed,
    Math.max(0.16, angleRadians * 3.5),
  );
  return {
    angleRadians,
    angularVelocity: axis.scale(angularSpeed),
  };
};

export const trajectoryHorizonSeconds = (
  speedMps: number,
  maxDistanceM = 48,
): number =>
  speedMps < 0.05 ? 0 : Math.min(6, maxDistanceM / speedMps);

export const trajectoryPoints = (
  position: Vector3,
  velocity: Vector3,
  segments = 12,
): Vector3[] => {
  const horizon = trajectoryHorizonSeconds(velocity.length());
  if (horizon === 0) return [position.clone(), position.clone()];
  return Array.from({ length: segments + 1 }, (_, index) =>
    position.add(velocity.scale((horizon * index) / segments)),
  );
};

export const emergencyBrakeForceN = (
  speedMps: number,
  massKg: number,
  deltaS: number,
  maximumForceN: number,
): number => {
  if (
    speedMps <= 0 ||
    massKg <= 0 ||
    deltaS <= 0 ||
    maximumForceN <= 0
  ) {
    return 0;
  }
  return Math.min(maximumForceN, (massKg * speedMps) / deltaS);
};
