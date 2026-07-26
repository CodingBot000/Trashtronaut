import {
  ArcRotateCamera,
  Mesh,
  MeshBuilder,
  Scene,
  ShaderMaterial,
  StandardMaterial,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import {
  geoToLocalPosition,
  geoToWorldPosition,
  worldToGeoCoordinate,
} from "./EarthCoordinates";
import { EarthCityMarkerLayer } from "./EarthCityMarkerLayer";
import { EarthCityRepository } from "./EarthCityRepository";
import {
  applyCloudTexture,
  createAtmosphereMaterial,
  createCloudMaterial,
  createEarthSurfaceMaterial,
  createSolidTexture,
} from "./EarthMaterialFactory";
import { EarthTextureLoader } from "./EarthTextureLoader";
import type {
  EarthCityCoordinate,
  EarthConfig,
  EarthGeoCoordinate,
  EarthTextureState,
  IEarthSystem,
} from "./EarthTypes";

const DEFAULT_SUN_DIRECTION = new Vector3(0.78, 0.22, -0.58).normalize();

export class EarthSystem implements IEarthSystem {
  readonly root: TransformNode;
  readonly surfaceMesh: Mesh;
  readonly surface: Mesh;
  readonly clouds: Mesh;
  readonly atmosphere: Mesh;
  readonly nightLights: Mesh;
  readonly radius: number;
  readonly textureState: EarthTextureState;
  readonly ready: Promise<void>;

  private readonly textureLoader: EarthTextureLoader;
  private readonly cityRepository = new EarthCityRepository();
  private readonly surfaceMaterial: ShaderMaterial;
  private readonly cloudMaterial: StandardMaterial;
  private readonly atmosphereMaterial: ShaderMaterial;
  private readonly dayFallback;
  private readonly nightFallback;
  private cityMarkers: EarthCityMarkerLayer | undefined;
  private cityMarkersVisible: boolean;
  private rotationEnabled = true;
  private disposed = false;
  private initialization: Promise<void> | undefined;
  private sunDirection = DEFAULT_SUN_DIRECTION.clone();

  constructor(
    private readonly scene: Scene,
    private readonly config: EarthConfig,
    position: Vector3,
  ) {
    this.radius = config.radius;
    this.root = new TransformNode(config.rootNodeName, scene);
    this.root.position.copyFrom(position);
    this.root.rotation.z = config.axialTiltRadians;

    this.dayFallback = createSolidTexture(
      scene,
      `${config.earthMeshName}-day-fallback`,
      10,
      66,
      116,
    );
    this.nightFallback = createSolidTexture(
      scene,
      `${config.earthMeshName}-night-fallback`,
      0,
      0,
      0,
    );
    this.surfaceMaterial = createEarthSurfaceMaterial(
      scene,
      config.earthMeshName,
      this.dayFallback,
      this.nightFallback,
      this.sunDirection,
      config.nightLightIntensity,
    );
    this.surfaceMesh = MeshBuilder.CreateSphere(
      config.earthMeshName,
      {
        diameter: config.radius * 2,
        segments: config.segments,
        updatable: false,
      },
      scene,
    );
    this.surface = this.surfaceMesh;
    this.surfaceMesh.parent = this.root;
    this.surfaceMesh.isPickable = false;
    this.surfaceMesh.material = this.surfaceMaterial;
    this.surfaceMesh.metadata = {
      earthSystem: true,
      radius: config.radius,
    };

    this.cloudMaterial = createCloudMaterial(
      scene,
      config.earthMeshName,
      config.cloudOpacity,
    );
    this.clouds = MeshBuilder.CreateSphere(
      config.earthMeshName.replace(/-surface$/, "-clouds"),
      {
        diameter: config.radius * 2 * config.cloudRadiusScale,
        segments: Math.max(48, Math.floor(config.segments * 0.75)),
      },
      scene,
    );
    this.clouds.parent = this.root;
    this.clouds.isPickable = false;
    this.clouds.material = this.cloudMaterial;
    this.clouds.setEnabled(false);

    this.atmosphereMaterial = createAtmosphereMaterial(
      scene,
      config.earthMeshName,
      this.sunDirection,
      config.atmosphereIntensity,
    );
    this.atmosphere = MeshBuilder.CreateSphere(
      config.earthMeshName.replace(/-surface$/, "-atmosphere"),
      {
        diameter: config.radius * 2 * config.atmosphereRadiusScale,
        segments: Math.max(48, Math.floor(config.segments / 2)),
      },
      scene,
    );
    this.atmosphere.parent = this.root;
    this.atmosphere.isPickable = false;
    this.atmosphere.material = this.atmosphereMaterial;
    this.atmosphere.setEnabled(config.enableAtmosphere);

    this.nightLights = new Mesh(
      config.earthMeshName.replace(/-surface$/, "-night-lights"),
      scene,
    );
    this.nightLights.parent = this.root;
    this.nightLights.isPickable = false;
    this.nightLights.setEnabled(false);

    this.textureState = {
      dayLoaded: false,
      nightLoaded: false,
      cloudLoaded: false,
      citiesLoaded: false,
      cityCount: 0,
      size: config.textureSize,
    };
    this.cityMarkersVisible = config.enableCityMarkers;
    this.textureLoader = new EarthTextureLoader(scene);
    this.ready = this.initialize();
  }

  initialize(): Promise<void> {
    if (!this.initialization) {
      this.initialization = this.loadResources();
    }
    return this.initialization;
  }

  update(deltaSeconds: number): void {
    if (this.disposed) return;
    if (this.rotationEnabled) {
      this.root.rotation.y +=
        this.config.rotationSpeedRadiansPerSecond * deltaSeconds;
      this.clouds.rotation.y +=
        (this.config.cloudRotationSpeedRadiansPerSecond -
          this.config.rotationSpeedRadiansPerSecond) *
        deltaSeconds;
    }
    const cameraPosition = this.scene.activeCamera?.globalPosition;
    if (cameraPosition) {
      this.atmosphereMaterial.setVector3(
        "uCameraPosition",
        cameraPosition,
      );
    }
  }

  setSunDirection(direction: Vector3): void {
    if (direction.lengthSquared() <= 1e-8) return;
    this.sunDirection = direction.normalizeToNew();
    this.surfaceMaterial.setVector3(
      "uSunDirection",
      this.sunDirection,
    );
    this.atmosphereMaterial.setVector3(
      "uSunDirection",
      this.sunDirection,
    );
  }

  setRotationEnabled(enabled: boolean): void {
    this.rotationEnabled = enabled;
  }

  setCityMarkersVisible(visible: boolean): void {
    this.cityMarkersVisible = visible;
    this.cityMarkers?.setVisible(visible);
  }

  setTwilight(amount: number): void {
    this.surfaceMaterial.setFloat(
      "uTwilight",
      Math.min(1, Math.max(0, amount)),
    );
  }

  constrainCamera(camera: ArcRotateCamera): void {
    const minimum = this.radius * this.config.minCameraRadiusMultiplier;
    const maximum = this.radius * this.config.maxCameraRadiusMultiplier;
    camera.lowerRadiusLimit = Math.max(
      minimum,
      camera.lowerRadiusLimit ?? minimum,
    );
    camera.upperRadiusLimit = Math.min(
      maximum,
      camera.upperRadiusLimit ?? maximum,
    );
    if (camera.upperRadiusLimit < camera.lowerRadiusLimit) {
      camera.upperRadiusLimit = camera.lowerRadiusLimit;
    }
  }

  geoToLocal(lat: number, lon: number, altitude = 0): Vector3 {
    return geoToLocalPosition(
      lat,
      lon,
      this.radius,
      altitude,
      this.config.longitudeOffsetDegrees,
      this.config.invertLongitude,
    );
  }

  geoToWorld(lat: number, lon: number, altitude = 0): Vector3 {
    return geoToWorldPosition(
      this.root,
      lat,
      lon,
      this.radius,
      altitude,
      this.config.longitudeOffsetDegrees,
      this.config.invertLongitude,
    );
  }

  worldToGeo(worldPosition: Vector3): EarthGeoCoordinate {
    return worldToGeoCoordinate(
      this.root,
      worldPosition,
      this.radius,
      this.config.longitudeOffsetDegrees,
      this.config.invertLongitude,
    );
  }

  getCityById(id: string): EarthCityCoordinate | undefined {
    return this.cityRepository.getById(id);
  }

  getCityWorldPosition(
    id: string,
    altitude = 0,
  ): Vector3 | undefined {
    const city = this.getCityById(id);
    return city
      ? this.geoToWorld(city.lat, city.lon, altitude)
      : undefined;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cityMarkers?.dispose();
    this.textureLoader.clear();
    this.root.dispose(false, true);
  }

  private async loadResources(): Promise<void> {
    const dayPromise = this.textureLoader.load(
      this.config.dayTextureUrl,
      "Earth day",
    );
    const nightPromise =
      this.config.enableNightLights && this.config.nightTextureUrl
        ? this.textureLoader.load(
            this.config.nightTextureUrl,
            "Earth night",
          )
        : Promise.resolve(undefined);
    const cloudPromise =
      this.config.enableClouds && this.config.cloudTextureUrl
        ? this.textureLoader.load(
            this.config.cloudTextureUrl,
            "Earth clouds",
          )
        : Promise.resolve(undefined);
    const cityPromise = this.loadCities();

    const [day, night, cloud] = await Promise.all([
      dayPromise,
      nightPromise,
      cloudPromise,
      cityPromise,
    ]);
    if (this.disposed) return;

    if (day) {
      this.surfaceMaterial.setTexture("uDayTexture", day);
      this.textureState.dayLoaded = true;
    }
    if (night) {
      this.surfaceMaterial.setTexture("uNightTexture", night);
      this.surfaceMaterial.setFloat("uHasNightTexture", 1);
      this.textureState.nightLoaded = true;
    }
    if (cloud) {
      applyCloudTexture(this.cloudMaterial, cloud);
      this.clouds.setEnabled(true);
      this.textureState.cloudLoaded = true;
    }
  }

  private async loadCities(): Promise<void> {
    if (!this.config.cityDataUrl) return;
    try {
      await this.cityRepository.load(this.config.cityDataUrl);
      if (this.disposed) return;
      const cities = this.cityRepository.getAll();
      this.textureState.citiesLoaded = true;
      this.textureState.cityCount = cities.length;
      if (cities.length > 0) {
        this.cityMarkers = new EarthCityMarkerLayer(
          this.scene,
          this.root,
          cities,
          this.config,
          this.config.earthMeshName.replace(/-surface$/, ""),
        );
        this.cityMarkers.setVisible(this.cityMarkersVisible);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);
      console.warn(`Earth city data failed; city API is empty: ${message}`);
    }
  }
}
