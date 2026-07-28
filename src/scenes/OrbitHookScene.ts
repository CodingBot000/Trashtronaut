import {
  AbstractEngine,
  Camera,
  Color3,
  Color4,
  DynamicTexture,
  FreeCamera,
  GlowLayer,
  LinesMesh,
  Mesh,
  MeshBuilder,
  Scene,
  SolidParticle,
  SolidParticleSystem,
  StandardMaterial,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import type { SceneScreen, ScreenServices } from "../app/SceneScreen";
import {
  addSpaceLighting,
  createEarth,
  type EarthVisual,
} from "../celestial/CelestialEnvironment";
import {
  attachHook,
  computeHookForcePair,
  createCircularOrbitBody,
  createOrbitHookPhysicsConfig,
  createOrbitSimulation,
  magnitudeVector2,
  predictTrajectory,
  releaseHook,
  stepOrbitSimulation,
  subtractVector2,
  type HookForcePair,
  type OrbitBody2D,
  type OrbitSimulationState,
  type Vector2,
} from "../gameplay/orbitHook";

const PLAYER_ID = "munch-01";
const SESSION_DURATION_S = 60;
const HOOK_RANGE = 170;
const HOOK_FLIGHT_SPEED = 800;
const HOOK_REEL_SPEED = 42;
const HOOK_STIFFNESS = 2.5;
const HOOK_DAMPING = 1.5;
const HOOK_MIN_LENGTH = 24;
const DISPLAY_TENSION_MAX = 180;
const WORLD_Z = -122;
const TAU = Math.PI * 2;

const PHYSICS = createOrbitHookPhysicsConfig({
  earthRadius: 100,
  orbitRadius: 230,
  orbitPeriodSeconds: 20,
  maxStepSeconds: 1 / 120,
  predictionSeconds: 3,
  predictionSampleSeconds: 0.1,
});

type RunPhase = "ready" | "running" | "complete" | "crashed";
type GrappleVisualState = "idle" | "flying" | "latched";

interface TargetDefinition {
  readonly id: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly mass: number;
  readonly angleRadians: number;
  readonly color: string;
  readonly selectRadius: number;
  readonly visualKind: "scrap" | "cargo" | "satellite";
}

interface ReleaseSnapshot {
  readonly atS: number;
  readonly targetId: string;
  readonly playerVelocityBefore: Vector2;
  readonly playerVelocityAfter: Vector2;
}

const TARGETS: readonly TargetDefinition[] = [
  {
    id: "light-scrap",
    label: "가벼운 고철",
    shortLabel: "LIGHT 0.25x",
    mass: 0.25,
    angleRadians: (20 * Math.PI) / 180,
    color: "#5dffca",
    selectRadius: 22,
    visualKind: "scrap",
  },
  {
    id: "equal-cargo",
    label: "동급 화물",
    shortLabel: "EQUAL 1x",
    mass: 1,
    angleRadians: (38 * Math.PI) / 180,
    color: "#ffd166",
    selectRadius: 24,
    visualKind: "cargo",
  },
  {
    id: "heavy-satellite",
    label: "대형 위성",
    shortLabel: "HEAVY 6x",
    mass: 6,
    angleRadians: (-28 * Math.PI) / 180,
    color: "#d89cff",
    selectRadius: 32,
    visualKind: "satellite",
  },
] as const;

const color = (hex: string): Color3 => Color3.FromHexString(hex);
const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));
const round = (value: number, digits = 3): number =>
  Number(value.toFixed(digits));

const worldPosition = (value: Vector2, z = WORLD_Z): Vector3 =>
  new Vector3(value.x, value.y, z);

const circlePoints = (
  radius: number,
  segments: number,
  z: number,
): Vector3[] =>
  Array.from({ length: segments + 1 }, (_, index) => {
    const angle = (index / segments) * TAU;
    return new Vector3(
      Math.cos(angle) * radius,
      Math.sin(angle) * radius,
      z,
    );
  });

export class OrbitHookScene implements SceneScreen {
  readonly scene: Scene;

  private readonly earth: EarthVisual;
  private readonly camera: FreeCamera;
  private readonly playerVisual: TransformNode;
  private readonly targetVisuals = new Map<string, TransformNode>();
  private readonly referenceOrbit: LinesMesh;
  private trajectoryLine: LinesMesh;
  private trailLine: LinesMesh;
  private aimLine: LinesMesh;
  private ropeLine: LinesMesh;
  private readonly hookRangeRing: LinesMesh;
  private readonly aimMarker: Mesh;
  private readonly selectionMarker: Mesh;
  private readonly hookHead: Mesh;
  private readonly hudTelemetry: HTMLElement;
  private readonly hudStatus: HTMLElement;
  private readonly tensionFill: HTMLElement;
  private readonly tutorial: HTMLElement;
  private readonly modalLayer: HTMLElement;
  private readonly modalTitle: HTMLElement;
  private readonly modalCopy: HTMLElement;
  private readonly modalPrimary: HTMLButtonElement;
  private readonly disposers: Array<() => void> = [];

  private simulation: OrbitSimulationState;
  private phase: RunPhase = "ready";
  private paused = false;
  private pointerHeld = false;
  private pointerCanvas = { x: 0, y: 0 };
  private aimWorld: Vector2 = { x: 216.13, y: 78.66 };
  private grappleState: GrappleVisualState = "idle";
  private pendingTargetId: string | null = null;
  private hookFlightElapsedS = 0;
  private hookFlightDurationS = 0;
  private hookFlightStart: Vector2 = { x: 0, y: 0 };
  private hookFlightEnd: Vector2 = { x: 0, y: 0 };
  private tetherDurationS = 0;
  private accumulatedHookImpulse = 0;
  private currentTension = 0;
  private lastTransition = "ready";
  private lastRelease: ReleaseSnapshot | null = null;
  private previousPlayerAngle = 0;
  private accumulatedOrbitAngle = 0;
  private cameraHalfHeight = 300;
  private cameraAspect = 16 / 9;
  private trail: Vector3[] = [];
  private trailSampleAccumulatorS = 0;
  private lastHudUpdateS = -1;

