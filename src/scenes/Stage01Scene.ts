import HavokPhysics from "@babylonjs/havok";
import "@babylonjs/loaders/glTF";
import {
  AbstractEngine,
  ArcRotateCamera,
  Axis,
  Color3,
  Color4,
  GlowLayer,
  HavokPlugin,
  LinesMesh,
  Matrix,
  Mesh,
  MeshBuilder,
  PhysicsAggregate,
  PhysicsMotionType,
  PhysicsShapeType,
  Quaternion,
  Scene,
  SceneLoader,
  StandardMaterial,
  UniversalCamera,
  Vector3,
} from "@babylonjs/core";
import type { SceneScreen, ScreenServices } from "../app/SceneScreen";
import {
  addSpaceLighting,
  createEarth,
  createMoon,
  createStarfield,
  type EarthVisual,
} from "../celestial/CelestialEnvironment";
import {
  calculateAggregateMass,
  type AttachedMass,
} from "../gameplay/attachment/AggregateMassModel";
import {
  isWithinAttachmentBoundary,
  checkAttachmentEligibility,
  growthTierForScore,
} from "../gameplay/attachment/AttachmentSystem";
import { PrimitiveAssetFactory } from "../gameplay/objects/PrimitiveAssetFactory";
import { normalizeGameplayKey } from "../gameplay/player/InputBindings";
import {
  alignmentAngleRadians,
  emergencyBrakeForceN,
  retrogradeDirection,
  retrogradeSteering,
  trajectoryHorizonSeconds,
  trajectoryPoints,
} from "../gameplay/player/FlightAssist";
import { ScoreSystem } from "../gameplay/stage/ScoreSystem";
import { StageStateMachine } from "../gameplay/stage/StageStateMachine";
import {
  collectDueStageEvents,
  STAGE_EVENT_TIMELINE,
  type StageEventId,
} from "../gameplay/stage/StageEventTimeline";
import {
  COLLECTIBLE_BY_ID,
  type CollectibleDefinition,
} from "../data/objects";
import {
  PROPULSION_BY_ID,
  type PropulsionDefinition,
} from "../data/propulsion";
import { STAGE_01, STAGE_01_SPAWNS } from "../data/stage01";

interface FreeItem {
  readonly definition: CollectibleDefinition;
  readonly mesh: Mesh;
  readonly aggregate: PhysicsAggregate;
  hazardCooldownS: number;
}

interface AttachedItem {
  readonly definition: CollectibleDefinition;
  readonly mesh: Mesh;
  readonly localPosition: Vector3;
  capacity: number;
  lastUsedS: number;
}

const BODY_MASS_KG = 90;
const PLAYER_CAPSULE_RADIUS_M = 0.58;
const PLAYER_CAPSULE_HALF_SEGMENT_M = 0.38;
const ATTACHMENT_CONTACT_MARGIN_M = 0.08;
const SUIT_THRUSTER_ID = "water_jet";
const WORLD_LAYER = 0x0fffffff;
const SELF_LAYER = 0x10000000;

type CameraMode = "third-person" | "first-person";
type RetrogradeMode = "idle" | "turning" | "locked";
type EmergencyStopMode = "idle" | "turning" | "braking";

const EMERGENCY_STOP_SPEED_MPS = 0.05;
const EMERGENCY_STOP_COMPLETE_SPEED_MPS = 0.01;
const EMERGENCY_STOP_ALIGNMENT_RADIANS = (3 * Math.PI) / 180;

export class Stage01Scene implements SceneScreen {
  readonly scene: Scene;
  private readonly physicsPlugin: HavokPlugin;
  private readonly player: Mesh;
  private readonly playerAggregate: PhysicsAggregate;
  private playerFallbackVisual: Mesh | null = null;
  private playerModelLoaded = false;
  private readonly thirdPersonTarget: Mesh;
  private readonly thirdPersonCamera: ArcRotateCamera;
  private readonly firstPersonCamera: UniversalCamera;
  private readonly ring: Mesh;
  private readonly ringArrow: Mesh;
  private readonly exhaust: Mesh;
  private trajectoryLine: LinesMesh;
  private thrustDirectionLine: LinesMesh;
  private readonly thrustDirectionMarker: Mesh;
  private readonly trajectoryMarkers: Mesh[] = [];
  private readonly retrogradeTargetMarker: Mesh;
  private readonly earth: EarthVisual;
  private readonly glow: GlowLayer;
  private readonly hudStats: HTMLElement;
  private readonly objectivePanel: HTMLElement;
  private readonly propulsionPanel: HTMLElement;
  private readonly motionDebugPanel: HTMLElement;
  private readonly cameraButton: HTMLButtonElement;
  private readonly retrogradeButton: HTMLButtonElement;
  private readonly emergencyStopButton: HTMLButtonElement;
  private readonly emergencyStopNotice: HTMLElement;
  private readonly flightGuideStatus: HTMLElement;
  private readonly warning: HTMLElement;
  private readonly stateMachine = new StageStateMachine();
  private readonly score = new ScoreSystem();
  private readonly freeItems: FreeItem[] = [];
  private readonly attachedItems: AttachedItem[] = [];
  private readonly staticAggregates: PhysicsAggregate[] = [];
  private readonly rotatingPanels: Array<{
    readonly mesh: Mesh;
    readonly aggregate: PhysicsAggregate;
    readonly direction: number;
  }> = [];
  private readonly keys = new Set<string>();
  private readonly usedPropulsion = new Set<string>();
  private readonly disposers: Array<() => void> = [];
  private readonly triggeredEvents = new Set<StageEventId>();
  private elapsedS = 0;
  private massScore = 0;
  private integrity = 100;
  private selectedDeviceIndex = 0;
  private pulseRequested = false;
  private ringActivationAtS: number | null = null;
  private ringOpen = false;
  private completed = false;
  private paused = false;
  private lastHudUpdateS = -1;
  private lastPlayerZ = 0;
  private growthTier = 0;
  private lastEvent: StageEventId | null = null;
  private finalSignalBoost = false;
  private cameraMode: CameraMode = "third-person";
  private freeLookPointerId: number | null = null;
  private freeLookLastX = 0;
  private freeLookLastY = 0;
  private retrogradeMode: RetrogradeMode = "idle";
  private retrogradeTarget: Vector3 | null = null;
  private retrogradeAlignmentDeg = 180;
  private emergencyStopMode: EmergencyStopMode = "idle";
  private emergencyStopTarget: Vector3 | null = null;

  private constructor(
    engine: AbstractEngine,
    private readonly canvas: HTMLCanvasElement,
    private readonly services: ScreenServices,
    physicsPlugin: HavokPlugin,
  ) {
    this.physicsPlugin = physicsPlugin;
    this.scene = new Scene(engine);
    this.scene.clearColor = new Color4(0.002, 0.007, 0.025, 1);
    this.scene.enablePhysics(Vector3.Zero(), this.physicsPlugin);
    this.scene.getPhysicsEngine()?.setTimeStep(1 / 60);

    createStarfield(this.scene, 150, services.qualityPreset.starCount);
    addSpaceLighting(this.scene);
    this.glow = new GlowLayer("stage-glow", this.scene, {
      blurKernelSize: services.qualityPreset.bloomKernelSize,
    });
    this.glow.intensity = services.qualityPreset.bloomEnabled ? 0.72 : 0;

    this.earth = createEarth(this.scene, {
      radius: 150,
      position: new Vector3(0, -180, 20),
      name: "stage-earth",
      textureSize: services.qualityPreset.earthTextureSize,
    });
    createMoon(this.scene, new Vector3(-54, 42, 90), 5);

    this.player = this.createPlayer();
    this.player.position.set(0, 0, 0);
    this.player.rotationQuaternion = Quaternion.Identity();
    this.playerAggregate = new PhysicsAggregate(
      this.player,
      PhysicsShapeType.CAPSULE,
      {
        mass: BODY_MASS_KG,
        friction: 0.25,
        restitution: 0.25,
        radius: PLAYER_CAPSULE_RADIUS_M,
        pointA: new Vector3(0, -PLAYER_CAPSULE_HALF_SEGMENT_M, 0),
        pointB: new Vector3(0, PLAYER_CAPSULE_HALF_SEGMENT_M, 0),
      },
      this.scene,
    );
    this.playerAggregate.body.setLinearDamping(0);
    this.playerAggregate.body.setAngularDamping(0.08);

    this.thirdPersonTarget = new Mesh("third-person-camera-target", this.scene);
    this.thirdPersonTarget.parent = this.player;
    this.thirdPersonTarget.position.set(0, 0.42, 0);
    this.thirdPersonTarget.isVisible = false;

    this.thirdPersonCamera = new ArcRotateCamera(
      "stage-third-person-camera",
      -Math.PI / 2,
      1.27,
      10.5,
      this.thirdPersonTarget.getAbsolutePosition(),
      this.scene,
    );
    this.thirdPersonCamera.lockedTarget = this.thirdPersonTarget;
    this.thirdPersonCamera.lowerRadiusLimit = 6;
    this.thirdPersonCamera.upperRadiusLimit = 17;
    this.thirdPersonCamera.lowerBetaLimit = 0.35;
    this.thirdPersonCamera.upperBetaLimit = 2.75;
    this.thirdPersonCamera.panningSensibility = 0;
    this.thirdPersonCamera.wheelPrecision = 28;
    this.thirdPersonCamera.inertia = 0.72;
    this.thirdPersonCamera.layerMask = WORLD_LAYER | SELF_LAYER;
    this.thirdPersonCamera.inputs.removeByType("ArcRotateCameraPointersInput");
    this.thirdPersonCamera.attachControl(canvas, true);

    this.firstPersonCamera = new UniversalCamera(
      "stage-first-person-camera",
      new Vector3(0, 1.45, -4.4),
      this.scene,
    );
    this.firstPersonCamera.parent = this.player;
    this.firstPersonCamera.minZ = 0.08;
    this.firstPersonCamera.fov = 0.88;
    this.firstPersonCamera.layerMask = WORLD_LAYER | SELF_LAYER;
    this.firstPersonCamera.inputs.removeByType("FreeCameraKeyboardMoveInput");
    this.firstPersonCamera.inputs.removeByType("FreeCameraMouseInput");
    this.scene.activeCamera = this.thirdPersonCamera;

    this.exhaust = this.createExhaust();
    const guides = this.createFlightGuides();
    this.trajectoryLine = guides.trajectory;
    this.thrustDirectionLine = guides.thrust;
    this.thrustDirectionMarker = guides.thrustMarker;
    this.retrogradeTargetMarker = guides.target;
    this.ring = this.createRecoveryRing();
    this.ringArrow = this.createRingArrow();
    this.createStationStructures();
    this.spawnItems();

    const ui = this.buildUi();
    this.hudStats = ui.stats;
    this.objectivePanel = ui.objective;
    this.propulsionPanel = ui.propulsion;
    this.motionDebugPanel = ui.motionDebug;
    this.cameraButton = ui.cameraButton;
    this.retrogradeButton = ui.retrogradeButton;
    this.emergencyStopButton = ui.emergencyStopButton;
    this.emergencyStopNotice = ui.emergencyStopNotice;
    this.flightGuideStatus = ui.flightGuideStatus;
    this.warning = ui.warning;

    this.installControls(canvas);
    this.stateMachine.begin();
    this.services.announce(
      "노란 이동 예상선으로 표류 방향을 확인하세요. R은 역분사 정렬, V는 시점 전환입니다.",
      { durationMs: 6200 },
    );
    const previewEvent = import.meta.env.DEV
      ? new URLSearchParams(window.location.search).get("event")
      : null;
    const preview = STAGE_EVENT_TIMELINE.find(
      (event) => event.id === previewEvent,
    );
    if (preview) this.elapsedS = preview.atS;
    if (
      import.meta.env.DEV &&
      new URLSearchParams(window.location.search).has("assistTest")
    ) {
      const qaVelocity = new Vector3(0, 0, 4);
      this.playerAggregate.body.setLinearVelocity(qaVelocity);
      this.freeItems.forEach((item) => {
        item.aggregate.body.setLinearVelocity(
          item.definition.id === "water_gun"
            ? qaVelocity
            : item.aggregate.body.getLinearVelocity(),
        );
      });
    }
    this.updateFlightGuides();
    this.updateHud(true);
  }

