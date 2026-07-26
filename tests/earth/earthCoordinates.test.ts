import {
  NullEngine,
  Scene,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import {
  geoToLocalPosition,
  geoToWorldPosition,
  worldToGeoCoordinate,
} from "../../src/earth/EarthCoordinates";

describe("Earth coordinates", () => {
  it("maps the equator and poles onto the requested radius", () => {
    const equator = geoToLocalPosition(0, 0, 10);
    const northPole = geoToLocalPosition(90, 45, 10);
    const southPole = geoToLocalPosition(-90, -120, 10);

    expect(equator.equalsWithEpsilon(new Vector3(0, 0, 10))).toBe(true);
    expect(northPole.length()).toBeCloseTo(10, 8);
    expect(northPole.y).toBeCloseTo(10, 8);
    expect(southPole.y).toBeCloseTo(-10, 8);
  });

  it("keeps city and date-line positions on the sphere", () => {
    const samples = [
      [37.5665, 126.978],
      [51.5074, -0.1278],
      [40.7128, -74.006],
      [0, 180],
      [0, -180],
    ] as const;
    samples.forEach(([lat, lon]) => {
      expect(geoToLocalPosition(lat, lon, 12, 0.5).length()).toBeCloseTo(
        12.5,
        8,
      );
    });
    expect(
      geoToLocalPosition(0, 180, 10).equalsWithEpsilon(
        geoToLocalPosition(0, -180, 10),
      ),
    ).toBe(true);
  });

  it("applies longitude offset and inversion without editing city data", () => {
    expect(geoToLocalPosition(0, 0, 10, 0, 90).x).toBeCloseTo(10, 8);
    expect(geoToLocalPosition(0, 45, 10, 0, 0, true).x).toBeLessThan(0);
  });

  it("round-trips coordinates through a transformed Earth root", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const root = new TransformNode("earth-root", scene);
    root.position.set(4, -2, 9);
    root.rotation.y = 0.7;
    const world = geoToWorldPosition(root, 37.5665, 126.978, 10, 0.25);
    const result = worldToGeoCoordinate(root, world, 10);

    expect(result.lat).toBeCloseTo(37.5665, 5);
    expect(result.lon).toBeCloseTo(126.978, 5);
    expect(result.altitude).toBeCloseTo(0.25, 5);
    scene.dispose();
    engine.dispose();
  });
});
