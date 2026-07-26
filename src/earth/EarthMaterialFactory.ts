import {
  Color3,
  RawTexture,
  Scene,
  ShaderMaterial,
  StandardMaterial,
  Texture,
  Vector3,
} from "@babylonjs/core";
import atmosphereFragmentShader from "./shaders/atmosphere.fragment.glsl?raw";
import atmosphereVertexShader from "./shaders/atmosphere.vertex.glsl?raw";
import earthFragmentShader from "./shaders/earth.fragment.glsl?raw";
import earthVertexShader from "./shaders/earth.vertex.glsl?raw";

export const createSolidTexture = (
  scene: Scene,
  name: string,
  red: number,
  green: number,
  blue: number,
): RawTexture => {
  const texture = RawTexture.CreateRGBATexture(
    new Uint8Array([red, green, blue, 255]),
    1,
    1,
    scene,
    false,
    false,
    Texture.NEAREST_SAMPLINGMODE,
    undefined,
    undefined,
    true,
  );
  texture.name = name;
  return texture;
};

export const createEarthSurfaceMaterial = (
  scene: Scene,
  name: string,
  dayFallback: RawTexture,
  nightFallback: RawTexture,
  sunDirection: Vector3,
  nightLightIntensity: number,
): ShaderMaterial => {
  const material = new ShaderMaterial(
    `${name}-surface-mat`,
    scene,
    {
      vertexSource: earthVertexShader,
      fragmentSource: earthFragmentShader,
    },
    {
      attributes: ["position", "normal", "uv"],
      uniforms: [
        "world",
        "worldViewProjection",
        "uSunDirection",
        "uNightLightIntensity",
        "uAmbientIntensity",
        "uHasNightTexture",
        "uTwilight",
      ],
      samplers: ["uDayTexture", "uNightTexture"],
    },
  );
  material.setTexture("uDayTexture", dayFallback);
  material.setTexture("uNightTexture", nightFallback);
  material.setVector3("uSunDirection", sunDirection);
  material.setFloat("uNightLightIntensity", nightLightIntensity);
  material.setFloat("uAmbientIntensity", 0.055);
  material.setFloat("uHasNightTexture", 0);
  material.setFloat("uTwilight", 0);
  return material;
};

export const createCloudMaterial = (
  scene: Scene,
  name: string,
  opacity: number,
): StandardMaterial => {
  const material = new StandardMaterial(`${name}-cloud-mat`, scene);
  material.diffuseColor = Color3.FromHexString("#eef7ff");
  material.specularColor = Color3.FromHexString("#20364d");
  material.emissiveColor = Color3.FromHexString("#07111d");
  material.alpha = opacity;
  material.backFaceCulling = true;
  material.useAlphaFromDiffuseTexture = false;
  return material;
};

export const applyCloudTexture = (
  material: StandardMaterial,
  texture: Texture,
): void => {
  texture.getAlphaFromRGB = true;
  material.diffuseTexture = texture;
  material.opacityTexture = texture;
};

export const createAtmosphereMaterial = (
  scene: Scene,
  name: string,
  sunDirection: Vector3,
  intensity: number,
): ShaderMaterial => {
  const material = new ShaderMaterial(
    `${name}-atmosphere-mat`,
    scene,
    {
      vertexSource: atmosphereVertexShader,
      fragmentSource: atmosphereFragmentShader,
    },
    {
      needAlphaBlending: true,
      attributes: ["position", "normal"],
      uniforms: [
        "world",
        "worldViewProjection",
        "uCameraPosition",
        "uSunDirection",
        "uIntensity",
      ],
    },
  );
  material.backFaceCulling = true;
  material.disableDepthWrite = true;
  material.setVector3("uCameraPosition", Vector3.Zero());
  material.setVector3("uSunDirection", sunDirection);
  material.setFloat("uIntensity", intensity);
  return material;
};