  static async create(
    engine: AbstractEngine,
    canvas: HTMLCanvasElement,
    services: ScreenServices,
  ): Promise<Stage01Scene> {
    const havok = await HavokPhysics();
    const plugin = new HavokPlugin(true, havok);
    const stage = new Stage01Scene(engine, canvas, services, plugin);
    await stage.loadAstronautModel();
    return stage;
  }

  update(deltaS: number): void {
    if (this.completed || this.paused) {
      this.exhaust.setEnabled(false);
      this.services.audio.setThruster(false);
      return;
    }
    this.elapsedS += deltaS;
    this.earth.update(deltaS);
    this.updateControls(deltaS);
    this.updateFreeItems(deltaS);
    this.updateObjective();
    this.updateRecoveryRing(deltaS);
    this.updateBoundary();
    this.updateTimedEvents();
    this.updateFlightGuides();
    this.updateHud();
    this.lastPlayerZ = this.player.position.z;

    if (this.elapsedS >= STAGE_01.timeLimitS) {
      this.stateMachine.timeExpired(this.massScore >= STAGE_01.targetMassScore);
      this.finish(
        this.massScore >= STAGE_01.targetMassScore
          ? "emergency-recovery"
          : "failure",
      );
    } else if (this.integrity <= 0) {
      this.finish("failure");
    }
  }

  renderText(): Record<string, unknown> {
    const linearVelocity = this.playerAggregate.body.getLinearVelocity();
    const angularVelocity = this.playerAggregate.body.getAngularVelocity();
    const devices = this.propulsionItems();
    return {
      mode: "stage-01",
      coordinateSystem:
        "Babylon left-handed local orbital frame in meters: +Y up/cross-track, +Z route/prograde, Earth is below toward -Y. Player starts at origin.",
      phase: this.stateMachine.phase,
      paused: this.paused,
      timer: {
        elapsedS: Number(this.elapsedS.toFixed(2)),
        remainingS: Number(
          Math.max(0, STAGE_01.timeLimitS - this.elapsedS).toFixed(2),
        ),
      },
      visual: {
        earthTexture: {
          format: "KTX2 ETC1S",
          size: this.earth.textureState.size,
          dayLoaded: this.earth.textureState.dayLoaded,
          nightLoaded: this.earth.textureState.nightLoaded,
          cloudLoaded: this.earth.textureState.cloudLoaded,
          citiesLoaded: this.earth.textureState.citiesLoaded,
          cityCount: this.earth.textureState.cityCount,
        },
        quality: this.services.qualityPreset.level,
        bloom: this.glow.intensity > 0,
        cameraMode: this.cameraMode,
        cameraLookDeg: {
          horizontal: Number(
            this.toDegrees(
              this.cameraMode === "third-person"
                ? this.thirdPersonCamera.alpha
                : this.firstPersonCamera.rotation.y,
            ).toFixed(1),
          ),
          vertical: Number(
            this.toDegrees(
              this.cameraMode === "third-person"
                ? this.thirdPersonCamera.beta
                : this.firstPersonCamera.rotation.x,
            ).toFixed(1),
          ),
        },
        playerModel: {
          source: "astronaut.glb",
          loaded: this.playerModelLoaded,
        },
        flightGuides: {
          trajectoryVisible:
            linearVelocity.lengthSquared() >= 0.05 * 0.05,
          thrustDirection: this.vectorState(
            this.player.getDirection(Axis.Z).normalize(),
          ),
        },
      },
      flightAssist: {
        retrogradeMode: this.retrogradeMode,
        targetDirection: this.retrogradeTarget
          ? this.vectorState(this.retrogradeTarget)
          : null,
        alignmentDeg: Number(this.retrogradeAlignmentDeg.toFixed(1)),
        emergencyStop: {
          mode: this.emergencyStopMode,
          controlsLocked: this.emergencyStopMode !== "idle",
          targetDirection: this.emergencyStopTarget
            ? this.vectorState(this.emergencyStopTarget)
            : null,
        },
      },
      timedEvents: {
        triggered: [...this.triggeredEvents],
        last: this.lastEvent,
        rotatingPanels: this.triggeredEvents.has("panel-spin"),
        debrisWave: this.triggeredEvents.has("debris-wave"),
        earthShadow: this.triggeredEvents.has("earth-shadow"),
      },
      player: {
        position: this.vectorState(this.player.position),
        velocity: this.vectorState(linearVelocity),
        speedMps: Number(linearVelocity.length().toFixed(3)),
        angularVelocity: this.vectorState(angularVelocity),
        forward: this.vectorState(
          this.player.getDirection(Axis.Z).normalize(),
        ),
        rotationQuaternion: this.player.rotationQuaternion
          ? {
              x: Number(this.player.rotationQuaternion.x.toFixed(3)),
              y: Number(this.player.rotationQuaternion.y.toFixed(3)),
              z: Number(this.player.rotationQuaternion.z.toFixed(3)),
              w: Number(this.player.rotationQuaternion.w.toFixed(3)),
            }
          : null,
        integrity: this.integrity,
        clusterMassKg: Number(this.aggregateMass().totalMassKg.toFixed(1)),
        growthTier: this.growthTier,
      },
      objective: {
        massScore: this.massScore,
        targetMassScore: STAGE_01.targetMassScore,
        propulsionTypesUsed: this.usedPropulsion.size,
        targetPropulsionTypes: 2,
        ringOpen: this.ringOpen,
        ringPosition: this.vectorState(this.ring.position),
        recoveryMaxSpeedMps: STAGE_01.recoveryMaxSpeedMps,
      },
      selectedDevice:
        devices.length === 0
          ? null
          : {
              id: devices[this.selectedDeviceIndex % devices.length]?.definition
                .propulsionId,
              capacity: Number(
                (devices[this.selectedDeviceIndex % devices.length]?.capacity ?? 0).toFixed(
                  2,
                ),
              ),
            },
      attached: this.attachedItems.map((item) => ({
        id: item.definition.id,
        name: item.definition.displayName,
        localPosition: this.vectorState(item.localPosition),
        visible: item.mesh.isEnabled(),
      })),
      nearbyFreeItems: this.freeItems
        .filter((item) => Vector3.Distance(item.mesh.position, this.player.position) < 16)
        .map((item) => ({
          id: item.definition.id,
          name: item.definition.displayName,
          category: item.definition.category,
          position: this.vectorState(item.mesh.position),
          velocity: this.vectorState(item.aggregate.body.getLinearVelocity()),
        })),
      controls: {
        rotate: ["w", "a", "s", "d", "q", "e"],
        thrust: "space or left_mouse_button",
        selectDevice: "mouse_wheel or digits",
        retrogradeAlign: "r",
        cameraMode: "v",
        freeLook: "right_mouse_drag",
        pause: "escape",
        fullscreen: "f",
      },
      inputDebug: {
        rotation: this.vectorState(this.rotationInputState()),
        thrustHeld: this.keys.has(" ") || this.keys.has("mouse0"),
      },
    };
  }

  dispose(): void {
    this.services.audio.setThruster(false);
    this.disposers.forEach((dispose) => dispose());
    this.staticAggregates.forEach((aggregate) => aggregate.dispose());
    this.freeItems.forEach((item) => item.aggregate.dispose());
    this.playerAggregate.dispose();
    this.scene.dispose();
  }

  private createPlayer(): Mesh {
    const physicsRoot = MeshBuilder.CreateCapsule(
      "astronaut-physics-root",
      { height: 1.8, radius: 0.52, tessellation: 16 },
      this.scene,
    );
    physicsRoot.isVisible = false;
    physicsRoot.layerMask = SELF_LAYER;

    const body = MeshBuilder.CreateCapsule(
      "astronaut-fallback-body",
      { height: 1.8, radius: 0.52, tessellation: 16 },
      this.scene,
    );
    body.parent = physicsRoot;
    this.playerFallbackVisual = body;
    const suit = new StandardMaterial("astronaut-suit", this.scene);
    suit.diffuseColor = Color3.FromHexString("#e6eef4");
    suit.specularColor = Color3.FromHexString("#8aa4b9");
    body.material = suit;

    const visor = MeshBuilder.CreateSphere(
      "astronaut-visor",
      { diameter: 0.58, segments: 16 },
      this.scene,
    );
    visor.scaling.z = 0.45;
    visor.position.set(0, 0.48, 0.38);
    visor.parent = body;
    const visorMaterial = new StandardMaterial("visor-material", this.scene);
    visorMaterial.diffuseColor = Color3.FromHexString("#17334c");
    visorMaterial.emissiveColor = Color3.FromHexString("#3c91be").scale(0.35);
    visorMaterial.specularColor = Color3.FromHexString("#d4f4ff");
    visor.material = visorMaterial;

    const backpack = MeshBuilder.CreateBox(
      "astronaut-backpack",
      { width: 0.68, height: 0.82, depth: 0.34 },
      this.scene,
    );
    backpack.position.set(0, 0.03, -0.54);
    backpack.parent = body;
    backpack.material = suit;

    const stripeMaterial = new StandardMaterial("suit-stripe", this.scene);
    stripeMaterial.diffuseColor = Color3.FromHexString("#f27c3b");
    stripeMaterial.emissiveColor = Color3.FromHexString("#ff8a45").scale(0.25);
    for (const side of [-1, 1]) {
      const stripe = MeshBuilder.CreateBox(
        `suit-stripe-${side}`,
        { width: 0.1, height: 0.64, depth: 0.56 },
        this.scene,
      );
      stripe.position.set(side * 0.35, -0.15, 0.04);
      stripe.parent = body;
      stripe.material = stripeMaterial;
    }

    const directionMarker = MeshBuilder.CreateCylinder(
      "astronaut-forward-marker",
      {
        height: 0.72,
        diameterTop: 0,
        diameterBottom: 0.26,
        tessellation: 6,
      },
      this.scene,
    );
    directionMarker.rotation.x = Math.PI / 2;
    directionMarker.position.set(0, -0.28, 0.88);
    directionMarker.parent = body;
    directionMarker.material = stripeMaterial;

    body.layerMask = SELF_LAYER;
    body.getChildMeshes().forEach((mesh) => {
      mesh.layerMask = SELF_LAYER;
    });
    return physicsRoot;
  }