  private constructor(
    engine: AbstractEngine,
    private readonly canvas: HTMLCanvasElement,
    private readonly services: ScreenServices,
  ) {
    this.scene = new Scene(engine);
    this.scene.clearColor = new Color4(0.0015, 0.005, 0.018, 1);
    this.createFlatStarfield(services.qualityPreset.starCount);
    addSpaceLighting(this.scene);

    const glow = new GlowLayer("orbit-hook-glow", this.scene, {
      blurKernelSize: services.qualityPreset.bloomKernelSize,
    });
    glow.intensity = services.qualityPreset.bloomEnabled ? 0.68 : 0;

    this.earth = createEarth(this.scene, {
      radius: PHYSICS.earthRadius,
      position: Vector3.Zero(),
      name: "orbit-hook-earth",
      textureSize: services.qualityPreset.earthTextureSize,
    });
    this.earth.setSunDirection(new Vector3(0.65, 0.18, -0.74));

    this.camera = new FreeCamera(
      "orbit-hook-camera",
      new Vector3(0, 0, -800),
      this.scene,
    );
    this.camera.setTarget(Vector3.Zero());
    this.camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    this.camera.minZ = 0.1;
    this.camera.maxZ = 2200;
    this.camera.inputs.clear();
    this.scene.activeCamera = this.camera;
    this.updateCameraBounds();

    this.referenceOrbit = MeshBuilder.CreateLines(
      "reference-orbit",
      {
        points: circlePoints(PHYSICS.orbitRadius, 160, WORLD_Z + 16),
        updatable: false,
      },
      this.scene,
    );
    this.referenceOrbit.color = color("#2e7998");
    this.referenceOrbit.alpha = 0.34;
    this.referenceOrbit.isPickable = false;

    this.playerVisual = this.createPlayerVisual();
    TARGETS.forEach((definition) => {
      this.targetVisuals.set(
        definition.id,
        this.createTargetVisual(definition),
      );
    });

    const initialPlayerPosition = new Vector3(
      PHYSICS.orbitRadius,
      0,
      WORLD_Z - 8,
    );
    const predictionPoints = Array.from(
      { length: 31 },
      () => initialPlayerPosition.clone(),
    );
    this.trajectoryLine = MeshBuilder.CreateLines(
      "release-trajectory",
      { points: predictionPoints, updatable: true },
      this.scene,
    );
    this.trajectoryLine.color = color("#ffd166");
    this.trajectoryLine.alpha = 0.82;
    this.trajectoryLine.isPickable = false;

    this.trail = Array.from(
      { length: 72 },
      () => initialPlayerPosition.clone(),
    );
    this.trailLine = MeshBuilder.CreateLines(
      "player-trail",
      { points: this.trail, updatable: true },
      this.scene,
    );
    this.trailLine.color = color("#56dfff");
    this.trailLine.alpha = 0.2;
    this.trailLine.isPickable = false;

    this.aimLine = MeshBuilder.CreateLines(
      "aim-line",
      {
        points: [initialPlayerPosition, initialPlayerPosition],
        updatable: true,
      },
      this.scene,
    );
    this.aimLine.color = color("#7fb4c8");
    this.aimLine.alpha = 0.34;
    this.aimLine.isPickable = false;

    this.ropeLine = MeshBuilder.CreateLines(
      "hook-rope",
      {
        points: [initialPlayerPosition, initialPlayerPosition],
        updatable: true,
      },
      this.scene,
    );
    this.ropeLine.color = color("#68e6ff");
    this.ropeLine.alpha = 0.95;
    this.ropeLine.isPickable = false;
    this.ropeLine.setEnabled(false);

    this.hookRangeRing = MeshBuilder.CreateLines(
      "hook-range",
      {
        points: circlePoints(HOOK_RANGE, 96, 0),
        updatable: false,
      },
      this.scene,
    );
    this.hookRangeRing.color = color("#4fc8df");
    this.hookRangeRing.alpha = 0.075;
    this.hookRangeRing.isPickable = false;

    this.aimMarker = this.createMarker(
      "aim-marker",
      10,
      "#7fb4c8",
      0.38,
    );
    this.selectionMarker = this.createMarker(
      "selection-marker",
      27,
      "#68e6ff",
      0.9,
    );
    this.hookHead = MeshBuilder.CreateSphere(
      "hook-head",
      { diameter: 5, segments: 8 },
      this.scene,
    );
    this.hookHead.material = this.createMaterial(
      "hook-head-material",
      "#eafcff",
      "#68e6ff",
    );
    this.hookHead.isPickable = false;
    this.hookHead.setEnabled(false);

    this.simulation = this.createInitialSimulation();
    const ui = this.buildUi();
    this.hudTelemetry = ui.telemetry;
    this.hudStatus = ui.status;
    this.tensionFill = ui.tension;
    this.tutorial = ui.tutorial;
    this.modalLayer = ui.modalLayer;
    this.modalTitle = ui.modalTitle;
    this.modalCopy = ui.modalCopy;
    this.modalPrimary = ui.modalPrimary;

    this.bindInputs();
    this.canvas.classList.add("is-orbit-hook");
    this.syncVisuals(0);
    this.updateHud(true);
  }

  static async create(
    engine: AbstractEngine,
    canvas: HTMLCanvasElement,
    services: ScreenServices,
  ): Promise<OrbitHookScene> {
    return new OrbitHookScene(engine, canvas, services);
  }

  update(deltaS: number): void {
    if (!this.shouldRenderFrame()) return;

    this.earth.update(deltaS);
    if (this.phase === "running" && !this.paused) {
      const remainingS = Math.max(
        0,
        SESSION_DURATION_S - this.simulation.elapsedSeconds,
      );
      const stepS = Math.min(deltaS, remainingS);
      if (stepS > 0) {
        this.updateHookFlight(stepS);
        const hookForces = this.hookForces();
        if (this.grappleState === "latched" && hookForces) {
          this.currentTension = hookForces.tension;
          this.tetherDurationS += stepS;
          this.accumulatedHookImpulse += hookForces.tension * stepS;
        } else {
          this.currentTension = 0;
        }
        this.simulation = stepOrbitSimulation(
          this.simulation,
          stepS,
          { reelIn: this.pointerHeld && this.grappleState === "latched" },
          PHYSICS,
        );
        this.updateOrbitProgress();
        this.updateCrashState();
      }
      if (
        this.phase === "running" &&
        this.simulation.elapsedSeconds >= SESSION_DURATION_S - 1e-6
      ) {
        this.finishRun("complete");
      }
    }
    if (!this.shouldRenderFrame()) return;
    this.syncVisuals(deltaS);
    this.updateHud();
  }

