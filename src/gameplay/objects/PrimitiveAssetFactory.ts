import {
  Color3,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Vector3,
} from "@babylonjs/core";
import type { CollectibleDefinition } from "../../data/objects";

export class PrimitiveAssetFactory {
  private readonly materials = new Map<string, StandardMaterial>();

  constructor(private readonly scene: Scene) {}

  create(definition: CollectibleDefinition, name: string): Mesh {
    const size = definition.size;
    let mesh: Mesh;
    switch (definition.shape) {
      case "sphere":
        mesh = MeshBuilder.CreateSphere(
          name,
          { diameter: size * 1.3, segments: 12 },
          this.scene,
        );
        break;
      case "cylinder":
        mesh = MeshBuilder.CreateCylinder(
          name,
          { height: size * 1.65, diameter: size * 0.82, tessellation: 12 },
          this.scene,
        );
        break;
      case "capsule":
        mesh = MeshBuilder.CreateCapsule(
          name,
          { height: size * 1.7, radius: size * 0.36, tessellation: 10 },
          this.scene,
        );
        mesh.rotation.z = Math.PI / 2;
        break;
      case "torus":
        mesh = MeshBuilder.CreateTorus(
          name,
          {
            diameter: size * 1.25,
            thickness: size * 0.22,
            tessellation: 18,
          },
          this.scene,
        );
        mesh.scaling.z = 0.45;
        break;
      case "panel":
        mesh = MeshBuilder.CreateBox(
          name,
          { width: size * 2.3, height: size * 0.12, depth: size * 0.95 },
          this.scene,
        );
        break;
      default:
        mesh = MeshBuilder.CreateBox(
          name,
          { size, width: size * 1.25 },
          this.scene,
        );
    }
    mesh.material = this.getMaterial(definition);
    mesh.isPickable = false;
    this.addSilhouetteDetails(mesh, definition);
    return mesh;
  }

  private getMaterial(definition: CollectibleDefinition): StandardMaterial {
    const existing = this.materials.get(definition.id);
    if (existing) return existing;
    const material = new StandardMaterial(
      `material-${definition.id}`,
      this.scene,
    );
    material.diffuseColor = Color3.FromHexString(definition.color);
    material.specularColor = new Color3(0.35, 0.42, 0.5);
    material.roughness = 0.64;
    if (definition.emissiveColor) {
      material.emissiveColor = Color3.FromHexString(
        definition.emissiveColor,
      ).scale(0.32);
    }
    this.materials.set(definition.id, material);
    return material;
  }

  private addSilhouetteDetails(
    parent: Mesh,
    definition: CollectibleDefinition,
  ): void {
    const accentMaterial = new StandardMaterial(
      `${parent.name}-accent-material`,
      this.scene,
    );
    accentMaterial.diffuseColor = definition.category === "hazard"
      ? Color3.FromHexString("#ff392f")
      : Color3.FromHexString("#d9f5ff");
    accentMaterial.emissiveColor = accentMaterial.diffuseColor.scale(
      definition.category === "hazard" || definition.propulsionId ? 0.8 : 0.12,
    );

    if (definition.id === "rubber_duck") {
      const beak = MeshBuilder.CreateBox(
        `${parent.name}-beak`,
        { width: 0.32, height: 0.13, depth: 0.22 },
        this.scene,
      );
      beak.position = new Vector3(0, 0.08, 0.35);
      beak.parent = parent;
      beak.material = accentMaterial;
    } else if (definition.propulsionId) {
      const nozzle = MeshBuilder.CreateCylinder(
        `${parent.name}-nozzle`,
        {
          height: definition.size * 0.42,
          diameter: definition.size * 0.28,
          tessellation: 10,
        },
        this.scene,
      );
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.z = -definition.size * 0.72;
      nozzle.parent = parent;
      nozzle.material = accentMaterial;
    } else if (definition.id === "camera") {
      const lens = MeshBuilder.CreateCylinder(
        `${parent.name}-lens`,
        { height: 0.18, diameter: 0.32, tessellation: 16 },
        this.scene,
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.z = definition.size * 0.58;
      lens.parent = parent;
      lens.material = accentMaterial;
    } else if (definition.id === "toolbox") {
      const handle = MeshBuilder.CreateTorus(
        `${parent.name}-handle`,
        { diameter: 0.42, thickness: 0.08, tessellation: 12 },
        this.scene,
      );
      handle.scaling.y = 0.55;
      handle.position.y = definition.size * 0.65;
      handle.parent = parent;
      handle.material = accentMaterial;
    } else if (definition.id === "cubesat") {
      for (const direction of [-1, 1]) {
        const panel = MeshBuilder.CreateBox(
          `${parent.name}-panel-${direction}`,
          { width: 0.7, height: 0.06, depth: 0.45 },
          this.scene,
        );
        panel.position.x = direction * definition.size * 0.88;
        panel.parent = parent;
        panel.material = accentMaterial;
      }
    } else if (definition.category === "hazard") {
      const beacon = MeshBuilder.CreateSphere(
        `${parent.name}-beacon`,
        { diameter: definition.size * 0.24, segments: 8 },
        this.scene,
      );
      beacon.position.y = definition.size * 0.62;
      beacon.parent = parent;
      beacon.material = accentMaterial;
    }
  }
}
