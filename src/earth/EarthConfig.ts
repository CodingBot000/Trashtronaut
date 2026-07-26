import type {
  EarthConfig,
  EarthTextureSize,
} from "./EarthTypes";

export interface EarthConfigOptions {
  readonly radius: number;
  readonly name: string;
  readonly textureSize?: EarthTextureSize;
  readonly enableCityMarkers?: boolean;
}

const segmentsForTexture = (size: EarthTextureSize): number => {
  if (size === 4096) return 128;
  if (size === 2048) return 96;
  return 64;
};

export const createEarthConfig = (
  options: EarthConfigOptions,
): EarthConfig => {
  const textureSize = options.textureSize ?? 2048;
  return {
    radius: options.radius,
    segments: segmentsForTexture(textureSize),
    rotationSpeedRadiansPerSecond: 0.01,
    cloudRotationSpeedRadiansPerSecond: 0.013,
    axialTiltRadians: 0,
    dayTextureUrl: `/assets/earth/earth-day-${textureSize}.ktx2`,
    nightTextureUrl: `/assets/earth/earth-night-${textureSize}.ktx2`,
    cloudTextureUrl: "/assets/earth/earth-clouds-2048.png",
    cityDataUrl: "/assets/earth/cities.min.json",
    textureSize,
    enableNightLights: true,
    enableClouds: true,
    enableAtmosphere: true,
    enableCityMarkers: options.enableCityMarkers ?? false,
    earthMeshName: `${options.name}-surface`,
    rootNodeName: `${options.name}-root`,
    cloudRadiusScale: 1.006,
    atmosphereRadiusScale: 1.018,
    cityMarkerRadiusScale: 1.003,
    minCameraRadiusMultiplier: 1.8,
    maxCameraRadiusMultiplier: 8,
    longitudeOffsetDegrees: 0,
    invertLongitude: false,
    nightLightIntensity: 3.2,
    atmosphereIntensity: 0.78,
    cloudOpacity: 0.28,
  };
};
