import {
  crossVec3d,
  subtractVec3d,
  type Vec3d,
} from "../../core/math/Vec3d";

export interface PropulsionResponse {
  readonly forceN: Vec3d;
  readonly torqueNm: Vec3d;
}

export const calculatePropulsionResponse = (
  forceN: Vec3d,
  devicePosition: Vec3d,
  centerOfMass: Vec3d,
): PropulsionResponse => ({
  forceN,
  torqueNm: crossVec3d(subtractVec3d(devicePosition, centerOfMass), forceN),
});
