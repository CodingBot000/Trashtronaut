import {
  addVec3d,
  isFiniteVec3d,
  scaleVec3d,
  type Vec3d,
} from "../core/math/Vec3d";
import type { OrbitalState } from "./OrbitalState";
import { EARTH } from "./OrbitalConstants";
import { earthGravityAcceleration } from "./GravityModel";

type AccelerationModel = (positionM: Vec3d) => Vec3d;

export const integrateVelocityVerlet = (
  state: OrbitalState,
  dtS: number,
  accelerationModel: AccelerationModel = earthGravityAcceleration,
): OrbitalState => {
  if (!Number.isFinite(dtS) || dtS <= 0 || dtS > 60) {
    throw new Error("Orbital integration step must be within (0, 60] seconds");
  }

  const accelerationNow = accelerationModel(state.positionM);
  const positionNext = addVec3d(
    addVec3d(
      state.positionM,
      scaleVec3d(state.velocityMps, dtS),
    ),
    scaleVec3d(accelerationNow, 0.5 * dtS * dtS),
  );
  const accelerationNext = accelerationModel(positionNext);
  const velocityNext = addVec3d(
    state.velocityMps,
    scaleVec3d(
      addVec3d(accelerationNow, accelerationNext),
      0.5 * dtS,
    ),
  );

  if (!isFiniteVec3d(positionNext) || !isFiniteVec3d(velocityNext)) {
    throw new Error("Orbital integrator produced a non-finite state");
  }

  const radiusSquared =
    positionNext.x * positionNext.x +
    positionNext.y * positionNext.y +
    positionNext.z * positionNext.z;

  return {
    positionM: positionNext,
    velocityMps: velocityNext,
    elapsedS: state.elapsedS + dtS,
    steps: state.steps + 1,
    reentered: state.reentered || radiusSquared <= EARTH.meanRadiusM ** 2,
  };
};
