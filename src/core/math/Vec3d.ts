export interface Vec3d {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export const vec3d = (x = 0, y = 0, z = 0): Vec3d => ({ x, y, z });

export const addVec3d = (a: Vec3d, b: Vec3d): Vec3d =>
  vec3d(a.x + b.x, a.y + b.y, a.z + b.z);

export const subtractVec3d = (a: Vec3d, b: Vec3d): Vec3d =>
  vec3d(a.x - b.x, a.y - b.y, a.z - b.z);

export const scaleVec3d = (value: Vec3d, scalar: number): Vec3d =>
  vec3d(value.x * scalar, value.y * scalar, value.z * scalar);

export const dotVec3d = (a: Vec3d, b: Vec3d): number =>
  a.x * b.x + a.y * b.y + a.z * b.z;

export const crossVec3d = (a: Vec3d, b: Vec3d): Vec3d =>
  vec3d(
    a.y * b.z - a.z * b.y,
    a.z * b.x - a.x * b.z,
    a.x * b.y - a.y * b.x,
  );

export const magnitudeSquaredVec3d = (value: Vec3d): number =>
  dotVec3d(value, value);

export const magnitudeVec3d = (value: Vec3d): number =>
  Math.sqrt(magnitudeSquaredVec3d(value));

export const normalizeVec3d = (value: Vec3d): Vec3d => {
  const magnitude = magnitudeVec3d(value);
  if (!Number.isFinite(magnitude) || magnitude < 1e-12) {
    throw new Error("Cannot normalize an invalid vector");
  }
  return scaleVec3d(value, 1 / magnitude);
};

export const isFiniteVec3d = (value: Vec3d): boolean =>
  Number.isFinite(value.x) &&
  Number.isFinite(value.y) &&
  Number.isFinite(value.z);