  private async loadAstronautModel(): Promise<void> {
    try {
      const result = await SceneLoader.ImportMeshAsync(
        null,
        "/assets/models/",
        "astronaut.glb",
        this.scene,
      );
      const anchor = new Mesh("astronaut-model-anchor", this.scene);
      anchor.parent = this.player;
      anchor.scaling.setAll(1.8);
      anchor.layerMask = SELF_LAYER;

      result.meshes
        .filter((mesh) => mesh.parent === null)
        .forEach((mesh) => {
          mesh.parent = anchor;
        });
      result.meshes.forEach((mesh) => {
        mesh.layerMask = SELF_LAYER;
        mesh.isPickable = false;
      });

      this.playerFallbackVisual?.setEnabled(false);
      this.playerModelLoaded = true;
      this.updateHud(true);
    } catch (error) {
      console.warn(
        "Astronaut GLB load failed; keeping the primitive fallback.",
        error,
      );
    }
  }

  private createExhaust(): Mesh {
    const exhaust = MeshBuilder.CreateCylinder(
      "thruster-exhaust",
      { height: 2.4, diameterTop: 0.08, diameterBottom: 0.42, tessellation: 12 },
      this.scene,
    );
    exhaust.rotation.x = Math.PI / 2;
    exhaust.parent = this.player;
    exhaust.position.set(0, 0.12, -1.65);
    const material = new StandardMaterial("exhaust-material", this.scene);
    material.disableLighting = true;
    material.emissiveColor = Color3.FromHexString("#7deaff");
    material.alpha = 0.68;
    exhaust.material = material;
    exhaust.layerMask = SELF_LAYER;
    exhaust.setEnabled(false);
    return exhaust;
  }

  private createFlightGuides(): {
    trajectory: LinesMesh;
    thrust: LinesMesh;
    thrustMarker: Mesh;
    target: Mesh;
  } {
    const origin = this.player.position.clone();
    const trajectory = MeshBuilder.CreateLines(
      "velocity-trajectory",
      {
        points: [origin, origin],
        updatable: true,
        useVertexAlpha: true,
      },
      this.scene,
    );
    trajectory.color = Color3.FromHexString("#ffd166");
    trajectory.alpha = 0.88;
    trajectory.isPickable = false;
    trajectory.alwaysSelectAsActiveMesh = true;

    const thrust = MeshBuilder.CreateLines(
      "thrust-direction",
      {
        points: [origin, origin.add(Vector3.Forward().scale(6))],
        updatable: true,
        useVertexAlpha: true,
      },
      this.scene,
    );
    thrust.color = Color3.FromHexString("#69dcff");
    thrust.alpha = 0.92;
    thrust.isPickable = false;
    thrust.alwaysSelectAsActiveMesh = true;

    const thrustMarker = MeshBuilder.CreateSphere(
      "thrust-direction-marker",
      { diameter: 0.28, segments: 8 },
      this.scene,
    );
    const thrustMarkerMaterial = new StandardMaterial(
      "thrust-direction-marker-material",
      this.scene,
    );
    thrustMarkerMaterial.disableLighting = true;
    thrustMarkerMaterial.emissiveColor = Color3.FromHexString("#69dcff");
    thrustMarker.material = thrustMarkerMaterial;
    thrustMarker.isPickable = false;

    const markerMaterial = new StandardMaterial(
      "trajectory-marker-material",
      this.scene,
    );
    markerMaterial.disableLighting = true;
    markerMaterial.emissiveColor = Color3.FromHexString("#ffd166");
    for (let second = 1; second <= 6; second += 1) {
      const marker = MeshBuilder.CreateSphere(
        `trajectory-marker-${second}`,
        { diameter: second % 3 === 0 ? 0.22 : 0.13, segments: 6 },
        this.scene,
      );
      marker.material = markerMaterial;
      marker.isPickable = false;
      marker.setEnabled(false);
      this.trajectoryMarkers.push(marker);
    }

    const target = MeshBuilder.CreateTorus(
      "retrograde-target",
      { diameter: 0.85, thickness: 0.09, tessellation: 24 },
      this.scene,
    );
    const targetMaterial = new StandardMaterial(
      "retrograde-target-material",
      this.scene,
    );
    targetMaterial.disableLighting = true;
    targetMaterial.emissiveColor = Color3.FromHexString("#77ffd2");
    target.material = targetMaterial;
    target.billboardMode = Mesh.BILLBOARDMODE_ALL;
    target.isPickable = false;
    target.setEnabled(false);
    return { trajectory, thrust, thrustMarker, target };
  }

  private createRecoveryRing(): Mesh {
    const ring = MeshBuilder.CreateTorus(
      "recovery-ring",
      { diameter: 8.5, thickness: 0.42, tessellation: 48 },
      this.scene,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0, 44);
    const material = new StandardMaterial("recovery-ring-material", this.scene);
    material.disableLighting = true;
    material.emissiveColor = Color3.FromHexString("#31506c");
    material.diffuseColor = Color3.FromHexString("#22384c");
    ring.material = material;
    return ring;
  }

  private createRingArrow(): Mesh {
    const arrow = MeshBuilder.CreateCylinder(
      "ring-arrow",
      { height: 1.8, diameterTop: 0, diameterBottom: 1.1, tessellation: 4 },
      this.scene,
    );
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(0, 5.6, 43.8);
    const material = new StandardMaterial("ring-arrow-material", this.scene);
    material.disableLighting = true;
    material.emissiveColor = Color3.FromHexString("#446277");
    arrow.material = material;
    return arrow;
  }

  private createStationStructures(): void {
    const material = new StandardMaterial("station-material", this.scene);
    material.diffuseColor = Color3.FromHexString("#4f6073");
    material.specularColor = Color3.FromHexString("#8092a8");
    const accent = new StandardMaterial("station-accent", this.scene);
    accent.diffuseColor = Color3.FromHexString("#173d71");
    accent.emissiveColor = Color3.FromHexString("#1d65bd").scale(0.25);

    const structures: Array<{
      position: Vector3;
      size: { width: number; height: number; depth: number };
      material: StandardMaterial;
    }> = [
      {
        position: new Vector3(-7.5, 0, 16),
        size: { width: 0.7, height: 8, depth: 12 },
        material,
      },
      {
        position: new Vector3(7.5, 0, 16),
        size: { width: 0.7, height: 8, depth: 12 },
        material,
      },
      {
        position: new Vector3(0, 6.2, 28),
        size: { width: 18, height: 0.45, depth: 5 },
        material: accent,
      },
      {
        position: new Vector3(0, -6.2, 28),
        size: { width: 18, height: 0.45, depth: 5 },
        material: accent,
      },
    ];
    structures.forEach((structure, index) => {
      const mesh = MeshBuilder.CreateBox(
        `station-${index}`,
        structure.size,
        this.scene,
      );
      mesh.position.copyFrom(structure.position);
      mesh.material = structure.material;
      const aggregate = new PhysicsAggregate(
        mesh,
        PhysicsShapeType.BOX,
        { mass: 0, friction: 0.35, restitution: 0.35 },
        this.scene,
      );
      if (index >= 2) {
        mesh.rotationQuaternion = Quaternion.Identity();
        aggregate.body.setMotionType(PhysicsMotionType.ANIMATED);
        this.rotatingPanels.push({
          mesh,
          aggregate,
          direction: index === 2 ? 1 : -1,
        });
      }
      this.staticAggregates.push(aggregate);
    });
  }

  private spawnItems(): void {
    STAGE_01_SPAWNS.forEach((spawn, index) => {
      this.spawnFreeItem(
        spawn.definitionId,
        new Vector3(...spawn.position),
        new Vector3(...spawn.velocity),
        `initial-${index}`,
      );
    });
  }

  private spawnFreeItem(
    definitionId: string,
    position: Vector3,
    velocity: Vector3,
    suffix: string,
  ): void {
    const definition = COLLECTIBLE_BY_ID.get(definitionId);
    if (!definition) throw new Error(`Unknown collectible ${definitionId}`);
    const index = this.freeItems.length;
    const factory = new PrimitiveAssetFactory(this.scene);
    const mesh = factory.create(definition, `${definition.id}-${suffix}`);
    mesh.position.copyFrom(position);
    mesh.rotationQuaternion = Quaternion.RotationYawPitchRoll(
      index * 0.47,
      index * 0.31,
      index * 0.21,
    );
    const aggregate = new PhysicsAggregate(
      mesh,
      PhysicsShapeType.SPHERE,
      {
        mass: definition.massKg,
        friction: 0.2,
        restitution: definition.category === "hazard" ? 0.75 : 0.35,
        radius: definition.size * 0.62,
      },
      this.scene,
    );
    aggregate.body.setLinearDamping(0);
    aggregate.body.setAngularDamping(0);
    aggregate.body.setLinearVelocity(velocity);
    aggregate.body.setAngularVelocity(
      new Vector3(
        ((index % 3) - 1) * 0.12,
        ((index % 5) - 2) * 0.08,
        ((index % 7) - 3) * 0.06,
      ),
    );
    this.freeItems.push({
      definition,
      mesh,
      aggregate,
      hazardCooldownS: 0,
    });
  }