  shouldRenderFrame(): boolean {
    return (
      !this.paused &&
      (this.phase === "ready" || this.phase === "running")
    );
  }

  renderText(): Record<string, unknown> {
    const player = this.playerBody();
    const selectedTargetId = this.selectedTargetId();
    const hookForces = this.hookForces();
    const trajectory = this.releaseTrajectory();
    const rect = this.canvas.getBoundingClientRect();
    const effectivePhase = this.paused ? "paused" : this.phase;
    return {
      mode: "orbit-hook-p0",
      phase: effectivePhase,
      framePresentation: {
        rendering: this.shouldRenderFrame(),
        frozen:
          this.paused ||
          this.phase === "complete" ||
          this.phase === "crashed",
        reason: this.paused
          ? "paused-modal"
          : this.phase === "complete" ||
              this.phase === "crashed"
            ? "terminal-modal"
            : "live-scene",
      },
      coordinateSystem:
        "Earth-centered XY game units: +X screen right, +Y screen up. Babylon render plane z=-122.",
      timer: {
        elapsedS: round(this.simulation.elapsedSeconds, 2),
        remainingS: round(
          Math.max(0, SESSION_DURATION_S - this.simulation.elapsedSeconds),
          2,
        ),
        durationS: SESSION_DURATION_S,
      },
      physics: {
        integrator: "kick-drift-kick with 1/120s maximum substep",
        gravityMu: round(PHYSICS.gravityMu, 6),
        earthRadius: PHYSICS.earthRadius,
        referenceOrbitRadius: PHYSICS.orbitRadius,
        referenceOrbitPeriodS: PHYSICS.orbitPeriodSeconds,
      },
      viewport: {
        cssWidth: round(rect.width, 1),
        cssHeight: round(rect.height, 1),
        orthoHalfHeight: round(this.cameraHalfHeight, 2),
        pixelsPerGu: round(
          rect.height / (this.cameraHalfHeight * 2),
          4,
        ),
      },
      player: {
        id: player.id,
        mass: player.mass,
        position: this.vectorState(player.position),
        velocity: this.vectorState(player.velocity),
        speed: round(magnitudeVector2(player.velocity), 3),
        radialDistance: round(magnitudeVector2(player.position), 3),
        orbitProgress: round(this.accumulatedOrbitAngle / TAU, 3),
        completedLaps: Math.max(
          0,
          Math.floor(this.accumulatedOrbitAngle / TAU + 1e-4),
        ),
        screenPositionPx: this.vectorState(
          this.worldToScreen(player.position),
          1,
        ),
      },
      targets: TARGETS.map((definition) => {
        const body = this.bodyById(definition.id);
        return {
          id: body.id,
          label: definition.label,
          mass: body.mass,
          massRatioToPlayer: body.mass / player.mass,
          position: this.vectorState(body.position),
          velocity: this.vectorState(body.velocity),
          distanceFromPlayer: round(
            magnitudeVector2(
              subtractVector2(body.position, player.position),
            ),
            3,
          ),
          inHookRange:
            magnitudeVector2(
              subtractVector2(body.position, player.position),
            ) <= HOOK_RANGE,
          screenPositionPx: this.vectorState(
            this.worldToScreen(body.position),
            1,
          ),
        };
      }),
      aim: {
        pointerCanvasPx: this.vectorState(this.pointerCanvas, 1),
        worldPosition: this.vectorState(this.aimWorld),
        snappedTargetId: selectedTargetId,
      },
      grapple: {
        state: this.grappleState,
        held: this.pointerHeld,
        targetId:
          this.simulation.hook?.bodyBId ?? this.pendingTargetId,
        distance: hookForces ? round(hookForces.distance, 3) : null,
        restLength: this.simulation.hook
          ? round(this.simulation.hook.length, 3)
          : null,
        tension: round(this.currentTension, 3),
        tensionRatio: round(
          clamp01(this.currentTension / DISPLAY_TENSION_MAX),
          3,
        ),
        tetherDurationS: round(this.tetherDurationS, 3),
        accumulatedImpulseOnPlayer: round(
          this.accumulatedHookImpulse,
          3,
        ),
        lastTransition: this.lastTransition,
        lastRelease: this.lastRelease
          ? {
              atS: round(this.lastRelease.atS, 3),
              targetId: this.lastRelease.targetId,
              playerVelocityBefore: this.vectorState(
                this.lastRelease.playerVelocityBefore,
              ),
              playerVelocityAfter: this.vectorState(
                this.lastRelease.playerVelocityAfter,
              ),
            }
          : null,
      },
      trajectory: {
        horizonS: PHYSICS.predictionSeconds,
        assumes: "immediate hook release; central gravity only",
        samples: trajectory
          .filter((_, index) => index % 5 === 0)
          .map((sample) => ({
            timeS: round(sample.timeSeconds, 1),
            position: this.vectorState(sample.position),
          })),
      },
      visual: {
        earthTexture: {
          format: "KTX2 ETC1S",
          ...this.earth.textureState,
        },
        referenceOrbitVisible: this.referenceOrbit.isEnabled(),
        releaseTrajectoryVisible: this.trajectoryLine.isEnabled(),
      },
      controls: {
        start: "left_mouse_button on a target or enter",
        aim: "mouse",
        grapple: "hold left_mouse_button",
        release: "release left_mouse_button or right_mouse_button",
        restart: "r or restart button",
        pause: "escape",
        fullscreen: "f",
      },
    };
  }

  dispose(): void {
    this.releaseGrapple("dispose");
    this.disposers.forEach((dispose) => dispose());
    this.canvas.classList.remove("is-orbit-hook");
    this.services.audio.setThruster(false);
    this.earth.dispose();
    this.scene.dispose();
  }

