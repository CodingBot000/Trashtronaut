import {
  Color3,
  DirectionalLight,
  FresnelParameters,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  Quaternion,
  Scene,
  SolidParticle,
  SolidParticleSystem,
  StandardMaterial,
  Texture,
  TransformNode,
  Vector3,
} from "@babylonjs/core";

export interface EarthVisual {
  readonly root: TransformNode;
  readonly surface: Mesh;
  readonly clouds: Mesh;
  readonly nightLights: Mesh;
  readonly textureState: {
    dayLoaded: boolean;
    nightLoaded: boolean;
    readonly size: 1024 | 2048 | 4096;
  };
  readonly setTwilight: (amount: number) => void;
}

const color = (hex: string): Color3 => Color3.FromHexString(hex);

export const createStarfield = (
  scene: Scene,
  radius = 120,
  count = 480,
): Mesh => {
  const source = MeshBuilder.CreateSphere(
    "star-source",
    { diameter: 0.1, segments: 3 },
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
    readonly textureSize?: 1024 | 2048 | 4096;
  },
): EarthVisual => {
  const name = options.name ?? "earth";
  const textureSize = options.textureSize ?? 2048;
  const root = new TransformNode(`${name}-root`, scene);
  root.position.copyFrom(options.position);
  const textureState = {
    dayLoaded: false,
    nightLoaded: false,
    size: textureSize,
  };

  const surface = MeshBuilder.CreateSphere(
    `${name}-surface`,
    { diameter: options.radius * 2, segments: 48 },
    scene,
  );
  surface.parent = root;
  surface.isPickable = false;
  const surfaceMaterial = new StandardMaterial(`${name}-surface-mat`, scene);
  surfaceMaterial.diffuseColor = color("#0c4f8f");
  surfaceMaterial.specularColor = color("#4c8ebf");
  surfaceMaterial.emissiveColor = color("#021326");
  surfaceMaterial.roughness = 0.72;
  surface.material = surfaceMaterial;

  const land = new SolidParticleSystem(`${name}-land-sps`, scene);
  const landSource = MeshBuilder.CreateDisc(
    `${name}-land-source`,
    {
      radius: options.radius * 0.13,
      tessellation: 9,
      sideOrientation: Mesh.DOUBLESIDE,
    },
    scene,
  );
  let seed = 821;
  const random = (): number => {
    seed = (seed * 16807) % 2_147_483_647;
    return seed / 2_147_483_647;
  };
  land.addShape(landSource, 44, {
    positionFunction: (particle: SolidParticle) => {
      const longitude = random() * Math.PI * 2;
      const latitude = (random() - 0.5) * Math.PI * 0.82;
      const r = options.radius * 1.001;
      const radial = new Vector3(
        Math.cos(latitude) * Math.cos(longitude) * r,
        Math.sin(latitude) * r,
        Math.cos(latitude) * Math.sin(longitude) * r,
      );
      particle.position.copyFrom(radial);
      particle.scaling.set(
        0.5 + random() * 1.5,
        0.25 + random() * 0.7,
        1,
      );
      const direction = radial.normalizeToNew();
      const up =
        Math.abs(Vector3.Dot(direction, Vector3.Up())) > 0.92
          ? Vector3.Right()
          : Vector3.Up();
      particle.rotationQuaternion = Quaternion.FromLookDirectionLH(
        direction,
        up,
      );
    },
  });
  const landMesh = land.buildMesh();
  landSource.dispose();
  landMesh.parent = root;
  landMesh.isPickable = false;
  const landMaterial = new StandardMaterial(`${name}-land-mat`, scene);
  landMaterial.diffuseColor = color("#2b7c68");
  landMaterial.specularColor = color("#0a2a25");
  landMesh.material = landMaterial;

  const clouds = MeshBuilder.CreateSphere(
    `${name}-clouds`,
    { diameter: options.radius * 2.018, segments: 40 },
    scene,
  );
  clouds.parent = root;
  clouds.isPickable = false;
  const cloudMaterial = new StandardMaterial(`${name}-cloud-mat`, scene);
  cloudMaterial.diffuseColor = color("#d9ecff");
  cloudMaterial.emissiveColor = color("#26394b");
  cloudMaterial.alpha = 0.14;
  cloudMaterial.backFaceCulling = true;
  clouds.material = cloudMaterial;

  const atmosphere = MeshBuilder.CreateSphere(
    `${name}-atmosphere`,
    { diameter: options.radius * 2.06, segments: 40 },
    scene,
  );
  atmosphere.parent = root;
  atmosphere.isPickable = false;
  const atmosphereMaterial = new StandardMaterial(
    `${name}-atmosphere-mat`,
    scene,
  );
  atmosphereMaterial.disableLighting = true;
  atmosphereMaterial.emissiveColor = color("#2d99ff");
  atmosphereMaterial.alpha = 0.08;
  atmosphereMaterial.backFaceCulling = false;
  atmosphereMaterial.opacityFresnelParameters = new FresnelParameters({
    bias: 0.05,
    power: 4,
    leftColor: Color3.White(),
    rightColor: Color3.Black(),
  });
  atmosphere.material = atmosphereMaterial;

  const citySource = MeshBuilder.CreateSphere(
    `${name}-city-source`,
    { diameter: options.radius * 0.016, segments: 4 },
    scene,
  );
  const cities = new SolidParticleSystem(`${name}-cities-sps`, scene);
  cities.addShape(citySource, 90, {
    positionFunction: (particle: SolidParticle) => {
      const longitude = Math.PI * (0.55 + random() * 0.95);
      const latitude = (random() - 0.5) * Math.PI * 0.65;
      const r = options.radius * 1.008;
      particle.position.set(
        Math.cos(latitude) * Math.cos(longitude) * r,
        Math.sin(latitude) * r,
        Math.cos(latitude) * Math.sin(longitude) * r,
      );
      particle.scaling.setAll(0.35 + random() * 1.5);
    },
  });
  const cityMesh = cities.buildMesh();
  citySource.dispose();
  cityMesh.parent = root;
  cityMesh.isPickable = false;
  const cityMaterial = new StandardMaterial(`${name}-city-mat`, scene);
  cityMaterial.disableLighting = true;
  cityMaterial.emissiveColor = color("#ffb14a");
  cityMesh.material = cityMaterial;

  const dayTexture = new Texture(
    `/assets/earth/earth-day-${textureSize}.ktx2`,
    scene,
    false,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
    () => {
      textureState.dayLoaded = true;
      landMesh.setEnabled(false);
      surfaceMaterial.diffuseColor = Color3.White();
      surfaceMaterial.emissiveColor = color("#020912");
    },
    (message) => {
      console.warn(`Earth day KTX2 failed; procedural fallback active: ${message}`);
    },
  );
  dayTexture.uScale = -1;
  dayTexture.uOffset = 1;
  surfaceMaterial.diffuseTexture = dayTexture;

  const nightLights = MeshBuilder.CreateSphere(
    `${name}-night-lights`,
    { diameter: options.radius * 2.009, segments: 48 },
    scene,
  );
  nightLights.parent = root;
  nightLights.isPickable = false;
  const nightMaterial = new StandardMaterial(
    `${name}-night-lights-mat`,
    scene,
  );
  nightMaterial.disableLighting = true;
  nightMaterial.backFaceCulling = true;
  nightMaterial.alpha = 0;
  nightMaterial.emissiveColor = Color3.White();
  const nightTexture = new Texture(
    `/assets/earth/earth-night-${textureSize}.ktx2`,
    scene,
    false,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
    () => {
      textureState.nightLoaded = true;
      cityMesh.setEnabled(false);
    },
    (message) => {
      console.warn(
        `Earth night KTX2 failed; procedural city fallback active: ${message}`,
      );
    },
  );
  nightTexture.uScale = -1;
  nightTexture.uOffset = 1;
  nightMaterial.emissiveTexture = nightTexture;
  nightMaterial.opacityTexture = nightTexture;
  nightLights.material = nightMaterial;

  const setTwilight = (amount: number): void => {
    const clamped = Math.min(1, Math.max(0, amount));
    surfaceMaterial.diffuseColor = textureState.dayLoaded
      ? Color3.Lerp(Color3.White(), color("#41536c"), clamped * 0.72)
      : Color3.Lerp(color("#0c4f8f"), color("#06152f"), clamped);
    surfaceMaterial.emissiveColor = Color3.Lerp(
      color("#020912"),
      color("#000104"),
      clamped,
    );
    nightMaterial.alpha = clamped * 0.92;
    cityMaterial.emissiveColor = color("#ffb14a").scale(0.35 + clamped * 1.4);
    cloudMaterial.alpha = 0.14 + clamped * 0.07;
  };

  return {
    root,
    surface,
    clouds,
    nightLights,
    textureState,
    setTwilight,
  };
};

export const createMoon = (
  scene: Scene,
  position: Vector3,
  radius: number,
): Mesh => {
  const moon = MeshBuilder.CreateSphere(
    "moon",
    { diameter: radius * 2, segments: 24 },
    scene,
  );
  moon.position.copyFrom(position);
  moon.isPickable = false;
  const material = new StandardMaterial("moon-material", scene);
  material.diffuseColor = color("#a7afba");
  material.specularColor = color("#222831");
  material.emissiveColor = color("#11151c");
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
