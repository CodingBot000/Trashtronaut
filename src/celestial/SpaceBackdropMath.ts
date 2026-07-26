export interface CelestialVector3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface SpaceBackdropExposure {
  readonly earthOccludesSun: boolean;
  readonly sunViewAlignment: number;
  readonly sunFacingFactor: number;
  readonly starVisibility: number;
  readonly nebulaExposure: number;
}

const dot = (a: CelestialVector3, b: CelestialVector3): number =>
  a.x * b.x + a.y * b.y + a.z * b.z;

const subtract = (
  a: CelestialVector3,
  b: CelestialVector3,
): CelestialVector3 => ({
  x: a.x - b.x,
  y: a.y - b.y,
  z: a.z - b.z,
});

const normalize = (
  value: CelestialVector3,
  label: string,
): CelestialVector3 => {
  const magnitude = Math.hypot(value.x, value.y, value.z);
  if (!Number.isFinite(magnitude) || magnitude <= 1e-9) {
    throw new Error(`${label} must have a finite, non-zero magnitude`);
  }
  return {
    x: value.x / magnitude,
    y: value.y / magnitude,
    z: value.z / magnitude,
  };
};

const smoothstep = (
  edge0: number,
  edge1: number,
  value: number,
): number => {
  const t = Math.min(
    1,
    Math.max(0, (value - edge0) / Math.max(1e-9, edge1 - edge0)),
  );
  return t * t * (3 - 2 * t);
};

export const rayIntersectsSphereAhead = (
  origin: CelestialVector3,
  direction: CelestialVector3,
  sphereCenter: CelestialVector3,
  sphereRadius: number,
): boolean => {
  if (!Number.isFinite(sphereRadius) || sphereRadius <= 0) {
    throw new Error("sphereRadius must be positive and finite");
  }
  const unitDirection = normalize(direction, "direction");
  const offset = subtract(origin, sphereCenter);
  const radiusSquared = sphereRadius * sphereRadius;
  const offsetSquared = dot(offset, offset);

  // An invalid camera inside the globe should not permanently black out the sky.
  if (offsetSquared <= radiusSquared) return false;

  const alongRay = dot(offset, unitDirection);
  const discriminant =
    alongRay * alongRay - (offsetSquared - radiusSquared);
  if (discriminant < 0) return false;

  const nearestIntersection = -alongRay - Math.sqrt(discriminant);
  return nearestIntersection > 0;
};

export const computeSpaceBackdropExposure = (options: {
  readonly cameraPosition: CelestialVector3;
  readonly cameraForward: CelestialVector3;
  readonly sunDirection: CelestialVector3;
  readonly earthCenter?: CelestialVector3;
  readonly earthRadius: number;
}): SpaceBackdropExposure => {
  const earthCenter = options.earthCenter ?? { x: 0, y: 0, z: 0 };
  const sunDirection = normalize(options.sunDirection, "sunDirection");
  const cameraForward = normalize(options.cameraForward, "cameraForward");
  const earthOccludesSun = rayIntersectsSphereAhead(
    options.cameraPosition,
    sunDirection,
    earthCenter,
    options.earthRadius,
  );
  const sunViewAlignment = dot(cameraForward, sunDirection);
  const sunFacingFactor = earthOccludesSun
    ? 0
    : smoothstep(0.72, 0.985, sunViewAlignment);

  return {
    earthOccludesSun,
    sunViewAlignment,
    sunFacingFactor,
    starVisibility: 1 - sunFacingFactor * 0.62,
    nebulaExposure: 1 - sunFacingFactor * 0.34,
  };
};
