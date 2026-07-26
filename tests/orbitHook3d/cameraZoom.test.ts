import { describe, expect, it } from "vitest";
import {
  applyBoundedZoomFactor,
  pinchDistancesToZoomFactor,
  wheelDeltaToZoomFactor,
} from "../../src/gameplay/orbitHook3d/OrbitCameraZoom";

describe("orbit camera zoom input", () => {
  it("maps wheel up to zoom in and wheel down to zoom out", () => {
    expect(wheelDeltaToZoomFactor(-100, 0, 720)).toBeLessThan(1);
    expect(wheelDeltaToZoomFactor(100, 0, 720)).toBeGreaterThan(1);
    expect(wheelDeltaToZoomFactor(0, 0, 720)).toBe(1);
  });

  it("normalizes pixel, line, and page wheel delta modes", () => {
    expect(wheelDeltaToZoomFactor(1, 1, 720)).toBeCloseTo(
      wheelDeltaToZoomFactor(16, 0, 720),
      12,
    );
    expect(wheelDeltaToZoomFactor(1, 2, 480)).toBeCloseTo(
      wheelDeltaToZoomFactor(480, 0, 480),
      12,
    );
    expect(Number.isFinite(wheelDeltaToZoomFactor(1e9, 0, 720))).toBe(
      true,
    );
  });

  it("maps pinch-out to zoom in and pinch-in to zoom out", () => {
    expect(pinchDistancesToZoomFactor(100, 160)).toBeLessThan(1);
    expect(pinchDistancesToZoomFactor(160, 100)).toBeGreaterThan(1);
    expect(pinchDistancesToZoomFactor(0, 100)).toBe(1);
  });

  it("applies the same zoom factor through explicit bounds", () => {
    const range = { min: 0.55, max: 2.2 };

    expect(applyBoundedZoomFactor(1, 0.1, range)).toBe(0.55);
    expect(applyBoundedZoomFactor(1, 5, range)).toBe(2.2);
    expect(applyBoundedZoomFactor(1, 1.5, range)).toBe(1.5);
  });
});