  private createInitialSimulation(): OrbitSimulationState {
    const bodies: OrbitBody2D[] = [
      createCircularOrbitBody(
        {
          id: PLAYER_ID,
          mass: 1,
          radius: PHYSICS.orbitRadius,
          angleRadians: 0,
        },
        PHYSICS,
      ),
      ...TARGETS.map((target) =>
        createCircularOrbitBody(
          {
            id: target.id,
            mass: target.mass,
            radius: PHYSICS.orbitRadius,
            angleRadians: target.angleRadians,
          },
          PHYSICS,
        ),
      ),
    ];
    return createOrbitSimulation(bodies);
  }

  private reset(): void {
    this.releaseGrapple("restart");
    this.simulation = this.createInitialSimulation();
    this.phase = "ready";
    this.paused = false;
    this.pointerHeld = false;
    this.pendingTargetId = null;
    this.grappleState = "idle";
    this.hookFlightElapsedS = 0;
    this.hookFlightDurationS = 0;
    this.tetherDurationS = 0;
    this.accumulatedHookImpulse = 0;
    this.currentTension = 0;
    this.lastTransition = "ready";
    this.lastRelease = null;
    this.previousPlayerAngle = 0;
    this.accumulatedOrbitAngle = 0;
    this.trailSampleAccumulatorS = 0;
    const initial = worldPosition(this.playerBody().position, WORLD_Z - 8);
    this.trail = Array.from({ length: 72 }, () => initial.clone());
    this.trailLine = MeshBuilder.CreateLines(
      "player-trail",
      { points: this.trail, instance: this.trailLine },
      this.scene,
    );
    this.modalLayer.hidden = true;
    this.tutorial.classList.remove("is-hidden");
    this.syncVisuals(0);
    this.updateHud(true);
  }

  private startRun(): void {
    if (this.phase !== "ready") return;
    this.phase = "running";
    this.previousPlayerAngle = Math.atan2(
      this.playerBody().position.y,
      this.playerBody().position.x,
    );
    this.lastTransition = "run-started";
  }

  private finishRun(outcome: "complete" | "crashed"): void {
    if (this.phase === "complete" || this.phase === "crashed") return;
    this.releaseGrapple(outcome);
    this.phase = outcome;
    this.paused = false;
    this.modalLayer.hidden = false;
    this.modalTitle.textContent =
      outcome === "complete" ? "P0 궤도 실험 완료" : "지구와 충돌";
    this.modalCopy.textContent =
      outcome === "complete"
        ? "60초 동안 갈고리와 관성만으로 공전했습니다. 질량별 반응을 다시 비교해보세요."
        : "갈고리로 속도가 바뀌며 궤도가 지구 표면과 만났습니다.";
    this.modalPrimary.textContent = "다시 시작";
    this.lastTransition = outcome;
    this.services.audio.playCue(outcome === "complete" ? "event" : "impact");
  }

  private updateCrashState(): void {
    const radius = magnitudeVector2(this.playerBody().position);
    if (radius <= PHYSICS.earthRadius + 8 || radius >= 560) {
      this.finishRun("crashed");
    }
  }

  private updateOrbitProgress(): void {
    const player = this.playerBody();
    const angle = Math.atan2(player.position.y, player.position.x);
    let delta = angle - this.previousPlayerAngle;
    if (delta > Math.PI) delta -= TAU;
    if (delta < -Math.PI) delta += TAU;
    this.accumulatedOrbitAngle += delta;
    this.previousPlayerAngle = angle;
  }

  private beginHook(): void {
    const selected = this.selectedTargetId();
    if (!selected) {
      this.lastTransition = "hook-missed";
      return;
    }
    const player = this.playerBody();
    const target = this.bodyById(selected);
    this.pendingTargetId = selected;
    this.grappleState = "flying";
    this.hookFlightElapsedS = 0;
    this.hookFlightStart = { ...player.position };
    this.hookFlightEnd = { ...target.position };
    this.hookFlightDurationS = Math.max(
      0.08,
      Math.min(
        0.22,
        magnitudeVector2(
          subtractVector2(target.position, player.position),
        ) / HOOK_FLIGHT_SPEED,
      ),
    );
    this.lastTransition = `hook-fired:${selected}`;
    this.hookHead.setEnabled(true);
    this.ropeLine.setEnabled(true);
    this.services.audio.playCue("comms");
  }

  private updateHookFlight(deltaS: number): void {
    if (
      this.grappleState !== "flying" ||
      !this.pendingTargetId ||
      !this.pointerHeld
    ) {
      return;
    }
    this.hookFlightElapsedS += deltaS;
    const target = this.bodyById(this.pendingTargetId);
    this.hookFlightEnd = { ...target.position };
    if (this.hookFlightElapsedS < this.hookFlightDurationS) return;
    const player = this.playerBody();
    const distance = magnitudeVector2(
      subtractVector2(target.position, player.position),
    );
    if (distance > HOOK_RANGE) {
      this.releaseGrapple("target-left-range");
      return;
    }
    this.simulation = attachHook(this.simulation, {
      bodyAId: PLAYER_ID,
      bodyBId: this.pendingTargetId,
      length: distance,
      minLength: Math.min(HOOK_MIN_LENGTH, distance),
      reelSpeed: HOOK_REEL_SPEED,
      stiffness: HOOK_STIFFNESS,
      damping: HOOK_DAMPING,
    });
    this.grappleState = "latched";
    this.lastTransition = `hook-latched:${this.pendingTargetId}`;
    this.tetherDurationS = 0;
    this.accumulatedHookImpulse = 0;
    this.services.audio.playCue("collect");
    this.services.audio.setThruster(true);
    this.tutorial.classList.add("is-hidden");
  }

