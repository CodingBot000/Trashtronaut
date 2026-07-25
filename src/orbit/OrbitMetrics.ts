import {
  crossVec3d,
  magnitudeVec3d,
  scaleVec3d,
  subtractVec3d,
  type Vec3d,
} from "../core/math/Vec3d";
import { EARTH } from "./OrbitalConstants";
import type { OrbitalState } from "./OrbitalState";

export interface OrbitMetrics {
  readonly radiusM: number;
  readonly altitudeM: number;
  readonly speedMps: number;
  readonly specificEnergyJkg: number;
  readonly angularMomentumM2ps: number;
  readonly periapsisAltitudeM: number;
  readonly apoapsisAltitudeM: number | null;
  readonly eccentricity: number;
}

export const calculateOrbitMetrics = (state: OrbitalState): OrbitMetrics => {
  const radiusM = magnitudeVec3d(state.positionM);
  const speedMps = magnitudeVec3d(state.velocityMps);
  const specificEnergyJkg =
    (speedMps * speedMps) / 2 - EARTH.muM3S2 / radiusM;
  const angularMomentumVector = crossVec3d(
    state.positionM,
    state.velocityMps,
  );
  const angularMomentumM2ps = magnitudeVec3d(angularMomentumVector);
  const velocityCrossMomentum = crossVec3d(
    state.velocityMps,
    angularMomentumVector,
  );
  const eccentricityVector = subtractVec3d(
    scaleVec3d(velocityCrossMomentum, 1 / EARTH.muM3S2),
    scaleVec3d(state.positionM, 1 / radiusM),
  );
  const eccentricity = magnitudeVec3d(eccentricityVector);
  const semiMajorAxisM = -EARTH.muM3S2 / (2 * specificEnergyJkg);
  const periapsisRadiusM = semiMajorAxisM * (1 - eccentricity);
  const apoapsisRadiusM =
    specificEnergyJkg < 0
      ? semiMajorAxisM * (1 + eccentricity)
      : null;

  return {
    radiusM,
    altitudeM: radiusM - EARTH.meanRadiusM,
    speedMps,
    specificEnergyJkg,
    angularMomentumM2ps,
    periapsisAltitudeM: periapsisRadiusM - EARTH.meanRadiusM,
    apoapsisAltitudeM:
      apoapsisRadiusM === null
        ? null
        : apoapsisRadiusM - EARTH.meanRadiusM,
    eccentricity,
  };
};

export const applyImpulse = (
  state: OrbitalState,
  impulseMps: Vec3d,
): OrbitalState => ({
  ...state,
  velocityMps: {
    x: state.velocityMps.x + impulseMps.x,
    y: state.velocityMps.y + impulseMps.y,
    z: state.velocityMps.z + impulseMps.z,
  },
});
