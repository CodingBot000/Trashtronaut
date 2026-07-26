import type {
  ArcRotateCamera,
  Mesh,
  TransformNode,
  Vector3,
} from "@babylonjs/core";

export type EarthTextureSize = 1024 | 2048 | 4096;

export interface EarthCityCoordinate {
  readonly id: string;
  readonly lat: number;
  readonly lon: number;
  readonly name?: string;
  readonly countryCode?: string;
  readonly rank?: number;
}

export interface EarthGeoCoordinate {
  readonly lat: number;
  readonly lon: number;
  readonly altitude: number;
}

export interface EarthConfig {
  readonly radius: number;
  readonly segments: number;
  readonly rotationSpeedRadiansPerSecond: number;
  readonly cloudRotationSpeedRadiansPerSecond: number;
  readonly axialTiltRadians: number;
  readonly dayTextureUrl: string;
  readonly nightTextureUrl?: string;
  readonly cloudTextureUrl?: string;
  readonly cityDataUrl?: string;
  readonly textureSize: EarthTextureSize;
  readonly enableNightLights: boolean;
  readonly enableClouds: boolean;
  readonly enableAtmosphere: boolean;
  readonly enableCityMarkers: boolean;
  readonly earthMeshName: string;
  readonly rootNodeName: string;
  readonly cloudRadiusScale: number;
  readonly atmosphereRadiusScale: number;
  readonly cityMarkerRadiusScale: number;
  readonly minCameraRadiusMultiplier: number;
  readonly maxCameraRadiusMultiplier: number;
  readonly longitudeOffsetDegrees: number;
  readonly invertLongitude: boolean;
  readonly nightLightIntensity: number;
  readonly atmosphereIntensity: number;
  readonly cloudOpacity: number;
}

export interface EarthTextureState {
  dayLoaded: boolean;
  nightLoaded: boolean;
  cloudLoaded: boolean;
  citiesLoaded: boolean;
  cityCount: number;
  readonly size: EarthTextureSize;
}

export interface IEarthSystem {
  readonly root: TransformNode;
  readonly surfaceMesh: Mesh;
  readonly clouds: Mesh;
  readonly atmosphere: Mesh;
  readonly radius: number;
  readonly textureState: EarthTextureState;
  readonly ready: Promise<void>;

  initialize(): Promise<void>;
  update(deltaSeconds: number): void;
  dispose(): void;

  setSunDirection(direction: Vector3): void;
  setRotationEnabled(enabled: boolean): void;
  setCityMarkersVisible(visible: boolean): void;
  setTwilight(amount: number): void;
  constrainCamera(camera: ArcRotateCamera): void;

  geoToLocal(lat: number, lon: number, altitude?: number): Vector3;
  geoToWorld(lat: number, lon: number, altitude?: number): Vector3;
  worldToGeo(worldPosition: Vector3): EarthGeoCoordinate;

  getCityById(id: string): EarthCityCoordinate | undefined;
  getCityWorldPosition(id: string, altitude?: number): Vector3 | undefined;
}
