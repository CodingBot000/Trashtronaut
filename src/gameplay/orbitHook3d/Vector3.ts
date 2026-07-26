export interface Vector3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export const ZERO_VECTOR_3: Vector3 = Object.freeze({ x: 0, y: 0, z: 0 });
export const UNIT_X_VECTOR_3: Vector3 = Object.freeze({ x: 1, y: 0, z: 0 });
export const UNIT_Y_VECTOR_3: Vector3 = Object.freeze({ x: 0, y: 1, z: 0 });
export const UNIT_Z_VECTOR_3: Vector3 = Object.freeze({ x: 0, y: 0, z: 1 });

export const vector3 = (x: number, y: number, z: number): Vector3 => ({
  x,
  y,
  z,
});

export const addVector3 = (a: Vector3, b: Vector3): Vector3 => ({
  x: a.x + b.x,
  y: a.y + b.y,
  z: a.z + b.z,
});

export const subtractVector3 = (a: Vector3, b: Vector3): Vector3 => ({
  x: a.x - b.x,
  y: a.y - b.y,
  z: a.z - b.z,
});

export const scaleVector3 = (value: Vector3, scalar: number): Vector3 => ({
  x: value.x * scalar,
  y: value.y * scalar,
  z: value.z * scalar,
});

export const dotVector3 = (a: Vector3, b: Vector3): number =>
  a.x * b.x + a.y * b.y + a.z * b.z;

export const crossVector3 = (a: Vector3, b: Vector3): Vector3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

export const magnitudeSquaredVector3 = (value: Vector3): number =>
  dotVector3(value, value);

export const magnitudeVector3 = (value: Vector3): number =>
  Math.sqrt(magnitudeSquaredVector3(value));

export const distanceVector3 = (a: Vector3, b: Vector3): number =>
  magnitudeVector3(subtractVector3(a, b));

export const isFiniteVector3 = (value: Vector3): boolean =>
  Number.isFinite(value.x) &&
  Number.isFinite(value.y) &&
  Number.isFinite(value.z);

export const normalizeVector3 = (value: Vector3): Vector3 => {
  if (!isFiniteVector3(value)) {
    throw new Error("Cannot normalize a non-finite Vector3");
  }

  const magnitude = magnitudeVector3(value);
  if (magnitude <= Number.EPSILON) {
    throw new Error("Cannot normalize a zero-length Vector3");
  }
  return scaleVector3(value, 1 / magnitude);
};

export const projectVector3OntoPlane = (
  value: Vector3,
  unitPlaneNormal: Vector3,
): Vector3 =>
  subtractVector3(
    value,
    scaleVector3(unitPlaneNormal, dotVector3(value, unitPlaneNormal)),
  );
