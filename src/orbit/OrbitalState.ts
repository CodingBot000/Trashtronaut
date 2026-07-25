import type { Vec3d } from "../core/math/Vec3d";

export interface OrbitalState {
  readonly positionM: Vec3d;
  readonly velocityMps: Vec3d;
  readonly elapsedS: number;
  readonly steps: number;
  readonly reentered: boolean;
}
