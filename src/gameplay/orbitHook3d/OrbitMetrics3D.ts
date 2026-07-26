import {
  crossVector3,
  isFiniteVector3,
  magnitudeSquaredVector3,
  magnitudeVector3,
  scaleVector3,
  subtractVector3,
  type Vector3,
} from "./Vector3";

const MIN_ORBIT_RADIUS = 1e-9;

export interface OrbitMetrics3D {
  /** Specific mechanical energy (energy per unit mass). */
  readonly specificEnergy: number;
  /** Magnitude of the specific angular-momentum vector. */
  readonly angularMomentum: number;
  readonly eccentricity: number;
  readonly bound: boolean;
  /** Distance from the gravity center at periapsis. */
  readonly periapsis: number;
  /** Distance from the gravity center at apoapsis; null for an unbound orbit. */
  readonly apoapsis: number | null;
  /** Positive semi-major axis for a bound orbit; null for an unbound orbit. */
  readonly semiMajorAxis: number | null;
}

const requireFiniteDerivedValue = (value: number, label: string): number => {
  if (!Number.isFinite(value)) {
    throw new Error(`${label} could not be represented as a finite number`);
  }
  return value;
};

/**
 * Calculates instantaneous two-body orbit metrics around a gravity center at
 * the origin. The input vectors and `mu` must use one consistent unit system.
 */
export const calculateOrbitMetrics3D = (
  position: Vector3,
  velocity: Vector3,
  mu: number,
): OrbitMetrics3D => {
  if (!isFiniteVector3(position)) {
    throw new Error("Orbit position must be a finite Vector3");
  }
  if (!isFiniteVector3(velocity)) {
    throw new Error("Orbit velocity must be a finite Vector3");
  }
  if (!Number.isFinite(mu) || mu <= 0) {
    throw new Error("Orbit gravity mu must be a positive finite number");
  }

  const radius = magnitudeVector3(position);
  if (!Number.isFinite(radius) || radius < MIN_ORBIT_RADIUS) {
    throw new Error("Orbit position must be non-zero and have a finite radius");
  }

  const speedSquared = requireFiniteDerivedValue(
    magnitudeSquaredVector3(velocity),
    "Orbit speed squared",
  );
  const specificEnergy = requireFiniteDerivedValue(
    speedSquared / 2 - mu / radius,
    "Orbit specific energy",
  );
  const angularMomentumVector = crossVector3(position, velocity);
  const angularMomentum = requireFiniteDerivedValue(
    magnitudeVector3(angularMomentumVector),
    "Orbit angular momentum",
  );
  const eccentricityVector = subtractVector3(
    scaleVector3(crossVector3(velocity, angularMomentumVector), 1 / mu),
    scaleVector3(position, 1 / radius),
  );
  const eccentricity = requireFiniteDerivedValue(
    magnitudeVector3(eccentricityVector),
    "Orbit eccentricity",
  );
  const semiLatusRectum = requireFiniteDerivedValue(
    (angularMomentum * angularMomentum) / mu,
    "Orbit semi-latus rectum",
  );
  const periapsis = requireFiniteDerivedValue(
    semiLatusRectum / (1 + eccentricity),
    "Orbit periapsis",
  );
  const bound = specificEnergy < 0;
  const semiMajorAxis = bound
    ? requireFiniteDerivedValue(
        -mu / (2 * specificEnergy),
        "Orbit semi-major axis",
      )
    : null;
  const apoapsis =
    semiMajorAxis === null
      ? null
      : requireFiniteDerivedValue(
          semiMajorAxis * (1 + eccentricity),
          "Orbit apoapsis",
        );

  return {
    specificEnergy,
    angularMomentum,
    eccentricity,
    bound,
    periapsis,
    apoapsis,
    semiMajorAxis,
  };
};