  private releaseGrapple(reason: string): void {
    const targetId =
      this.simulation?.hook?.bodyBId ?? this.pendingTargetId;
    if (this.simulation?.hook) {
      const before = { ...this.playerBody().velocity };
      this.simulation = releaseHook(this.simulation);
      const after = { ...this.playerBody().velocity };
      if (targetId) {
        this.lastRelease = {
          atS: this.simulation.elapsedSeconds,
          targetId,
          playerVelocityBefore: before,
          playerVelocityAfter: after,
        };
      }
      this.services.audio.playCue("event");
    }
    if (this.grappleState !== "idle") {
      this.lastTransition = `hook-released:${reason}`;
    }
    this.grappleState = "idle";
    this.pendingTargetId = null;
    this.hookFlightElapsedS = 0;
    this.hookFlightDurationS = 0;
    this.currentTension = 0;
    this.services.audio.setThruster(false);
    this.hookHead.setEnabled(false);
    this.ropeLine.setEnabled(false);
  }

  private hookForces(): HookForcePair | null {
    const hook = this.simulation.hook;
    if (!hook) return null;
    return computeHookForcePair(
      this.bodyById(hook.bodyAId),
      this.bodyById(hook.bodyBId),
      hook,
    );
  }

  private selectedTargetId(): string | null {
    const player = this.playerBody();
    let bestId: string | null = null;
    let bestAimDistance = Number.POSITIVE_INFINITY;
    for (const definition of TARGETS) {
      const target = this.bodyById(definition.id);
      const playerDistance = magnitudeVector2(
        subtractVector2(target.position, player.position),
      );
      if (playerDistance > HOOK_RANGE) continue;
      const aimDistance = magnitudeVector2(
        subtractVector2(target.position, this.aimWorld),
      );
      if (
        aimDistance <= definition.selectRadius &&
        aimDistance < bestAimDistance
      ) {
        bestId = definition.id;
        bestAimDistance = aimDistance;
      }
    }
    return bestId;
  }

  private releaseTrajectory() {
    const released = releaseHook(this.simulation);
    return predictTrajectory(released, PLAYER_ID, {}, PHYSICS);
  }

  private syncVisuals(deltaS: number): void {
    for (const body of this.simulation.bodies) {
      const visual =
        body.id === PLAYER_ID
          ? this.playerVisual
          : this.targetVisuals.get(body.id);
      visual?.position.copyFrom(worldPosition(body.position, WORLD_Z - 8));
    }
    const player = this.playerBody();
    this.playerVisual.rotation.z =
      Math.atan2(player.velocity.y, player.velocity.x);
    this.hookRangeRing.position.copyFrom(
      worldPosition(player.position, WORLD_Z - 1),
    );
    this.hookRangeRing.setEnabled(this.phase === "ready");

    const selectedTargetId = this.selectedTargetId();
    this.aimMarker.position.copyFrom(
      worldPosition(this.aimWorld, WORLD_Z - 18),
    );
    if (selectedTargetId) {
      const target = this.bodyById(selectedTargetId);
      this.selectionMarker.position.copyFrom(
        worldPosition(target.position, WORLD_Z - 17),
      );
      this.selectionMarker.setEnabled(this.grappleState === "idle");
    } else {
      this.selectionMarker.setEnabled(false);
    }

    const aimOffset = subtractVector2(this.aimWorld, player.position);
    const aimDistance = magnitudeVector2(aimOffset);
    const aimScale =
      aimDistance > HOOK_RANGE && aimDistance > 0
        ? HOOK_RANGE / aimDistance
        : 1;
    const aimEnd = {
      x: player.position.x + aimOffset.x * aimScale,
      y: player.position.y + aimOffset.y * aimScale,
    };
    this.aimLine = MeshBuilder.CreateLines(
      "aim-line",
      {
        points: [
          worldPosition(player.position, WORLD_Z - 2),
          worldPosition(aimEnd, WORLD_Z - 2),
        ],
        instance: this.aimLine,
      },
      this.scene,
    );
    this.aimLine.setEnabled(
      this.grappleState === "idle" && selectedTargetId !== null,
    );

    this.updateRopeVisual();
    this.updateTrajectoryVisual();
    this.updateTrailVisual(deltaS);
  }

  private updateRopeVisual(): void {
    if (this.grappleState === "idle") {
      this.ropeLine.setEnabled(false);
      this.hookHead.setEnabled(false);
      return;
    }
    const player = this.playerBody();
    let end: Vector2;
    if (this.grappleState === "flying") {
      const progress = clamp01(
        this.hookFlightElapsedS /
          Math.max(0.001, this.hookFlightDurationS),
      );
      end = {
        x:
          this.hookFlightStart.x +
          (this.hookFlightEnd.x - this.hookFlightStart.x) * progress,
        y:
          this.hookFlightStart.y +
          (this.hookFlightEnd.y - this.hookFlightStart.y) * progress,
      };
    } else {
      const targetId = this.simulation.hook?.bodyBId;
      end = targetId
        ? this.bodyById(targetId).position
        : player.position;
    }
    this.ropeLine = MeshBuilder.CreateLines(
      "hook-rope",
      {
        points: [
          worldPosition(player.position, WORLD_Z - 14),
          worldPosition(end, WORLD_Z - 14),
        ],
        instance: this.ropeLine,
      },
      this.scene,
    );
    const ratio = clamp01(this.currentTension / DISPLAY_TENSION_MAX);
    this.ropeLine.color =
      ratio < 0.55
        ? Color3.Lerp(color("#68e6ff"), color("#ffd166"), ratio / 0.55)
        : Color3.Lerp(
            color("#ffd166"),
            color("#ff645e"),
            (ratio - 0.55) / 0.45,
          );
    this.ropeLine.setEnabled(true);
    this.hookHead.position.copyFrom(
      worldPosition(end, WORLD_Z - 16),
    );
    this.hookHead.setEnabled(true);
  }

  private updateTrajectoryVisual(): void {
    const points = this.releaseTrajectory().map((sample) =>
      worldPosition(sample.position, WORLD_Z - 5),
    );
    this.trajectoryLine = MeshBuilder.CreateLines(
      "release-trajectory",
      { points, instance: this.trajectoryLine },
      this.scene,
    );
  }

  private updateTrailVisual(deltaS: number): void {
    if (this.phase !== "running" || this.paused) return;
    this.trailSampleAccumulatorS += deltaS;
    if (this.trailSampleAccumulatorS < 0.075) return;
    this.trailSampleAccumulatorS %= 0.075;
    this.trail.shift();
    this.trail.push(
      worldPosition(this.playerBody().position, WORLD_Z + 3),
    );
    this.trailLine = MeshBuilder.CreateLines(
      "player-trail",
      { points: this.trail, instance: this.trailLine },
      this.scene,
    );
  }

