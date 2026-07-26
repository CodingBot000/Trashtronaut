export interface ZoomRange {
  readonly min: number;
  readonly max: number;
}

const requireFinite = (value: number, label: string): number => {
  if (!Number.isFinite(value)) {
    throw new Error(`${label} must be finite`);
  }
  return value;
};

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

export const wheelDeltaToZoomFactor = (
  deltaY: number,
  deltaMode: number,
  viewportHeightPixels: number,
): number => {
  const delta = requireFinite(deltaY, "wheel delta");
  const viewportHeight = Math.max(
    1,
    requireFinite(viewportHeightPixels, "viewport height"),
  );
  const unit =
    deltaMode === 1 ? 16 : deltaMode === 2 ? viewportHeight : 1;
  const normalizedPixels = clamp(delta * unit, -600, 600);
  return Math.exp(normalizedPixels * 0.0018);
};

export const pinchDistancesToZoomFactor = (
  previousDistancePixels: number,
  currentDistancePixels: number,
): number => {
  const previous = requireFinite(
    previousDistancePixels,
    "previous pinch distance",
  );
  const current = requireFinite(
    currentDistancePixels,
    "current pinch distance",
  );
  if (previous <= 0 || current <= 0) return 1;
  return clamp(previous / current, 0.5, 2);
};

export const applyBoundedZoomFactor = (
  currentValue: number,
  factor: number,
  range: ZoomRange,
): number => {
  const current = requireFinite(currentValue, "current zoom");
  const zoomFactor = requireFinite(factor, "zoom factor");
  const minimum = requireFinite(range.min, "minimum zoom");
  const maximum = requireFinite(range.max, "maximum zoom");
  if (current <= 0 || zoomFactor <= 0 || minimum <= 0 || maximum <= 0) {
    throw new Error("zoom values must be positive");
  }
  if (minimum > maximum) {
    throw new Error("zoom range is inverted");
  }
  return clamp(current * zoomFactor, minimum, maximum);
};
