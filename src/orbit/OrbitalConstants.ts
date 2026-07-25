export const EARTH = Object.freeze({
  meanRadiusM: 6_371_008.4,
  muM3S2: 3.98600435507e14,
});

export const DEFAULT_ORBIT_ALTITUDE_M = 400_000;
export const DEFAULT_ORBIT_RADIUS_M =
  EARTH.meanRadiusM + DEFAULT_ORBIT_ALTITUDE_M;

export const circularOrbitSpeed = (
  radiusM = DEFAULT_ORBIT_RADIUS_M,
): number => Math.sqrt(EARTH.muM3S2 / radiusM);

export const orbitalPeriod = (radiusM = DEFAULT_ORBIT_RADIUS_M): number =>
  2 * Math.PI * Math.sqrt((radiusM * radiusM * radiusM) / EARTH.muM3S2);