  private updateHud(force = false): void {
    const elapsed = this.simulation.elapsedSeconds;
    if (!force && elapsed - this.lastHudUpdateS < 0.08) return;
    this.lastHudUpdateS = elapsed;
    const player = this.playerBody();
    const radius = magnitudeVector2(player.position);
    const speed = magnitudeVector2(player.velocity);
    const progress = this.accumulatedOrbitAngle / TAU;
    this.hudTelemetry.innerHTML = `
      <div><span>TIME</span><b>${Math.max(0, SESSION_DURATION_S - elapsed).toFixed(1)}s</b></div>
      <div><span>ORBIT</span><b>${Math.max(0, progress).toFixed(2)}</b></div>
      <div><span>RADIUS</span><b>${radius.toFixed(1)} GU</b></div>
      <div><span>SPEED</span><b>${speed.toFixed(1)} GU/s</b></div>
    `;

    const targetId =
      this.simulation.hook?.bodyBId ?? this.pendingTargetId;
    const target = targetId
      ? TARGETS.find((definition) => definition.id === targetId)
      : undefined;
    if (this.phase === "ready") {
      this.hudStatus.innerHTML = `
        <strong>대상을 조준하고 좌클릭을 누르세요</strong>
        <span>첫 갈고리와 동시에 60초 공전 실험이 시작됩니다.</span>
      `;
    } else if (this.grappleState === "flying") {
      this.hudStatus.innerHTML = `
        <strong>갈고리 비행 중 · ${target?.label ?? "대상"}</strong>
        <span>누르고 있으면 체결과 동시에 줄을 감습니다.</span>
      `;
    } else if (this.grappleState === "latched") {
      this.hudStatus.innerHTML = `
        <strong>${target?.label ?? "대상"} 견인 · 장력 ${this.currentTension.toFixed(0)}</strong>
        <span>좌클릭을 놓으면 현재 속도를 그대로 보존합니다.</span>
      `;
    } else {
      this.hudStatus.innerHTML = `
        <strong>RELEASE TRAJECTORY</strong>
        <span>노란 선은 지금 갈고리를 놓았을 때의 3초 궤적입니다.</span>
      `;
    }
    this.hudStatus.insertAdjacentHTML(
      "beforeend",
      '<div class="orbit-hook-tension"><i></i></div>',
    );
    const activeFill =
      this.hudStatus.querySelector<HTMLElement>(".orbit-hook-tension > i") ??
      this.tensionFill;
    activeFill.style.width = `${(
      clamp01(this.currentTension / DISPLAY_TENSION_MAX) * 100
    ).toFixed(1)}%`;
  }

  private buildUi(): {
    telemetry: HTMLElement;
    status: HTMLElement;
    tension: HTMLElement;
    tutorial: HTMLElement;
    modalLayer: HTMLElement;
    modalTitle: HTMLElement;
    modalCopy: HTMLElement;
    modalPrimary: HTMLButtonElement;
  } {
    const layer = document.createElement("div");
    layer.className = "hud orbit-hook-hud";
    layer.innerHTML = `
      <div class="orbit-hook-brand">
        <span>P0 PHYSICS PROTOTYPE</span>
        <strong>ORBIT HOOK</strong>
        <small>MUNCH-01 · EARTH LOCKED</small>
      </div>
      <div class="orbit-hook-actions">
        <button class="hud-button" data-restart>R · 재시작</button>
        <button class="hud-button" data-menu>메뉴</button>
      </div>
      <section class="orbit-hook-telemetry" data-telemetry></section>
      <section class="orbit-hook-legend">
        <span><i class="orbit-hook-dot is-light"></i>가벼운 고철 · 0.25×</span>
        <span><i class="orbit-hook-dot is-equal"></i>동급 화물 · 1×</span>
        <span><i class="orbit-hook-dot is-heavy"></i>대형 위성 · 6×</span>
      </section>
      <div class="orbit-hook-tutorial" data-tutorial>
        <strong>누르고 당기고, 놓아서 날아가세요</strong>
        <span>이동키는 없습니다. 갈고리와 관성만 사용합니다.</span>
      </div>
      <section class="orbit-hook-status" data-status>
        <strong>대상을 조준하고 좌클릭을 누르세요</strong>
        <span>첫 갈고리와 동시에 60초 공전 실험이 시작됩니다.</span>
        <div class="orbit-hook-tension"><i data-tension></i></div>
      </section>
      <div class="orbit-hook-pause" data-modal hidden>
        <div class="modal">
          <p class="eyebrow">ORBIT HOOK P0</p>
          <h1 data-modal-title>일시정지</h1>
          <p data-modal-copy>공전 계산을 멈췄습니다.</p>
          <div class="modal-actions">
            <button class="primary-button" data-modal-primary>계속</button>
            <button class="secondary-button" data-modal-menu>메뉴로</button>
          </div>
        </div>
      </div>
    `;
    this.services.uiRoot.append(layer);
    const telemetry = layer.querySelector<HTMLElement>("[data-telemetry]");
    const status = layer.querySelector<HTMLElement>("[data-status]");
    const tension = layer.querySelector<HTMLElement>("[data-tension]");
    const tutorial = layer.querySelector<HTMLElement>("[data-tutorial]");
    const modalLayer = layer.querySelector<HTMLElement>("[data-modal]");
    const modalTitle =
      layer.querySelector<HTMLElement>("[data-modal-title]");
    const modalCopy =
      layer.querySelector<HTMLElement>("[data-modal-copy]");
    const modalPrimary =
      layer.querySelector<HTMLButtonElement>("[data-modal-primary]");
    const modalMenu =
      layer.querySelector<HTMLButtonElement>("[data-modal-menu]");
    const restart = layer.querySelector<HTMLButtonElement>("[data-restart]");
    const menu = layer.querySelector<HTMLButtonElement>("[data-menu]");
    if (
      !telemetry ||
      !status ||
      !tension ||
      !tutorial ||
      !modalLayer ||
      !modalTitle ||
      !modalCopy ||
      !modalPrimary ||
      !modalMenu ||
      !restart ||
      !menu
    ) {
      throw new Error("Orbit Hook HUD was not created");
    }
    const restartRun = (): void => this.reset();
    const goMenu = (): void => void this.services.navigate("menu");
    const primaryAction = (): void => {
      if (this.paused) {
        this.togglePause();
      } else {
        this.reset();
      }
    };
    restart.addEventListener("click", restartRun);
    menu.addEventListener("click", goMenu);
    modalMenu.addEventListener("click", goMenu);
    modalPrimary.addEventListener("click", primaryAction);
    this.disposers.push(
      () => restart.removeEventListener("click", restartRun),
      () => menu.removeEventListener("click", goMenu),
      () => modalMenu.removeEventListener("click", goMenu),
      () => modalPrimary.removeEventListener("click", primaryAction),
    );
    return {
      telemetry,
      status,
      tension,
      tutorial,
      modalLayer,
      modalTitle,
      modalCopy,
      modalPrimary,
    };
  }