  private buildUi(): {
    layer: HTMLElement;
    stats: HTMLElement;
    objective: HTMLElement;
    propulsion: HTMLElement;
    motionDebug: HTMLElement;
    cameraButton: HTMLButtonElement;
    retrogradeButton: HTMLButtonElement;
    emergencyStopButton: HTMLButtonElement;
    emergencyStopNotice: HTMLElement;
    flightGuideStatus: HTMLElement;
    warning: HTMLElement;
  } {
    const layer = document.createElement("div");
    layer.className = "hud";
    layer.innerHTML = `
      <div class="hud-top">
        <div class="hud-cluster" data-stats></div>
        <button class="hud-button" data-menu>메뉴</button>
      </div>
      <section class="mission-panel" data-objective></section>
      <aside class="motion-debug-panel" data-motion-debug></aside>
      <div class="crosshair"></div>
      <div class="emergency-stop-notice" data-emergency-stop-notice hidden>긴급멈춤 잠시 제어불가</div>
      <div class="warning-banner" data-warning hidden></div>
      <div class="propulsion-panel" data-propulsion></div>
      <aside class="flight-assist-panel">
        <div class="flight-guide-status" data-flight-guide-status></div>
        <div class="flight-assist-actions">
          <button class="hud-button" data-camera-mode>시점 · 3인칭 [V]</button>
          <button class="hud-button retrograde-button" data-retrograde>역분사 정렬 [R]</button>
          <button class="hud-button emergency-stop-button" data-emergency-stop>긴급멈춤</button>
        </div>
      </aside>
    `;
    this.services.uiRoot.append(layer);
    if (
      import.meta.env.DEV &&
      new URLSearchParams(window.location.search).has("debug")
    ) {
      const debug = document.createElement("button");
      debug.className = "hud-button";
      debug.dataset.debugSuccess = "true";
      debug.style.position = "absolute";
      debug.style.right = "26px";
      debug.style.bottom = "26px";
      debug.textContent = "DEV: 회수 흐름";
      layer.append(debug);
      const prepareSuccess = (): void => {
        this.massScore = STAGE_01.targetMassScore;
        this.usedPropulsion.add("water_jet");
        this.usedPropulsion.add("duck_pulse");
        this.ringActivationAtS = this.elapsedS;
        this.ring.position.copyFrom(
          this.player.position.add(new Vector3(0, 0, 2.5)),
        );
        this.ringArrow.position.copyFrom(
          this.ring.position.add(new Vector3(0, 5.6, -0.2)),
        );
        this.lastPlayerZ = this.player.position.z;
        this.playerAggregate.body.setLinearVelocity(new Vector3(0, 0, 0.9));
        this.services.toast("개발 검증: 회수 링 접근 상태를 준비했습니다.");
      };
      debug.addEventListener("click", prepareSuccess);
      this.disposers.push(() =>
        debug.removeEventListener("click", prepareSuccess),
      );
    }
    const stats = layer.querySelector<HTMLElement>("[data-stats]");
    const objective = layer.querySelector<HTMLElement>("[data-objective]");
    const propulsion = layer.querySelector<HTMLElement>("[data-propulsion]");
    const motionDebug = layer.querySelector<HTMLElement>("[data-motion-debug]");
    const cameraButton = layer.querySelector<HTMLButtonElement>(
      "[data-camera-mode]",
    );
    const retrogradeButton = layer.querySelector<HTMLButtonElement>(
      "[data-retrograde]",
    );
    const emergencyStopButton = layer.querySelector<HTMLButtonElement>(
      "[data-emergency-stop]",
    );
    const emergencyStopNotice = layer.querySelector<HTMLElement>(
      "[data-emergency-stop-notice]",
    );
    const flightGuideStatus = layer.querySelector<HTMLElement>(
      "[data-flight-guide-status]",
    );
    const warning = layer.querySelector<HTMLElement>("[data-warning]");
    const menu = layer.querySelector<HTMLButtonElement>("[data-menu]");
    if (
      !stats ||
      !objective ||
      !propulsion ||
      !motionDebug ||
      !cameraButton ||
      !retrogradeButton ||
      !emergencyStopButton ||
      !emergencyStopNotice ||
      !flightGuideStatus ||
      !warning ||
      !menu
    ) {
      throw new Error("Stage HUD was not created");
    }
    const goMenu = (): void => void this.services.navigate("menu");
    const toggleCamera = (): void => this.toggleCameraMode();
    const toggleRetrograde = (): void => this.toggleRetrogradeAssist();
    const beginEmergencyStop = (): void => this.beginEmergencyStop();
    menu.addEventListener("click", goMenu);
    cameraButton.addEventListener("click", toggleCamera);
    retrogradeButton.addEventListener("click", toggleRetrograde);
    emergencyStopButton.addEventListener("click", beginEmergencyStop);
    this.disposers.push(
      () => menu.removeEventListener("click", goMenu),
      () => cameraButton.removeEventListener("click", toggleCamera),
      () => retrogradeButton.removeEventListener("click", toggleRetrograde),
      () =>
        emergencyStopButton.removeEventListener("click", beginEmergencyStop),
    );
    return {
      layer,
      stats,
      objective,
      propulsion,
      motionDebug,
      cameraButton,
      retrogradeButton,
      emergencyStopButton,
      emergencyStopNotice,
      flightGuideStatus,
      warning,
    };
  }

  private installControls(canvas: HTMLCanvasElement): void {
    const keyDown = (event: KeyboardEvent): void => {
      const key = normalizeGameplayKey(event.code, event.key);
      if (
        ["w", "a", "s", "d", "q", "e", "r", "v", " ", "escape"].includes(
          key,
        )
      ) {
        event.preventDefault();
      }
      if (key === "escape" && !event.repeat) {
        this.togglePause();
        return;
      }
      if (this.emergencyStopMode !== "idle") {
        event.preventDefault();
        return;
      }
      if (key === "r" && !event.repeat) {
        this.toggleRetrogradeAssist();
        return;
      }
      if (key === "v" && !event.repeat) {
        this.toggleCameraMode();
        return;
      }
      if (/^[1-4]$/.test(key) && !event.repeat) {
        this.selectDevice(Number(key) - 1);
      }
      if (key === "f5" && import.meta.env.DEV) {
        event.preventDefault();
        this.massScore = STAGE_01.targetMassScore;
        this.usedPropulsion.add("water_jet");
        this.usedPropulsion.add("duck_pulse");
        this.services.toast("개발 모드: 회수 목표를 즉시 달성했습니다.");
      }
      if (key === " " && !event.repeat) this.pulseRequested = true;
      this.keys.add(key);
    };
    const keyUp = (event: KeyboardEvent): void => {
      this.keys.delete(normalizeGameplayKey(event.code, event.key));
    };
    const pointerDown = (event: PointerEvent): void => {
      if (this.emergencyStopMode !== "idle") {
        event.preventDefault();
        return;
      }
      if (event.button === 0) {
        this.keys.add("mouse0");
        this.pulseRequested = true;
      }
      if (event.button === 2) {
        event.preventDefault();
        this.freeLookPointerId = event.pointerId;
        this.freeLookLastX = event.clientX;
        this.freeLookLastY = event.clientY;
        try {
          canvas.setPointerCapture?.(event.pointerId);
        } catch {
          // Some embedded browsers do not expose pointer capture reliably.
        }
        canvas.classList.add("is-free-looking");
      }
    };
    const pointerMove = (event: PointerEvent): void => {
      if (
        this.emergencyStopMode !== "idle" ||
        this.freeLookPointerId !== event.pointerId
      ) {
        return;
      }
      event.preventDefault();
      const deltaX = event.clientX - this.freeLookLastX;
      const deltaY = event.clientY - this.freeLookLastY;
      this.freeLookLastX = event.clientX;
      this.freeLookLastY = event.clientY;

      if (this.cameraMode === "third-person") {
        this.thirdPersonCamera.alpha -= deltaX / 650;
        this.thirdPersonCamera.beta = Math.min(
          this.thirdPersonCamera.upperBetaLimit ?? Math.PI - 0.1,
          Math.max(
            this.thirdPersonCamera.lowerBetaLimit ?? 0.1,
            this.thirdPersonCamera.beta - deltaY / 650,
          ),
        );
      } else {
        this.firstPersonCamera.rotation.y += deltaX / 650;
        this.firstPersonCamera.rotation.x = Math.min(
          1.1,
          Math.max(-1.1, this.firstPersonCamera.rotation.x + deltaY / 650),
        );
      }
    };
    const pointerUp = (event: PointerEvent): void => {
      if (event.button === 0) this.keys.delete("mouse0");
      if (event.pointerId === this.freeLookPointerId) {
        this.freeLookPointerId = null;
        try {
          if (canvas.hasPointerCapture?.(event.pointerId)) {
            canvas.releasePointerCapture(event.pointerId);
          }
        } catch {
          // The pointer can already be released when focus changes mid-drag.
        }
        canvas.classList.remove("is-free-looking");
      }
    };
    const wheel = (event: WheelEvent): void => {
      if (this.emergencyStopMode !== "idle") return;
      const devices = this.propulsionItems();
      if (devices.length === 0) return;
      this.selectedDeviceIndex =
        (this.selectedDeviceIndex + (event.deltaY > 0 ? 1 : -1) + devices.length) %
        devices.length;
      this.updateHud(true);
    };
    const clearInput = (): void => {
      this.keys.clear();
      this.pulseRequested = false;
      this.freeLookPointerId = null;
      canvas.classList.remove("is-free-looking");
      this.services.audio.setThruster(false);
    };
    const preventContextMenu = (event: MouseEvent): void => {
      event.preventDefault();
    };
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", clearInput);
    document.addEventListener("visibilitychange", clearInput);
    canvas.addEventListener("pointerdown", pointerDown);
    window.addEventListener("pointermove", pointerMove);
    canvas.addEventListener("contextmenu", preventContextMenu);
    window.addEventListener("pointerup", pointerUp);
    canvas.addEventListener("wheel", wheel, { passive: true });
    this.disposers.push(
      () => window.removeEventListener("keydown", keyDown),
      () => window.removeEventListener("keyup", keyUp),
      () => window.removeEventListener("blur", clearInput),
      () => document.removeEventListener("visibilitychange", clearInput),
      () => canvas.removeEventListener("pointerdown", pointerDown),
      () => window.removeEventListener("pointermove", pointerMove),
      () => canvas.removeEventListener("contextmenu", preventContextMenu),
      () => window.removeEventListener("pointerup", pointerUp),
      () => canvas.removeEventListener("wheel", wheel),
    );
  }

  private toggleCameraMode(): void {
    if (this.emergencyStopMode !== "idle") return;
    if (this.cameraMode === "third-person") {
      this.thirdPersonCamera.detachControl();
      this.firstPersonCamera.rotation.setAll(0);
      this.firstPersonCamera.rotationQuaternion = null;
      this.firstPersonCamera.attachControl(this.canvas, true);
      this.scene.activeCamera = this.firstPersonCamera;
      this.cameraMode = "first-person";
      this.services.toast("근접 1인칭 · 캐릭터를 보면서 우클릭으로 주변 보기");
    } else {
      this.firstPersonCamera.detachControl();
      this.thirdPersonCamera.attachControl(this.canvas, true);
      this.scene.activeCamera = this.thirdPersonCamera;
      this.cameraMode = "third-person";
      this.services.toast("3인칭 추적 · 카메라는 캐릭터 회전에 흔들리지 않습니다.");
    }
    this.updateHud(true);
  }

