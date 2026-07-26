export interface Vector2 {
  readonly x: number;
  readonly y: number;
}

export const ZERO_VECTOR_2: Vector2 = Object.freeze({ x: 0, y: 0 });

export const vector2 = (x: number, y: number): Vector2 => ({ x, y });

export const addVector2 = (a: Vector2, b: Vector2): Vector2 => ({
  x: a.x + b.x,
  y: a.y + b.y,
});

export const subtractVector2 = (a: Vector2, b: Vector2): Vector2 => ({
  x: a.x - b.x,
  y: a.y - b.y,
});

export const scaleVector2 = (value: Vector2, scalar: number): Vector2 => ({
  x: value.x * scalar,
  y: value.y * scalar,
});

export const dotVector2 = (a: Vector2, b: Vector2): number =>
  a.x * b.x + a.y * b.y;

export const magnitudeSquaredVector2 = (value: Vector2): number =>
  dotVector2(value, value);

export const magnitudeVector2 = (value: Vector2): number =>
  Math.sqrt(magnitudeSquaredVector2(value));

export const isFiniteVector2 = (value: Vector2): boolean =>
  Number.isFinite(value.x) && Number.isFinite(value.y);