  private bindInputs(): void {
    const pointerMove = (event: PointerEvent): void => {
      this.updatePointer(event);
    };
    const pointerDown = (event: PointerEvent): void => {
      this.updatePointer(event);
      if (event.button === 2) {
        event.preventDefault();
        this.pointerHeld = false;
        this.releaseGrapple("right-click");
        return;
      }
      if (event.button !== 0 || this.paused) return;
      event.preventDefault();
      if (this.phase === "complete" || this.phase === "crashed") return;
      this.startRun();
      this.pointerHeld = true;
      if (this.grappleState === "idle") this.beginHook();
    };
    const pointerUp = (event: PointerEvent): void => {
      if (event.button !== 0) return;
      this.pointerHeld = false;
      this.releaseGrapple("pointer-up");
    };
    const contextMenu = (event: Event): void => event.preventDefault();
    const keyDown = (event: KeyboardEvent): void => {
      if (event.repeat) return;
      if (event.code === "KeyR") {
        event.preventDefault();
        this.reset();
      } else if (event.code === "Enter") {
        this.startRun();
      } else if (event.code === "Escape") {
        if (document.fullscreenElement) return;
        event.preventDefault();
        this.togglePause();
      }
    };
    const blur = (): void => {
      this.pointerHeld = false;
      this.releaseGrapple("window-blur");
    };
    const resize = (): void => this.updateCameraBounds();

    this.canvas.addEventListener("pointermove", pointerMove);
    this.canvas.addEventListener("pointerdown", pointerDown);
    this.canvas.addEventListener("contextmenu", contextMenu);
    window.addEventListener("pointerup", pointerUp);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("blur", blur);
    window.addEventListener("resize", resize);
    document.addEventListener("fullscreenchange", resize);
    this.disposers.push(
      () => this.canvas.removeEventListener("pointermove", pointerMove),
      () => this.canvas.removeEventListener("pointerdown", pointerDown),
      () => this.canvas.removeEventListener("contextmenu", contextMenu),
      () => window.removeEventListener("pointerup", pointerUp),
      () => window.removeEventListener("keydown", keyDown),
      () => window.removeEventListener("blur", blur),
      () => window.removeEventListener("resize", resize),
      () => document.removeEventListener("fullscreenchange", resize),
    );
  }

  private togglePause(): void {
    if (this.phase !== "running") return;
    this.paused = !this.paused;
    this.pointerHeld = false;
    this.releaseGrapple(this.paused ? "pause" : "resume");
    this.modalLayer.hidden = !this.paused;
    if (this.paused) {
      this.modalTitle.textContent = "일시정지";
      this.modalCopy.textContent =
        "공전 계산을 멈췄습니다. 계속하면 현재 속도에서 다시 진행합니다.";
      this.modalPrimary.textContent = "계속";
    }
    this.lastTransition = this.paused ? "paused" : "resumed";
  }