  private toggleRetrogradeAssist(): void {
    if (this.emergencyStopMode !== "idle") return;
    if (this.retrogradeMode !== "idle") {
      this.cancelRetrogradeAssist("역분사 정렬을 취소했습니다.");
      return;
    }
    if (this.propulsionItems().length === 0) {
      this.services.toast("먼저 추진 장치를 부착해야 합니다.");
      return;
    }
    const target = retrogradeDirection(
      this.playerAggregate.body.getLinearVelocity(),
    );
    if (!target) {
      this.services.toast("속도가 너무 낮아 역분사 방향을 계산할 수 없습니다.");
      return;
    }
    this.retrogradeTarget = target;
    this.retrogradeMode = "turning";
    this.services.announce(
      "현재 이동 방향의 반대로 추진기를 정렬합니다. 정렬 후 스페이스로 직접 분사하세요.",
      { cue: "comms", durationMs: 3900, speak: false },
    );
    this.updateHud(true);
  }

  private cancelRetrogradeAssist(message?: string): void {
    this.retrogradeMode = "idle";
    this.retrogradeTarget = null;
    this.retrogradeAlignmentDeg = 180;
    if (message) this.services.toast(message, 1800);
    this.updateHud(true);
  }

  private beginEmergencyStop(): void {
    if (this.emergencyStopMode !== "idle") return;
    const suitThruster = this.attachedItems.find(
      (item) => item.definition.propulsionId === SUIT_THRUSTER_ID,
    );
    if (!suitThruster) {
      this.services.toast("수트 질소 추진기를 사용할 수 없습니다.");
      return;
    }
    const target = retrogradeDirection(
      this.playerAggregate.body.getLinearVelocity(),
      EMERGENCY_STOP_SPEED_MPS,
    );
    if (!target) {
      this.services.toast("이미 정지 상태입니다.");
      return;
    }

    this.keys.clear();
    this.pulseRequested = false;
    this.freeLookPointerId = null;
    this.canvas.classList.remove("is-free-looking");
    this.emergencyStopMode = "turning";
    this.emergencyStopTarget = target;
    this.retrogradeTarget = target;
    this.retrogradeMode = "turning";
    this.emergencyStopNotice.hidden = false;
    this.services.audio.setThruster(false);
    this.services.announce(
      "긴급멈춤을 시작합니다. 자동으로 역방향 정렬 후 질소를 분사합니다.",
      { cue: "alert", durationMs: 3600, speak: false },
    );
    this.updateHud(true);
  }

  private finishEmergencyStop(): void {
    this.emergencyStopMode = "idle";
    this.emergencyStopTarget = null;
    this.retrogradeMode = "idle";
    this.retrogradeTarget = null;
    this.retrogradeAlignmentDeg = 0;
    this.exhaust.setEnabled(false);
    this.services.audio.setThruster(false);
    this.emergencyStopNotice.hidden = true;
    this.services.announce(
      "긴급멈춤 완료. 수동 제어를 복구합니다.",
      { cue: "comms", durationMs: 2600, speak: false },
    );
    this.updateHud(true);
  }

  private updateFlightGuides(): void {
    const position = this.player.position;
    const velocity = this.playerAggregate.body.getLinearVelocity();
    const speed = velocity.length();
    const path = trajectoryPoints(position, velocity);
    this.trajectoryLine = MeshBuilder.CreateLines(
      "velocity-trajectory",
      {
        points: path,
        instance: this.trajectoryLine,
      },
      this.scene,
    );
    this.trajectoryLine.setEnabled(speed >= 0.05);
    this.trajectoryLine.color =
      speed > 8
        ? Color3.FromHexString("#ff645e")
        : speed > 4
          ? Color3.FromHexString("#ff9f5a")
          : Color3.FromHexString("#ffd166");

    const horizon = trajectoryHorizonSeconds(speed);
    this.trajectoryMarkers.forEach((marker, index) => {
      const seconds = index + 1;
      const visible = speed >= 0.05 && seconds <= horizon + 0.001;
      marker.setEnabled(visible);
      if (visible) {
        marker.position.copyFrom(position.add(velocity.scale(seconds)));
        const material = marker.material;
        if (material instanceof StandardMaterial) {
          material.emissiveColor.copyFrom(this.trajectoryLine.color);
        }
      }
    });

    const thrustDirection = this.player.getDirection(Axis.Z).normalize();
    this.thrustDirectionLine = MeshBuilder.CreateLines(
      "thrust-direction",
      {
        points: [
          position.add(thrustDirection.scale(1.1)),
          position.add(thrustDirection.scale(6.2)),
        ],
        instance: this.thrustDirectionLine,
      },
      this.scene,
    );
    this.thrustDirectionLine.color =
      this.retrogradeMode === "locked"
        ? Color3.FromHexString("#77ffd2")
        : Color3.FromHexString("#69dcff");
    this.thrustDirectionMarker.position.copyFrom(
      position.add(thrustDirection.scale(6.2)),
    );
    const thrustMarkerMaterial = this.thrustDirectionMarker.material;
    if (thrustMarkerMaterial instanceof StandardMaterial) {
      thrustMarkerMaterial.emissiveColor.copyFrom(
        this.thrustDirectionLine.color,
      );
    }

    if (this.retrogradeTarget && this.retrogradeMode !== "idle") {
      this.retrogradeAlignmentDeg = this.toDegrees(
        alignmentAngleRadians(thrustDirection, this.retrogradeTarget),
      );
      this.retrogradeTargetMarker.position.copyFrom(
        position.add(this.retrogradeTarget.scale(7)),
      );
      this.retrogradeTargetMarker.setEnabled(true);
      const material = this.retrogradeTargetMarker.material;
      if (material instanceof StandardMaterial) {
        material.emissiveColor =
          this.retrogradeMode === "locked"
            ? Color3.FromHexString("#77ffd2")
            : Color3.FromHexString("#ffbd5c");
      }
    } else {
      this.retrogradeTargetMarker.setEnabled(false);
    }
  }

  private updateControls(deltaS: number): void {
    if (this.emergencyStopMode !== "idle") {
      this.updateEmergencyStop(deltaS);
      return;
    }
    const rotationInput = this.rotationInputState();
    const aggregate = this.aggregateMass();
    const angularVelocity = this.playerAggregate.body.getAngularVelocity();
    if (rotationInput.lengthSquared() > 0) {
      if (this.retrogradeMode !== "idle") {
        this.cancelRetrogradeAssist();
      }
      const massPenalty = Math.max(
        1,
        aggregate.totalMassKg / BODY_MASS_KG +
          aggregate.scalarInertia / 180,
      );
      const targetLocalAngularVelocity = rotationInput
        .normalize()
        .scale(1.35);
      const targetWorldAngularVelocity = Vector3.TransformNormal(
        targetLocalAngularVelocity,
        this.player.getWorldMatrix(),
      );
      const response = 1 - Math.exp((-7 / massPenalty) * deltaS);
      this.playerAggregate.body.setAngularVelocity(
        Vector3.Lerp(
          angularVelocity,
          targetWorldAngularVelocity,
          response,
        ),
      );
    } else if (this.retrogradeMode !== "idle") {
      const target = retrogradeDirection(
        this.playerAggregate.body.getLinearVelocity(),
      );
      if (!target) {
        this.cancelRetrogradeAssist();
        this.playerAggregate.body.setAngularVelocity(
          angularVelocity.scale(Math.exp(-5.5 * deltaS)),
        );
      } else {
        this.retrogradeTarget = target;
        const steering = retrogradeSteering(
          this.player.getDirection(Axis.Z),
          this.player.getDirection(Axis.Y),
          target,
        );
        this.retrogradeAlignmentDeg = this.toDegrees(
          steering.angleRadians,
        );
        this.retrogradeMode =
          steering.angleRadians <= (4 * Math.PI) / 180
            ? "locked"
            : "turning";
        const response = 1 - Math.exp(-9 * deltaS);
        const desiredAngularVelocity =
          this.retrogradeMode === "locked"
            ? Vector3.Zero()
            : steering.angularVelocity;
        this.playerAggregate.body.setAngularVelocity(
          Vector3.Lerp(
            angularVelocity,
            desiredAngularVelocity,
            response,
          ),
        );
      }
    } else {
      this.playerAggregate.body.setAngularVelocity(
        angularVelocity.scale(Math.exp(-2.8 * deltaS)),
      );
    }

    const devices = this.propulsionItems();
    devices.forEach((device) => {
      const definition = this.deviceDefinition(device);
      if (!definition) return;
      device.capacity = Math.min(
        definition.capacity,
        device.capacity + definition.rechargePerS * deltaS,
      );
    });
    if (devices.length === 0) {
      this.exhaust.setEnabled(false);
      this.services.audio.setThruster(false);
      this.pulseRequested = false;
      return;
    }
    this.selectedDeviceIndex %= devices.length;
    const device = devices[this.selectedDeviceIndex];
    if (!device) return;
    const definition = this.deviceDefinition(device);
    if (!definition) return;
    const thrustHeld = this.keys.has(" ") || this.keys.has("mouse0");
    if (definition.mode === "continuous" && thrustHeld && device.capacity > 0) {
      const useS = Math.min(deltaS, device.capacity);
      const direction = this.player.getDirection(Axis.Z).normalize();
      const force = direction.scale(definition.forceN);
      const location = Vector3.TransformCoordinates(
        device.localPosition,
        this.player.getWorldMatrix(),
      );
      this.playerAggregate.body.applyForce(force, location);
      device.capacity -= useS;
      device.lastUsedS = this.elapsedS;
      this.usedPropulsion.add(definition.id);
      this.positionExhaust(device);
      this.exhaust.setEnabled(true);
      this.services.audio.setThruster(true);
    } else if (
      definition.mode === "pulse" &&
      this.pulseRequested &&
      device.capacity >= 1 &&
      this.elapsedS - device.lastUsedS >= definition.cooldownS
    ) {
      const direction = this.player.getDirection(Axis.Z).normalize();
      const location = Vector3.TransformCoordinates(
        device.localPosition,
        this.player.getWorldMatrix(),
      );
      this.playerAggregate.body.applyImpulse(
        direction.scale(definition.impulseNS),
        location,
      );
      device.capacity -= 1;
      device.lastUsedS = this.elapsedS;
      this.usedPropulsion.add(definition.id);
      this.positionExhaust(device);
      this.exhaust.setEnabled(true);
      window.setTimeout(() => this.exhaust.setEnabled(false), 120);
      this.services.toast("꽥! 고무 오리 펄스가 덩어리를 밀었습니다.", 1200);
      this.services.audio.playCue("quack");
      this.services.audio.setThruster(false);
    } else {
      this.exhaust.setEnabled(false);
      this.services.audio.setThruster(false);
    }
    this.pulseRequested = false;

    const speed = this.playerAggregate.body.getLinearVelocity().length();
    if (speed > 25) {
      this.playerAggregate.body.setLinearVelocity(
        this.playerAggregate.body.getLinearVelocity().normalize().scale(25),
      );
    }
  }

