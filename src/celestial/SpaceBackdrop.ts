import {
  Camera,
  Mesh,
  MeshBuilder,
  Scene,
  ShaderMaterial,
  Vector3,
} from "@babylonjs/core";
import { createStarfield } from "./CelestialEnvironment";
import {
  computeSpaceBackdropExposure,
  type SpaceBackdropExposure,
} from "./SpaceBackdropMath";
import spaceBackdropFragmentShader from "./shaders/spaceBackdrop.fragment.glsl?raw";
import spaceBackdropVertexShader from "./shaders/spaceBackdrop.vertex.glsl?raw";

export interface SpaceBackdrop {
  readonly sunDirection: Vector3;
  update(camera: Camera): void;
  snapshot(): SpaceBackdropExposure;
  dispose(): void;
}

export interface SpaceBackdropOptions {
  readonly radius?: number;
  readonly starCount: number;
  readonly nebulaStrength?: number;
  readonly sunDirection: Vector3;
  readonly earthCenter?: Vector3;
  readonly earthRadius: number;
}

const DEFAULT_EXPOSURE: SpaceBackdropExposure = Object.freeze({
  earthOccludesSun: false,
  sunViewAlignment: 0,
  sunFacingFactor: 0,
  starVisibility: 1,
  nebulaExposure: 1,
});

export const createSpaceBackdrop = (
  scene: Scene,
  options: SpaceBackdropOptions,
): SpaceBackdrop => {
  const radius = options.radius ?? 1750;
  const sunDirection = options.sunDirection.normalizeToNew();
  const earthCenter = options.earthCenter?.clone() ?? Vector3.Zero();
  const sky = MeshBuilder.CreateSphere(
    "orbit-celestial-sky",
    {
      diameter: radius * 2,
      segments: 40,
      sideOrientation: Mesh.BACKSIDE,
    },
    scene,
  );
  sky.isPickable = false;
  sky.alwaysSelectAsActiveMesh = true;
  sky.metadata = {
    sceneryRole: "celestial-backdrop",
    interactive: false,
    referenceFrame: "world-direction-locked-camera-centred",
  };

  const material = new ShaderMaterial(
    "orbit-celestial-sky-material",
    scene,
    {
      vertexSource: spaceBackdropVertexShader,
      fragmentSource: spaceBackdropFragmentShader,
    },
    {
      attributes: ["position"],
      uniforms: [
        "worldViewProjection",
        "uSunDirection",
        "uNebulaStrength",
        "uExposure",
      ],
    },
  );
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  material.setVector3("uSunDirection", sunDirection);
  material.setFloat("uNebulaStrength", options.nebulaStrength ?? 0.78);
  material.setFloat("uExposure", 1);
  sky.material = material;

  const stars = createStarfield(
    scene,
    radius * 0.84,
    options.starCount,
    0.72,
  );
  stars.name = "orbit-celestial-stars";
  stars.metadata = {
    sceneryRole: "celestial-stars",
    interactive: false,
    referenceFrame: "world-direction-locked-camera-centred",
  };

  let exposure = DEFAULT_EXPOSURE;

  return {
    sunDirection,
    update(camera: Camera): void {
      sky.position.copyFrom(camera.position);
      stars.position.copyFrom(camera.position);
      exposure = computeSpaceBackdropExposure({
        cameraPosition: camera.position,
        cameraForward: camera.getForwardRay().direction,
        sunDirection,
        earthCenter,
        earthRadius: options.earthRadius,
      });
      stars.visibility = exposure.starVisibility;
      material.setFloat("uExposure", exposure.nebulaExposure);
    },
    snapshot(): SpaceBackdropExposure {
      return exposure;
    },
    dispose(): void {
      stars.dispose();
      sky.dispose();
      material.dispose();
    },
  };
};
