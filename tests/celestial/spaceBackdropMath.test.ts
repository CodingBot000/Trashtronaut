import { describe, expect, it } from "vitest";
import {
  computeSpaceBackdropExposure,
  rayIntersectsSphereAhead,
} from "../../src/celestial/SpaceBackdropMath";

describe("space backdrop sun visibility", () => {
  it("detects the Earth between a night-side camera and the Sun", () => {
    const exposure = computeSpaceBackdropExposure({
      cameraPosition: { x: -145, y: 0, z: 0 },
      cameraForward: { x: 1, y: 0, z: 0 },
      sunDirection: { x: 1, y: 0, z: 0 },
      earthRadius: 100,
    });

    expect(exposure.earthOccludesSun).toBe(true);
    expect(exposure.sunFacingFactor).toBe(0);
    expect(exposure.starVisibility).toBe(1);
    expect(exposure.nebulaExposure).toBe(1);
  });

  it("reduces the deep-sky exposure while looking directly at visible Sun", () => {
    const exposure = computeSpaceBackdropExposure({
      cameraPosition: { x: 145, y: 0, z: 0 },
      cameraForward: { x: 1, y: 0, z: 0 },
      sunDirection: { x: 1, y: 0, z: 0 },
      earthRadius: 100,
    });

    expect(exposure.earthOccludesSun).toBe(false);
    expect(exposure.sunFacingFactor).toBeCloseTo(1);
    expect(exposure.starVisibility).toBeCloseTo(0.38);
    expect(exposure.nebulaExposure).toBeCloseTo(0.66);
  });

  it("keeps the background fully exposed while facing away from the Sun", () => {
    const exposure = computeSpaceBackdropExposure({
      cameraPosition: { x: 145, y: 0, z: 0 },
      cameraForward: { x: -1, y: 0, z: 0 },
      sunDirection: { x: 1, y: 0, z: 0 },
      earthRadius: 100,
    });

    expect(exposure.earthOccludesSun).toBe(false);
    expect(exposure.sunFacingFactor).toBe(0);
    expect(exposure.starVisibility).toBe(1);
  });

  it("does not report an intersection for a tangentially escaping ray", () => {
    expect(
      rayIntersectsSphereAhead(
        { x: 145, y: 0, z: 0 },
        { x: 0, y: 1, z: 0 },
        { x: 0, y: 0, z: 0 },
        100,
      ),
    ).toBe(false);
  });
});
