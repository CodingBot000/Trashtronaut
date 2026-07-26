import {
  Color3,
  Matrix,
  Mesh,
  MeshBuilder,
  Quaternion,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import { geoToLocalPosition } from "./EarthCoordinates";
import type {
  EarthCityCoordinate,
  EarthConfig,
} from "./EarthTypes";

export class EarthCityMarkerLayer {
  readonly mesh: Mesh;

  constructor(
    scene: Scene,
    root: TransformNode,
    cities: readonly EarthCityCoordinate[],
    config: EarthConfig,
    name: string,
  ) {
    this.mesh = MeshBuilder.CreateSphere(
      `${name}-city-markers`,
      {
        diameter: config.radius * 0.008,
        segments: 6,
      },
      scene,
    );
    this.mesh.parent = root;
    this.mesh.isPickable = false;
    const material = new StandardMaterial(
      `${name}-city-markers-mat`,
      scene,
    );
    material.disableLighting = true;
    material.emissiveColor = Color3.FromHexString("#ffcf68");
    material.diffuseColor = Color3.Black();
    this.mesh.material = material;

    const matrices = new Float32Array(cities.length * 16);
    cities.forEach((city, index) => {
      const position = geoToLocalPosition(
        city.lat,
        city.lon,
        config.radius * config.cityMarkerRadiusScale,
        0,
        config.longitudeOffsetDegrees,
        config.invertLongitude,
      );
      const markerScale =
        city.rank === 1 ? 1.35 : city.rank === 2 ? 1.05 : 0.8;
      Matrix.Compose(
        new Vector3(markerScale, markerScale, markerScale),
        Quaternion.Identity(),
        position,
      ).copyToArray(matrices, index * 16);
    });
    this.mesh.thinInstanceSetBuffer("matrix", matrices, 16, true);
  }

  setVisible(visible: boolean): void {
    this.mesh.setEnabled(visible);
  }

  dispose(): void {
    this.mesh.dispose(false, true);
  }
}