  private updateEmergencyStop(deltaS: number): void {
    this.keys.clear();
    this.pulseRequested = false;
    const velocity = this.playerAggregate.body.getLinearVelocity();
    const speed = velocity.length();
    if (speed <= EMERGENCY_STOP_COMPLETE_SPEED_MPS) {
      this.finishEmergencyStop();
      return;
    }

    const target = retrogradeDirection(velocity, 0.001);
    const suitThruster = this.attachedItems.find(
      (item) => item.definition.propulsionId === SUIT_THRUSTER_ID,
    );
    const definition = suitThruster
      ? this.deviceDefinition(suitThruster)
      : undefined;
    if (!target || !suitThruster || !definition) {
      this.finishEmergencyStop();
      return;
    }

    this.emergencyStopTarget = target;
    this.retrogradeTarget = target;
    const steering = retrogradeSteering(
      this.player.getDirection(Axis.Z),
      this.player.getDirection(Axis.Y),
      target,
    );
    this.retrogradeAlignmentDeg = this.toDegrees(steering.angleRadians);
    const angularVelocity = this.playerAggregate.body.getAngularVelocity();
    const aligned =
      steering.angleRadians <= EMERGENCY_STOP_ALIGNMENT_RADIANS;

    if (!aligned) {
      this.emergencyStopMode = "turning";
      this.retrogradeMode = "turning";
      const response = 1 - Math.exp(-9 * deltaS);
      this.playerAggregate.body.setAngularVelocity(
        Vector3.Lerp(angularVelocity, steering.angularVelocity, response),
      );
      this.exhaust.setEnabled(false);
      this.services.audio.setThruster(false);
      return;
    }

    this.emergencyStopMode = "braking";
    this.retrogradeMode = "locked";
    this.playerAggregate.body.setAngularVelocity(
      angularVelocity.scale(Math.exp(-12 * deltaS)),
    );
    const forceN = emergencyBrakeForceN(
      speed,
      this.aggregateMass().totalMassKg,
      deltaS,
      definition.forceN,
    );
    const thrustDirection = this.player.getDirection(Axis.Z).normalize();
    const location = Vector3.TransformCoordinates(
      suitThruster.localPosition,
      this.player.getWorldMatrix(),
    );
    this.playerAggregate.body.applyForce(
      thrustDirection.scale(forceN),
      location,
    );
    suitThruster.capacity = Math.max(
      0,
      suitThruster.capacity - (forceN / definition.forceN) * deltaS,
    );
    suitThruster.lastUsedS = this.elapsedS;
    this.usedPropulsion.add(definition.id);
    this.positionExhaust(suitThruster);
    this.exhaust.setEnabled(true);
    this.services.audio.setThruster(true);
  }

  private updateFreeItems(deltaS: number): void {
    const playerVelocity = this.playerAggregate.body.getLinearVelocity();
    const inversePlayerWorld = Matrix.Invert(
      this.player.computeWorldMatrix(true),
    );
    for (let index = this.freeItems.length - 1; index >= 0; index -= 1) {
      const item = this.freeItems[index];
      if (!item) continue;
      item.hazardCooldownS = Math.max(0, item.hazardCooldownS - deltaS);
      const localPosition = Vector3.TransformCoordinates(
        item.mesh.getAbsolutePosition(),
        inversePlayerWorld,
      );
      const itemRadiusM = item.definition.size * 0.62;
      if (
        !isWithinAttachmentBoundary(
          {
            pointX: localPosition.x,
            pointY: localPosition.y,
            pointZ: localPosition.z,
            itemRadiusM,
            capsuleRadiusM: PLAYER_CAPSULE_RADIUS_M,
            capsuleHalfSegmentM: PLAYER_CAPSULE_HALF_SEGMENT_M,
          },
          ATTACHMENT_CONTACT_MARGIN_M,
        )
      ) {
        continue;
      }
      const relativeSpeed = item.aggregate.body
        .getLinearVelocity()
        .subtract(playerVelocity)
        .length();

      if (item.definition.category === "hazard") {
        if (item.hazardCooldownS <= 0) {
          item.hazardCooldownS = 1.3;
          this.integrity = Math.max(0, this.integrity - 18);
          this.score.add({
            type: "collision",
            amount: -10,
            sourceId: item.definition.id,
            timestampS: this.elapsedS,
          });
          const away = item.mesh.position
            .subtract(this.player.position)
            .normalize()
            .scale(4.5);
          item.aggregate.body.setLinearVelocity(away);
          this.detachOuterItem();
          this.services.audio.playCue("impact");
          this.services.announce(
            `${item.definition.displayName} 충돌입니다. 외곽 부착물 하나가 이탈했습니다.`,
            { cue: "alert", durationMs: 3600, speak: false },
          );
        }
        continue;
      }

      const eligibility = checkAttachmentEligibility(
        item.definition,
        relativeSpeed,
        this.growthTier,
        this.attachedItems.length,
        STAGE_01.maxAttachedItems,
      );
      if (eligibility.eligible) {
        this.attachItem(index, item);
      } else if (eligibility.reason === "too-fast") {
        this.warning.hidden = false;
        this.warning.textContent = `접근 속도 ${relativeSpeed.toFixed(1)}m/s — 감속 필요`;
      }
    }
  }

  private attachItem(index: number, item: FreeItem): void {
    const worldPosition = item.mesh.getAbsolutePosition().clone();
    item.aggregate.dispose();
    item.mesh.parent = this.player;
    item.mesh.layerMask = SELF_LAYER;
    item.mesh.getChildMeshes().forEach((mesh) => {
      mesh.layerMask = SELF_LAYER;
    });
    const inverse = Matrix.Invert(this.player.getWorldMatrix());
    const contactPosition = Vector3.TransformCoordinates(worldPosition, inverse);
    const closestAxisY = Math.max(
      -PLAYER_CAPSULE_HALF_SEGMENT_M,
      Math.min(PLAYER_CAPSULE_HALF_SEGMENT_M, contactPosition.y),
    );
    const radial = contactPosition.subtract(
      new Vector3(0, closestAxisY, 0),
    );
    if (radial.lengthSquared() < 0.0001) radial.set(0, 0, 1);
    const localPosition = new Vector3(0, closestAxisY, 0).add(
      radial
        .normalize()
        .scale(
          PLAYER_CAPSULE_RADIUS_M + item.definition.size * 0.62,
        ),
    );
    item.mesh.position.copyFrom(localPosition);
    item.mesh.rotationQuaternion = Quaternion.RotationYawPitchRoll(
      this.attachedItems.length * 1.7,
      this.attachedItems.length * 0.9,
      0,
    );
    const isSuitThruster =
      item.definition.propulsionId === SUIT_THRUSTER_ID;
    item.mesh.setEnabled(!isSuitThruster);
    const propulsion = item.definition.propulsionId
      ? PROPULSION_BY_ID.get(item.definition.propulsionId)
      : undefined;
    this.attachedItems.push({
      definition: item.definition,
      mesh: item.mesh,
      localPosition,
      capacity: propulsion?.capacity ?? 0,
      lastUsedS: -999,
    });
    this.freeItems.splice(index, 1);
    this.massScore += item.definition.scoreValue;
    this.score.add({
      type: "collect",
      amount: item.definition.scoreValue,
      sourceId: item.definition.id,
      timestampS: this.elapsedS,
    });
    this.refreshPlayerMass();
    const previousTier = this.growthTier;
    this.growthTier = growthTierForScore(this.massScore);
    if (this.growthTier > previousTier) {
      this.services.announce(
        `현재 구조물의 공식 분류는 ${this.tierName(this.growthTier)}입니다.`,
        { cue: "event", durationMs: 3200 },
      );
    } else {
      this.services.toast(
        `${item.definition.displayName} 부착 +${item.definition.scoreValue}`,
        1400,
      );
      this.services.audio.playCue("collect");
    }
    this.updateHud(true);
  }

  private positionExhaust(device: AttachedItem): void {
    if (device.definition.propulsionId === SUIT_THRUSTER_ID) {
      this.exhaust.position.set(0, 0.12, -1.65);
      return;
    }
    this.exhaust.position.copyFrom(device.localPosition);
    this.exhaust.position.z -= 1.2;
  }

  private detachOuterItem(): void {
    if (this.attachedItems.length <= 1) return;
    let selectedIndex = -1;
    let highest = -Infinity;
    this.attachedItems.forEach((item, index) => {
      if (item.definition.propulsionId === "water_jet") return;
      const priority =
        item.localPosition.length() * 2 + item.definition.detachPriority;
      if (priority > highest) {
        highest = priority;
        selectedIndex = index;
      }
    });
    if (selectedIndex < 0) return;
    const item = this.attachedItems[selectedIndex];
    if (!item) return;
    const worldPosition = item.mesh.getAbsolutePosition().clone();
    item.mesh.parent = null;
    item.mesh.layerMask = WORLD_LAYER;
    item.mesh.getChildMeshes().forEach((mesh) => {
      mesh.layerMask = WORLD_LAYER;
    });
    item.mesh.position.copyFrom(worldPosition);
    const aggregate = new PhysicsAggregate(
      item.mesh,
      PhysicsShapeType.SPHERE,
      {
        mass: item.definition.massKg,
        restitution: 0.55,
        radius: item.definition.size * 0.62,
      },
      this.scene,
    );
    const away = worldPosition
      .subtract(this.player.position)
      .normalize()
      .scale(2.8)
      .add(this.playerAggregate.body.getLinearVelocity());
    aggregate.body.setLinearVelocity(away);
    this.freeItems.push({
      definition: item.definition,
      mesh: item.mesh,
      aggregate,
      hazardCooldownS: 0,
    });
    this.attachedItems.splice(selectedIndex, 1);
    this.massScore = Math.max(0, this.massScore - item.definition.scoreValue);
    this.score.add({
      type: "detach",
      amount: -Math.ceil(item.definition.scoreValue * 0.4),
      sourceId: item.definition.id,
      timestampS: this.elapsedS,
    });
    this.refreshPlayerMass();
  }

  private refreshPlayerMass(): void {
    const aggregate = this.aggregateMass();
    this.playerAggregate.body.setMassProperties({
      mass: aggregate.totalMassKg,
      centerOfMass: new Vector3(
        aggregate.centerOfMass.x,
        aggregate.centerOfMass.y,
        aggregate.centerOfMass.z,
      ),
      inertia: new Vector3(1, 1, 1).scale(
        Math.max(0.25, aggregate.scalarInertia / aggregate.totalMassKg),
      ),
    });
  }

