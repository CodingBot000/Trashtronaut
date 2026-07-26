import {
  Color3,
  DirectionalLight,
  DynamicTexture,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  Scene,
  SolidParticle,
  SolidParticleSystem,
  StandardMaterial,
  Vector3,
} from "@babylonjs/core";
import { createEarthConfig } from "../earth/EarthConfig";
import { EarthSystem } from "../earth/EarthSystem";
import type {
  EarthTextureSize,
  IEarthSystem,
} from "../earth/EarthTypes";

export interface EarthVisual extends IEarthSystem {
  readonly surface: Mesh;
  readonly nightLights: Mesh;
}

const color = (hex: string): Color3 => Color3.FromHexString(hex);

const createMoonSurfaceTexture = (
  scene: Scene,
  name: string,
): DynamicTexture => {
  const width = 512;
  const height = 256;
  const texture = new DynamicTexture(
    `${name}-surface`,
    { width, height },
    scene,
    true,
  );
  const context = texture.getContext();
  context.fillStyle = "#aeb5bd";
  context.fillRect(0, 0, width, height);

  const maria = [
    { x: 86, y: 112, rx: 54, ry: 32, rotation: -0.28 },
    { x: 178, y: 72, rx: 42, ry: 24, rotation: 0.18 },
    { x: 296, y: 138, rx: 66, ry: 30, rotation: -0.1 },
    { x: 404, y: 84, rx: 48, ry: 28, rotation: 0.36 },
  ] as const;
  context.fillStyle = "rgba(66, 73, 82, 0.42)";
  for (const region of maria) {
    context.save();
    context.translate(region.x, region.y);
    context.rotate(region.rotation);
    context.scale(region.rx, region.ry);
    context.beginPath();
    context.arc(0, 0, 1, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  let seed = 8191;
  const random = (): number => {
    seed = (seed * 48271) % 2_147_483_647;
    return seed / 2_147_483_647;
  };
  for (let index = 0; index < 150; index += 1) {
    const x = random() * width;
    const y = random() * height;
    const radius = 1.3 + random() ** 2 * 11;
    const rimAlpha = 0.12 + random() * 0.16;
    context.fillStyle = `rgba(232, 235, 236, ${rimAlpha})`;
    context.beginPath();
    context.arc(
      x - radius * 0.16,
      y - radius * 0.16,
      radius,
      0,
      Math.PI * 2,
    );
    context.fill();
    context.fillStyle = `rgba(61, 66, 73, ${0.16 + random() * 0.24})`;
    context.beginPath();
    context.arc(
      x + radius * 0.12,
      y + radius * 0.12,
      radius * 0.74,
      0,
      Math.PI * 2,
    );
    context.fill();
  }
  texture.update(false);
  return texture;
};

export const createStarfield = (
  scene: Scene,
  radius = 120,
  count = 480,
  starDiameter = 0.1,
): Mesh => {
  const source = MeshBuilder.CreateSphere(
    "star-source",
    { diameter: starDiameter, segments: 3 },
    scene,
  );
  const particles = new SolidParticleSystem("starfield", scene, {
    useModelMaterial: false,
  });
  let seed = 4177;
  const random = (): number => {
    seed = (seed * 48271) % 2_147_483_647;
    return seed / 2_147_483_647;
  };
  particles.addShape(source, count, {
    positionFunction: (particle: SolidParticle) => {
      const theta = random() * Math.PI * 2;
      const phi = Math.acos(2 * random() - 1);
      const distance = radius * (0.82 + random() * 0.18);
      particle.position.set(
        Math.sin(phi) * Math.cos(theta) * distance,
        Math.cos(phi) * distance,
        Math.sin(phi) * Math.sin(theta) * distance,
      );
      const scale = 0.6 + random() * 2.2;
      particle.scaling.setAll(scale);
      particle.color?.set(0.72 + random() * 0.28, 0.8, 1, 1);
    },
  });
  const mesh = particles.buildMesh();
  source.dispose();
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  const material = new StandardMaterial("star-material", scene);
  material.disableLighting = true;
  material.emissiveColor = color("#dcecff");
  mesh.material = material;
  return mesh;
};

export const createEarth = (
  scene: Scene,
  options: {
    readonly radius: number;
    readonly position: Vector3;
    readonly name?: string;
    readonly textureSize?: EarthTextureSize;
    readonly enableCityMarkers?: boolean;
  },
): EarthVisual => {
  const name = options.name ?? "earth";
  const config = createEarthConfig({
    radius: options.radius,
    name,
    textureSize: options.textureSize,
    enableCityMarkers: options.enableCityMarkers,
  });
  return new EarthSystem(scene, config, options.position);
};

export const createMoon = (
  scene: Scene,
  position: Vector3,
  radius: number,
  name = "moon",
): Mesh => {
  const moon = MeshBuilder.CreateSphere(
    name,
    { diameter: radius * 2, segments: 40 },
    scene,
  );
  moon.position.copyFrom(position);
  moon.isPickable = false;
  moon.metadata = {
    sceneryRole: "moon",
    interactive: false,
  };
  const material = new StandardMaterial(`${name}-material`, scene);
  material.diffuseColor = color("#d2d6db");
  material.diffuseTexture = createMoonSurfaceTexture(scene, name);
  material.specularColor = color("#090b0f");
  material.emissiveColor = color("#0b0e13");
  material.roughness = 1;
  moon.material = material;
  return moon;
};

export const addSpaceLighting = (scene: Scene): DirectionalLight => {
  const ambient = new HemisphericLight(
    "ambient-space-light",
    new Vector3(0.1, 1, -0.3),
    scene,
  );
  ambient.intensity = 0.22;
  ambient.diffuse = color("#9fc8ff");
  ambient.groundColor = color("#040713");

  const sun = new DirectionalLight(
    "sun",
    new Vector3(-0.7, -0.2, 0.5),
    scene,
  );
  sun.position = new Vector3(45, 20, -35);
  sun.intensity = 2.4;
  sun.diffuse = color("#fff3d2");
  return sun;
};