  private updatePointer(event: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, event.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, event.clientY - rect.top));
    this.pointerCanvas = { x, y };
    const normalizedX = rect.width > 0 ? x / rect.width : 0.5;
    const normalizedY = rect.height > 0 ? y / rect.height : 0.5;
    this.aimWorld = {
      x:
        (normalizedX - 0.5) *
        this.cameraHalfHeight *
        2 *
        this.cameraAspect,
      y: (0.5 - normalizedY) * this.cameraHalfHeight * 2,
    };
  }

  private updateCameraBounds(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.cameraAspect =
      rect.height > 0 ? Math.max(0.2, rect.width / rect.height) : 16 / 9;
    this.cameraHalfHeight =
      this.cameraAspect < 1 ? 300 / this.cameraAspect : 300;
    this.camera.orthoTop = this.cameraHalfHeight;
    this.camera.orthoBottom = -this.cameraHalfHeight;
    this.camera.orthoLeft = -this.cameraHalfHeight * this.cameraAspect;
    this.camera.orthoRight = this.cameraHalfHeight * this.cameraAspect;
  }

  private worldToScreen(value: Vector2): Vector2 {
    const rect = this.canvas.getBoundingClientRect();
    const widthUnits = this.cameraHalfHeight * 2 * this.cameraAspect;
    const heightUnits = this.cameraHalfHeight * 2;
    return {
      x: (value.x / widthUnits + 0.5) * rect.width,
      y: (0.5 - value.y / heightUnits) * rect.height,
    };
  }

  private playerBody(): OrbitBody2D {
    return this.bodyById(PLAYER_ID);
  }

  private bodyById(id: string): OrbitBody2D {
    const body = this.simulation.bodies.find(
      (candidate) => candidate.id === id,
    );
    if (!body) throw new Error(`Orbit body "${id}" is missing`);
    return body;
  }

  private vectorState(
    value: { readonly x: number; readonly y: number },
    digits = 3,
  ): { x: number; y: number } {
    return {
      x: round(value.x, digits),
      y: round(value.y, digits),
    };
  }

  private createMaterial(
    name: string,
    diffuseHex: string,
    emissiveHex: string,
  ): StandardMaterial {
    const material = new StandardMaterial(name, this.scene);
    material.diffuseColor = color(diffuseHex);
    material.emissiveColor = color(emissiveHex);
    material.specularColor = color("#152333");
    material.roughness = 0.52;
    return material;
  }

  private createPlayerVisual(): TransformNode {
    const root = new TransformNode("munch-01-visual", this.scene);
    const core = MeshBuilder.CreateSphere(
      "munch-core",
      { diameter: 15, segments: 16 },
      this.scene,
    );
    core.parent = root;
    core.material = this.createMaterial(
      "munch-core-material",
      "#183044",
      "#1c7694",
    );
    core.isPickable = false;

    const ring = MeshBuilder.CreateTorus(
      "munch-ring",
      { diameter: 25, thickness: 2.8, tessellation: 28 },
      this.scene,
    );
    ring.parent = root;
    ring.rotation.x = Math.PI / 2;
    ring.material = this.createMaterial(
      "munch-ring-material",
      "#69dcff",
      "#52dfff",
    );
    ring.isPickable = false;

    const nose = MeshBuilder.CreateCylinder(
      "munch-nose",
      {
        height: 13,
        diameterTop: 0,
        diameterBottom: 8,
        tessellation: 12,
      },
      this.scene,
    );
    nose.parent = root;
    nose.position.x = 10;
    nose.rotation.z = -Math.PI / 2;
    nose.material = this.createMaterial(
      "munch-nose-material",
      "#dffaff",
      "#7de9ff",
    );
    nose.isPickable = false;
    return root;
  }

  private createTargetVisual(definition: TargetDefinition): TransformNode {
    const root = new TransformNode(
      `${definition.id}-visual`,
      this.scene,
    );
    const material = this.createMaterial(
      `${definition.id}-material`,
      definition.color,
      definition.color,
    );

    if (definition.visualKind === "scrap") {
      const scrap = MeshBuilder.CreatePolyhedron(
        `${definition.id}-mesh`,
        { type: 1, size: 8 },
        this.scene,
      );
      scrap.parent = root;
      scrap.rotation.z = 0.45;
      scrap.material = material;
      scrap.isPickable = false;
    } else if (definition.visualKind === "cargo") {
      const cargo = MeshBuilder.CreateBox(
        `${definition.id}-mesh`,
        { width: 16, height: 13, depth: 7 },
        this.scene,
      );
      cargo.parent = root;
      cargo.rotation.z = 0.2;
      cargo.material = material;
      cargo.isPickable = false;
      const strap = MeshBuilder.CreateBox(
        `${definition.id}-strap`,
        { width: 3, height: 14, depth: 7.5 },
        this.scene,
      );
      strap.parent = root;
      strap.rotation.z = 0.2;
      strap.material = this.createMaterial(
        `${definition.id}-strap-material`,
        "#eaf3f6",
        "#495d6d",
      );
      strap.isPickable = false;
    } else {
      const core = MeshBuilder.CreateBox(
        `${definition.id}-core`,
        { width: 18, height: 18, depth: 10 },
        this.scene,
      );
      core.parent = root;
      core.material = material;
      core.isPickable = false;
      const panelMaterial = this.createMaterial(
        `${definition.id}-panel-material`,
        "#253d81",
        "#344fa8",
      );
      [-27, 27].forEach((x, index) => {
        const panel = MeshBuilder.CreateBox(
          `${definition.id}-panel-${index}`,
          { width: 32, height: 11, depth: 3 },
          this.scene,
        );
        panel.parent = root;
        panel.position.x = x;
        panel.material = panelMaterial;
        panel.isPickable = false;
      });
    }
    this.createLabel(definition.shortLabel, definition.color, root);
    return root;
  }

  private createLabel(
    text: string,
    textColor: string,
    parent: TransformNode,
  ): void {
    const texture = new DynamicTexture(
      `${text}-texture`,
      { width: 384, height: 96 },
      this.scene,
      false,
    );
    texture.hasAlpha = true;
    texture.drawText(
      text,
      null,
      61,
      "700 32px Arial",
      textColor,
      "transparent",
      true,
      true,
    );
    const material = new StandardMaterial(
      `${text}-label-material`,
      this.scene,
    );
    material.disableLighting = true;
    material.emissiveColor = Color3.White();
    material.diffuseTexture = texture;
    material.opacityTexture = texture;
    material.backFaceCulling = false;
    const plane = MeshBuilder.CreatePlane(
      `${text}-label`,
      { width: 42, height: 10 },
      this.scene,
    );
    plane.parent = parent;
    plane.position.y = 23;
    plane.position.z = -2;
    plane.material = material;
    plane.isPickable = false;
  }

  private createMarker(
    name: string,
    diameter: number,
    hex: string,
    alpha: number,
  ): Mesh {
    const marker = MeshBuilder.CreateTorus(
      name,
      { diameter, thickness: 1.1, tessellation: 30 },
      this.scene,
    );
    marker.rotation.x = Math.PI / 2;
    marker.material = this.createMaterial(
      `${name}-material`,
      hex,
      hex,
    );
    marker.visibility = alpha;
    marker.isPickable = false;
    return marker;
  }

  private createFlatStarfield(count: number): void {
    const source = MeshBuilder.CreateSphere(
      "orbit-hook-star-source",
      { diameter: 1.1, segments: 3 },
      this.scene,
    );
    const particles = new SolidParticleSystem(
      "orbit-hook-starfield",
      this.scene,
      { useModelMaterial: false },
    );
    let seed = 8429;
    const random = (): number => {
      seed = (seed * 48271) % 2_147_483_647;
      return seed / 2_147_483_647;
    };
    particles.addShape(source, count, {
      positionFunction: (particle: SolidParticle) => {
        particle.position.set(
          (random() - 0.5) * 1900,
          (random() - 0.5) * 1000,
          40 + random() * 380,
        );
        const scale = 0.55 + random() * 1.65;
        particle.scaling.setAll(scale);
        particle.color?.set(0.55 + random() * 0.4, 0.72, 1, 1);
      },
    });
    const mesh = particles.buildMesh();
    source.dispose();
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    const material = new StandardMaterial(
      "orbit-hook-star-material",
      this.scene,
    );
    material.disableLighting = true;
    material.emissiveColor = color("#dcecff");
    mesh.material = material;
  }
}