  private aggregateMass() {
    const items: AttachedMass[] = this.attachedItems.map((item) => ({
      massKg: item.definition.massKg,
      localPosition: {
        x: item.localPosition.x,
        y: item.localPosition.y,
        z: item.localPosition.z,
      },
    }));
    return calculateAggregateMass(BODY_MASS_KG, items);
  }

  private updateObjective(): void {
    const complete =
      this.massScore >= STAGE_01.targetMassScore &&
      this.usedPropulsion.size >= 2;
    if (complete && this.ringActivationAtS === null) {
      this.stateMachine.objectiveReached();
      this.ringActivationAtS = this.elapsedS + STAGE_01.ringActivationDelayS;
      this.services.announce(
        "목표 질량 확보. 회수 링을 활성화합니다. 튀어나온 물건은 가능하면 두고 오십시오.",
        { cue: "event", durationMs: 4400 },
      );
    }
    if (
      this.ringActivationAtS !== null &&
      !this.ringOpen &&
      this.elapsedS >= this.ringActivationAtS
    ) {
      this.ringOpen = true;
      this.stateMachine.openExtraction();
      const material = this.ring.material;
      if (material instanceof StandardMaterial) {
        material.emissiveColor = Color3.FromHexString("#5dffca");
        material.diffuseColor = Color3.FromHexString("#1fa47e");
      }
      const arrowMaterial = this.ringArrow.material;
      if (arrowMaterial instanceof StandardMaterial) {
        arrowMaterial.emissiveColor = Color3.FromHexString("#5dffca");
      }
      this.services.announce(
        "회수 링 활성화. 초속 2미터 이하로 중심을 통과하세요.",
        { cue: "comms", durationMs: 4200 },
      );
    }
  }

  private updateRecoveryRing(deltaS: number): void {
    this.ring.rotation.z +=
      deltaS * (this.finalSignalBoost ? 1.15 : this.ringOpen ? 0.65 : 0.15);
    const signalPulse = this.finalSignalBoost
      ? 1 + Math.sin(this.elapsedS * 5.5) * 0.085
      : 1;
    this.ring.scaling.setAll(signalPulse);
    this.ringArrow.scaling.setAll(this.finalSignalBoost ? 1.25 : 1);
    this.ringArrow.position.y = 5.6 + Math.sin(this.elapsedS * 2) * 0.4;
    if (!this.ringOpen) return;
    const crossed =
      this.lastPlayerZ < this.ring.position.z &&
      this.player.position.z >= this.ring.position.z;
    if (!crossed) return;
    const radialDistance = Math.hypot(
      this.player.position.x - this.ring.position.x,
      this.player.position.y - this.ring.position.y,
    );
    const speed = this.playerAggregate.body.getLinearVelocity().length();
    if (radialDistance <= 3.7 && speed <= STAGE_01.recoveryMaxSpeedMps) {
      this.stateMachine.beginExtraction();
      this.stateMachine.completeExtraction();
      this.score.add({
        type: "extract",
        amount: 100 + Math.round((STAGE_01.timeLimitS - this.elapsedS) * 0.4),
        timestampS: this.elapsedS,
      });
      this.finish("success");
    } else if (speed > STAGE_01.recoveryMaxSpeedMps) {
      this.playerAggregate.body.setLinearVelocity(
        this.playerAggregate.body.getLinearVelocity().scale(-0.35),
      );
      this.services.toast(
        `회수 거부: ${speed.toFixed(1)}m/s — 2m/s 이하로 감속하세요.`,
        3000,
      );
    } else {
      this.services.toast("회수 링 중심을 통과해야 합니다.", 2200);
    }
  }

  private updateBoundary(): void {
    const distance = this.player.position.length();
    if (distance < STAGE_01.stageRadiusM) return;
    const force = this.player.position
      .normalizeToNew()
      .scale(-Math.min(900, (distance - STAGE_01.stageRadiusM) * 60));
    this.playerAggregate.body.applyForce(force, this.player.position);
    this.warning.hidden = false;
    this.warning.textContent = "작전 구역 이탈 — 구조 드론 견인 중";
  }

  private updateTimedEvents(): void {
    const due = collectDueStageEvents(this.elapsedS, this.triggeredEvents);
    for (const event of due) {
      this.triggeredEvents.add(event.id);
      this.lastEvent = event.id;
      switch (event.id) {
        case "cargo-release":
          this.releaseCargo();
          this.services.announce(
            "생활 모듈 고정 장치가 열렸습니다. 회수 대상이 늘었습니다. 청소 비용도 늘었습니다.",
            { cue: "event", durationMs: 4600 },
          );
          break;
        case "sunset":
          this.services.announce(
            "궤도 일몰 진입. 도시 불빛을 기준으로 자세를 잃지 마십시오.",
            { durationMs: 4200 },
          );
          break;
        case "panel-spin":
          this.services.announce(
            "태양광 패널 통로가 회전 중입니다. 첫 번째 목표는 생존입니다. 패널 수집은 목표가 아닙니다.",
            { cue: "alert", durationMs: 5200 },
          );
          break;
        case "debris-wave":
          this.releaseDebrisWave();
          this.services.announce(
            "전방에서 파편 파도 접근. 작은 파편도 초속 5미터면 의견이 매우 강합니다.",
            { cue: "alert", durationMs: 4800 },
          );
          break;
        case "ring-warning":
          this.services.announce(
            this.massScore >= STAGE_01.targetMassScore
              ? "회수 링 대기 신호 확인. 추진 장치 두 종류 사용을 마무리하십시오."
              : "회수 링 대기 중. 아직 덩어리가 충분히 설득력 있지 않습니다.",
            { durationMs: 4200 },
          );
          break;
        case "earth-shadow":
          this.services.uiRoot
            .querySelector(".hud")
            ?.classList.add("is-earth-shadow");
          this.glow.intensity = this.services.qualityPreset.bloomEnabled
            ? 0.95
            : 0;
          this.services.announce(
            "지구 그림자 진입. 물체 LED와 HUD를 기준으로 이동하십시오.",
            { cue: "event", durationMs: 4600 },
          );
          break;
        case "final-recall":
          this.finalSignalBoost = true;
          this.services.announce(
            "귀환 창이 30초 남았습니다. 회수 링으로 이동하십시오. 회수 대상의 품위는 평가하지 않겠습니다.",
            { cue: "alert", durationMs: 5600 },
          );
          break;
      }
    }

    if (this.triggeredEvents.has("sunset")) {
      const twilight = Math.min(1, Math.max(0, (this.elapsedS - 90) / 80));
      this.earth.setTwilight(
        this.triggeredEvents.has("earth-shadow") ? 1 : twilight,
      );
    }

    if (this.triggeredEvents.has("panel-spin")) {
      const angle = (this.elapsedS - 150) * 0.42;
      this.rotatingPanels.forEach((panel) => {
        const rotation = Quaternion.RotationAxis(
          Axis.Z,
          angle * panel.direction,
        );
        panel.aggregate.body.setTargetTransform(panel.mesh.position, rotation);
      });
    }
  }

  private releaseCargo(): void {
    const cargo: readonly [
      id: string,
      x: number,
      y: number,
      z: number,
    ][] = [
      ["food_pouch", -1.6, 2.2, 17],
      ["toothbrush", -0.8, 2.8, 18],
      ["glove", 0, 2.4, 19],
      ["rubber_duck", 0.9, 3, 20],
      ["helmet", 1.8, 2.2, 21],
      ["toolbox", 2.5, 3.1, 22],
    ];
    cargo.forEach(([id, x, y, z], index) => {
      this.spawnFreeItem(
        id,
        new Vector3(x, y, z),
        new Vector3(
          (index - cargo.length / 2) * 0.12,
          0.18 + index * 0.025,
          -0.35,
        ),
        `cargo-${index}`,
      );
    });
  }

  private releaseDebrisWave(): void {
    const hazards = ["sharp_debris", "battery", "fuel_canister"] as const;
    for (let index = 0; index < 9; index += 1) {
      const x = (index - 4) * 2.7;
      const y = ((index % 3) - 1) * 2.8;
      this.spawnFreeItem(
        hazards[index % hazards.length] ?? "sharp_debris",
        this.player.position.add(new Vector3(x, y, 30 + (index % 2) * 4)),
        new Vector3(-x * 0.015, -y * 0.02, -4.8 - (index % 3) * 0.45),
        `wave-${index}`,
      );
    }
  }

