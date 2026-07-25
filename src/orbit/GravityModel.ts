import {
  magnitudeSquaredVec3d,
  scaleVec3d,
  type Vec3d,
} from "../core/math/Vec3d";
import { EARTH } from "./OrbitalConstants";

export const earthGravityAcceleration = (positionM: Vec3d): Vec3d => {
  const radiusSquared = magnitudeSquaredVec3d(positionM);
  if (!Number.isFinite(radiusSquared) || radiusSquared < 1) {
    throw new Error("Invalid orbital position");
  }

  const inverseRadius = 1 / Math.sqrt(radiusSquared);
  const scale =
    -EARTH.muM3S2 * inverseRadius * inverseRadius * inverseRadius;
  return scaleVec3d(positionM, scale);
};
