import { vec3d } from "../core/math/Vec3d";
import {
  circularOrbitSpeed,
  DEFAULT_ORBIT_RADIUS_M,
} from "./OrbitalConstants";
import type { OrbitalState } from "./OrbitalState";
import { integrateVelocityVerlet } from "./VelocityVerletIntegrator";

export const createCircularOrbit = (
  radiusM = DEFAULT_ORBIT_RADIUS_M,
): OrbitalState => ({
  positionM: vec3d(radiusM, 0, 0),
  velocityMps: vec3d(0, circularOrbitSpeed(radiusM), 0),
  elapsedS: 0,
  steps: 0,
  reentered: false,
});

export class ReferenceOrbit {
  private stateValue: OrbitalState;

  constructor(initialState: OrbitalState = createCircularOrbit()) {
    this.stateValue = initialState;
  }

  get state(): OrbitalState {
    return this.stateValue;
  }

  replaceState(state: OrbitalState): void {
    this.stateValue = state;
  }

  step(seconds: number): void {
    const wholeSteps = Math.max(0, Math.floor(seconds));
    for (let index = 0; index < wholeSteps; index += 1) {
      this.stateValue = integrateVelocityVerlet(this.stateValue, 1);
    }
  }
}