  private updateHud(force = false): void {
    if (!force && this.elapsedS - this.lastHudUpdateS < 0.1) return;
    this.lastHudUpdateS = this.elapsedS;
    const remaining = Math.max(0, STAGE_01.timeLimitS - this.elapsedS);
    const velocity = this.playerAggregate.body.getLinearVelocity();
    const speed = velocity.length();
    const devices = this.propulsionItems();
    const device = devices[this.selectedDeviceIndex % Math.max(1, devices.length)];
    const definition = device ? this.deviceDefinition(device) : undefined;
    const progress = Math.min(
      100,
      (this.massScore / STAGE_01.targetMassScore) * 100,
    );
    const nextEvent = STAGE_EVENT_TIMELINE.find(
      (event) => !this.triggeredEvents.has(event.id),
    );
    this.hudStats.innerHTML = `
      <div class="hud-card"><span class="hud-label">잔여 시간</span><span class="hud-value">${this.formatTime(remaining)}</span></div>
      <div class="hud-card"><span class="hud-label">질량 점수</span><span class="hud-value">${this.massScore} <small>/ ${STAGE_01.targetMassScore}</small></span></div>
      <div class="hud-card"><span class="hud-label">상대 속도</span><span class="hud-value">${speed.toFixed(1)} <small>m/s</small></span></div>
      <div class="hud-card"><span class="hud-label">덩어리</span><span class="hud-value">${this.attachedItems.length} <small>개 · ${this.aggregateMass().totalMassKg.toFixed(0)}kg</small></span></div>
    `;
    this.objectivePanel.innerHTML = `
      <p class="eyebrow">MISSION 01</p>
      <h2>${STAGE_01.displayName}</h2>
      <div class="objective-row"><span>회수 질량</span><strong>${this.massScore} / ${STAGE_01.targetMassScore}</strong></div>
      <div class="progress-track"><div class="progress-fill" style="width:${progress}%"></div></div>
      <div class="objective-row"><span>추진기 사용</span><strong>${this.usedPropulsion.size} / 2종</strong></div>
      <div class="objective-row"><span>회수 링</span><strong>${this.ringOpen ? "활성" : "잠금"}</strong></div>
      <div class="objective-row"><span>우주복 무결성</span><strong>${this.integrity}%</strong></div>
      <div class="objective-row event-row"><span>다음 궤도 이벤트</span><strong>${nextEvent ? `${this.formatTime(Math.max(0, nextEvent.atS - this.elapsedS))} · ${nextEvent.label}` : "긴급 귀환"}</strong></div>
    `;
    this.propulsionPanel.innerHTML = definition && device
      ? `
        <div class="propulsion-current">
          <span class="device-dot" style="background:${definition.color};color:${definition.color}"></span>
          <strong>${definition.displayName}</strong>
          <span>${device.capacity.toFixed(1)} / ${definition.capacity}</span>
          <span>${this.selectedDeviceIndex + 1}/${devices.length}</span>
        </div>
        <div class="control-hint">WASD/QE 회전 · SPACE/좌클릭 분사 · R 역분사 정렬 · V 시점 전환 · 우클릭 드래그 자유 시점</div>
      `
      : `
        <div class="propulsion-current"><span class="device-dot"></span><strong>추진 장치 탐색 중</strong></div>
        <div class="control-hint">가까운 물총에 천천히 접근하면 자동으로 부착됩니다.</div>
      `;

    this.cameraButton.textContent =
      this.cameraMode === "third-person"
        ? "시점 · 3인칭 [V]"
        : "시점 · 근접 1인칭 [V]";
    this.cameraButton.setAttribute("aria-pressed", String(
      this.cameraMode === "first-person",
    ));
    const emergencyActive = this.emergencyStopMode !== "idle";
    this.cameraButton.disabled = emergencyActive;
    this.retrogradeButton.disabled =
      emergencyActive || devices.length === 0 || speed < 0.2;
    this.retrogradeButton.classList.toggle(
      "is-turning",
      this.retrogradeMode === "turning",
    );
    this.retrogradeButton.classList.toggle(
      "is-locked",
      this.retrogradeMode === "locked",
    );
    this.retrogradeButton.textContent =
      this.retrogradeMode === "locked"
        ? `역분사 정렬 완료 · ${this.retrogradeAlignmentDeg.toFixed(0)}°`
        : this.retrogradeMode === "turning"
          ? `역분사 정렬 중 · ${this.retrogradeAlignmentDeg.toFixed(0)}°`
          : "역분사 정렬 [R]";
    this.emergencyStopButton.disabled =
      emergencyActive || speed < EMERGENCY_STOP_SPEED_MPS;
    this.emergencyStopButton.classList.toggle(
      "is-active",
      emergencyActive,
    );
    this.emergencyStopButton.textContent =
      this.emergencyStopMode === "braking"
        ? `긴급 감속 중 · ${speed.toFixed(1)}m/s`
        : this.emergencyStopMode === "turning"
          ? `긴급 회전 중 · ${this.retrogradeAlignmentDeg.toFixed(0)}°`
          : "긴급멈춤";
    this.flightGuideStatus.innerHTML = `
      <span><i class="guide-swatch is-trajectory"></i>이동 예상선 · ${speed.toFixed(1)}m/s</span>
      <span><i class="guide-swatch is-thrust"></i>선택 추진기 방향</span>
      ${
        this.emergencyStopMode === "braking"
          ? "<strong>EMERGENCY BRAKE · 질소 분사 중</strong>"
          : this.emergencyStopMode === "turning"
            ? `<strong>EMERGENCY TURN · ${this.retrogradeAlignmentDeg.toFixed(0)}°</strong>`
            : this.retrogradeMode === "locked"
          ? "<strong>RETROGRADE LOCK · SPACE로 감속</strong>"
          : this.retrogradeMode === "turning"
            ? `<strong>역분사 정렬 ${Math.max(0, 100 - (this.retrogradeAlignmentDeg / 180) * 100).toFixed(0)}%</strong>`
            : ""
      }
    `;

    const rotation = this.player.rotationQuaternion?.toEulerAngles() ??
      Vector3.Zero();
    const angularVelocity = this.playerAggregate.body.getAngularVelocity();
    const forward = this.player.getDirection(Axis.Z).normalize();
    const input = this.rotationInputState();
    const thrustActive =
      this.emergencyStopMode === "braking" ||
      this.keys.has(" ") ||
      this.keys.has("mouse0");
    const cameraHorizontal = this.cameraMode === "third-person"
      ? this.thirdPersonCamera.alpha
      : this.firstPersonCamera.rotation.y;
    const cameraVertical = this.cameraMode === "third-person"
      ? this.thirdPersonCamera.beta
      : this.firstPersonCamera.rotation.x;
    const controlState =
      this.emergencyStopMode === "braking"
        ? "E-STOP BRAKE"
        : this.emergencyStopMode === "turning"
          ? "E-STOP TURN"
          : this.retrogradeMode === "locked"
        ? "RETRO LOCK"
        : this.retrogradeMode === "turning"
          ? "AUTO TURN"
          : input.lengthSquared() > 0
            ? "ROTATING"
            : "IDLE";
    this.motionDebugPanel.innerHTML = `
      <div class="motion-debug-heading">
        <span>CONTROL DEBUG</span>
        <strong class="${input.lengthSquared() > 0 || this.retrogradeMode !== "idle" || emergencyActive ? "is-active" : ""}">${controlState}</strong>
      </div>
      <div class="motion-debug-row">
        <span>INPUT P / Y / R</span>
        <b>${this.signed(input.x, 0)} / ${this.signed(input.y, 0)} / ${this.signed(input.z, 0)}</b>
      </div>
      <div class="motion-debug-row">
        <span>ANGLE P / Y / R</span>
        <b>${this.signed(this.toDegrees(rotation.x), 1)}° / ${this.signed(this.toDegrees(rotation.y), 1)}° / ${this.signed(this.toDegrees(rotation.z), 1)}°</b>
      </div>
      <div class="motion-debug-row">
        <span>ANGULAR P / Y / R</span>
        <b>${this.signed(this.toDegrees(angularVelocity.x), 1)} / ${this.signed(this.toDegrees(angularVelocity.y), 1)} / ${this.signed(this.toDegrees(angularVelocity.z), 1)} °/s</b>
      </div>
      <div class="motion-debug-row">
        <span>FORWARD X / Y / Z</span>
        <b>${this.signed(forward.x, 2)} / ${this.signed(forward.y, 2)} / ${this.signed(forward.z, 2)}</b>
      </div>
      <div class="motion-debug-row">
        <span>CAM LOOK H / V</span>
        <b>${this.signed(this.toDegrees(cameraHorizontal), 1)}° / ${this.signed(this.toDegrees(cameraVertical), 1)}°</b>
      </div>
      <div class="motion-debug-row motion-debug-thrust ${thrustActive ? "is-active" : ""}">
        <span>THRUST</span>
        <b>${thrustActive ? "ON" : "OFF"}</b>
      </div>
      <div class="motion-debug-legend">PITCH W/S · YAW D/A · ROLL Q/E · RETRO R<br>${this.cameraMode.toUpperCase()} · ${this.services.runtime.renderer.toUpperCase()} · ${this.services.qualityPreset.label} · KTX2</div>
    `;

    if (speed > 8) {
      this.warning.hidden = false;
      this.warning.textContent = `고속 표류 ${speed.toFixed(1)}m/s — 반대 방향으로 감속하세요`;
    } else if (!this.warning.textContent?.includes("작전 구역")) {
      this.warning.hidden = true;
    }
  }

  private togglePause(): void {
    this.paused = !this.paused;
    this.physicsPlugin.setTimeStep(this.paused ? 1e-6 : 1 / 60);
    if (this.paused) {
      const pause = document.createElement("div");
      pause.className = "screen-overlay pause-layer";
      pause.dataset.pause = "true";
      pause.innerHTML = `
        <div class="modal">
          <p class="eyebrow">SIMULATION HOLD</p>
          <h1>일시정지</h1>
          <p>Esc로 계속하거나 메뉴로 돌아갈 수 있습니다.</p>
          <div class="modal-actions">
            <button class="primary-button" data-resume>계속</button>
            <button class="secondary-button" data-pause-menu>메뉴로</button>
          </div>
        </div>
      `;
      this.services.uiRoot.append(pause);
      pause
        .querySelector("[data-resume]")
        ?.addEventListener("click", () => this.togglePause(), { once: true });
      pause
        .querySelector("[data-pause-menu]")
        ?.addEventListener(
          "click",
          () => void this.services.navigate("menu"),
          { once: true },
        );
    } else {
      this.services.uiRoot.querySelector("[data-pause]")?.remove();
    }
  }

  private finish(
    outcome: "success" | "emergency-recovery" | "failure",
  ): void {
    if (this.completed) return;
    this.completed = true;
    this.services.audio.setThruster(false);
    this.playerAggregate.body.setLinearVelocity(
      this.playerAggregate.body.getLinearVelocity().scale(0.15),
    );
    this.playerAggregate.body.setAngularVelocity(
      this.playerAggregate.body.getAngularVelocity().scale(0.15),
    );
    window.setTimeout(() => {
      void this.services.navigate("result", {
        outcome,
        score: this.score.total,
        massScore: this.massScore,
        attachedCount: this.attachedItems.length,
        elapsedS: this.elapsedS,
      });
    }, 900);
  }

  private propulsionItems(): AttachedItem[] {
    return this.attachedItems.filter((item) => item.definition.propulsionId);
  }

  private deviceDefinition(
    item: AttachedItem,
  ): PropulsionDefinition | undefined {
    return item.definition.propulsionId
      ? PROPULSION_BY_ID.get(item.definition.propulsionId)
      : undefined;
  }

  private selectDevice(index: number): void {
    const devices = this.propulsionItems();
    if (index < devices.length) {
      this.selectedDeviceIndex = index;
      this.updateHud(true);
    }
  }

  private rotationInputState(): Vector3 {
    return new Vector3(
      Number(this.keys.has("w")) - Number(this.keys.has("s")),
      Number(this.keys.has("d")) - Number(this.keys.has("a")),
      Number(this.keys.has("q")) - Number(this.keys.has("e")),
    );
  }

  private toDegrees(radians: number): number {
    return (radians * 180) / Math.PI;
  }

  private signed(value: number, fractionDigits: number): string {
    const normalized = Math.abs(value) < 10 ** -(fractionDigits + 1) ? 0 : value;
    return `${normalized >= 0 ? "+" : ""}${normalized.toFixed(fractionDigits)}`;
  }

  private vectorState(vector: Vector3): {
    x: number;
    y: number;
    z: number;
  } {
    return {
      x: Number(vector.x.toFixed(3)),
      y: Number(vector.y.toFixed(3)),
      z: Number(vector.z.toFixed(3)),
    };
  }

  private formatTime(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    const remainder = Math.floor(seconds % 60);
    return `${minutes.toString().padStart(2, "0")}:${remainder.toString().padStart(2, "0")}`;
  }

  private tierName(tier: number): string {
    return ["조난자", "잡동사니", "화물 더미", "궤도 덩어리", "회수 불가급"][
      tier
    ] ?? "미확인 덩어리";
  }
}
