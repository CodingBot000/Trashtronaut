import {
  AbstractEngine,
  ArcRotateCamera,
  Camera,
  Color3,
  Color4,
  DynamicTexture,
  FreeCamera,
  GlowLayer,
  LinesMesh,
  Matrix,
  Mesh,
  MeshBuilder,
  Quaternion,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import { CreateScreenshotAsync } from "@babylonjs/core/Misc/screenshotTools.js";
import type { SceneScreen, ScreenServices } from "../app/SceneScreen";
import {
  addSpaceLighting,
  createEarth,
  createMoon,
  type EarthVisual,
} from "../celestial/CelestialEnvironment";
import {
  createSpaceBackdrop,
  type SpaceBackdrop,
} from "../celestial/SpaceBackdrop";
import {
  computeMoonSceneryState,
  MOON_SCENERY_ORBIT_NORMAL,
  MOON_SCENERY_TUNING,
  type MoonSceneryState,
} from "../celestial/MoonSceneryOrbit";
import {
  addVector3,
  accelerateOrbitBodyTowardTarget,
  activateOrbitStageBossEarly,
  advanceOrbitDebrisState,
  advanceOrbitElectronicWarfare,
  advanceOrbitGuardrail,
  advanceMilitarySatelliteState,
  advanceOrbitAssembly,
  advanceOrbitStageBoss,
  advanceDriftSoftlock,
  advanceDangerExposure,
  advanceNitrogenState,
  advanceOrbitMissileState,
  advanceOrbitSafetyTelemetry,
  advanceOrbitTetherDisruption,
  applyDurabilityDamage,
  attachHook,
  calculateOrbitSafety,
  collectOrbitBody,
  captureOrbitStageBoss,
  computeHookForcePair,
  computeCollisionApproach,
  computeOrbitTargetDimensions,
  createCircularOrbitBody,
  createDurabilityState,
  createDriftSoftlockState,
  createMilitarySatelliteState,
  createOrbitRunProgressionState,
  createOrbitDebrisState,
  createOrbitElectronicWarfareState,
  createOrbitGuardrailState,
  createOrbitStageBossState,
  createOrbitPlayerFacingState,
  createOrbitMissileState,
  createOrbitSafetyTelemetryState,
  createOrbitTetherDisruptionState,
  createOrbitHookPhysicsConfig,
  DEFAULT_MILITARY_SATELLITE_TUNING,
  DEFAULT_ORBIT_DEBRIS_TUNING,
  DEFAULT_ORBIT_ELECTRONIC_WARFARE_TUNING,
  DEFAULT_DRIFT_SOFTLOCK_TUNING,
  DEFAULT_ORBIT_MISSILE_TUNING,
  DEFAULT_ORBIT_TETHER_DISRUPTION_TUNING,
  createOrbitSimulation,
  createNitrogenState,
  crossVector3,
  detectBodyContact,
  dotVector3,
  driftRescuePlacement,
  evaluateDriftReachability,
  evaluateNitrogenBurnAtState,
  magnitudeVector3,
  markDriftRescueActivated,
  militarySatelliteAttackModifiers,
  militarySatelliteCurrentPart,
  militarySatelliteTearProgress,
  installOrbitMilitaryModule,
  nitrogenDeltaVRemaining,
  normalizeVector3,
  predictTrajectory,
  refillNitrogen,
  releaseHook,
  resolveOrbitPlayerFacingState,
  scaleVector3,
  shouldCollectOrbitContact,
  selectOrbitBlueprintCandidates,
  selectDriftRescueCandidates,
  stepOrbitSimulation,
  subtractVector3,
  applyOrbitBlueprintChoice,
  bankOrbitNextStageAssemblyBonus,
  orbitAssemblyRequirement,
  orbitDebrisVariantForSequence,
  orbitRunUpgradeModifiers,
  orbitThreatCost,
  resolveOrbitThreatDirector,
  type NitrogenBurnEligibility,
  type NitrogenState,
  type NitrogenStopReason,
  type DurabilityState,
  type DriftReachabilitySummary,
  type DriftSoftlockState,
  type HookForcePair,
  type MilitarySatellitePartRemovedEvent,
  type MilitarySatelliteState,
  type OrbitBlueprintUpgradeDefinition,
  type OrbitBody3D,
  type OrbitMaterialAffinityId,
  type OrbitDebrisEvent,
  type OrbitDebrisKind,
  type OrbitDebrisState,
  type OrbitDebrisTuning,
  type OrbitGuardrailState,
  type OrbitElectronicWarfareEvent,
  type OrbitElectronicWarfareState,
  type OrbitMissileEvent,
  type OrbitMissileState,
  type OrbitMissileTuning,
  type OrbitPlayerFacingState,
  type OrbitSafetyTelemetryState,
  type OrbitSafetySnapshot,
  type OrbitSimulationState,
  type OrbitRunProgressionState,
  type OrbitStageBossState,
  type OrbitTetherDisruptionEvent,
  type OrbitTetherDisruptionState,
  type OrbitThreatDirectorSnapshot,
  type OrbitThreatKind,
  type TargetReachability,
  type Vector3 as PhysicsVector3,
} from "../gameplay/orbitHook3d";
import {
  applyOrbitFreeLookDelta,
  computeOrbitCameraFrame,
  computeOrbitCameraPose,
  createOrbitFreeLook,
  resetOrbitFreeLook,
  smoothOrbitCameraPose,
  type OrbitCameraFrame,
  type OrbitCameraPose,
  type OrbitFreeLookState,
} from "../gameplay/orbitHook3d/OrbitCameraRig";
import {
  applyBoundedZoomFactor,
  pinchDistancesToZoomFactor,
  wheelDeltaToZoomFactor,
} from "../gameplay/orbitHook3d/OrbitCameraZoom";
import {
  isOrbitSessionTimeExpired,
  orbitSessionStepSeconds,
  remainingOrbitSessionSeconds,
} from "../gameplay/orbitHook3d/OrbitSessionClock";
import {
  ORBIT_TARGET_PROTOTYPE_IDENTIFICATION_ENABLED,
  ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT,
  computePrototypeLabelWorldHeight,
  prototypeLabelLineBaselines,
  prototypePresentationFor,
  splitPrototypeWorldLabel,
  type OrbitTargetPrototypeKind,
} from "../gameplay/orbitHook3d/OrbitTargetPrototypePresentation";
import {
  DEFAULT_ORBIT_TARGET_READABILITY_CONFIG,
  classifyOrbitTargetDistance,
  selectOrbitTargetIndicators,
  selectOrbitTouchTarget,
  type OrbitTargetDistanceBand,
  type OrbitTargetReadabilityCandidate,
} from "../gameplay/orbitHook3d/OrbitTargetReadability";
import {
  computeOrbitSceneryWorldState,
  orbitBehaviorRespawnLeadRadians,
  orbitRecoveryAnchorOutwardScore,
  ORBIT_BEHAVIOR_RESPAWN_CORRIDOR,
  ORBIT_BEHAVIOR_SPAWN_RECIPES,
  ORBIT_DRIFT_RESCUE_RESERVE_RECIPES,
  ORBIT_SCENERY_SLOTS,
  ORBIT_SPAWN_DENSITY_BUDGET,
  orbitSceneryRebaseNeed,
  shouldGuaranteeNitrogenPickup,
  type OrbitBehaviorSizeClass,
  type OrbitScenerySlot,
  type OrbitSpawnSector,
} from "../gameplay/orbitHook3d/OrbitSpawnDensity";
import { calculateOrbitMetrics3D } from "../gameplay/orbitHook3d/OrbitMetrics3D";
import {
  ORBIT_HOOK_3D_TUNING,
  type OrbitCameraMode,
  type OrbitObjectScaleId,
} from "../gameplay/orbitHook3d/OrbitHookTuning";
import {
  advanceOrbitLapProgress,
  createOrbitLapProgress,
  resolveOrbitHookStageProfile,
  signedOrbitAngleDelta,
  type OrbitHookStageProfile,
  type OrbitLapProgress,
} from "../data/orbitHookStages";
import {
  createScreenshotFilename,
  dataUrlToBlob,
  getPreferredScreenshotSaveMethod,
  saveScreenshotBlob,
  type ScreenshotSaveMethod,
} from "../platform/ScreenshotSave";

const PLAYER_ID = "munch-01-3d";
const MILITARY_SATELLITE_ID = "heavy-satellite-3d";
const BLUEPRINT_CAPSULE_IDS = Object.freeze([
  "blueprint-capsule-alpha-3d",
  "blueprint-capsule-beta-3d",
] as const);
const BOSS_SIGNAL_ID = "boss-signal-capsule-3d";
const TUNING = ORBIT_HOOK_3D_TUNING;
const HOOK_RANGE = TUNING.hook.maxRange;
const HOOK_FLIGHT_SPEED = TUNING.hook.flightSpeed;
const HOOK_REEL_SPEED = TUNING.hook.reelSpeed;
const HOOK_STIFFNESS = TUNING.hook.stiffness;
const HOOK_DAMPING = TUNING.hook.damping;
const NITROGEN_RECOVERY = TUNING.nitrogenRecovery;
const DISPLAY_TENSION_MAX = 36;
const DANGER_GRACE_SECONDS = NITROGEN_RECOVERY.dangerGraceSeconds;
const TAU = Math.PI * 2;
const DEGREES_TO_RADIANS = Math.PI / 180;
const ORBIT_SUN_DIRECTION = new Vector3(0.7, 0.22, -0.68).normalize();
const MILITARY_ORBIT_MANEUVER = Object.freeze({
  angularSpeedRadiansPerSecond: 2.05,
  minimumRadius: 16,
  maximumRadius: 25,
  radialResponse: 2.4,
  maximumRadialSpeed: 11,
  velocityResponse: 7.5,
  guideRadius: 21,
});

const CAMERA_DEFAULT = {
  alpha: -1.2,
  beta: 1.13,
  radius: 380,
} as const;
const TACTICAL_ZOOM_RANGE = Object.freeze({
  min: 285,
  max: 680,
});
const PINCH_MIN_DISTANCE_PIXELS = 24;
const PINCH_JITTER_RATIO = 0.01;
const TOUCH_GAMEPLAY_COMMIT_DELAY_MS = 120;
const TOUCH_CAMERA_DRAG_SLOP_PIXELS = 8;
const TARGET_MARKER_PIXEL_DIAMETER = 28;
const TARGET_MARKER_FOCUS_PIXEL_DIAMETER = 34;
const TARGET_SELECTION_PIXEL_DIAMETER = 44;

const CHASE_BASE_LOOK = Object.freeze({
  baseYawRadians:
    TUNING.camera.chase.baseYawDegrees * DEGREES_TO_RADIANS,
  basePitchRadians:
    TUNING.camera.chase.basePitchDegrees * DEGREES_TO_RADIANS,
});
const NEUTRAL_BASE_LOOK = Object.freeze({
  baseYawRadians: 0,
  basePitchRadians: 0,
});
const chaseBaseLook = (mode: OrbitCameraMode) =>
  mode === "CHASE" ? CHASE_BASE_LOOK : NEUTRAL_BASE_LOOK;

const PHYSICS = createOrbitHookPhysicsConfig({
  earthRadius: TUNING.orbit.earthRadius,
  orbitRadius: TUNING.orbit.referenceRadius,
  orbitPeriodSeconds: TUNING.orbit.referencePeriodSeconds,
  maxStepSeconds: 1 / 120,
  predictionSeconds: TUNING.orbit.predictionSeconds,
  predictionSampleSeconds: 0.1,
});

const resolveStageProfile = (): OrbitHookStageProfile => {
  const requested = new URLSearchParams(window.location.search).get(
    "profile",
  );
  return resolveOrbitHookStageProfile(requested);
};

const resolveInitialCameraMode = (): OrbitCameraMode => {
  const requested = new URLSearchParams(window.location.search)
    .get("view")
    ?.toLowerCase();
  if (requested === "earthside") return "EARTHSIDE";
  if (requested === "tactical") return "TACTICAL";
  return "CHASE";
};

type DriftSoftlockTestMode = "none" | "empty" | "reserve";

const resolveDriftSoftlockTestMode = (): DriftSoftlockTestMode => {
  const value = new URLSearchParams(window.location.search).get(
    "driftTest",
  );
  return value === "empty" || value === "reserve"
    ? value
    : "none";
};

const resolveBossAutoSpawnSeconds = (): number => {
  const raw = new URLSearchParams(window.location.search).get(
    "bossAt",
  );
  if (raw === null || raw.trim() === "") return 180;
  const requested = Number(raw);
  return Number.isFinite(requested) && requested >= 0
    ? requested
    : 180;
};

type AssemblyTestMode = "none" | "blueprint" | "signal";

const resolveAssemblyTestMode = (): AssemblyTestMode => {
  const requested = new URLSearchParams(window.location.search).get(
    "assemblyTest",
  );
  return requested === "blueprint" || requested === "signal"
    ? requested
    : "none";
};

type OrbitGuardrailTestMode =
  | "none"
  | "inner"
  | "outer"
  | "collision";

const resolveOrbitGuardrailTestMode = (): OrbitGuardrailTestMode => {
  const requested = new URLSearchParams(window.location.search).get(
    "guardTest",
  );
  return requested === "inner" ||
    requested === "outer" ||
    requested === "collision"
    ? requested
    : "none";
};

const resolveOrbitDebrisTuning = (): OrbitDebrisTuning => {
  const raw = new URLSearchParams(window.location.search).get(
    "debrisAt",
  );
  if (raw === null || raw.trim() === "") {
    return DEFAULT_ORBIT_DEBRIS_TUNING;
  }
  const firstWarningSeconds = Number(raw);
  return Number.isFinite(firstWarningSeconds) &&
    firstWarningSeconds >= 0
    ? {
        ...DEFAULT_ORBIT_DEBRIS_TUNING,
        firstWarningSeconds,
      }
    : DEFAULT_ORBIT_DEBRIS_TUNING;
};

const resolveThreatTestSeconds = (
  key: "tetherAt" | "ewAt",
  fallback: number,
): number => {
  const raw = new URLSearchParams(window.location.search).get(key);
  if (raw === null || raw.trim() === "") return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
};

const resolveDebrisTestVariant = (): OrbitDebrisKind | null => {
  const raw = new URLSearchParams(window.location.search).get(
    "debrisVariant",
  );
  return raw === "light" || raw === "panel" || raw === "cluster"
    ? raw
    : null;
};

type RunPhase =
  | "ready"
  | "running"
  | "complete"
  | "failed"
  | "crashed";
type GrappleVisualState = "idle" | "flying" | "latched";
type TargetVisualKind = OrbitTargetPrototypeKind;
type TargetInteraction =
  | "food"
  | "anchor"
  | "blueprint"
  | "boss-signal";
type SpecialTargetKind = "blueprint" | "boss-signal";
type ZoomInputSource = "none" | "wheel" | "pinch";
type ScreenshotUiState =
  | "idle"
  | "capturing"
  | "preview"
  | "saving"
  | "saved"
  | "error";

interface TargetDefinition {
  readonly id: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly mass: number;
  readonly orbitRadius: number;
  readonly angleRadians: number;
  readonly orbitNormal: PhysicsVector3;
  readonly color: string;
  readonly scaleId: Exclude<OrbitObjectScaleId, "playerDrone">;
  readonly sizeClass: OrbitBehaviorSizeClass;
  readonly sizeMultiplier: number;
  readonly visualKind: TargetVisualKind;
  readonly inclinationLabel: string;
  readonly spawnSector: OrbitSpawnSector;
  readonly interaction: TargetInteraction;
  readonly resourceYield: number;
  readonly nitrogenYield: number;
  readonly respawnDelaySeconds: number;
  readonly respawnAheadRadians: number;
  readonly reserve: boolean;
  readonly special?: SpecialTargetKind;
}

interface DriftPendingOffer {
  readonly targetId: string;
  readonly activateAtSeconds: number;
  readonly source: "rebase" | "reserve";
}

interface ReleaseSnapshot {
  readonly atS: number;
  readonly targetId: string;
  readonly playerVelocityBefore: PhysicsVector3;
  readonly playerVelocityAfter: PhysicsVector3;
  readonly captureEnabled: boolean;
  readonly relativeTangentialSpeed: number;
  readonly captureBlend: number;
  readonly captureForce: number;
}

interface ScreenProjection {
  readonly x: number;
  readonly y: number;
  readonly depth: number;
  readonly visible: boolean;
  readonly occluded: boolean;
}

interface TouchPoint {
  readonly x: number;
  readonly y: number;
}

type TouchGestureIntent =
  | { readonly kind: "idle" }
  | {
      readonly kind: "pending-grapple";
      readonly pointerId: number;
      readonly targetId: string;
      readonly start: TouchPoint;
      readonly last: TouchPoint;
    }
  | {
      readonly kind: "grapple";
      readonly pointerId: number;
      readonly targetId: string;
    }
  | {
      readonly kind: "pending-camera";
      readonly pointerId: number;
      readonly start: TouchPoint;
      readonly last: TouchPoint;
    }
  | {
      readonly kind: "camera";
      readonly pointerId: number;
      readonly last: TouchPoint;
    }
  | {
      readonly kind: "pinch";
      readonly pointerIds: readonly [number, number];
      readonly previousDistancePixels: number;
    }
  | { readonly kind: "await-release" };

interface TargetMarkerVisual {
  readonly mesh: Mesh;
  readonly material: StandardMaterial;
}

interface CollectionSnapshot {
  readonly atS: number;
  readonly targetId: string;
  readonly method: "grapple-intake" | "contact-pass";
  readonly resourceYield: number;
  readonly nitrogenYield: number;
  readonly nitrogenFuelBefore: number;
  readonly nitrogenFuelAfter: number;
  readonly playerMassBefore: number;
  readonly playerMassAfter: number;
  readonly playerVelocityBefore: PhysicsVector3;
  readonly playerVelocityAfter: PhysicsVector3;
}

interface ImpactSnapshot {
  readonly atS: number;
  readonly source: "anchor" | "missile" | "debris";
  readonly sourceId: string;
  readonly approachSpeed: number;
  readonly hullAfter: number;
}

interface NitrogenEventSnapshot {
  readonly atS: number;
  readonly type: "started" | "stopped" | "pickup" | "blocked";
  readonly fuel: number;
  readonly stopReason: NitrogenStopReason | null;
  readonly targetId?: string;
}

const COLLECTION_GOALS: Readonly<
  Record<OrbitHookStageProfile["id"], number>
> = Object.freeze({
  short: 3,
  medium: 8,
  long: 20,
});
const PLAYER_MAX_HULL = 3;
const CONTACT_TOLERANCE = 0.12;
const FOOD_INTAKE_TOLERANCE = 1.25;
const ANCHOR_REEL_COLLISION_TOLERANCE = 3;
const IMPACT_INVULNERABILITY_SECONDS = 0.9;
const FLOW_WINDOW_SECONDS = 4;
const FLOW_STEP = 0.2;
const FLOW_MAX = 2;
const EXTRACTION_UNLOCK_SECONDS: Readonly<
  Record<OrbitHookStageProfile["id"], number>
> = Object.freeze({
  short: 15,
  medium: 45,
  long: 180,
});
const MISSILE_WARNING_SUPPRESS_SECONDS = 1.5;
const ORBIT_RESCUE_PROTECTION_SECONDS = 1.2;
const MISSILE_INTERCEPT_RANGE_GU = 18;
const MISSILE_INTERCEPT_COOLDOWN_SECONDS = 20;
const MISSILE_TRAIL_SAMPLE_COUNT = 18;
const NITROGEN_GUARANTEE_COOLDOWN_SECONDS = 8;
const RECOVERY_ANCHOR_REBASE_COOLDOWN_SECONDS = 1.25;
const RECOVERY_ANCHOR_MIN_OUTWARD_SCORE = 0.35;
const RECOVERY_ANCHOR_AHEAD_RADIANS = -11 * DEGREES_TO_RADIANS;
const NITROGEN_GUARANTEE_AHEAD_RADIANS = 8 * DEGREES_TO_RADIANS;
const DRIFT_ANCHOR_ACTIVATION_STAGGER_SECONDS = 0.6;
const VELOCITY_INDICATOR_LOOK_AHEAD_GU = 12;
const VELOCITY_INDICATOR_OFFSET_PX = 74;
const DRIFT_SOFTLOCK = Object.freeze({
  ...DEFAULT_DRIFT_SOFTLOCK_TUNING,
  hookRange: HOOK_RANGE,
  predictionSeconds: TUNING.orbit.predictionSeconds,
  predictionSampleSeconds: PHYSICS.predictionSampleSeconds,
  hookFlightMaximumSeconds: TUNING.hook.targetFlightTimeSeconds.max,
});

const TARGETS: readonly TargetDefinition[] = Object.freeze(
  [
    ...ORBIT_BEHAVIOR_SPAWN_RECIPES.map((recipe) => ({
      ...recipe,
      reserve: false as const,
    })),
    ...ORBIT_DRIFT_RESCUE_RESERVE_RECIPES,
  ].map((recipe) =>
    Object.freeze({
      id: recipe.id,
      label:
        recipe.id === MILITARY_SATELLITE_ID
          ? "붉은 군사위성"
          : recipe.label,
      shortLabel:
        recipe.id === MILITARY_SATELLITE_ID
          ? "RED BOSS · 360° 선회 분해"
          : recipe.shortLabel,
      mass: recipe.mass,
      orbitRadius: recipe.radius,
      angleRadians: recipe.angleRadians,
      orbitNormal: recipe.orbitNormal,
      color: recipe.color,
      scaleId: recipe.scaleId,
      sizeClass: recipe.sizeClass,
      sizeMultiplier: recipe.sizeMultiplier,
      visualKind: recipe.visualKind,
      inclinationLabel: recipe.inclinationLabel,
      spawnSector: recipe.sector,
      interaction: recipe.interaction,
      resourceYield: recipe.resourceYield,
      nitrogenYield: recipe.nitrogenYield,
      respawnDelaySeconds: recipe.respawnDelaySeconds,
      respawnAheadRadians: recipe.respawnAheadRadians,
      reserve: recipe.reserve,
    }),
  ),
);
const SPECIAL_TARGETS: readonly TargetDefinition[] = Object.freeze([
  Object.freeze({
    id: BLUEPRINT_CAPSULE_IDS[0],
    label: "청사진 캡슐 A",
    shortLabel: "BLUEPRINT A · 갈고리로 선택",
    mass: 0.2,
    orbitRadius: PHYSICS.orbitRadius,
    angleRadians: 0,
    orbitNormal: { x: 0, y: 1, z: 0 },
    color: "#c878ff",
    scaleId: "cargo",
    sizeClass: "medium",
    sizeMultiplier: 0.72,
    visualKind: "cargo",
    inclinationLabel: "blueprint",
    spawnSector: "hookable",
    interaction: "blueprint",
    resourceYield: 0,
    nitrogenYield: 0,
    respawnDelaySeconds: Number.MAX_SAFE_INTEGER,
    respawnAheadRadians: 0,
    reserve: true,
    special: "blueprint",
  }),
  Object.freeze({
    id: BLUEPRINT_CAPSULE_IDS[1],
    label: "청사진 캡슐 B",
    shortLabel: "BLUEPRINT B · 갈고리로 선택",
    mass: 0.2,
    orbitRadius: PHYSICS.orbitRadius,
    angleRadians: 0,
    orbitNormal: { x: 0, y: 1, z: 0 },
    color: "#8f7cff",
    scaleId: "cargo",
    sizeClass: "medium",
    sizeMultiplier: 0.72,
    visualKind: "cargo",
    inclinationLabel: "blueprint",
    spawnSector: "hookable",
    interaction: "blueprint",
    resourceYield: 0,
    nitrogenYield: 0,
    respawnDelaySeconds: Number.MAX_SAFE_INTEGER,
    respawnAheadRadians: 0,
    reserve: true,
    special: "blueprint",
  }),
  Object.freeze({
    id: BOSS_SIGNAL_ID,
    label: "군사위성 호출 신호",
    shortLabel: "BOSS SIGNAL · 조기 호출",
    mass: 0.3,
    orbitRadius: PHYSICS.orbitRadius,
    angleRadians: 0,
    orbitNormal: { x: 0, y: 1, z: 0 },
    color: "#ff4fd8",
    scaleId: "cargo",
    sizeClass: "medium",
    sizeMultiplier: 0.82,
    visualKind: "cargo",
    inclinationLabel: "boss-signal",
    spawnSector: "hookable",
    interaction: "boss-signal",
    resourceYield: 0,
    nitrogenYield: 0,
    respawnDelaySeconds: Number.MAX_SAFE_INTEGER,
    respawnAheadRadians: 0,
    reserve: true,
    special: "boss-signal",
  }),
]);
const ALL_TARGETS: readonly TargetDefinition[] = Object.freeze([
  ...TARGETS,
  ...SPECIAL_TARGETS,
]);
const INITIAL_TARGETS: readonly TargetDefinition[] = Object.freeze(
  TARGETS.filter((definition) => !definition.reserve),
);
const TARGET_BY_ID: ReadonlyMap<string, TargetDefinition> = new Map(
  ALL_TARGETS.map((definition) => [definition.id, definition]),
);

const TARGET_ROLE_COLORS: Readonly<Record<TargetInteraction, string>> =
  Object.freeze({
    food: "#55f2cf",
    anchor: "#ffc857",
    blueprint: "#b86cff",
    "boss-signal": "#ff4fd8",
  });

const targetReadabilityRole = (
  definition: TargetDefinition,
): "food" | "anchor" =>
  definition.interaction === "anchor" ? "anchor" : "food";

const targetPrototypePresentation = (
  definition: TargetDefinition,
) => prototypePresentationFor(definition.visualKind);

const targetBodyColor = (definition: TargetDefinition): string =>
  definition.id === MILITARY_SATELLITE_ID
    ? "#ff3d35"
    : definition.special
    ? definition.color
    : ORBIT_TARGET_PROTOTYPE_IDENTIFICATION_ENABLED
    ? targetPrototypePresentation(definition).bodyColor
    : definition.color;

const targetWorldLabel = (definition: TargetDefinition): string =>
  definition.id === MILITARY_SATELLITE_ID
    ? "RED BOSS · 360° 선회 분해"
    : definition.special
    ? definition.shortLabel
    : ORBIT_TARGET_PROTOTYPE_IDENTIFICATION_ENABLED
    ? targetPrototypePresentation(definition).worldLabel
    : definition.shortLabel;

const targetDimensions = (definition: TargetDefinition) =>
  computeOrbitTargetDimensions(
    TUNING.objectScales[definition.scaleId],
    definition.sizeMultiplier,
  );

const color = (hex: string): Color3 => Color3.FromHexString(hex);
const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));
const clamp01 = (value: number): number => clamp(value, 0, 1);
const round = (value: number, digits = 3): number =>
  Number(value.toFixed(digits));

const toBabylon = (value: PhysicsVector3): Vector3 =>
  new Vector3(value.x, value.y, value.z);

const lerpPhysicsVector = (
  start: PhysicsVector3,
  end: PhysicsVector3,
  amount: number,
): PhysicsVector3 => ({
  x: start.x + (end.x - start.x) * amount,
  y: start.y + (end.y - start.y) * amount,
  z: start.z + (end.z - start.z) * amount,
});

const orbitPoints = (
  radius: number,
  normalValue: PhysicsVector3,
  segments = 160,
): Vector3[] => {
  const normal = toBabylon(normalValue).normalize();
  const preferred = Vector3.Right();
  const radial = preferred
    .subtract(normal.scale(Vector3.Dot(preferred, normal)))
    .normalize();
  const tangent = Vector3.Cross(normal, radial).normalize();
  return Array.from({ length: segments + 1 }, (_, index) => {
    const angle = (index / segments) * TAU;
    return radial
      .scale(Math.cos(angle) * radius)
      .add(tangent.scale(Math.sin(angle) * radius));
  });
};

export class OrbitHook3DScene implements SceneScreen {
  readonly scene: Scene;

  private readonly earth: EarthVisual;
  private readonly spaceBackdrop: SpaceBackdrop;
  private readonly moon: Mesh;
  private readonly moonSpinAxis = toBabylon(MOON_SCENERY_ORBIT_NORMAL);
  private readonly tacticalCamera: ArcRotateCamera;
  private readonly followCamera: FreeCamera;
  private readonly playerVisual: TransformNode;
  private readonly targetVisuals = new Map<string, TransformNode>();
  private readonly targetPickVolumes = new Map<string, Mesh>();
  private readonly targetLabels = new Map<string, Mesh>();
  private readonly targetMarkers = new Map<string, TargetMarkerVisual>();
  private readonly visibleTargetMarkerIds = new Set<string>();
  private readonly targetMarkerDistanceBands = new Map<
    string,
    OrbitTargetDistanceBand
  >();
  private readonly sceneryVisuals = new Map<string, TransformNode>();
  private readonly targetOrbitLines: LinesMesh[] = [];
  private readonly playerOrbitLine: LinesMesh;
  private readonly militaryOrbitGuide: LinesMesh;
  private trajectoryLine: LinesMesh;
  private trailLine: LinesMesh;
  private aimLine: LinesMesh;
  private ropeTube: Mesh;
  private readonly hookHead: Mesh;
  private readonly selectionMarker: Mesh;
  private readonly feedbackPulse: Mesh;
  private readonly feedbackPulseMaterial: StandardMaterial;
  private readonly nitrogenPlumeRoot: TransformNode;
  private readonly nitrogenPlumeMaterial: StandardMaterial;
  private readonly nitrogenPlumeCoreMaterial: StandardMaterial;
  private readonly nitrogenPlumePuffs: Mesh[] = [];
  private readonly collectedCargoVisuals: Mesh[] = [];
  private readonly missileVisual: TransformNode;
  private missileWarningLine: LinesMesh;
  private readonly missileWarningMarker: Mesh;
  private readonly missileLaunchMarker: Mesh;
  private missileTrailLine: LinesMesh;
  private missileTrail: Vector3[] = [];
  private readonly missileDetonation: Mesh;
  private readonly missileDetonationMaterial: StandardMaterial;
  private readonly debrisVisual: TransformNode;
  private debrisWarningLine: LinesMesh;
  private readonly debrisWarningMarker: Mesh;
  private readonly tetherDisruptionPulse: Mesh;
  private readonly ewZoneVisual: Mesh;
  private readonly ewZoneMaterial: StandardMaterial;
  private readonly ewZoneLabel: Mesh;
  private readonly hudTelemetry: HTMLElement;
  private readonly hudHull: HTMLElement;
  private readonly hudAssembly: HTMLElement;
  private readonly hudModules: HTMLElement;
  private readonly hudNitrogen: HTMLElement;
  private readonly nitrogenFill: HTMLElement;
  private readonly nitrogenValue: HTMLElement;
  private readonly nitrogenDeltaV: HTMLElement;
  private readonly nitrogenButton: HTMLButtonElement;
  private readonly telemetryPanel: HTMLElement;
  private readonly telemetryToggle: HTMLButtonElement;
  private readonly telemetryToggleLabel: HTMLElement;
  private readonly hudStatus: HTMLElement;
  private readonly velocityIndicator: HTMLElement;
  private readonly velocityIndicatorReadout: HTMLElement;
  private readonly driftIndicator: HTMLElement;
  private readonly militarySatelliteBadge: HTMLElement;
  private readonly militarySatelliteBadgeCount: HTMLElement;
  private readonly militarySatelliteTearFill: HTMLElement;
  private readonly tensionFill: HTMLElement;
  private readonly tutorial: HTMLElement;
  private readonly reticle: HTMLElement;
  private readonly modalLayer: HTMLElement;
  private readonly modalTitle: HTMLElement;
  private readonly modalCopy: HTMLElement;
  private readonly modalPrimary: HTMLButtonElement;
  private readonly screenshotButton: HTMLButtonElement;
  private readonly timeLimitButton: HTMLButtonElement;
  private readonly screenshotLayer: HTMLElement;
  private readonly screenshotPreview: HTMLImageElement;
  private readonly screenshotCopy: HTMLElement;
  private readonly screenshotSave: HTMLButtonElement;
  private readonly screenshotCancel: HTMLButtonElement;
  private readonly missileAlert: HTMLElement;
  private readonly disposers: Array<() => void> = [];
  private readonly stageProfile = resolveStageProfile();
  private readonly bossStageEnabled = this.stageProfile.id === "long";
  private readonly collectionGoal =
    COLLECTION_GOALS[this.stageProfile.id];
  private readonly extractionUnlockSeconds =
    EXTRACTION_UNLOCK_SECONDS[this.stageProfile.id];
  private readonly driftSoftlockTestMode =
    resolveDriftSoftlockTestMode();
  private readonly assemblyTestMode = resolveAssemblyTestMode();
  private readonly orbitGuardrailTestMode =
    resolveOrbitGuardrailTestMode();
  private readonly debrisTuning = resolveOrbitDebrisTuning();
  private readonly debrisTestVariant = resolveDebrisTestVariant();
  private readonly tetherDisruptionTuning = {
    ...DEFAULT_ORBIT_TETHER_DISRUPTION_TUNING,
    firstPulseSeconds: resolveThreatTestSeconds(
      "tetherAt",
      DEFAULT_ORBIT_TETHER_DISRUPTION_TUNING.firstPulseSeconds,
    ),
  };
  private readonly electronicWarfareTuning = {
    ...DEFAULT_ORBIT_ELECTRONIC_WARFARE_TUNING,
    firstWarningSeconds: resolveThreatTestSeconds(
      "ewAt",
      DEFAULT_ORBIT_ELECTRONIC_WARFARE_TUNING.firstWarningSeconds,
    ),
  };
  private runProgression: OrbitRunProgressionState =
    createOrbitRunProgressionState();
  private bossStageState: OrbitStageBossState =
    createOrbitStageBossState(resolveBossAutoSpawnSeconds());
  private readonly blueprintChoicesByTarget = new Map<
    string,
    OrbitBlueprintUpgradeDefinition
  >();
  private bossSignalSpawned = false;

  private simulation: OrbitSimulationState;
  private phase: RunPhase = "ready";
  private paused = false;
  private timeLimitEnabled = true;
  private telemetryCollapsed = false;
  private pointerHeld = false;
  private pointerInitialized = false;
  private pointerCanvas = { x: 0, y: 0 };
  private selectedTarget: string | null = null;
  private cameraDragging = false;
  private cameraPointerId: number | null = null;
  private cameraDragLast = { x: 0, y: 0 };
  private readonly activeTouchPointers = new Map<number, TouchPoint>();
  private touchGesture: TouchGestureIntent = { kind: "idle" };
  private pendingTouchGameplayTimer: number | null = null;
  private suppressTouchUntilAllReleased = false;
  private zoomInputSource: ZoomInputSource = "none";
  private cameraFocus = new Vector3(PHYSICS.orbitRadius * 0.42, 0, 0);
  private cameraMode: OrbitCameraMode = resolveInitialCameraMode();
  private freeLook: OrbitFreeLookState = createOrbitFreeLook();
  private cameraFrame: OrbitCameraFrame | null = null;
  private cameraPose: OrbitCameraPose | null = null;
  private screenshotState: ScreenshotUiState = "idle";
  private screenshotBlob: Blob | null = null;
  private screenshotFileName: string | null = null;
  private screenshotPreviewUrl: string | null = null;
  private screenshotSaveMethod: ScreenshotSaveMethod | null = null;
  private screenshotMessage = "";
  private grappleState: GrappleVisualState = "idle";
  private pendingTargetId: string | null = null;
  private playerFacing: OrbitPlayerFacingState =
    createOrbitPlayerFacingState();
  private hookFlightElapsedS = 0;
  private hookFlightDurationS = 0;
  private hookFlightStart: PhysicsVector3 = { x: 0, y: 0, z: 0 };
  private hookFlightEnd: PhysicsVector3 = { x: 0, y: 0, z: 0 };
  private tetherDurationS = 0;
  private accumulatedHookImpulse = 0;
  private currentTension = 0;
  private lastTransition = "ready";
  private lastRelease: ReleaseSnapshot | null = null;
  private lastCollection: CollectionSnapshot | null = null;
  private lastImpact: ImpactSnapshot | null = null;
  private resources = 0;
  private collectionCount = 0;
  private score = 0;
  private flowMultiplier = 1;
  private lastFlowEventAtS: number | null = null;
  private collectionGoalReachedAtS: number | null = null;
  private durability: DurabilityState = createDurabilityState(
    PLAYER_MAX_HULL,
    { criticalThreshold: 1 },
  );
  private impactInvulnerabilityS = 0;
  private missileWarningSuppressS = 0;
  private missileState: OrbitMissileState = createOrbitMissileState();
  private debrisState: OrbitDebrisState = createOrbitDebrisState(
    this.debrisTuning,
  );
  private tetherDisruptionState: OrbitTetherDisruptionState =
    createOrbitTetherDisruptionState(this.tetherDisruptionTuning);
  private electronicWarfareState: OrbitElectronicWarfareState =
    createOrbitElectronicWarfareState(
      this.electronicWarfareTuning,
    );
  private safetyTelemetry: OrbitSafetyTelemetryState =
    createOrbitSafetyTelemetryState();
  private recentThreatHitTimes: number[] = [];
  private recentThreatEvadeTimes: number[] = [];
  private pendingTelemetryReleaseTargetId: string | null = null;
  private pendingNitrogenConsumed = 0;
  private pendingOrbitRescueTriggered = false;
  private missileInterceptorCooldownS = 0;
  private militarySatelliteState: MilitarySatelliteState =
    createMilitarySatelliteState();
  private militarySatelliteBadgePulseS = 0;
  private militaryOrbitDirection: -1 | 1 = 1;
  private militaryOrbitTargetRadius: number =
    MILITARY_ORBIT_MANEUVER.guideRadius;
  private militaryOrbitDeltaRadians = 0;
  private militaryAwaitingRepress = false;
  private targetRespawnAtS = new Map<string, number>();
  private targetRespawnCount = new Map<string, number>();
  private lastBehaviorRespawnLeadDegrees: number | null = null;
  private sceneryActiveCount =
    ORBIT_SPAWN_DENSITY_BUDGET.scenery.activeCount;
  private sceneryPhaseOffsets = new Map<string, number>();
  private sceneryRebaseCount = 0;
  private lastSceneryRebaseAtS = Number.NEGATIVE_INFINITY;
  private densityAuditAccumulatorS = 0;
  private behaviorDirectorAccumulatorS: number =
    ORBIT_SPAWN_DENSITY_BUDGET.auditIntervalSeconds;
  private driftDirectorElapsedSinceAuditS = 0;
  private lastNitrogenGuaranteeAtS = Number.NEGATIVE_INFINITY;
  private nitrogenGuaranteeCount = 0;
  private recoveryAnchorId: string | null = null;
  private lastRecoveryAnchorRebaseAtS = Number.NEGATIVE_INFINITY;
  private recoveryAnchorRebaseCount = 0;
  private driftSoftlockState: DriftSoftlockState =
    createDriftSoftlockState();
  private driftReachability: DriftReachabilitySummary = {
    targets: [],
    reachableNow: 0,
    approachingWithinPrediction: 0,
    reachableFood: 0,
    reachableAnchor: 0,
    actionableTotal: 0,
  };
  private driftGuidanceTargetId: string | null = null;
  private readonly driftPendingOffers = new Map<
    string,
    DriftPendingOffer
  >();
  private readonly driftRescueTargetIds = new Set<string>();
  private lastDriftRescueAction: string | null = null;
  private feedbackPulseRemainingS = 0;
  private feedbackPulseWorldPosition: PhysicsVector3 | null = null;
  private previousRadial: PhysicsVector3 = { x: 1, y: 0, z: 0 };
  private lapProgress: OrbitLapProgress = createOrbitLapProgress();
  private dangerExposureS = 0;
  private dangerState:
    | "safe"
    | "inner-warning"
    | "outer-warning"
    | "unbound" = "safe";
  private orbitSafety!: OrbitSafetySnapshot;
  private previousOrbitRisk: number | null = null;
  private orbitGuardrailState: OrbitGuardrailState =
    createOrbitGuardrailState();
  private guardrailReleaseGraceTriggered = false;
  private nitrogenState: NitrogenState =
    createNitrogenState(NITROGEN_RECOVERY);
  private nitrogenKeyboardHeld = false;
  private nitrogenMobileHeld = false;
  private nitrogenGamepadHeld = false;
  private nitrogenMobilePointerId: number | null = null;
  private lastNitrogenEvent: NitrogenEventSnapshot | null = null;
  private trail: Vector3[] = [];
  private trailSampleAccumulatorS = 0;
  private trajectoryAccumulatorS = Number.POSITIVE_INFINITY;
  private lastHudUpdateS = -1;
  private lastHudKey = "";
  private visualElapsedS = 0;
  private velocityIndicatorAngleDegrees = -90;
  private velocityIndicatorScreen = { x: 0, y: 0 };
  private moonSceneryState: MoonSceneryState =
    computeMoonSceneryState(0);

  private constructor(
    engine: AbstractEngine,
    private readonly canvas: HTMLCanvasElement,
    private readonly services: ScreenServices,
  ) {
    this.runProgression = services.run.getState();
    if (
      this.assemblyTestMode !== "none" &&
      this.runProgression.assemblyLevel === 0
    ) {
      const seededProgression = advanceOrbitAssembly(
        this.runProgression,
        {
          progress: this.assemblyTestMode === "signal" ? 13 : 4,
          affinity: "circuit",
        },
      ).state;
      this.runProgression =
        this.assemblyTestMode === "signal"
          ? {
              ...seededProgression,
              pendingBlueprintChoices: 0,
            }
          : seededProgression;
      services.run.replaceState(this.runProgression);
    }
    services.run.checkpointStage();
    this.durability = createDurabilityState(
      PLAYER_MAX_HULL + this.runModifiers().hullBonus,
      { criticalThreshold: 1 },
    );
    this.scene = new Scene(engine);
    this.scene.clearColor = new Color4(0.0015, 0.004, 0.014, 1);
    this.spaceBackdrop = createSpaceBackdrop(
      this.scene,
      {
        radius: 1750,
        starCount: services.qualityPreset.starCount,
        nebulaStrength:
          services.qualityPreset.level === "high"
            ? 0.82
            : services.qualityPreset.level === "medium"
              ? 0.7
              : 0.52,
        sunDirection: ORBIT_SUN_DIRECTION,
        earthRadius: PHYSICS.earthRadius,
      },
    );
    const sunlight = addSpaceLighting(this.scene);
    sunlight.direction.copyFrom(ORBIT_SUN_DIRECTION.scale(-1));

    const glow = new GlowLayer("orbit-hook-3d-glow", this.scene, {
      blurKernelSize: services.qualityPreset.bloomKernelSize,
    });
    glow.intensity = services.qualityPreset.bloomEnabled ? 0.42 : 0;

    this.earth = createEarth(this.scene, {
      radius: PHYSICS.earthRadius,
      position: Vector3.Zero(),
      name: "orbit-hook-3d-earth",
      textureSize: services.qualityPreset.earthTextureSize,
    });
    this.earth.setSunDirection(ORBIT_SUN_DIRECTION);
    this.moon = createMoon(
      this.scene,
      toBabylon(this.moonSceneryState.position),
      MOON_SCENERY_TUNING.visualRadius,
      "orbit-hook-3d-moon",
    );
    this.moon.rotationQuaternion = Quaternion.Identity();
    this.updateMoonScenery();

    this.simulation = this.createInitialSimulation();
    this.applyOrbitGuardrailTestScenario();
    this.playerFacing = createOrbitPlayerFacingState(
      this.playerBody().velocity,
    );
    this.orbitSafety = this.calculateCurrentOrbitSafety(null);
    this.previousOrbitRisk = this.orbitSafety.risk;
    this.tacticalCamera = new ArcRotateCamera(
      "orbit-hook-3d-tactical-camera",
      CAMERA_DEFAULT.alpha,
      CAMERA_DEFAULT.beta,
      CAMERA_DEFAULT.radius,
      this.cameraFocus,
      this.scene,
    );
    this.tacticalCamera.fov = 0.82;
    this.tacticalCamera.minZ = 0.5;
    this.tacticalCamera.maxZ = 3200;
    this.tacticalCamera.lowerBetaLimit = 0.22;
    this.tacticalCamera.upperBetaLimit = Math.PI - 0.22;
    this.tacticalCamera.lowerRadiusLimit = 285;
    this.tacticalCamera.upperRadiusLimit = 680;
    this.tacticalCamera.inertia = 0;
    this.tacticalCamera.inputs.clear();
    this.earth.constrainCamera(this.tacticalCamera);

    const player = this.playerBody();
    this.cameraFrame = computeOrbitCameraFrame(
      player.position,
      player.velocity,
    );
    const initialDynamicMode =
      this.cameraMode === "TACTICAL" ? "CHASE" : this.cameraMode;
    this.cameraPose = computeOrbitCameraPose({
      mode: initialDynamicMode,
      playerPosition: player.position,
      frame: this.cameraFrame,
      freeLook: this.freeLook,
      ...chaseBaseLook(initialDynamicMode),
    });
    this.followCamera = new FreeCamera(
      "orbit-hook-3d-follow-camera",
      toBabylon(this.cameraPose.position),
      this.scene,
    );
    this.followCamera.fov = (this.cameraPose.fovDegrees * Math.PI) / 180;
    this.followCamera.minZ = 0.1;
    this.followCamera.maxZ = 3200;
    this.followCamera.upVector.copyFrom(toBabylon(this.cameraPose.up));
    this.followCamera.setTarget(toBabylon(this.cameraPose.target));
    this.followCamera.inputs.clear();
    this.scene.activeCamera =
      this.cameraMode === "TACTICAL"
        ? this.tacticalCamera
        : this.followCamera;

    this.playerOrbitLine = MeshBuilder.CreateLines(
      "orbit-3d-player-reference",
      {
        points: orbitPoints(PHYSICS.orbitRadius, { x: 0, y: 1, z: 0 }),
      },
      this.scene,
    );
    this.playerOrbitLine.color = color("#4ed7f2");
    this.playerOrbitLine.alpha = 0.2;
    this.playerOrbitLine.isPickable = false;
    this.playerOrbitLine.setEnabled(this.cameraMode === "TACTICAL");

    const orbitLaneLabels = new Set<string>();
    for (const definition of TARGETS) {
      if (orbitLaneLabels.has(definition.inclinationLabel)) continue;
      orbitLaneLabels.add(definition.inclinationLabel);
      const line = MeshBuilder.CreateLines(
        `orbit-3d-target-lane-${definition.inclinationLabel}`,
        {
          points: orbitPoints(
            PHYSICS.orbitRadius,
            definition.orbitNormal,
            144,
          ),
        },
        this.scene,
      );
      line.color = color(targetBodyColor(definition));
      line.alpha = 0.06;
      line.isPickable = false;
      line.setEnabled(this.cameraMode === "TACTICAL");
      this.targetOrbitLines.push(line);
    }

    this.playerVisual = this.createPlayerVisual();
    for (const definition of ALL_TARGETS) {
      this.targetVisuals.set(
        definition.id,
        this.createTargetVisual(definition),
      );
      const marker = this.createTargetMarker(definition);
      this.targetMarkers.set(definition.id, marker);
      glow.addExcludedMesh(marker.mesh);
      this.setTargetActive(
        definition.id,
        this.bodyByIdOrNull(definition.id) !== null,
      );
    }
    this.militaryOrbitGuide = MeshBuilder.CreateDashedLines(
      "orbit-3d-military-satellite-dismantle-guide",
      {
        points: orbitPoints(
          MILITARY_ORBIT_MANEUVER.guideRadius,
          { x: 0, y: 1, z: 0 },
          96,
        ),
        dashSize: 1.5,
        gapSize: 0.9,
        dashNb: 48,
      },
      this.scene,
    );
    this.militaryOrbitGuide.color = color("#ff5a36");
    this.militaryOrbitGuide.alpha = 0.38;
    this.militaryOrbitGuide.isPickable = false;
    this.militaryOrbitGuide.renderingGroupId = 1;
    this.militaryOrbitGuide.setEnabled(false);
    this.createSceneryVisuals();

    const initialPosition = toBabylon(this.playerBody().position);
    this.trail = Array.from({ length: 80 }, () => initialPosition.clone());
    this.trailLine = MeshBuilder.CreateLines(
      "orbit-3d-player-trail",
      { points: this.trail, updatable: true },
      this.scene,
    );
    this.trailLine.color = color("#54e4ff");
    this.trailLine.alpha = 0.34;
    this.trailLine.isPickable = false;

    const trajectoryPoints = Array.from(
      { length: 31 },
      () => initialPosition.clone(),
    );
    this.trajectoryLine = MeshBuilder.CreateLines(
      "orbit-3d-release-trajectory",
      { points: trajectoryPoints, updatable: true },
      this.scene,
    );
    this.trajectoryLine.color = color("#ffd166");
    this.trajectoryLine.alpha = 0.82;
    this.trajectoryLine.isPickable = false;

    this.aimLine = MeshBuilder.CreateLines(
      "orbit-3d-aim-line",
      {
        points: [initialPosition.clone(), initialPosition.clone()],
        updatable: true,
      },
      this.scene,
    );
    this.aimLine.color = color("#6de8ff");
    this.aimLine.alpha = 0.42;
    this.aimLine.isPickable = false;
    this.aimLine.setEnabled(false);

    this.ropeTube = MeshBuilder.CreateTube(
      "orbit-3d-hook-rope",
      {
        path: [initialPosition.clone(), initialPosition.clone()],
        radius: 0.18,
        tessellation: 6,
        updatable: true,
      },
      this.scene,
    );
    this.ropeTube.material = this.createMaterial(
      "orbit-3d-hook-rope-material",
      "#68e6ff",
      "#68e6ff",
      0.92,
    );
    this.ropeTube.isPickable = false;
    this.ropeTube.setEnabled(false);

    this.hookHead = MeshBuilder.CreateSphere(
      "orbit-3d-hook-head",
      { diameter: 1.2, segments: 10 },
      this.scene,
    );
    this.hookHead.material = this.createMaterial(
      "orbit-3d-hook-head-material",
      "#eaffff",
      "#68e6ff",
    );
    this.hookHead.isPickable = false;
    this.hookHead.setEnabled(false);

    this.selectionMarker = MeshBuilder.CreateTorus(
      "orbit-3d-selection-marker",
      { diameter: 1, thickness: 0.08, tessellation: 36 },
      this.scene,
    );
    this.selectionMarker.rotation.x = Math.PI / 2;
    this.selectionMarker.billboardMode = Mesh.BILLBOARDMODE_ALL;
    this.selectionMarker.material = this.createMaterial(
      "orbit-3d-selection-material",
      "#8af2ff",
      "#68e6ff",
      0.9,
    );
    this.selectionMarker.isPickable = false;
    this.selectionMarker.setEnabled(false);

    this.feedbackPulse = MeshBuilder.CreateSphere(
      "orbit-3d-interaction-pulse",
      { diameter: 8, segments: 18 },
      this.scene,
    );
    this.feedbackPulseMaterial = this.createMaterial(
      "orbit-3d-interaction-pulse-material",
      "#5dffca",
      "#5dffca",
      0,
    );
    this.feedbackPulseMaterial.wireframe = true;
    this.feedbackPulse.material = this.feedbackPulseMaterial;
    this.feedbackPulse.isPickable = false;
    this.feedbackPulse.setEnabled(false);

    this.nitrogenPlumeRoot = new TransformNode(
      "orbit-3d-nitrogen-plume-root",
      this.scene,
    );
    this.nitrogenPlumeRoot.rotationQuaternion = Quaternion.Identity();
    const nitrogenPlume = MeshBuilder.CreateCylinder(
      "orbit-3d-nitrogen-plume",
      {
        height: 10.8,
        diameterTop: 5.2,
        diameterBottom: 0.5,
        tessellation: 18,
      },
      this.scene,
    );
    nitrogenPlume.parent = this.nitrogenPlumeRoot;
    nitrogenPlume.position.z = 5.6;
    nitrogenPlume.rotation.x = Math.PI / 2;
    this.nitrogenPlumeMaterial = this.createMaterial(
      "orbit-3d-nitrogen-plume-material",
      "#75f3ff",
      "#25dfff",
      0.5,
    );
    this.nitrogenPlumeMaterial.disableLighting = true;
    this.nitrogenPlumeMaterial.backFaceCulling = false;
    this.nitrogenPlumeMaterial.disableDepthWrite = true;
    nitrogenPlume.material = this.nitrogenPlumeMaterial;
    nitrogenPlume.renderingGroupId = 2;
    nitrogenPlume.isPickable = false;

    const nitrogenPlumeCore = MeshBuilder.CreateCylinder(
      "orbit-3d-nitrogen-plume-core",
      {
        height: 8.2,
        diameterTop: 2.1,
        diameterBottom: 0.32,
        tessellation: 14,
      },
      this.scene,
    );
    nitrogenPlumeCore.parent = this.nitrogenPlumeRoot;
    nitrogenPlumeCore.position.z = 4.25;
    nitrogenPlumeCore.rotation.x = Math.PI / 2;
    this.nitrogenPlumeCoreMaterial = this.createMaterial(
      "orbit-3d-nitrogen-plume-core-material",
      "#edffff",
      "#a7fbff",
      0.92,
    );
    this.nitrogenPlumeCoreMaterial.disableLighting = true;
    this.nitrogenPlumeCoreMaterial.backFaceCulling = false;
    this.nitrogenPlumeCoreMaterial.disableDepthWrite = true;
    nitrogenPlumeCore.material = this.nitrogenPlumeCoreMaterial;
    nitrogenPlumeCore.renderingGroupId = 2;
    nitrogenPlumeCore.isPickable = false;

    for (let index = 0; index < 5; index += 1) {
      const puff = MeshBuilder.CreateSphere(
        `orbit-3d-nitrogen-puff-${index}`,
        { diameter: 1, segments: 8 },
        this.scene,
      );
      puff.parent = this.nitrogenPlumeRoot;
      puff.material = this.nitrogenPlumeCoreMaterial;
      puff.renderingGroupId = 2;
      puff.isPickable = false;
      this.nitrogenPlumePuffs.push(puff);
    }
    this.nitrogenPlumeRoot.setEnabled(false);

    this.missileVisual = this.createMissileVisual();
    this.missileVisual.setEnabled(false);
    this.missileWarningLine = MeshBuilder.CreateLines(
      "orbit-3d-missile-warning-line",
      {
        points: [initialPosition.clone(), initialPosition.clone()],
        updatable: true,
      },
      this.scene,
    );
    this.missileWarningLine.color = color("#ff4f63");
    this.missileWarningLine.alpha = 0.78;
    this.missileWarningLine.isPickable = false;
    this.missileWarningLine.setEnabled(false);
    this.missileWarningMarker = MeshBuilder.CreateTorus(
      "orbit-3d-missile-warning-marker",
      { diameter: 10, thickness: 0.35, tessellation: 40 },
      this.scene,
    );
    this.missileWarningMarker.billboardMode = Mesh.BILLBOARDMODE_ALL;
    this.missileWarningMarker.material = this.createMaterial(
      "orbit-3d-missile-warning-marker-material",
      "#ff4f63",
      "#ff193d",
      0.92,
    );
    this.missileWarningMarker.isPickable = false;
    this.missileWarningMarker.setEnabled(false);
    this.missileLaunchMarker = MeshBuilder.CreateTorus(
      "orbit-3d-missile-launch-marker",
      { diameter: 6, thickness: 0.24, tessellation: 32 },
      this.scene,
    );
    this.missileLaunchMarker.billboardMode = Mesh.BILLBOARDMODE_ALL;
    this.missileLaunchMarker.material = this.createMaterial(
      "orbit-3d-missile-launch-marker-material",
      "#ffb347",
      "#ff5a36",
      0.88,
    );
    this.missileLaunchMarker.isPickable = false;
    this.missileLaunchMarker.setEnabled(false);
    this.missileTrail = Array.from(
      { length: MISSILE_TRAIL_SAMPLE_COUNT },
      () => initialPosition.clone(),
    );
    this.missileTrailLine = MeshBuilder.CreateLines(
      "orbit-3d-missile-trail",
      { points: this.missileTrail, updatable: true },
      this.scene,
    );
    this.missileTrailLine.color = color("#ff8c42");
    this.missileTrailLine.alpha = 0.82;
    this.missileTrailLine.isPickable = false;
    this.missileTrailLine.setEnabled(false);
    this.missileDetonation = MeshBuilder.CreateSphere(
      "orbit-3d-missile-detonation",
      { diameter: 5, segments: 16 },
      this.scene,
    );
    this.missileDetonationMaterial = this.createMaterial(
      "orbit-3d-missile-detonation-material",
      "#ff9d42",
      "#ff243f",
      0.84,
    );
    this.missileDetonationMaterial.wireframe = true;
    this.missileDetonation.material = this.missileDetonationMaterial;
    this.missileDetonation.isPickable = false;
    this.missileDetonation.setEnabled(false);

    this.debrisVisual = this.createDebrisVisual();
    this.debrisVisual.setEnabled(false);
    this.debrisWarningLine = MeshBuilder.CreateDashedLines(
      "orbit-3d-debris-warning-line",
      {
        points: [initialPosition.clone(), initialPosition.clone()],
        dashSize: 4,
        gapSize: 2,
        dashNb: 28,
        updatable: true,
      },
      this.scene,
    );
    this.debrisWarningLine.color = color("#ff9d42");
    this.debrisWarningLine.alpha = 0.9;
    this.debrisWarningLine.isPickable = false;
    this.debrisWarningLine.setEnabled(false);
    this.debrisWarningMarker = MeshBuilder.CreateTorus(
      "orbit-3d-debris-warning-marker",
      { diameter: 11, thickness: 0.42, tessellation: 36 },
      this.scene,
    );
    this.debrisWarningMarker.billboardMode = Mesh.BILLBOARDMODE_ALL;
    this.debrisWarningMarker.material = this.createMaterial(
      "orbit-3d-debris-warning-marker-material",
      "#ffb347",
      "#ff6a2a",
      0.94,
    );
    this.debrisWarningMarker.isPickable = false;
    this.debrisWarningMarker.setEnabled(false);

    this.tetherDisruptionPulse = MeshBuilder.CreateSphere(
      "orbit-3d-tether-disruption-pulse",
      { diameter: 2.6, segments: 12 },
      this.scene,
    );
    const tetherPulseMaterial = this.createMaterial(
      "orbit-3d-tether-disruption-pulse-material",
      "#ff5470",
      "#ff174f",
      0.96,
    );
    tetherPulseMaterial.wireframe = true;
    tetherPulseMaterial.disableDepthWrite = true;
    this.tetherDisruptionPulse.material = tetherPulseMaterial;
    this.tetherDisruptionPulse.renderingGroupId = 2;
    this.tetherDisruptionPulse.isPickable = false;
    this.tetherDisruptionPulse.setEnabled(false);

    this.ewZoneVisual = MeshBuilder.CreateSphere(
      "orbit-3d-electronic-warfare-zone",
      {
        diameter: this.electronicWarfareTuning.zoneRadius * 2,
        segments: 10,
      },
      this.scene,
    );
    this.ewZoneMaterial = this.createMaterial(
      "orbit-3d-electronic-warfare-zone-material",
      "#a86dff",
      "#7d35ff",
      0.1,
    );
    this.ewZoneMaterial.wireframe = true;
    this.ewZoneMaterial.backFaceCulling = false;
    this.ewZoneMaterial.disableDepthWrite = true;
    this.ewZoneVisual.material = this.ewZoneMaterial;
    this.ewZoneVisual.renderingGroupId = 1;
    this.ewZoneVisual.isPickable = false;
    this.ewZoneVisual.setEnabled(false);
    this.ewZoneLabel = this.createLabel(
      "orbit-3d-electronic-warfare-zone",
      "전자전 구역 · N₂ 자동충전 차단",
      "#e3c9ff",
    );
    this.ewZoneLabel.renderingGroupId = 2;
    this.ewZoneLabel.setEnabled(false);

    const ui = this.buildUi();
    this.hudTelemetry = ui.telemetry;
    this.hudHull = ui.hull;
    this.hudAssembly = ui.assembly;
    this.hudModules = ui.modules;
    this.hudNitrogen = ui.nitrogen;
    this.nitrogenFill = ui.nitrogenFill;
    this.nitrogenValue = ui.nitrogenValue;
    this.nitrogenDeltaV = ui.nitrogenDeltaV;
    this.nitrogenButton = ui.nitrogenButton;
    this.telemetryPanel = ui.telemetryPanel;
    this.telemetryToggle = ui.telemetryToggle;
    this.telemetryToggleLabel = ui.telemetryToggleLabel;
    this.hudStatus = ui.status;
    this.velocityIndicator = ui.velocityIndicator;
    this.velocityIndicatorReadout = ui.velocityIndicatorReadout;
    this.driftIndicator = ui.driftIndicator;
    this.militarySatelliteBadge = ui.militarySatelliteBadge;
    this.militarySatelliteBadgeCount =
      ui.militarySatelliteBadgeCount;
    this.militarySatelliteTearFill = ui.militarySatelliteTearFill;
    this.tensionFill = ui.tension;
    this.tutorial = ui.tutorial;
    this.reticle = ui.reticle;
    this.modalLayer = ui.modalLayer;
    this.modalTitle = ui.modalTitle;
    this.modalCopy = ui.modalCopy;
    this.modalPrimary = ui.modalPrimary;
    this.screenshotButton = ui.screenshotButton;
    this.timeLimitButton = ui.timeLimitButton;
    this.screenshotLayer = ui.screenshotLayer;
    this.screenshotPreview = ui.screenshotPreview;
    this.screenshotCopy = ui.screenshotCopy;
    this.screenshotSave = ui.screenshotSave;
    this.screenshotCancel = ui.screenshotCancel;
    this.missileAlert = ui.missileAlert;
    this.setTelemetryCollapsed(
      window.matchMedia("(max-width: 720px)").matches,
    );

    this.syncTimeLimitButton();
    this.bindInputs();
    this.canvas.classList.add("is-orbit-hook");
    this.syncVisuals(0, true);
    this.updateHud(true);
  }

  static async create(
    engine: AbstractEngine,
    canvas: HTMLCanvasElement,
    services: ScreenServices,
  ): Promise<OrbitHook3DScene> {
    return new OrbitHook3DScene(engine, canvas, services);
  }

  private sessionClockInput() {
    return {
      elapsedSeconds: this.simulation.elapsedSeconds,
      durationSeconds: this.stageProfile.durationSeconds,
      timeLimitEnabled: this.timeLimitEnabled,
    };
  }

  private remainingTimeSeconds(): number | null {
    return remainingOrbitSessionSeconds(this.sessionClockInput());
  }

  private runModifiers() {
    return orbitRunUpgradeModifiers(this.runProgression);
  }

  private directorTargets(): readonly TargetDefinition[] {
    return TARGETS.filter(
      (definition) =>
        definition.id !== MILITARY_SATELLITE_ID ||
        !this.bossStageEnabled ||
        this.bossStageState.phase === "active",
    );
  }

  private effectiveHookRange(): number {
    return HOOK_RANGE * this.runModifiers().hookRangeMultiplier;
  }

  private effectiveHookFlightSpeed(): number {
    return (
      HOOK_FLIGHT_SPEED *
      this.runModifiers().hookFlightSpeedMultiplier
    );
  }

  private effectiveReelSpeed(): number {
    return HOOK_REEL_SPEED * this.runModifiers().reelSpeedMultiplier;
  }

  private effectiveFlowWindowSeconds(): number {
    return (
      FLOW_WINDOW_SECONDS +
      this.runModifiers().flowWindowBonusSeconds
    );
  }

  private effectiveNitrogenTuning() {
    const modifiers = this.runModifiers();
    return {
      ...NITROGEN_RECOVERY,
      burnRatePerSecond:
        NITROGEN_RECOVERY.burnRatePerSecond *
        modifiers.nitrogenBurnRateMultiplier *
        (modifiers.attitudeControl ? 0.8 : 1),
      reignitionCooldownSeconds: modifiers.attitudeControl
        ? Math.min(
            NITROGEN_RECOVERY.reignitionCooldownSeconds,
            0.1,
          )
        : NITROGEN_RECOVERY.reignitionCooldownSeconds,
      maximumContinuousBurnSeconds: modifiers.attitudeControl
        ? NITROGEN_RECOVERY.maximumContinuousBurnSeconds * 1.12
        : NITROGEN_RECOVERY.maximumContinuousBurnSeconds,
    };
  }

  private militaryOrbitAngularSpeed(): number {
    return (
      MILITARY_ORBIT_MANEUVER.angularSpeedRadiansPerSecond *
      this.runModifiers().dismantleOrbitSpeedMultiplier
    );
  }

  private materialAffinityFor(
    definition: TargetDefinition,
  ): OrbitMaterialAffinityId {
    if (definition.visualKind === "nitrogen") return "propellant";
    if (definition.visualKind === "cargo") return "circuit";
    return "structure";
  }

  private spawnSpecialTarget(
    definition: TargetDefinition,
    aheadRadians: number,
  ): void {
    if (this.bodyByIdOrNull(definition.id) !== null) return;
    const player = this.playerBody();
    const body = createCircularOrbitBody(
      {
        id: definition.id,
        mass: definition.mass,
        radius: clamp(
          magnitudeVector3(player.position),
          TUNING.orbit.activityRadius.min + 2,
          TUNING.orbit.activityRadius.max - 2,
        ),
        angleRadians: aheadRadians,
        orbitNormal: definition.orbitNormal,
        radialDirection: player.position,
      },
      PHYSICS,
    );
    this.simulation = {
      ...this.simulation,
      bodies: [...this.simulation.bodies, body],
    };
    this.setTargetActive(definition.id, true);
  }

  private removeSpecialTarget(targetId: string): void {
    if (
      this.simulation.hook?.bodyBId === targetId ||
      this.pendingTargetId === targetId
    ) {
      this.pointerHeld = false;
      this.releaseGrapple("special-target-resolved");
    }
    this.simulation = {
      ...this.simulation,
      bodies: this.simulation.bodies.filter(
        (body) => body.id !== targetId,
      ),
    };
    this.setTargetActive(targetId, false);
    if (this.selectedTarget === targetId) this.selectedTarget = null;
  }

  private spawnPendingBlueprintChoice(): void {
    if (
      this.runProgression.pendingBlueprintChoices <= 0 ||
      BLUEPRINT_CAPSULE_IDS.some(
        (targetId) => this.bodyByIdOrNull(targetId) !== null,
      )
    ) {
      return;
    }
    const candidates = selectOrbitBlueprintCandidates(
      this.runProgression,
    );
    if (candidates === null) return;
    this.blueprintChoicesByTarget.clear();
    BLUEPRINT_CAPSULE_IDS.forEach((targetId, index) => {
      const definition = TARGET_BY_ID.get(targetId);
      const candidate = candidates[index];
      if (!definition || !candidate) return;
      this.blueprintChoicesByTarget.set(targetId, candidate);
      this.spawnSpecialTarget(
        definition,
        index === 0 ? 0.07 : 0.21,
      );
    });
    this.lastTransition = "blueprint-choice-spawned";
    this.services.announce(
      `청사진 선택. A ${candidates[0].label}, B ${candidates[1].label}`,
      { durationMs: 3600, cue: "event" },
    );
  }

  private spawnBossSignal(): void {
    if (
      !this.bossStageEnabled ||
      this.bossSignalSpawned ||
      this.bossStageState.phase !== "signal-ready" ||
      this.blueprintChoicesByTarget.size > 0
    ) {
      return;
    }
    const definition = TARGET_BY_ID.get(BOSS_SIGNAL_ID);
    if (!definition) return;
    this.bossSignalSpawned = true;
    this.spawnSpecialTarget(definition, 0.18);
    this.lastTransition = "boss-signal-spawned";
    this.services.announce(
      "조립 Lv.3 달성. 자홍색 신호 캡슐을 회수하면 군사위성을 조기 호출합니다.",
      { durationMs: 4200, cue: "event" },
    );
  }

  private spawnMilitarySatellite(): void {
    if (!this.bossStageEnabled) return;
    this.removeSpecialTarget(BOSS_SIGNAL_ID);
    const definition = TARGET_BY_ID.get(MILITARY_SATELLITE_ID);
    if (!definition) return;
    if (this.bodyByIdOrNull(MILITARY_SATELLITE_ID) === null) {
      const player = this.playerBody();
      const body = createCircularOrbitBody(
        {
          id: definition.id,
          mass: definition.mass,
          radius: clamp(
            magnitudeVector3(player.position) + 1.5,
            TUNING.orbit.activityRadius.min + 2,
            TUNING.orbit.activityRadius.max - 2,
          ),
          angleRadians: 0.2,
          orbitNormal: definition.orbitNormal,
          radialDirection: player.position,
        },
        PHYSICS,
      );
      this.simulation = {
        ...this.simulation,
        bodies: [...this.simulation.bodies, body],
      };
    }
    this.setTargetActive(MILITARY_SATELLITE_ID, true);
    this.lastTransition =
      `military-boss-spawned:${this.bossStageState.activationReason}`;
    this.services.announce(
      "군사위성 접근. 누른 채 360도 선회하면 부품 하나가 분리됩니다. 자동 해제 뒤 손을 떼고 다시 누르세요.",
      { durationMs: 4200, cue: "alert" },
    );
  }

  private updateBossStageDirector(): void {
    if (!this.bossStageEnabled) return;
    const result = advanceOrbitStageBoss(
      this.bossStageState,
      this.simulation.elapsedSeconds,
      this.runProgression.assemblyLevel,
    );
    this.bossStageState = result.state;
    if (result.shouldSpawnBoss) this.spawnMilitarySatellite();
    this.spawnPendingBlueprintChoice();
    if (
      result.becameSignalReady ||
      this.bossStageState.phase === "signal-ready"
    ) {
      this.spawnBossSignal();
    }
  }

  private collectSpecialTarget(definition: TargetDefinition): void {
    const targetId = definition.id;
    if (definition.interaction === "blueprint") {
      const choice = this.blueprintChoicesByTarget.get(targetId);
      if (!choice) return;
      this.pointerHeld = false;
      this.releaseGrapple("blueprint-selected");
      this.runProgression = applyOrbitBlueprintChoice(
        this.runProgression,
        choice.id,
      );
      this.services.run.replaceState(this.runProgression);
      BLUEPRINT_CAPSULE_IDS.forEach((id) =>
        this.removeSpecialTarget(id),
      );
      this.blueprintChoicesByTarget.clear();
      this.score += 150;
      this.lastTransition = `blueprint-selected:${choice.id}`;
      this.startFeedbackPulse("#b86cff", this.playerBody().position);
      this.services.audio.playCue("collect");
      this.services.announce(
        `${choice.label} Mk${this.runProgression.upgradeRanks[choice.id]} 장착 · ${choice.description}`,
        { durationMs: 3600, cue: "event" },
      );
      return;
    }
    if (
      definition.interaction === "boss-signal" &&
      this.bossStageState.phase === "signal-ready"
    ) {
      this.pointerHeld = false;
      this.releaseGrapple("boss-signal-collected");
      this.removeSpecialTarget(BOSS_SIGNAL_ID);
      this.bossStageState = activateOrbitStageBossEarly(
        this.bossStageState,
        this.simulation.elapsedSeconds,
      );
      this.score += 300;
      this.spawnMilitarySatellite();
    }
  }

  private calculateCurrentOrbitSafety(
    previousRisk: number | null,
  ): OrbitSafetySnapshot {
    const player = this.playerBody();
    return calculateOrbitSafety({
      position: player.position,
      velocity: player.velocity,
      gravityMu: PHYSICS.gravityMu,
      earthCollisionRadius:
        PHYSICS.earthRadius +
        TUNING.objectScales.playerDrone.collisionRadius,
      activityRadius: TUNING.orbit.activityRadius,
      innerDangerRadius: TUNING.orbit.innerDangerRadius,
      outerDangerRadius: TUNING.orbit.outerDangerRadius,
      tuning: NITROGEN_RECOVERY,
      previousRisk,
    });
  }

  private nitrogenInputHeld(): boolean {
    return (
      this.nitrogenKeyboardHeld ||
      this.nitrogenMobileHeld ||
      this.nitrogenGamepadHeld
    );
  }

  private updateGamepadNitrogenInput(): void {
    const gamepads = navigator.getGamepads?.() ?? [];
    const held = Array.from(gamepads).some((gamepad) => {
      const trigger = gamepad?.buttons[6];
      return (
        trigger !== undefined &&
        (trigger.pressed || trigger.value >= 0.35)
      );
    });
    const started = held && !this.nitrogenGamepadHeld;
    this.nitrogenGamepadHeld = held;
    if (started) this.startRun();
  }

  private nitrogenEligibility(
    safety: OrbitSafetySnapshot,
  ): NitrogenBurnEligibility {
    const player = this.playerBody();
    return evaluateNitrogenBurnAtState(
      player.position,
      player.velocity,
      safety,
      PHYSICS.gravityMu,
      this.effectiveNitrogenTuning(),
      Math.min(1 / 60, PHYSICS.maxStepSeconds),
    );
  }

  private advanceNitrogen(
    deltaSeconds: number,
    safety: OrbitSafetySnapshot,
  ): number {
    const previousPhase = this.nitrogenState.phase;
    const fuelBefore = this.nitrogenState.fuel;
    const result = advanceNitrogenState(this.nitrogenState, {
      deltaSeconds,
      inputHeld: this.nitrogenInputHeld(),
      autoRechargeEnabled:
        !this.electronicWarfareState.inside,
      eligibility: this.nitrogenEligibility(safety),
      tuning: this.effectiveNitrogenTuning(),
    });
    this.nitrogenState = result.state;
    this.pendingNitrogenConsumed += Math.max(
      0,
      fuelBefore - this.nitrogenState.fuel,
    );

    if (result.started) {
      this.pointerHeld = false;
      this.releaseGrapple("nitrogen-burn");
      this.services.audio.setThruster(true);
      this.lastNitrogenEvent = {
        atS: this.simulation.elapsedSeconds,
        type: "started",
        fuel: this.nitrogenState.fuel,
        stopReason: null,
      };
      this.lastTransition = "nitrogen-burn-started";
    }
    if (result.stopped) {
      this.services.audio.setThruster(false);
      this.lastNitrogenEvent = {
        atS: this.simulation.elapsedSeconds,
        type: "stopped",
        fuel: this.nitrogenState.fuel,
        stopReason: this.nitrogenState.lastStopReason,
      };
      this.lastTransition =
        `nitrogen-burn-stopped:${this.nitrogenState.lastStopReason ?? "unknown"}`;
    } else if (
      this.nitrogenInputHeld() &&
      this.nitrogenState.phase === "blocked" &&
      previousPhase !== "blocked"
    ) {
      this.lastNitrogenEvent = {
        atS: this.simulation.elapsedSeconds,
        type: "blocked",
        fuel: this.nitrogenState.fuel,
        stopReason: this.nitrogenState.lastStopReason,
      };
      this.lastTransition =
        `nitrogen-blocked:${this.nitrogenState.lastStopReason ?? "unknown"}`;
      this.services.audio.playCue("alert");
      this.services.toast(
        "현재 속도가 너무 낮아 N₂ 역분사를 사용할 수 없습니다.",
        2200,
      );
    }

    return result.appliedBurnSeconds;
  }

  private stepSimulation(
    deltaSeconds: number,
    nitrogenBurnSeconds: number,
  ): void {
    const militaryOrbitBefore =
      this.applyMilitaryOrbitAssist(deltaSeconds);
    const hookForceMultiplier =
      this.boundaryHookForceMultiplier();
    const grappleTargetId = this.simulation.hook?.bodyBId ?? null;
    const grappleTargetDefinition =
      grappleTargetId === null
        ? undefined
        : TARGET_BY_ID.get(grappleTargetId);
    if (
      nitrogenBurnSeconds <= 0 &&
      this.pointerHeld &&
      this.grappleState === "latched" &&
      grappleTargetId !== null &&
      grappleTargetDefinition?.interaction !== "anchor"
    ) {
      this.simulation = accelerateOrbitBodyTowardTarget(
        this.simulation,
        PLAYER_ID,
        grappleTargetId,
        deltaSeconds,
        TUNING.hook.foodPullAcceleration,
        TUNING.hook.foodPullMaximumClosingSpeed,
      );
    }
    const burnSeconds = Math.min(deltaSeconds, nitrogenBurnSeconds);
    if (burnSeconds > 0) {
      this.simulation = stepOrbitSimulation(
        this.simulation,
        burnSeconds,
        {
          hookForceMultiplier,
          velocityOpposingAcceleration: {
            bodyId: PLAYER_ID,
            accelerationMagnitude: NITROGEN_RECOVERY.acceleration,
            lowSpeedCutoff: NITROGEN_RECOVERY.lowSpeedCutoff,
          },
        },
        PHYSICS,
      );
    }
    const coastSeconds = deltaSeconds - burnSeconds;
    if (coastSeconds > 1e-9) {
      this.simulation = stepOrbitSimulation(
        this.simulation,
        coastSeconds,
        {
          reelIn:
            this.pointerHeld && this.grappleState === "latched",
          hookForceMultiplier,
        },
        PHYSICS,
      );
    }
    this.updateMilitaryOrbitDelta(militaryOrbitBefore);
  }

  private applyMilitaryOrbitAssist(
    deltaSeconds: number,
  ): PhysicsVector3 | null {
    const latched =
      this.pointerHeld &&
      this.grappleState === "latched" &&
      this.simulation.hook?.bodyBId === MILITARY_SATELLITE_ID;
    const satellite = this.bodyByIdOrNull(MILITARY_SATELLITE_ID);
    if (!latched || satellite === null) {
      this.militaryOrbitDeltaRadians = 0;
      return null;
    }

    const player = this.playerBody();
    const offset = subtractVector3(
      player.position,
      satellite.position,
    );
    const distance = magnitudeVector3(offset);
    if (distance < 1e-6) {
      this.militaryOrbitDeltaRadians = 0;
      return null;
    }

    const normal = this.orbitalNormal(satellite);
    const radial = normalizeVector3(offset);
    const positiveTangent = normalizeVector3(
      crossVector3(normal, radial),
    );
    const tangent = scaleVector3(
      positiveTangent,
      this.militaryOrbitDirection,
    );
    const desiredTangentialSpeed =
      distance * this.militaryOrbitAngularSpeed();
    const desiredRadialSpeed = clamp(
      (this.militaryOrbitTargetRadius - distance) *
        MILITARY_ORBIT_MANEUVER.radialResponse,
      -MILITARY_ORBIT_MANEUVER.maximumRadialSpeed,
      MILITARY_ORBIT_MANEUVER.maximumRadialSpeed,
    );
    const desiredRelativeVelocity = addVector3(
      scaleVector3(tangent, desiredTangentialSpeed),
      scaleVector3(radial, desiredRadialSpeed),
    );
    const currentRelativeVelocity = subtractVector3(
      player.velocity,
      satellite.velocity,
    );
    const blend =
      1 -
      Math.exp(
        -Math.max(0, deltaSeconds) *
          MILITARY_ORBIT_MANEUVER.velocityResponse,
      );
    const assistedPlayer: OrbitBody3D = {
      ...player,
      velocity: addVector3(
        satellite.velocity,
        lerpPhysicsVector(
          currentRelativeVelocity,
          desiredRelativeVelocity,
          blend,
        ),
      ),
    };
    this.simulation = {
      ...this.simulation,
      bodies: this.simulation.bodies.map((body) =>
        body.id === PLAYER_ID ? assistedPlayer : body,
      ),
    };
    return offset;
  }

  private updateMilitaryOrbitDelta(
    previousOffset: PhysicsVector3 | null,
  ): void {
    if (previousOffset === null) {
      this.militaryOrbitDeltaRadians = 0;
      return;
    }
    const satellite = this.bodyByIdOrNull(MILITARY_SATELLITE_ID);
    if (satellite === null) {
      this.militaryOrbitDeltaRadians = 0;
      return;
    }
    const currentOffset = subtractVector3(
      this.playerBody().position,
      satellite.position,
    );
    const normal = this.orbitalNormal(satellite);
    const previousPlanar = subtractVector3(
      previousOffset,
      scaleVector3(normal, dotVector3(previousOffset, normal)),
    );
    const currentPlanar = subtractVector3(
      currentOffset,
      scaleVector3(normal, dotVector3(currentOffset, normal)),
    );
    if (
      magnitudeVector3(previousPlanar) < 1e-6 ||
      magnitudeVector3(currentPlanar) < 1e-6
    ) {
      this.militaryOrbitDeltaRadians = 0;
      return;
    }
    const signedDelta = signedOrbitAngleDelta(
      previousPlanar,
      currentPlanar,
      normal,
    );
    this.militaryOrbitDeltaRadians = clamp(
      signedDelta * this.militaryOrbitDirection,
      0,
      Math.PI / 3,
    );
  }

  private boundaryHookForceMultiplier(): number {
    if (
      this.orbitGuardrailState.phase !== "guard" ||
      this.simulation.hook === null
    ) {
      return 1;
    }
    const force = this.hookForces()?.forceOnA;
    if (force === undefined) return 1;
    const radial = normalizeVector3(this.playerBody().position);
    const radialForce = dotVector3(force, radial);
    const worseningInner =
      this.orbitSafety.forecast === "inner-risk" &&
      radialForce < 0;
    const worseningOuter =
      (this.orbitSafety.forecast === "outer-risk" ||
        this.orbitSafety.forecast === "unbound") &&
      radialForce > 0;
    return worseningInner || worseningOuter ? 0.5 : 1;
  }

  update(deltaS: number): void {
    if (!this.shouldRenderFrame()) return;

    this.earth.update(deltaS);
    this.visualElapsedS += deltaS;
    this.updateMoonScenery();
    this.updateGamepadNitrogenInput();

    if (
      this.phase === "running" &&
      !this.paused &&
      this.screenshotLayer.hidden
    ) {
      const stepS = orbitSessionStepSeconds(
        deltaS,
        this.sessionClockInput(),
      );
      if (stepS > 0) {
        this.updateTargetRespawns();
        this.updateDriftPendingOffers();
        this.updateBossStageDirector();
        this.missileWarningSuppressS = Math.max(
          0,
          this.missileWarningSuppressS - stepS,
        );
        this.missileInterceptorCooldownS = Math.max(
          0,
          this.missileInterceptorCooldownS - stepS,
        );
        this.impactInvulnerabilityS = Math.max(
          0,
          this.impactInvulnerabilityS - stepS,
        );
        this.militarySatelliteBadgePulseS = Math.max(
          0,
          this.militarySatelliteBadgePulseS - stepS,
        );
        this.updateThreatHistory();
        this.updateHookFlight(stepS);
        const hookForces = this.hookForces();
        if (this.grappleState === "latched" && hookForces) {
          const effectiveTension =
            hookForces.tension *
            this.boundaryHookForceMultiplier();
          this.currentTension = effectiveTension;
          this.tetherDurationS += stepS;
          this.accumulatedHookImpulse +=
            effectiveTension * stepS;
        } else {
          this.currentTension = 0;
        }
        this.updateTetherDisruption(stepS);
        this.updateElectronicWarfare(stepS);
        const safetyBeforeStep =
          this.calculateCurrentOrbitSafety(this.previousOrbitRisk);
        const nitrogenBurnSeconds = this.advanceNitrogen(
          stepS,
          safetyBeforeStep,
        );
        const playerBeforeStep = this.playerBody();
        this.stepSimulation(stepS, nitrogenBurnSeconds);
        if (
          !this.bossStageEnabled ||
          this.bossStageState.phase === "active"
        ) {
          this.advanceMilitarySatellite(
            stepS,
            this.militaryOrbitDeltaRadians,
          );
        }
        this.updateEarthDefense(
          stepS,
          playerBeforeStep,
          this.playerBody(),
        );
        this.updateDebrisThreat(
          stepS,
          playerBeforeStep,
          this.playerBody(),
        );
        if (
          this.lastFlowEventAtS !== null &&
          this.simulation.elapsedSeconds - this.lastFlowEventAtS >
            this.effectiveFlowWindowSeconds()
        ) {
          this.flowMultiplier = 1;
          this.lastFlowEventAtS = null;
        }
        if (this.phase === "running") {
          this.resolveTargetContacts();
        }
        if (this.phase === "running") {
          this.updateOrbitGuardrail(stepS);
          this.updateSafetyTelemetry();
        }
        if (this.phase === "running") {
          this.updateOrbitProgress();
          this.updateDangerState(stepS);
        }
        if (this.phase === "running") {
          this.updateRecoveryDirectors(stepS);
        }
        if (
          this.phase === "running" &&
          !this.bossStageEnabled &&
          this.resources >= this.collectionGoal &&
          this.simulation.elapsedSeconds >=
            this.extractionUnlockSeconds
        ) {
          this.finishRun("complete");
        }
      }
      if (
        this.phase === "running" &&
        isOrbitSessionTimeExpired(this.sessionClockInput())
      ) {
        this.finishRun(
          this.bossStageEnabled
            ? this.bossStageState.phase === "captured"
              ? "complete"
              : "failed"
            : this.resources >= this.collectionGoal
              ? "complete"
              : "failed",
        );
      }
    }

    if (!this.shouldRenderFrame()) return;

    this.updateFeedbackPulse(deltaS);
    this.updateCamera(deltaS);
    this.syncVisuals(deltaS);
    this.updateHud();
  }

  shouldRenderFrame(): boolean {
    return (
      !this.paused &&
      this.screenshotLayer.hidden &&
      (this.phase === "ready" || this.phase === "running")
    );
  }

  renderText(): Record<string, unknown> {
    const player = this.playerBody();
    const hookForces = this.hookForces();
    const grappleTargetId =
      this.simulation.hook?.bodyBId ?? this.pendingTargetId;
    const grappleTargetDefinition = grappleTargetId
      ? TARGET_BY_ID.get(grappleTargetId)
      : undefined;
    const tetherMode =
      grappleTargetDefinition === undefined
        ? null
        : grappleTargetId === MILITARY_SATELLITE_ID
          ? "dismantle-military-satellite"
          : grappleTargetDefinition.interaction === "food"
            ? "capture-food"
            : grappleTargetDefinition.interaction === "blueprint"
              ? "select-blueprint"
              : grappleTargetDefinition.interaction === "boss-signal"
                ? "activate-boss-signal"
                : "swing-anchor";
    const militarySatelliteBody =
      this.bodyByIdOrNull(MILITARY_SATELLITE_ID);
    const militarySatellitePart = militarySatelliteCurrentPart(
      this.militarySatelliteState,
    );
    const militarySatelliteProgress = militarySatelliteTearProgress(
      this.militarySatelliteState,
      DEFAULT_MILITARY_SATELLITE_TUNING,
    );
    const militaryMissileTuning =
      this.militarySatelliteMissileTuning();
    const threatDirector = this.threatDirector();
    const trajectory = this.releaseTrajectory();
    const orbitMetrics = calculateOrbitMetrics3D(
      player.position,
      player.velocity,
      PHYSICS.gravityMu,
    );
    const activeCamera = this.activeCamera();
    const backdrop = this.spaceBackdrop.snapshot();
    const activeTarget =
      this.cameraMode === "TACTICAL"
        ? this.tacticalCamera.target
        : toBabylon(this.cameraPose?.target ?? player.position);
    const rect = this.canvas.getBoundingClientRect();
    const ray = this.scene.createPickingRay(
      this.pointerCanvas.x,
      this.pointerCanvas.y,
      Matrix.Identity(),
      activeCamera,
      false,
    );
    const effectivePhase = this.paused ? "paused" : this.phase;
    const orbitalNormal = this.orbitalNormal(player);
    const moonProjection = this.projectToScreen(
      this.moonSceneryState.position,
    );
    const moonDistanceFromCamera = Vector3.Distance(
      activeCamera.position,
      this.moon.position,
    );
    const remainingTimeSeconds = this.remainingTimeSeconds();
    const driftReachabilityById = new Map<
      string,
      TargetReachability
    >(
      this.driftReachability.targets.map((target) => [
        target.targetId,
        target,
      ]),
    );
    let activeBehaviorTargets = 0;
    let visibleBehaviorTargets = 0;
    let inRangeBehaviorTargets = 0;
    let foodInRange = 0;
    let anchorsInRange = 0;
    let nitrogenInRange = 0;
    for (const definition of TARGETS) {
      const body = this.bodyByIdOrNull(definition.id);
      if (
        body === null ||
        this.driftPendingOffers.has(definition.id)
      ) {
        continue;
      }
      activeBehaviorTargets += 1;
      const projection = this.projectToScreen(body.position);
      if (projection.visible && !projection.occluded) {
        visibleBehaviorTargets += 1;
      }
      const inRange =
        magnitudeVector3(
          subtractVector3(body.position, player.position),
        ) <= HOOK_RANGE;
      if (!inRange) continue;
      inRangeBehaviorTargets += 1;
      if (definition.interaction !== "anchor") {
        foodInRange += 1;
        if (definition.visualKind === "nitrogen") {
          nitrogenInRange += 1;
        }
      } else {
        anchorsInRange += 1;
      }
    }
    const activeScenery = [...this.sceneryVisuals.values()].filter(
      (visual) => visual.isEnabled(),
    ).length;
    const visibleScenery = this.visibleSceneryCount();
    const totalVisible =
      visibleBehaviorTargets + visibleScenery;
    const visibleLabels = [...this.targetLabels.values()].filter(
      (label) => label.isEnabled(),
    ).length;
    const visibleMarkers = this.visibleTargetMarkerIds.size;
    const selectedBody = this.selectedTarget
      ? this.bodyByIdOrNull(this.selectedTarget)
      : null;
    const selectedDistance =
      selectedBody === null
        ? null
        : magnitudeVector3(
            subtractVector3(selectedBody.position, player.position),
          );
    const selectedDistanceBand =
      selectedDistance === null
        ? null
        : classifyOrbitTargetDistance(
            selectedDistance,
            HOOK_RANGE,
            DEFAULT_ORBIT_TARGET_READABILITY_CONFIG.nearOutMargin,
          );
    const debrisWarningRemainingS = this.debrisState.warning
      ? Math.max(
          0,
          this.debrisState.warning.launchAtSeconds -
            this.debrisState.elapsedSeconds,
        )
      : null;
    const hazards = [
      ...(this.debrisState.warning
        ? [
            {
              id: this.debrisState.warning.debrisId,
              type: "high-speed-debris",
              phase: "warning",
              timeToImpactS: round(
                debrisWarningRemainingS! +
                  this.debrisTuning.flightToInterceptSeconds,
                3,
              ),
              position: this.vectorState(
                this.debrisState.warning.interceptPosition,
              ),
              screen: this.projectionState(
                this.projectToScreen(
                  this.debrisState.warning.interceptPosition,
                ),
              ),
              counterplay:
                "leave the orange path with one grapple move",
            },
          ]
        : []),
      ...(this.debrisState.debris
        ? [
            {
              id: this.debrisState.debris.id,
              type: "high-speed-debris",
              phase: "active",
              timeToImpactS: null,
              position: this.vectorState(
                this.debrisState.debris.position,
              ),
              velocity: this.vectorState(
                this.debrisState.debris.velocity,
              ),
              screen: this.projectionState(
                this.projectToScreen(
                  this.debrisState.debris.position,
                ),
              ),
              counterplay:
                "leave the orange path with one grapple move",
            },
          ]
        : []),
    ];

    return {
      mode: "orbit-hook-3d-p1",
      dimension: "3D",
      phase: effectivePhase,
      framePresentation: {
        rendering: this.shouldRenderFrame(),
        frozen:
          this.paused ||
          !this.screenshotLayer.hidden ||
          this.phase === "complete" ||
          this.phase === "failed" ||
          this.phase === "crashed",
        reason: this.paused
          ? "paused-modal"
          : !this.screenshotLayer.hidden
            ? "screenshot-modal"
            : this.phase === "complete" ||
                this.phase === "failed" ||
                this.phase === "crashed"
              ? "terminal-modal"
              : "live-scene",
      },
      coordinateSystem:
        "Earth-centered Babylon space: +Y north/up; initial orbit lies in XZ; every position and velocity is XYZ.",
      timer: {
        enabled: this.timeLimitEnabled,
        elapsedS: round(this.simulation.elapsedSeconds, 2),
        remainingS:
          remainingTimeSeconds === null
            ? null
            : round(remainingTimeSeconds, 2),
        durationS: this.stageProfile.durationSeconds,
        expired: isOrbitSessionTimeExpired(this.sessionClockInput()),
      },
      stage: {
        id: this.stageProfile.id,
        displayName: this.stageProfile.displayName,
        purpose: this.stageProfile.purpose,
        completedLaps: this.lapProgress.completedLaps,
        currentLapFraction: round(
          this.lapProgress.currentLapFraction,
          4,
        ),
        objective: {
          type: this.bossStageEnabled
            ? "capture-military-satellite-core"
            : "collect-and-survive",
          resources: this.resources,
          goal: this.collectionGoal,
          collectionComplete: this.resources >= this.collectionGoal,
          resourceRole: this.bossStageEnabled
            ? "optional-next-stage-bonus"
            : "required",
          extractionUnlockAtS: this.extractionUnlockSeconds,
          extractionReady:
            this.simulation.elapsedSeconds >=
            this.extractionUnlockSeconds,
          complete:
            this.bossStageEnabled
              ? this.bossStageState.phase === "captured"
              : this.resources >= this.collectionGoal &&
                this.simulation.elapsedSeconds >=
                  this.extractionUnlockSeconds,
        },
      },
      runProgression: {
        debugMode: this.assemblyTestMode,
        ...this.runProgression,
        nextAssemblyRequirement: orbitAssemblyRequirement(
          this.runProgression.assemblyLevel,
        ),
        modifiers: this.runModifiers(),
        blueprintChoices: [...this.blueprintChoicesByTarget].map(
          ([targetId, choice]) => ({
            targetId,
            ...choice,
            currentRank: this.runProgression.upgradeRanks[choice.id],
          }),
        ),
        boss: {
          enabled: this.bossStageEnabled,
          ...this.bossStageState,
          signalTargetPresent:
            this.bodyByIdOrNull(BOSS_SIGNAL_ID) !== null,
        },
        moduleRuntime: {
          missileInterceptorRange: MISSILE_INTERCEPT_RANGE_GU,
          missileInterceptorCooldownS: round(
            this.missileInterceptorCooldownS,
            2,
          ),
          missileInterceptorReady:
            this.runModifiers().missileInterceptor &&
            this.missileInterceptorCooldownS <= 0,
        },
      },
      physics: {
        integrator: "3D kick-drift-kick with 1/120s maximum substep",
        gravityMu: round(PHYSICS.gravityMu, 6),
        earthRadius: PHYSICS.earthRadius,
        referenceOrbitRadius: PHYSICS.orbitRadius,
        referenceOrbitPeriodS: PHYSICS.orbitPeriodSeconds,
      },
      background: {
        referenceFrame:
          "world-direction locked celestial sphere, camera-centred translation",
        seamless360: true,
        animated: false,
        parallax: false,
        sunDirection: this.vectorState({
          x: this.spaceBackdrop.sunDirection.x,
          y: this.spaceBackdrop.sunDirection.y,
          z: this.spaceBackdrop.sunDirection.z,
        }),
        earthOccludesSun: backdrop.earthOccludesSun,
        sunViewAlignment: round(backdrop.sunViewAlignment, 4),
        sunFacingFactor: round(backdrop.sunFacingFactor, 4),
        starVisibility: round(backdrop.starVisibility, 4),
        nebulaExposure: round(backdrop.nebulaExposure, 4),
      },
      camera: {
        type:
          this.cameraMode === "TACTICAL"
            ? "perspective ArcRotate tactical overview"
            : "perspective orbital follow camera",
        mode: this.cameraMode,
        alpha:
          this.cameraMode === "TACTICAL"
            ? round(this.tacticalCamera.alpha, 4)
            : null,
        beta:
          this.cameraMode === "TACTICAL"
            ? round(this.tacticalCamera.beta, 4)
            : null,
        radius:
          this.cameraMode === "TACTICAL"
            ? round(this.tacticalCamera.radius, 2)
            : round(
                Vector3.Distance(
                  activeCamera.position,
                  toBabylon(player.position),
                ),
                2,
              ),
        fov: round(activeCamera.fov, 3),
        fovDegrees: round((activeCamera.fov * 180) / Math.PI, 2),
        target: this.vectorState({
          x: activeTarget.x,
          y: activeTarget.y,
          z: activeTarget.z,
        }),
        position: this.vectorState({
          x: activeCamera.position.x,
          y: activeCamera.position.y,
          z: activeCamera.position.z,
        }),
        rightDragActive: this.cameraDragging,
        returnPolicy: "manual-only: C or the HUD camera button",
        baseLook: {
          yawDegrees:
            this.cameraMode === "CHASE"
              ? TUNING.camera.chase.baseYawDegrees
              : 0,
          pitchDegrees:
            this.cameraMode === "CHASE"
              ? TUNING.camera.chase.basePitchDegrees
              : 0,
        },
        freeLook: {
          yawDegrees: round((this.freeLook.yawRadians * 180) / Math.PI, 2),
          pitchDegrees: round(
            (this.freeLook.pitchRadians * 180) / Math.PI,
            2,
          ),
          zoomScale: round(this.freeLook.zoomScale, 3),
        },
        zoomLimits:
          this.cameraMode === "TACTICAL"
            ? TACTICAL_ZOOM_RANGE
            : TUNING.camera.freeLook.zoomRatio,
        zoomInputSource: this.zoomInputSource,
        touchGesture: {
          state: this.touchGesture.kind,
          activeTouchCount: this.activeTouchPointers.size,
          suppressSingleTouchUntilRelease:
            this.suppressTouchUntilAllReleased,
          primaryPointerId:
            "pointerId" in this.touchGesture
              ? this.touchGesture.pointerId
              : null,
          lockedTargetId:
            "targetId" in this.touchGesture
              ? this.touchGesture.targetId
              : null,
        },
        frame: this.cameraFrame
          ? {
              outward: this.vectorState(this.cameraFrame.outward),
              forward: this.vectorState(this.cameraFrame.forward),
              right: this.vectorState(this.cameraFrame.right),
              fallback: this.cameraFrame.fallback,
            }
          : null,
        earthFullGlobeVisible: this.earthFullGlobeVisible(),
      },
      viewport: {
        cssWidth: round(rect.width, 1),
        cssHeight: round(rect.height, 1),
        renderWidth: this.scene.getEngine().getRenderWidth(),
        renderHeight: this.scene.getEngine().getRenderHeight(),
      },
      hud: {
        telemetryCollapsed: this.telemetryCollapsed,
        hull: {
          current: this.durability.current,
          maximum: this.durability.maximum,
        },
        nitrogen: {
          fuel: round(this.nitrogenState.fuel, 2),
          maximum: this.nitrogenState.maxFuel,
          phase: this.nitrogenState.phase,
          autoRechargePercentPerSecond: round(
            NITROGEN_RECOVERY.autoRechargeFractionPerSecond * 100,
            1,
          ),
          visual: {
            enabled: this.nitrogenPlumeRoot.isEnabled(),
            rule:
              "cyan exhaust follows actual velocity; retro acceleration is exactly opposite it",
            exhaustDirection:
              magnitudeVector3(player.velocity) <=
              NITROGEN_RECOVERY.lowSpeedCutoff
                ? null
                : this.vectorState(normalizeVector3(player.velocity)),
            accelerationDirection:
              magnitudeVector3(player.velocity) <=
              NITROGEN_RECOVERY.lowSpeedCutoff
                ? null
                : this.vectorState(
                    scaleVector3(
                      normalizeVector3(player.velocity),
                      -1,
                    ),
                  ),
          },
        },
      },
      screenshot: {
        state: this.screenshotState,
        dialogOpen: !this.screenshotLayer.hidden,
        fileName: this.screenshotFileName,
        saveMethod: this.screenshotSaveMethod,
        hasPng: this.screenshotBlob !== null,
        message: this.screenshotMessage,
      },
      player: {
        id: player.id,
        mass: player.mass,
        position: this.vectorState(player.position),
        velocity: this.vectorState(player.velocity),
        speed: round(magnitudeVector3(player.velocity), 3),
        velocityArrow: {
          enabled: !this.velocityIndicator.hidden,
          meaning:
            "Earth-relative actual XYZ velocity projected into the active camera",
          direction:
            magnitudeVector3(player.velocity) <= 1e-9
              ? null
              : this.vectorState(normalizeVector3(player.velocity)),
          screenPositionPx: {
            x: round(this.velocityIndicatorScreen.x, 1),
            y: round(this.velocityIndicatorScreen.y, 1),
          },
          screenAngleDegrees: round(
            this.velocityIndicatorAngleDegrees,
            1,
          ),
          playerOffsetPx: VELOCITY_INDICATOR_OFFSET_PX,
          color: "#d7ff4f",
        },
        facing: {
          mode: this.playerFacing.mode,
          targetId: this.playerFacing.targetId,
          direction: this.vectorState(this.playerFacing.direction),
          velocityAlignment:
            magnitudeVector3(player.velocity) <= 1e-9
              ? null
              : round(
                  dotVector3(
                    this.playerFacing.direction,
                    normalizeVector3(player.velocity),
                  ),
                  4,
                ),
        },
        radialDistance: round(magnitudeVector3(player.position), 3),
        orbitalNormal: this.vectorState(orbitalNormal),
        orbitProgress: round(
          this.lapProgress.furthestForwardAngleRadians / TAU,
          3,
        ),
        completedLaps: this.lapProgress.completedLaps,
        durability: this.durability,
        impactInvulnerabilityS: round(
          this.impactInvulnerabilityS,
          3,
        ),
        screenPositionPx: this.projectionState(
          this.projectToScreen(player.position),
        ),
      },
      collection: {
        acquireMode: "direct-contact-or-grapple-intake",
        resources: this.resources,
        goal: this.collectionGoal,
        absorbedCount: this.collectionCount,
        score: this.score,
        flowMultiplier: round(this.flowMultiplier, 1),
        flowWindowS: FLOW_WINDOW_SECONDS,
        goalReachedAtS:
          this.collectionGoalReachedAtS === null
            ? null
            : round(this.collectionGoalReachedAtS, 3),
        lastCollection: this.lastCollection
          ? {
              ...this.lastCollection,
              playerVelocityBefore: this.vectorState(
                this.lastCollection.playerVelocityBefore,
              ),
              playerVelocityAfter: this.vectorState(
                this.lastCollection.playerVelocityAfter,
              ),
              speedRetentionRatio: round(
                magnitudeVector3(
                  this.lastCollection.playerVelocityAfter,
                ) /
                  Math.max(
                    1e-9,
                    magnitudeVector3(
                      this.lastCollection.playerVelocityBefore,
                    ),
                  ),
                6,
              ),
            }
          : null,
        lastImpact: this.lastImpact,
      },
      militarySatellite: {
        targetId: MILITARY_SATELLITE_ID,
        bodyPresent: militarySatelliteBody !== null,
        active:
          militarySatelliteBody !== null &&
          !this.militarySatelliteState.captured,
        singlePhysicsBody: true,
        singleGrappleTarget: true,
        removedParts: this.militarySatelliteState.removedParts,
        totalParts:
          DEFAULT_MILITARY_SATELLITE_TUNING.totalParts,
        remainingParts:
          DEFAULT_MILITARY_SATELLITE_TUNING.totalParts -
          this.militarySatelliteState.removedParts,
        currentPart: militarySatellitePart,
        tearProgress: round(militarySatelliteProgress, 4),
        orbitProgressRadians: round(
          this.militarySatelliteState.currentPartOrbitRadians,
          3,
        ),
        orbitProgressDegrees: round(
          militarySatelliteProgress * 360,
          1,
        ),
        requiredOrbitDegrees: 360,
        orbitDirection:
          this.militaryOrbitDirection < 0
            ? "clockwise"
            : "counterclockwise",
        interactionInstruction:
          "press-and-hold for one 360-degree orbit; automatic release; release and press again",
        awaitingRepress: this.militaryAwaitingRepress,
        reattachCooldownS: round(
          this.militarySatelliteState.reattachCooldownSeconds,
          3,
        ),
        captured: this.militarySatelliteState.captured,
        lastRemovedPartId:
          this.militarySatelliteState.lastRemovedPartId,
        position:
          militarySatelliteBody === null
            ? null
            : this.vectorState(militarySatelliteBody.position),
        screen:
          militarySatelliteBody === null
            ? null
            : this.projectionState(
                this.projectToScreen(
                  militarySatelliteBody.position,
                ),
              ),
        badge: {
          visible: !this.militarySatelliteBadge.hidden,
          text: this.militarySatelliteBadgeCount.textContent,
          offscreen:
            this.militarySatelliteBadge.classList.contains(
              "is-offscreen",
            ),
        },
        attackModifiers:
          militarySatelliteAttackModifiers(
            this.militarySatelliteState,
          ),
      },
      defense: {
        phase: this.missileState.phase,
        evasionChoices: this.missileEvasionChoices(),
        elapsedS: round(this.missileState.elapsedSeconds, 3),
        nextWarningInS: this.militarySatelliteState.captured
          ? null
          : round(
              Math.max(
                0,
                this.missileState.nextLaunchAtSeconds -
                  militaryMissileTuning.warningSeconds -
                  this.missileState.elapsedSeconds,
              ),
              3,
            ),
        warning: this.missileState.warning
          ? {
              missileId: this.missileState.warning.missileId,
              remainingS: round(
                Math.max(
                  0,
                  this.missileState.warning.launchAtSeconds -
                    this.missileState.elapsedSeconds,
                ),
                3,
              ),
              launchPosition: this.vectorState(
                this.missileState.warning.launchPosition,
              ),
              predictedInterceptPosition: this.vectorState(
                this.missileState.warning.predictedInterceptPosition,
              ),
              launchScreen: this.projectionState(
                this.projectToScreen(
                  this.missileState.warning.launchPosition,
                ),
              ),
              interceptScreen: this.projectionState(
                this.projectToScreen(
                  this.missileState.warning
                    .predictedInterceptPosition,
                ),
              ),
            }
          : null,
        missile: this.missileState.missile
          ? {
              id: this.missileState.missile.id,
              position: this.vectorState(
                this.missileState.missile.position,
              ),
              velocity: this.vectorState(
                this.missileState.missile.velocity,
              ),
              ageS: round(
                this.missileState.missile.ageSeconds,
                3,
              ),
              guidanceRemainingS: round(
                Math.max(
                  0,
                  militaryMissileTuning.guidanceSeconds -
                    this.missileState.missile.ageSeconds,
                ),
                3,
              ),
              distanceFromPlayer: round(
                magnitudeVector3(
                  subtractVector3(
                    this.missileState.missile.position,
                    player.position,
                  ),
                ),
                3,
              ),
              screen: this.projectionState(
                this.projectToScreen(
                  this.missileState.missile.position,
                ),
              ),
            }
          : null,
        detonation: this.missileState.detonation
          ? {
              missileId: this.missileState.detonation.missileId,
              reason: this.missileState.detonation.reason,
              position: this.vectorState(
                this.missileState.detonation.position,
              ),
              remainingS: round(
                this.missileState.detonation.remainingSeconds,
                3,
              ),
            }
          : null,
        stats: this.missileState.stats,
        lastEvent: this.missileState.lastEvent
          ? {
              type: this.missileState.lastEvent.type,
              missileId: this.missileState.lastEvent.missileId,
              atS: round(
                this.missileState.lastEvent.atSeconds,
                3,
              ),
            }
          : null,
        suppressNewWarnings:
          this.militarySatelliteState.captured ||
          (this.bossStageEnabled &&
            this.bossStageState.phase !== "active") ||
          !threatDirector.allowedStarts.missile,
        warningSuppressRemainingS: round(
          this.missileWarningSuppressS,
          3,
        ),
        interactive: false,
        meshPickable: false,
        grappleTarget: false,
      },
      threatDirector: {
        budget: threatDirector.budget,
        availableBudget: threatDirector.availableBudget,
        activeCost: this.activeThreatCost(),
        primaryThreat: this.primaryThreat(),
        intensity: threatDirector.intensity,
        intervalMultiplier: round(
          threatDirector.intervalMultiplier,
          3,
        ),
        recentHits20S: this.recentThreatHitTimes.length,
        recentEvasions20S: this.recentThreatEvadeTimes.length,
        recentHitRelief: threatDirector.recentHitRelief,
        allowedStarts: threatDirector.allowedStarts,
        suppressionRemainingS: round(
          this.missileWarningSuppressS,
          3,
        ),
        debris: {
          phase: this.debrisState.phase,
          nextWarningInS: round(
            Math.max(
              0,
              this.debrisState.nextWarningAtSeconds -
                this.debrisState.elapsedSeconds,
            ),
            3,
          ),
          warningRemainingS:
            debrisWarningRemainingS === null
              ? null
              : round(debrisWarningRemainingS, 3),
          stats: this.debrisState.stats,
          lastEvent: this.debrisState.lastEvent?.type ?? null,
          kind:
            this.debrisState.warning?.kind ??
            this.debrisState.debris?.kind ??
            null,
        },
        tetherDisruption: {
          phase: this.tetherDisruptionState.phase,
          targetId: this.tetherDisruptionState.targetId,
          warningRemainingS:
            this.tetherDisruptionState.warningEndsAtSeconds === null
              ? null
              : round(
                  Math.max(
                    0,
                    this.tetherDisruptionState
                      .warningEndsAtSeconds -
                      this.tetherDisruptionState.elapsedSeconds,
                  ),
                  3,
                ),
          stats: this.tetherDisruptionState.stats,
        },
        electronicWarfare: {
          phase: this.electronicWarfareState.phase,
          inside: this.electronicWarfareState.inside,
          displayLabel:
            "전자전 구역 · N₂ 자동충전 차단",
          autoRechargePaused:
            this.electronicWarfareState.inside,
          zone:
            this.electronicWarfareState.zone === null
              ? null
              : {
                  id: this.electronicWarfareState.zone.id,
                  center: this.vectorState(
                    this.electronicWarfareState.zone.center,
                  ),
                  radius:
                    this.electronicWarfareState.zone.radius,
                  activatesAtS: round(
                    this.electronicWarfareState.zone
                      .activatesAtSeconds,
                    3,
                  ),
                  endsAtS: round(
                    this.electronicWarfareState.zone
                      .endsAtSeconds,
                    3,
                  ),
                },
          stats: this.electronicWarfareState.stats,
        },
      },
      hazards,
      orbit: {
        speedRatio: round(
          magnitudeVector3(player.velocity) /
            TUNING.orbit.circularSpeed,
          4,
        ),
        specificEnergy: round(orbitMetrics.specificEnergy, 4),
        angularMomentum: round(orbitMetrics.angularMomentum, 4),
        eccentricity: round(orbitMetrics.eccentricity, 5),
        bound: orbitMetrics.bound,
        periapsis: round(orbitMetrics.periapsis, 3),
        apoapsis:
          orbitMetrics.apoapsis === null
            ? null
            : round(orbitMetrics.apoapsis, 3),
        safetyTelemetry: {
          recent5SRadiusMin: round(
            this.safetyTelemetry.recentRadiusMinimum,
            3,
          ),
          recent5SRadiusMax: round(
            this.safetyTelemetry.recentRadiusMaximum,
            3,
          ),
          innerRiskEntries:
            this.safetyTelemetry.innerRiskEntries,
          outerRiskEntries:
            this.safetyTelemetry.outerRiskEntries,
          unboundEntries: this.safetyTelemetry.unboundEntries,
          lastActivityReturnS:
            this.safetyTelemetry.lastActivityReturnSeconds === null
              ? null
              : round(
                  this.safetyTelemetry
                    .lastActivityReturnSeconds,
                  3,
                ),
          nitrogenConsumed: round(
            this.safetyTelemetry.nitrogenConsumed,
            3,
          ),
          rescueCount: this.safetyTelemetry.rescueCount,
          rescueHullLost: this.safetyTelemetry.rescueHullLost,
          release3S: this.safetyTelemetry.lastRelease,
        },
        dangerState: this.dangerState,
        forecast: this.orbitSafety.forecast,
        actualZone: this.orbitSafety.actualZone,
        recoveryPhase: this.orbitSafety.recoveryPhase,
        radialSpeed: round(this.orbitSafety.radialSpeed, 3),
        risk: round(this.orbitSafety.risk, 3),
        predictedBoundaryCrossingS:
          this.orbitSafety.predictedBoundaryCrossingSeconds === null
            ? null
            : round(
                this.orbitSafety.predictedBoundaryCrossingSeconds,
                3,
              ),
        dangerExposureS: round(this.dangerExposureS, 3),
        dangerGraceS: DANGER_GRACE_SECONDS,
        guardrail: {
          phase: this.orbitGuardrailState.phase,
          phaseElapsedS: round(
            this.orbitGuardrailState.phaseElapsedSeconds,
            3,
          ),
          risk: round(this.orbitGuardrailState.risk, 3),
          correctionAcceleration: this.vectorState(
            this.orbitGuardrailState.correctionAcceleration,
          ),
          releaseGraceRemainingS: round(
            this.orbitGuardrailState
              .releaseGraceRemainingSeconds,
            3,
          ),
          rescueProtectionRemainingS: round(
            this.orbitGuardrailState
              .rescueProtectionRemainingSeconds,
            3,
          ),
          rescueCount: this.orbitGuardrailState.rescueCount,
          lastRescueAtS:
            this.orbitGuardrailState.lastRescueAtSeconds === null
              ? null
              : round(
                  this.orbitGuardrailState.lastRescueAtSeconds,
                  3,
                ),
          boundaryRedirectCount:
            this.orbitGuardrailState.boundaryRedirectCount,
          lastBoundaryRedirectAtS:
            this.orbitGuardrailState
                .lastBoundaryRedirectAtSeconds === null
              ? null
              : round(
                  this.orbitGuardrailState
                    .lastBoundaryRedirectAtSeconds,
                  3,
                ),
          lastBoundaryRedirectSide:
            this.orbitGuardrailState.lastBoundaryRedirectSide,
        },
        recoveryAnchor: this.recoveryAnchorState(),
      },
      nitrogen: {
        fuel: round(this.nitrogenState.fuel, 3),
        maxFuel: this.nitrogenState.maxFuel,
        phase: this.nitrogenState.phase,
        inputHeld: this.nitrogenInputHeld(),
        keyboardHeld: this.nitrogenKeyboardHeld,
        mobileHeld: this.nitrogenMobileHeld,
        gamepadHeld: this.nitrogenGamepadHeld,
        continuousBurnS: round(
          this.nitrogenState.continuousBurnSeconds,
          3,
        ),
        cooldownRemainingS: round(
          this.nitrogenState.cooldownRemainingSeconds,
          3,
        ),
        remainingDeltaV: round(
          nitrogenDeltaVRemaining(
            this.nitrogenState,
            this.effectiveNitrogenTuning(),
          ),
          3,
        ),
        lastStopReason: this.nitrogenState.lastStopReason,
        acceleration: NITROGEN_RECOVERY.acceleration,
        burnRatePerSecond:
          this.effectiveNitrogenTuning().burnRatePerSecond,
        autoRechargePercentPerSecond: round(
          this.effectiveNitrogenTuning()
            .autoRechargeFractionPerSecond * 100,
          1,
        ),
        autoRechargeActive:
          !this.nitrogenInputHeld() &&
          this.nitrogenState.phase !== "burning" &&
          this.nitrogenState.fuel < this.nitrogenState.maxFuel,
        lastEvent: this.lastNitrogenEvent,
      },
      driftSoftlock: {
        debugMode: this.driftSoftlockTestMode,
        reachableNow: this.driftSoftlockState.reachableNow,
        approachingWithin3S:
          this.driftSoftlockState.approachingWithinPrediction,
        reachableFood: this.driftSoftlockState.reachableFood,
        reachableAnchor: this.driftSoftlockState.reachableAnchor,
        strandedTimerS: round(
          this.driftSoftlockState.strandedSeconds,
          3,
        ),
        stage: this.driftSoftlockState.stage,
        guidanceTargetId: this.driftGuidanceTargetId,
        pendingTargetIds: [...this.driftPendingOffers.keys()],
        rescueTargetIds: [...this.driftRescueTargetIds],
        lastRescueAtS:
          this.driftSoftlockState.lastRescueAtSeconds === null
            ? null
            : round(
                this.driftSoftlockState.lastRescueAtSeconds,
                3,
              ),
        rebaseCount: this.driftSoftlockState.rebaseCount,
        lastAction: this.lastDriftRescueAction,
        tuning: {
          scanAfterS: DRIFT_SOFTLOCK.scanAfterSeconds,
          rebaseAfterS: DRIFT_SOFTLOCK.rebaseAfterSeconds,
          hardRescueAfterS:
            DRIFT_SOFTLOCK.hardRescueAfterSeconds,
          telegraphS: DRIFT_SOFTLOCK.telegraphSeconds,
          cooldownS: DRIFT_SOFTLOCK.cooldownSeconds,
          minimumReachable:
            DRIFT_SOFTLOCK.minimumReachableTargets,
          minimumReachableFood:
            DRIFT_SOFTLOCK.minimumReachableTargets,
          anchorCoupledToFood: false,
          anchorFallbackStaggerS:
            DRIFT_ANCHOR_ACTIVATION_STAGGER_SECONDS,
        },
      },
      scenery: {
        moon: {
          role:
            "visual-only landmark; excluded from gravity, collision, picking, and grapple targets",
          visualRadius: MOON_SCENERY_TUNING.visualRadius,
          orbitRadius: MOON_SCENERY_TUNING.orbitRadius,
          orbitPeriodS: MOON_SCENERY_TUNING.orbitPeriodSeconds,
          rotationPeriodS:
            MOON_SCENERY_TUNING.rotationPeriodSeconds,
          inclinationDegrees: round(
            MOON_SCENERY_TUNING.inclinationRadians /
              DEGREES_TO_RADIANS,
            2,
          ),
          orbitAngleDegrees: round(
            this.moonSceneryState.orbitAngleRadians /
              DEGREES_TO_RADIANS,
            2,
          ),
          rotationAngleDegrees: round(
            this.moonSceneryState.rotationAngleRadians /
              DEGREES_TO_RADIANS,
            2,
          ),
          position: this.vectorState(this.moonSceneryState.position),
          screen: this.projectionState(moonProjection),
          angularDiameterDegrees: round(
            (2 *
              Math.atan(
                MOON_SCENERY_TUNING.visualRadius /
                  Math.max(0.001, moonDistanceFromCamera),
              )) /
              DEGREES_TO_RADIANS,
            2,
          ),
          interactive: false,
          tidallyLocked:
            MOON_SCENERY_TUNING.rotationPeriodSeconds ===
            MOON_SCENERY_TUNING.orbitPeriodSeconds,
          meshPickable: this.moon.isPickable,
          physicsBody: false,
          grappleTarget: false,
        },
      },
      density: {
        strategy:
          "24 physical behavior targets plus pooled, non-interactive Earth-centered orbital scenery",
        guaranteeScope:
          "world-space density director; offscreen slots may be rebased ahead only while the player remains in the orbital activity band",
        auditIntervalS:
          ORBIT_SPAWN_DENSITY_BUDGET.auditIntervalSeconds,
        behavior: {
          active: activeBehaviorTargets,
          poolCapacity:
            ORBIT_SPAWN_DENSITY_BUDGET.behavior.poolCapacity,
          visible: visibleBehaviorTargets,
          visibleBudget:
            ORBIT_SPAWN_DENSITY_BUDGET.behavior.visible,
          inHookRange: inRangeBehaviorTargets,
          inHookRangeBudget:
            ORBIT_SPAWN_DENSITY_BUDGET.behavior.inHookRange,
          foodInHookRange: foodInRange,
          anchorsInHookRange: anchorsInRange,
          nitrogenInHookRange: nitrogenInRange,
          nitrogenGuarantee: {
            lowFuelThreshold: NITROGEN_RECOVERY.lowFuelThreshold,
            rebaseCount: this.nitrogenGuaranteeCount,
            lastRebaseAtS: Number.isFinite(
              this.lastNitrogenGuaranteeAtS,
            )
              ? round(this.lastNitrogenGuaranteeAtS, 3)
              : null,
          },
          recoveryAnchorDirector: {
            targetId: this.recoveryAnchorId,
            rebaseCount: this.recoveryAnchorRebaseCount,
            lastRebaseAtS: Number.isFinite(
              this.lastRecoveryAnchorRebaseAtS,
            )
              ? round(this.lastRecoveryAnchorRebaseAtS, 3)
              : null,
          },
          respawnCorridor: {
            lookAheadS:
              ORBIT_BEHAVIOR_RESPAWN_CORRIDOR.lookAheadSeconds,
            minimumAheadDegrees:
              ORBIT_BEHAVIOR_RESPAWN_CORRIDOR.minimumAheadDegrees,
            maximumAheadDegrees:
              ORBIT_BEHAVIOR_RESPAWN_CORRIDOR.maximumAheadDegrees,
            lastRespawnAheadDegrees:
              this.lastBehaviorRespawnLeadDegrees === null
                ? null
                : round(this.lastBehaviorRespawnLeadDegrees, 2),
            direction:
              "current player angular motion; reverses with player motion",
          },
        },
        scenery: {
          active: activeScenery,
          poolCapacity:
            ORBIT_SPAWN_DENSITY_BUDGET.scenery.poolCapacity,
          visible: visibleScenery,
          visibleBudget:
            ORBIT_SPAWN_DENSITY_BUDGET.scenery.visible,
          interactive: false,
          hasPhysics: false,
          pickable: false,
          hasLabels: false,
          coordinateSpace: "earth-centered-world",
          cameraRelative: false,
          rebaseCount: this.sceneryRebaseCount,
          samples: ORBIT_SCENERY_SLOTS.slice(0, 3).map((slot) => {
            const visual = this.sceneryVisuals.get(slot.id);
            return {
              id: slot.id,
              enabled: visual?.isEnabled() ?? false,
              position:
                visual === undefined
                  ? null
                  : this.vectorState({
                      x: visual.position.x,
                      y: visual.position.y,
                      z: visual.position.z,
                    }),
            };
          }),
        },
        screen: {
          totalVisible,
          budget:
            ORBIT_SPAWN_DENSITY_BUDGET.screen.totalVisible,
          meetsMinimum:
            totalVisible >=
              ORBIT_SPAWN_DENSITY_BUDGET.screen.totalVisible.min,
          visibleLabels,
          focusLabelMaximum: 1,
          visibleMarkers,
          markerMaximum:
            ORBIT_SPAWN_DENSITY_BUDGET.screen.markerMaximum,
        },
      },
      targets: ALL_TARGETS.map((definition) => {
        const body = this.bodyByIdOrNull(definition.id);
        const dimensions = targetDimensions(definition);
        const reachability =
          driftReachabilityById.get(definition.id) ?? null;
        const pendingOffer =
          this.driftPendingOffers.get(definition.id) ?? null;
        if (body === null) {
          const respawnAtS = this.targetRespawnAtS.get(definition.id);
          return {
            id: definition.id,
            label: definition.label,
            spawnSector: definition.spawnSector,
            reserve: definition.reserve,
            rescueOffer: false,
            pendingOffer: null,
            interaction: definition.interaction,
            resourceYield: definition.resourceYield,
            nitrogenYield: definition.nitrogenYield,
            presentation: {
              temporaryIdentification:
                ORBIT_TARGET_PROTOTYPE_IDENTIFICATION_ENABLED,
              kind: definition.visualKind,
              sizeClass: definition.sizeClass,
              sizeMultiplier: definition.sizeMultiplier,
              visualDiameter: dimensions.visualDiameter,
              bodyColor: targetBodyColor(definition),
              worldLabel: targetWorldLabel(definition),
              labelVisible:
                this.targetLabels.get(definition.id)?.isEnabled() ??
                false,
              markerVisible:
                this.visibleTargetMarkerIds.has(definition.id),
              markerDistanceBand:
                this.targetMarkerDistanceBands.get(definition.id) ??
                null,
            },
            active: false,
            respawnInS:
              respawnAtS === undefined
                ? null
                : round(
                    Math.max(
                      0,
                      respawnAtS - this.simulation.elapsedSeconds,
                    ),
                    2,
                  ),
            position: null,
            velocity: null,
            screen: null,
            reachability,
          };
        }
        const approach = computeCollisionApproach(
          player,
          TUNING.objectScales.playerDrone.collisionRadius,
          body,
          dimensions.collisionRadius,
          CONTACT_TOLERANCE,
        );
        return {
          id: body.id,
          label: definition.label,
          spawnSector: definition.spawnSector,
          reserve: definition.reserve,
          rescueOffer:
            this.driftRescueTargetIds.has(definition.id),
          pendingOffer:
            pendingOffer === null
              ? null
              : {
                  source: pendingOffer.source,
                  activatesInS: round(
                    Math.max(
                      0,
                      pendingOffer.activateAtSeconds -
                        this.simulation.elapsedSeconds,
                    ),
                    3,
                  ),
                },
          interaction: definition.interaction,
          resourceYield: definition.resourceYield,
          nitrogenYield: definition.nitrogenYield,
          presentation: {
            temporaryIdentification:
              ORBIT_TARGET_PROTOTYPE_IDENTIFICATION_ENABLED,
            kind: definition.visualKind,
            sizeClass: definition.sizeClass,
            sizeMultiplier: definition.sizeMultiplier,
            visualDiameter: dimensions.visualDiameter,
            bodyColor: targetBodyColor(definition),
            worldLabel: targetWorldLabel(definition),
            labelVisible:
              this.targetLabels.get(definition.id)?.isEnabled() ??
              false,
            markerVisible:
              this.visibleTargetMarkerIds.has(definition.id),
            markerDistanceBand:
              this.targetMarkerDistanceBands.get(definition.id) ??
              null,
          },
          active: pendingOffer === null,
          mass: body.mass,
          massRatioToPlayer: body.mass / player.mass,
          inclination: definition.inclinationLabel,
          referenceOrbitRadius: definition.orbitRadius,
          position: this.vectorState(body.position),
          velocity: this.vectorState(body.velocity),
          distanceFromPlayer: round(
            magnitudeVector3(
              subtractVector3(body.position, player.position),
            ),
            3,
          ),
          inHookRange:
            magnitudeVector3(
              subtractVector3(body.position, player.position),
            ) <= HOOK_RANGE,
          visualDiameter: dimensions.visualDiameter,
          collisionRadius: dimensions.collisionRadius,
          pickRadius: dimensions.pickRadius,
          collision: {
            surfaceGap: round(approach.surfaceGap, 3),
            approachSpeed: round(approach.approachSpeed, 3),
            etaS:
              approach.timeToContactSeconds === null
                ? null
                : round(approach.timeToContactSeconds, 3),
          },
          screen: this.projectionState(
            this.projectToScreen(body.position),
          ),
          reachability,
        };
      }),
      aim: {
        method:
          "desktop exact Babylon pick then projected 48 CSS px fallback; touch projected-first",
        pointerCanvasPx: {
          x: round(this.pointerCanvas.x, 1),
          y: round(this.pointerCanvas.y, 1),
        },
        rayOrigin: this.vectorState({
          x: ray.origin.x,
          y: ray.origin.y,
          z: ray.origin.z,
        }),
        rayDirection: this.vectorState({
          x: ray.direction.x,
          y: ray.direction.y,
          z: ray.direction.z,
        }),
        pickedTargetId: this.selectedTarget,
        focusTargetId: this.focusTargetId(),
        distanceBand: selectedDistanceBand,
        actionable: selectedDistanceBand === "in-range",
      },
      grapple: {
        state: this.grappleState,
        held: this.pointerHeld,
        targetId: grappleTargetId,
        tetherMode,
        distance: hookForces ? round(hookForces.distance, 3) : null,
        restLength: this.simulation.hook
          ? round(this.simulation.hook.length, 3)
          : null,
        tension: round(this.currentTension, 3),
        tensionRatio: round(
          clamp01(this.currentTension / DISPLAY_TENSION_MAX),
          3,
        ),
        relativeTangentialSpeed: hookForces
          ? round(hookForces.tangentialSpeed, 3)
          : null,
        captureEnabled:
          this.simulation.hook?.tangentialCapture !== undefined,
        captureBlend: hookForces
          ? round(hookForces.captureBlend, 3)
          : null,
        captureForce: hookForces
          ? round(hookForces.captureForceMagnitude, 3)
          : null,
        tetherDurationS: round(this.tetherDurationS, 3),
        accumulatedImpulseOnPlayer: round(
          this.accumulatedHookImpulse,
          3,
        ),
        foodPullDrive: {
          active:
            this.grappleState === "latched" &&
            this.pointerHeld &&
            grappleTargetDefinition?.interaction !== "anchor",
          acceleration: TUNING.hook.foodPullAcceleration,
          maximumClosingSpeed:
            TUNING.hook.foodPullMaximumClosingSpeed,
          reelSpeed: round(this.effectiveReelSpeed(), 3),
          impactRelativeVelocityRetention:
            TUNING.hook.foodImpactRelativeVelocityRetention,
        },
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
              captureEnabled: this.lastRelease.captureEnabled,
              relativeTangentialSpeed: round(
                this.lastRelease.relativeTangentialSpeed,
                3,
              ),
              captureBlend: round(
                this.lastRelease.captureBlend,
                3,
              ),
              captureForce: round(
                this.lastRelease.captureForce,
                3,
              ),
            }
          : null,
      },
      trajectory: {
        horizonS: PHYSICS.predictionSeconds,
        assumes: "immediate hook release; 3D central gravity only",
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
        perspective: true,
        inclinedOrbitPlanes: this.targetOrbitLines.length,
        referenceOrbitVisible: this.playerOrbitLine.isEnabled(),
        releaseTrajectoryVisible: this.trajectoryLine.isEnabled(),
        playerScale: TUNING.objectScales.playerDrone,
      },
      controls: {
        start: "left_mouse_button on a target or enter",
        aim: "mouse ray in perspective",
        grapple: "hold left_mouse_button",
        release: "release left_mouse_button",
        camera:
          "right_mouse_button drag, mouse wheel zoom, and mobile pinch zoom persist after release; v cycles views",
        resetCamera: "only c or the HUD camera button returns to CHASE",
        screenshot:
          "t or the screenshot button captures the held view, then opens a save/share location prompt",
        emergencyRelease: "e",
        nitrogenRetroBurn:
          "hold space, mobile N₂ button, or standard gamepad LT; acceleration is opposite current velocity",
        restart: "r or restart button",
        pause: "escape",
        fullscreen: "f",
      },
    };
  }

  dispose(): void {
    this.closeScreenshotPreview("idle");
    this.clearTouchGestureState();
    this.releaseGrapple("dispose");
    this.disposers.forEach((dispose) => dispose());
    this.canvas.classList.remove("is-orbit-hook");
    this.services.audio.setThruster(false);
    this.spaceBackdrop.dispose();
    this.earth.dispose();
    this.scene.dispose();
  }

  private createInitialSimulation(): OrbitSimulationState {
    const initialTargets = INITIAL_TARGETS.filter(
      (target) =>
        !this.bossStageEnabled ||
        target.id !== MILITARY_SATELLITE_ID,
    );
    const bodies: OrbitBody3D[] = [
      createCircularOrbitBody(
        {
          id: PLAYER_ID,
          mass: 1,
          radius: PHYSICS.orbitRadius,
          angleRadians: 0,
          orbitNormal: { x: 0, y: 1, z: 0 },
          radialDirection: { x: 1, y: 0, z: 0 },
        },
        PHYSICS,
      ),
      ...(this.driftSoftlockTestMode === "reserve"
        ? []
        : initialTargets.map((target) =>
        createCircularOrbitBody(
          {
            id: target.id,
            mass: target.mass,
            radius: target.orbitRadius,
            angleRadians: this.driftSoftlockTestMode === "empty"
              ? Math.PI +
                initialTargets.indexOf(target) * 0.002
              : target.angleRadians,
            orbitNormal: target.orbitNormal,
            radialDirection: { x: 1, y: 0, z: 0 },
          },
          PHYSICS,
        ),
      )),
    ];
    return createOrbitSimulation(bodies);
  }

  private applyOrbitGuardrailTestScenario(): void {
    if (this.orbitGuardrailTestMode === "none") return;
    const player = this.playerBody();
    const outward = normalizeVector3(player.position);
    const tangent = normalizeVector3(player.velocity);
    const radius =
      this.orbitGuardrailTestMode === "inner"
        ? 115
        : this.orbitGuardrailTestMode === "collision"
          ? 102
          : 244;
    const radialSpeed =
      this.orbitGuardrailTestMode === "outer" ? 8 : -4;
    const testPlayer: OrbitBody3D = {
      ...player,
      position: scaleVector3(outward, radius),
      velocity: addVector3(
        scaleVector3(outward, radialSpeed),
        scaleVector3(tangent, 8),
      ),
    };
    this.simulation = {
      ...this.simulation,
      bodies: this.simulation.bodies.map((body) =>
        body.id === PLAYER_ID ? testPlayer : body,
      ),
    };
  }

  private reset(): void {
    this.closeScreenshotPreview("idle");
    this.clearTouchGestureState();
    this.releaseGrapple("restart");
    this.simulation = this.createInitialSimulation();
    this.applyOrbitGuardrailTestScenario();
    this.playerFacing = createOrbitPlayerFacingState(
      this.playerBody().velocity,
    );
    this.phase = "ready";
    this.paused = false;
    this.pointerHeld = false;
    this.pointerInitialized = false;
    this.selectedTarget = null;
    this.cameraDragging = false;
    this.cameraPointerId = null;
    this.cameraMode = TUNING.camera.defaultMode;
    this.freeLook = resetOrbitFreeLook();
    this.cameraFrame = null;
    this.cameraPose = null;
    this.grappleState = "idle";
    this.pendingTargetId = null;
    this.hookFlightElapsedS = 0;
    this.hookFlightDurationS = 0;
    this.tetherDurationS = 0;
    this.accumulatedHookImpulse = 0;
    this.currentTension = 0;
    this.lastTransition = "ready";
    this.lastRelease = null;
    this.lastCollection = null;
    this.lastImpact = null;
    this.resources = 0;
    this.collectionCount = 0;
    this.score = 0;
    this.flowMultiplier = 1;
    this.lastFlowEventAtS = null;
    this.collectionGoalReachedAtS = null;
    this.runProgression = this.services.run.rollbackStage();
    this.bossStageState = createOrbitStageBossState(
      resolveBossAutoSpawnSeconds(),
    );
    this.blueprintChoicesByTarget.clear();
    this.bossSignalSpawned = false;
    this.durability = createDurabilityState(
      PLAYER_MAX_HULL + this.runModifiers().hullBonus,
      { criticalThreshold: 1 },
    );
    this.impactInvulnerabilityS = 0;
    this.missileWarningSuppressS = 0;
    this.missileState = createOrbitMissileState();
    this.debrisState = createOrbitDebrisState(this.debrisTuning);
    this.tetherDisruptionState =
      createOrbitTetherDisruptionState(
        this.tetherDisruptionTuning,
      );
    this.electronicWarfareState =
      createOrbitElectronicWarfareState(
        this.electronicWarfareTuning,
      );
    this.safetyTelemetry = createOrbitSafetyTelemetryState();
    this.recentThreatHitTimes = [];
    this.recentThreatEvadeTimes = [];
    this.pendingTelemetryReleaseTargetId = null;
    this.pendingNitrogenConsumed = 0;
    this.pendingOrbitRescueTriggered = false;
    this.missileInterceptorCooldownS = 0;
    this.militarySatelliteState =
      createMilitarySatelliteState();
    this.militarySatelliteBadgePulseS = 0;
    this.militaryOrbitDirection = 1;
    this.militaryOrbitTargetRadius =
      MILITARY_ORBIT_MANEUVER.guideRadius;
    this.militaryOrbitDeltaRadians = 0;
    this.militaryAwaitingRepress = false;
    this.militaryOrbitGuide.setEnabled(false);
    this.missileVisual.setEnabled(false);
    this.missileWarningLine.setEnabled(false);
    this.missileWarningMarker.setEnabled(false);
    this.missileLaunchMarker.setEnabled(false);
    this.missileTrailLine.setEnabled(false);
    this.missileDetonation.setEnabled(false);
    this.debrisVisual.setEnabled(false);
    this.debrisWarningLine.setEnabled(false);
    this.debrisWarningMarker.setEnabled(false);
    this.tetherDisruptionPulse.setEnabled(false);
    this.ewZoneVisual.setEnabled(false);
    this.ewZoneLabel.setEnabled(false);
    this.missileTrail = Array.from(
      { length: MISSILE_TRAIL_SAMPLE_COUNT },
      () => toBabylon(this.playerBody().position),
    );
    this.targetRespawnAtS.clear();
    this.targetRespawnCount.clear();
    this.lastBehaviorRespawnLeadDegrees = null;
    this.sceneryActiveCount =
      ORBIT_SPAWN_DENSITY_BUDGET.scenery.activeCount;
    this.sceneryPhaseOffsets.clear();
    this.sceneryRebaseCount = 0;
    this.lastSceneryRebaseAtS = Number.NEGATIVE_INFINITY;
    this.densityAuditAccumulatorS = 0;
    this.behaviorDirectorAccumulatorS =
      ORBIT_SPAWN_DENSITY_BUDGET.auditIntervalSeconds;
    this.driftDirectorElapsedSinceAuditS = 0;
    this.lastNitrogenGuaranteeAtS = Number.NEGATIVE_INFINITY;
    this.nitrogenGuaranteeCount = 0;
    this.recoveryAnchorId = null;
    this.lastRecoveryAnchorRebaseAtS = Number.NEGATIVE_INFINITY;
    this.recoveryAnchorRebaseCount = 0;
    this.driftSoftlockState = createDriftSoftlockState();
    this.driftReachability = {
      targets: [],
      reachableNow: 0,
      approachingWithinPrediction: 0,
      reachableFood: 0,
      reachableAnchor: 0,
      actionableTotal: 0,
    };
    this.driftGuidanceTargetId = null;
    this.driftPendingOffers.clear();
    this.driftRescueTargetIds.clear();
    this.lastDriftRescueAction = null;
    this.driftIndicator.hidden = true;
    this.feedbackPulseRemainingS = 0;
    this.feedbackPulseWorldPosition = null;
    this.feedbackPulse.setEnabled(false);
    this.collectedCargoVisuals.forEach((cargo) =>
      cargo.setEnabled(false),
    );
    ALL_TARGETS.forEach((definition) =>
      this.setTargetActive(
        definition.id,
        this.bodyByIdOrNull(definition.id) !== null,
      ),
    );
    this.previousRadial = { x: 1, y: 0, z: 0 };
    this.lapProgress = createOrbitLapProgress();
    this.dangerExposureS = 0;
    this.dangerState = "safe";
    this.previousOrbitRisk = null;
    this.orbitGuardrailState = createOrbitGuardrailState();
    this.guardrailReleaseGraceTriggered = false;
    this.orbitSafety = this.calculateCurrentOrbitSafety(null);
    this.previousOrbitRisk = this.orbitSafety.risk;
    this.nitrogenState = createNitrogenState(NITROGEN_RECOVERY);
    this.nitrogenKeyboardHeld = false;
    this.nitrogenMobileHeld = false;
    this.nitrogenGamepadHeld = false;
    this.nitrogenMobilePointerId = null;
    this.lastNitrogenEvent = null;
    this.nitrogenPlumeRoot.setEnabled(false);
    this.services.audio.setThruster(false);
    this.trailSampleAccumulatorS = 0;
    this.trajectoryAccumulatorS = Number.POSITIVE_INFINITY;
    const initial = toBabylon(this.playerBody().position);
    this.trail = Array.from({ length: 80 }, () => initial.clone());
    this.trailLine = MeshBuilder.CreateLines(
      "orbit-3d-player-trail",
      { points: this.trail, instance: this.trailLine },
      this.scene,
    );
    this.resetCamera();
    this.lastTransition = "ready";
    this.modalLayer.hidden = true;
    this.tutorial.classList.remove("is-hidden");
    this.syncVisuals(0, true);
    this.updateHud(true);
  }

  private startRun(): void {
    if (this.phase !== "ready") return;
    this.phase = "running";
    this.previousRadial = normalizeVector3(this.playerBody().position);
    this.lastTransition = "run-started";
  }

  private finishRun(
    outcome: "complete" | "failed" | "crashed",
  ): void {
    if (
      this.phase === "complete" ||
      this.phase === "failed" ||
      this.phase === "crashed"
    ) {
      return;
    }
    this.pointerHeld = false;
    this.nitrogenKeyboardHeld = false;
    this.nitrogenMobileHeld = false;
    this.nitrogenGamepadHeld = false;
    this.nitrogenPlumeRoot.setEnabled(false);
    this.clearTouchGestureState();
    this.releaseGrapple(outcome);
    this.services.audio.setThruster(false);
    this.phase = outcome;
    this.paused = false;
    this.modalLayer.hidden = false;
    this.modalTitle.textContent =
      outcome === "complete"
        ? this.bossStageEnabled
          ? "중앙 코어 탈취"
          : "궤도 수집 완료"
        : outcome === "failed"
          ? this.bossStageEnabled
            ? "군사위성 탈취 실패"
            : "수집 목표 미달"
          : this.durability.status === "destroyed"
            ? "MUNCH-01 파괴"
            : "궤도 상실";
    if (outcome === "complete") {
      this.modalCopy.textContent =
        this.bossStageEnabled
          ? `군사위성 부품 5/5와 중앙 코어를 확보했습니다. 조립 Lv.${this.runProgression.assemblyLevel}, ` +
            `청사진 ${Object.values(this.runProgression.upgradeRanks).reduce((sum, rank) => sum + rank, 0)} · ` +
            `폐기물 보너스 ${this.resources}/${this.collectionGoal} · 점수 ${this.score}.`
          : `자원 ${this.resources}/${this.collectionGoal}, 흡수 ${this.collectionCount}회, ` +
            `점수 ${this.score}로 ${this.stageProfile.displayName} 구간을 완료했습니다.`;
    } else if (outcome === "failed") {
      this.modalCopy.textContent =
        this.bossStageEnabled
          ? `시간 안에 중앙 코어를 탈취하지 못했습니다. 부품 ${this.militarySatelliteState.removedParts}/5, 조립 Lv.${this.runProgression.assemblyLevel}.`
          : `자원 ${this.resources}/${this.collectionGoal}. 먹이는 끝까지 당겨 흡수하고 ` +
            "황색 앵커와 미사일은 충돌 전에 피해야 합니다.";
    } else {
      this.modalCopy.textContent =
        this.durability.status === "destroyed"
          ? "금지 앵커 또는 지구 방위 미사일 충돌로 내구도가 소진됐습니다."
          : "갈고리 반동으로 안전 궤도를 벗어났습니다.";
    }
    this.modalPrimary.textContent =
      outcome === "complete" && this.bossStageEnabled
        ? "런 결과 보기"
        : "3D 다시 시작";
    this.lastTransition = outcome;
    this.services.audio.playCue(outcome === "complete" ? "event" : "impact");
  }

  private updateOrbitGuardrail(deltaS: number): void {
    const player = this.playerBody();
    const safety = this.calculateCurrentOrbitSafety(
      this.previousOrbitRisk,
    );
    const result = advanceOrbitGuardrail(
      this.orbitGuardrailState,
      {
        deltaSeconds: deltaS,
        elapsedSeconds: this.simulation.elapsedSeconds,
        position: player.position,
        velocity: player.velocity,
        safety,
        gravityMu: PHYSICS.gravityMu,
        earthCollisionRadius:
          PHYSICS.earthRadius +
          TUNING.objectScales.playerDrone.collisionRadius,
        releaseGraceTriggered:
          this.guardrailReleaseGraceTriggered,
      },
    );
    this.guardrailReleaseGraceTriggered = false;
    this.orbitGuardrailState = result.state;

    if (result.boundaryRedirect !== null) {
      const redirectedPlayer: OrbitBody3D = {
        ...player,
        position: result.boundaryRedirect.position,
        velocity: result.boundaryRedirect.velocity,
      };
      this.simulation = {
        ...this.simulation,
        bodies: this.simulation.bodies.map((body) =>
          body.id === PLAYER_ID ? redirectedPlayer : body,
        ),
      };
      this.dangerExposureS = 0;
      this.previousOrbitRisk = null;
      this.orbitSafety = this.calculateCurrentOrbitSafety(null);
      this.lastTransition =
        `orbit-boundary-glide:${result.boundaryRedirect.side}`;
      return;
    }

    if (result.rescue !== null) {
      this.pointerHeld = false;
      this.releaseGrapple("orbit-rescue");
      this.guardrailReleaseGraceTriggered = false;
      const rescuedPlayer: OrbitBody3D = {
        ...player,
        position: result.rescue.position,
        velocity: result.rescue.velocity,
      };
      this.simulation = {
        ...this.simulation,
        bodies: this.simulation.bodies.map((body) =>
          body.id === PLAYER_ID ? rescuedPlayer : body,
        ),
      };
      this.pendingOrbitRescueTriggered = true;
      this.dangerExposureS = 0;
      this.previousOrbitRisk = null;
      this.impactInvulnerabilityS = Math.max(
        this.impactInvulnerabilityS,
        ORBIT_RESCUE_PROTECTION_SECONDS,
      );
      this.missileWarningSuppressS =
        MISSILE_WARNING_SUPPRESS_SECONDS;
      this.orbitSafety = this.calculateCurrentOrbitSafety(null);
      this.lastTransition =
        `orbit-rescue:${result.rescue.targetRadius.toFixed(0)}`;
      this.startFeedbackPulse(
        "#63e8ff",
        result.rescue.position,
      );
      this.services.audio.playCue("comms");
      this.services.toast(
        "자동 궤도 복귀 · 비용 없음",
        2200,
      );
      return;
    }

    if (
      result.correctedVelocity.x !== player.velocity.x ||
      result.correctedVelocity.y !== player.velocity.y ||
      result.correctedVelocity.z !== player.velocity.z
    ) {
      const correctedPlayer: OrbitBody3D = {
        ...player,
        velocity: result.correctedVelocity,
      };
      this.simulation = {
        ...this.simulation,
        bodies: this.simulation.bodies.map((body) =>
          body.id === PLAYER_ID ? correctedPlayer : body,
        ),
      };
    }
  }

  private updateDangerState(deltaS: number): void {
    this.orbitSafety = this.calculateCurrentOrbitSafety(
      this.previousOrbitRisk,
    );
    this.previousOrbitRisk = this.orbitSafety.risk;

    this.dangerState =
      this.orbitSafety.forecast === "inner-risk"
        ? "inner-warning"
        : this.orbitSafety.forecast === "outer-risk"
          ? "outer-warning"
          : this.orbitSafety.forecast === "unbound"
            ? "unbound"
            : "safe";
    const exposure = advanceDangerExposure({
      currentExposureSeconds: this.dangerExposureS,
      deltaSeconds: deltaS,
      elapsedBeforeStepSeconds: Math.max(
        0,
        this.simulation.elapsedSeconds - deltaS,
      ),
      actualZone: this.orbitSafety.actualZone,
      recoveryPhase: this.orbitSafety.recoveryPhase,
      radius: this.orbitSafety.radius,
      activityRadius: TUNING.orbit.activityRadius,
      tuning: NITROGEN_RECOVERY,
    });
    this.dangerExposureS = exposure.exposureSeconds;
  }

  private updateDriftPendingOffers(): void {
    if (this.driftPendingOffers.size === 0) return;
    const now = this.simulation.elapsedSeconds;
    const activated: string[] = [];
    for (const [targetId, offer] of this.driftPendingOffers) {
      if (now + 1e-6 < offer.activateAtSeconds) continue;
      if (this.bodyByIdOrNull(targetId) === null) {
        this.driftPendingOffers.delete(targetId);
        this.driftRescueTargetIds.delete(targetId);
        continue;
      }
      this.driftPendingOffers.delete(targetId);
      this.setTargetActive(targetId, true);
      activated.push(targetId);
    }
    if (activated.length === 0) return;

    this.driftSoftlockState = markDriftRescueActivated(
      this.driftSoftlockState,
      now,
      activated.length,
    );
    this.driftGuidanceTargetId =
      activated[0] ?? this.driftGuidanceTargetId;
    this.lastDriftRescueAction =
      `offer-activated:${activated.join(",")}`;
    this.lastTransition = `drift-rescue-activated:${activated.join(",")}`;
    this.services.audio.playCue("comms");
    this.services.toast(
      `구조 신호 포착 · 갈고리 선택지 ${activated.length}개`,
      1800,
    );
  }

  private updateRecoveryDirectors(deltaS: number): void {
    const boundedDeltaSeconds = Math.max(0, deltaS);
    this.behaviorDirectorAccumulatorS += boundedDeltaSeconds;
    this.driftDirectorElapsedSinceAuditS += boundedDeltaSeconds;
    if (
      this.behaviorDirectorAccumulatorS <
      ORBIT_SPAWN_DENSITY_BUDGET.auditIntervalSeconds
    ) {
      return;
    }
    const auditDeltaSeconds =
      this.driftDirectorElapsedSinceAuditS;
    this.behaviorDirectorAccumulatorS = 0;
    this.driftDirectorElapsedSinceAuditS = 0;
    this.cleanupDriftRescueTargets();
    this.updateDriftReachability();

    const recoveryAnchorRebased =
      this.updateRecoveryAnchorDirector();
    const nitrogenRebased =
      recoveryAnchorRebased
        ? false
        : this.updateNitrogenPickupGuarantee();
    this.updateDriftSoftlockDirector(
      auditDeltaSeconds,
      recoveryAnchorRebased || nitrogenRebased,
    );
  }

  private updateNitrogenPickupGuarantee(): boolean {
    const player = this.playerBody();
    const activeNitrogenBodies = this.directorTargets().flatMap((definition) => {
      if (definition.visualKind !== "nitrogen") return [];
      const body = this.bodyByIdOrNull(definition.id);
      return body === null ||
        this.driftPendingOffers.has(definition.id)
        ? []
        : [{ definition, body }];
    });
    const inHookRange = activeNitrogenBodies.filter(
      ({ body }) =>
        magnitudeVector3(
          subtractVector3(body.position, player.position),
        ) <= HOOK_RANGE,
    ).length;
    if (
      this.orbitSafety.actualZone !== "nominal" ||
      !shouldGuaranteeNitrogenPickup({
        fuel: this.nitrogenState.fuel,
        lowFuelThreshold: NITROGEN_RECOVERY.lowFuelThreshold,
        playerRadius: magnitudeVector3(player.position),
        activityRadiusMin: TUNING.orbit.activityRadius.min,
        activityRadiusMax: TUNING.orbit.activityRadius.max,
        dangerExposureSeconds: this.dangerExposureS,
        activeNitrogenInHookRange: inHookRange,
      }) ||
      this.simulation.elapsedSeconds - this.lastNitrogenGuaranteeAtS <
        NITROGEN_GUARANTEE_COOLDOWN_SECONDS
    ) {
      return false;
    }

    const protectedTargetIds = new Set(
      [
        this.simulation.hook?.bodyBId,
        this.pendingTargetId,
        this.selectedTarget,
      ].filter((id): id is string => typeof id === "string"),
    );
    const candidate = activeNitrogenBodies.find(
      ({ definition, body }) => {
        if (protectedTargetIds.has(definition.id)) return false;
        const projection = this.projectToScreen(body.position);
        return !projection.visible || projection.occluded;
      },
    );
    if (candidate === undefined) return false;

    this.rebaseBehaviorTarget(
      candidate.definition,
      magnitudeVector3(player.position),
      NITROGEN_GUARANTEE_AHEAD_RADIANS,
    );
    this.lastNitrogenGuaranteeAtS = this.simulation.elapsedSeconds;
    this.nitrogenGuaranteeCount += 1;
    this.lastTransition =
      `nitrogen-guaranteed:${candidate.definition.id}`;
    return true;
  }

  private updateRecoveryAnchorDirector(): boolean {
    if (this.orbitSafety.forecast !== "inner-risk") {
      this.recoveryAnchorId = null;
      return false;
    }

    const player = this.playerBody();
    const available = this.directorTargets().flatMap((definition) => {
      if (definition.interaction !== "anchor") return [];
      const body = this.bodyByIdOrNull(definition.id);
      if (
        body === null ||
        this.driftPendingOffers.has(definition.id)
      ) {
        return [];
      }
      const projection = this.projectToScreen(body.position);
      return [
        {
          definition,
          body,
          distance: magnitudeVector3(
            subtractVector3(body.position, player.position),
          ),
          outwardScore: orbitRecoveryAnchorOutwardScore(
            player.position,
            body.position,
          ),
          apparentRadiusPixels: this.targetApparentRadiusPixels(
            definition,
            body.position,
          ),
          visible: projection.visible && !projection.occluded,
        },
      ];
    });
    const existing = available
      .filter(
        (candidate) =>
          candidate.visible &&
          candidate.distance <= HOOK_RANGE &&
          candidate.outwardScore >=
            RECOVERY_ANCHOR_MIN_OUTWARD_SCORE,
      )
      .sort(
        (left, right) =>
          right.outwardScore - left.outwardScore ||
          left.distance - right.distance,
      )[0];
    if (existing !== undefined) {
      this.recoveryAnchorId = existing.definition.id;
      return false;
    }

    this.recoveryAnchorId = null;
    if (
      this.orbitSafety.actualZone !== "nominal" ||
      this.simulation.elapsedSeconds -
        this.lastRecoveryAnchorRebaseAtS <
        RECOVERY_ANCHOR_REBASE_COOLDOWN_SECONDS
    ) {
      return false;
    }
    const protectedTargetIds = new Set(
      [
        this.simulation.hook?.bodyBId,
        this.pendingTargetId,
        this.selectedTarget,
      ].filter((id): id is string => typeof id === "string"),
    );
    const candidate = available
      .filter(
        ({ definition }) =>
          !protectedTargetIds.has(definition.id),
      )
      .sort(
        (left, right) =>
          Number(left.visible) - Number(right.visible) ||
          left.apparentRadiusPixels - right.apparentRadiusPixels ||
          right.distance - left.distance,
      )[0];
    if (candidate === undefined) return false;

    this.rebaseBehaviorTarget(
      candidate.definition,
      magnitudeVector3(player.position) + HOOK_RANGE * 0.66,
      RECOVERY_ANCHOR_AHEAD_RADIANS,
    );
    this.recoveryAnchorId = candidate.definition.id;
    this.lastRecoveryAnchorRebaseAtS =
      this.simulation.elapsedSeconds;
    this.recoveryAnchorRebaseCount += 1;
    this.lastTransition =
      `recovery-anchor-guided:${candidate.definition.id}`;
    return true;
  }

  private updateDriftReachability(): void {
    const communicatedTargetIds = new Set<string>();
    for (const definition of this.directorTargets()) {
      const body = this.bodyByIdOrNull(definition.id);
      if (
        body === null ||
        this.driftPendingOffers.has(definition.id)
      ) {
        continue;
      }
      const projection = this.projectToScreen(body.position);
      if (
        (projection.visible && !projection.occluded) ||
        this.visibleTargetMarkerIds.has(definition.id) ||
        this.driftGuidanceTargetId === definition.id ||
        this.driftRescueTargetIds.has(definition.id)
      ) {
        communicatedTargetIds.add(definition.id);
      }
    }
    this.driftReachability = evaluateDriftReachability(
      this.simulation,
      PLAYER_ID,
      this.directorTargets().map((definition) => ({
        id: definition.id,
        role: targetReadabilityRole(definition),
        active:
          this.bodyByIdOrNull(definition.id) !== null &&
          !this.driftPendingOffers.has(definition.id),
        communicated: communicatedTargetIds.has(definition.id),
      })),
      PHYSICS.earthRadius + 2,
      DRIFT_SOFTLOCK,
      PHYSICS,
    );

    if (
      this.driftGuidanceTargetId !== null &&
      this.bodyByIdOrNull(this.driftGuidanceTargetId) === null
    ) {
      this.driftGuidanceTargetId = null;
    }
  }

  private updateDriftSoftlockDirector(
    deltaSeconds: number,
    higherPriorityRebase: boolean,
  ): void {
    const eligible =
      !higherPriorityRebase &&
      this.driftPendingOffers.size === 0 &&
      this.orbitSafety.actualZone === "nominal" &&
      this.impactInvulnerabilityS <= 0;
    const result = advanceDriftSoftlock(this.driftSoftlockState, {
      deltaSeconds,
      elapsedSeconds: this.simulation.elapsedSeconds,
      eligible,
      grappleActive: this.grappleState !== "idle",
      reachability: this.driftReachability,
      tuning: DRIFT_SOFTLOCK,
    });
    this.driftSoftlockState = result.state;

    if (result.action === "start-scan") {
      const candidate = this.driftReachability.targets
        .filter(
          (target) =>
            target.kind !== "unreachable" &&
            !target.actionable,
        )
        .sort(
          (left, right) =>
            Number(left.kind !== "reachable-now") -
              Number(right.kind !== "reachable-now") ||
            (left.predictedClosestTimeSeconds ??
              Number.POSITIVE_INFINITY) -
              (right.predictedClosestTimeSeconds ??
                Number.POSITIVE_INFINITY) ||
            left.predictedClosestDistance -
              right.predictedClosestDistance,
        )[0];
      this.driftGuidanceTargetId = candidate?.targetId ?? null;
      this.lastDriftRescueAction =
        candidate === undefined
          ? "scan-no-candidate"
          : `scan-guided:${candidate.targetId}`;
      this.lastTransition = "drift-softlock-scanning";
      this.services.audio.playCue("comms");
      return;
    }

    if (
      result.action === "schedule-rebase" ||
      result.action === "schedule-hard-rescue"
    ) {
      const scheduled = this.scheduleDriftRescueOffers(true);
      this.lastDriftRescueAction =
        `${result.action}:${scheduled}`;
      if (scheduled > 0) {
        this.lastTransition =
          `drift-rescue-scheduled:${scheduled}`;
        this.services.audio.playCue("comms");
      }
    }
  }

  private scheduleDriftRescueOffers(
    allowReserve: boolean,
  ): number {
    const player = this.playerBody();
    const protectedTargetIds = new Set(
      [
        this.simulation.hook?.bodyBId,
        this.pendingTargetId,
        this.selectedTarget,
        this.recoveryAnchorId,
        ...this.driftPendingOffers.keys(),
        ...this.driftRescueTargetIds,
      ].filter((id): id is string => typeof id === "string"),
    );
    const candidates = this.directorTargets().map((definition) => {
      const body = this.bodyByIdOrNull(definition.id);
      const projection =
        body === null
          ? null
          : this.projectToScreen(body.position);
      return {
        id: definition.id,
        role: targetReadabilityRole(definition),
        active: body !== null,
        reserve: definition.reserve,
        visible: projection?.visible ?? false,
        occluded: projection?.occluded ?? false,
        protected: protectedTargetIds.has(definition.id),
        distance:
          body === null
            ? Number.POSITIVE_INFINITY
            : magnitudeVector3(
                subtractVector3(
                  body.position,
                  player.position,
                ),
              ),
      };
    });
    const selected = selectDriftRescueCandidates(
      candidates,
      allowReserve,
      DRIFT_SOFTLOCK.minimumReachableTargets,
    );
    if (selected.length === 0) return 0;

    const baseActivateAtSeconds =
      this.simulation.elapsedSeconds +
      DRIFT_SOFTLOCK.telegraphSeconds;
    selected.forEach((candidate, laneIndex) => {
      const definition = TARGET_BY_ID.get(candidate.id);
      if (definition === undefined) return;
      const placement = driftRescuePlacement(
        player,
        targetReadabilityRole(definition),
        PHYSICS,
        laneIndex,
      );
      const rebased: OrbitBody3D = {
        ...placement,
        id: definition.id,
        mass: definition.mass,
      };
      const existing = this.bodyByIdOrNull(definition.id);
      this.simulation = {
        ...this.simulation,
        bodies:
          existing === null
            ? [...this.simulation.bodies, rebased]
            : this.simulation.bodies.map((body) =>
                body.id === definition.id ? rebased : body,
              ),
      };
      this.targetRespawnAtS.delete(definition.id);
      this.driftPendingOffers.set(definition.id, {
        targetId: definition.id,
        activateAtSeconds:
          baseActivateAtSeconds +
          (candidate.role === "anchor"
            ? DRIFT_ANCHOR_ACTIVATION_STAGGER_SECONDS
            : 0),
        source: definition.reserve ? "reserve" : "rebase",
      });
      this.driftRescueTargetIds.add(definition.id);
      this.setTargetActive(definition.id, false);
    });
    this.driftGuidanceTargetId =
      selected[0]?.id ?? this.driftGuidanceTargetId;
    return selected.length;
  }

  private cleanupDriftRescueTargets(): void {
    const lastRescueAt =
      this.driftSoftlockState.lastRescueAtSeconds;
    if (
      lastRescueAt === null ||
      this.simulation.elapsedSeconds - lastRescueAt <
        DRIFT_SOFTLOCK.cooldownSeconds
    ) {
      return;
    }
    const protectedTargetIds = new Set(
      [
        this.simulation.hook?.bodyBId,
        this.pendingTargetId,
        this.selectedTarget,
      ].filter((id): id is string => typeof id === "string"),
    );
    const player = this.playerBody();
    for (const targetId of [...this.driftRescueTargetIds]) {
      if (
        protectedTargetIds.has(targetId) ||
        this.driftPendingOffers.has(targetId)
      ) {
        continue;
      }
      const definition = TARGET_BY_ID.get(targetId);
      const body = this.bodyByIdOrNull(targetId);
      if (definition === undefined || body === null) {
        this.driftRescueTargetIds.delete(targetId);
        continue;
      }
      const projection = this.projectToScreen(body.position);
      const distance = magnitudeVector3(
        subtractVector3(body.position, player.position),
      );
      if (
        distance <= HOOK_RANGE + 12 ||
        (projection.visible && !projection.occluded)
      ) {
        continue;
      }
      if (definition.reserve) {
        this.simulation = {
          ...this.simulation,
          bodies: this.simulation.bodies.filter(
            (candidate) => candidate.id !== targetId,
          ),
        };
        this.setTargetActive(targetId, false);
      }
      this.driftRescueTargetIds.delete(targetId);
      if (this.driftGuidanceTargetId === targetId) {
        this.driftGuidanceTargetId = null;
      }
    }
  }

  private rebaseBehaviorTarget(
    definition: TargetDefinition,
    radius: number,
    aheadRadians: number,
  ): void {
    const player = this.playerBody();
    const rebased = createCircularOrbitBody(
      {
        id: definition.id,
        mass: definition.mass,
        radius,
        angleRadians: aheadRadians,
        orbitNormal: this.orbitalNormal(player),
        radialDirection: player.position,
      },
      PHYSICS,
    );
    this.simulation = {
      ...this.simulation,
      bodies: this.simulation.bodies.map((body) =>
        body.id === definition.id ? rebased : body,
      ),
    };
  }

  private recoveryAnchorState(): Record<string, unknown> | null {
    if (this.recoveryAnchorId === null) return null;
    const body = this.bodyByIdOrNull(this.recoveryAnchorId);
    if (body === null) return null;
    const player = this.playerBody();
    return {
      id: this.recoveryAnchorId,
      distance: round(
        magnitudeVector3(
          subtractVector3(body.position, player.position),
        ),
        3,
      ),
      outwardScore: round(
        orbitRecoveryAnchorOutwardScore(
          player.position,
          body.position,
        ),
        3,
      ),
      screen: this.projectionState(
        this.projectToScreen(body.position),
      ),
    };
  }

  private updateMoonScenery(): void {
    this.moonSceneryState = computeMoonSceneryState(
      this.visualElapsedS,
    );
    this.moon.position.copyFrom(
      toBabylon(this.moonSceneryState.position),
    );
    const rotation = Quaternion.RotationAxis(
      this.moonSpinAxis,
      this.moonSceneryState.rotationAngleRadians,
    );
    this.moon.rotationQuaternion?.copyFrom(rotation);
  }

  private updateTargetRespawns(): void {
    const now = this.simulation.elapsedSeconds;
    for (const definition of TARGETS) {
      const respawnAtS = this.targetRespawnAtS.get(definition.id);
      if (respawnAtS === undefined || now + 1e-6 < respawnAtS) {
        continue;
      }
      if (this.bodyByIdOrNull(definition.id) !== null) {
        this.targetRespawnAtS.delete(definition.id);
        continue;
      }

      const player = this.playerBody();
      const aheadMagnitude = orbitBehaviorRespawnLeadRadians({
        baseAheadRadians: definition.respawnAheadRadians,
        playerPosition: player.position,
        playerVelocity: player.velocity,
      });
      const playerRadial = normalizeVector3(player.position);
      const targetOrbitTangent = normalizeVector3(
        crossVector3(definition.orbitNormal, playerRadial),
      );
      const directionSign =
        dotVector3(player.velocity, targetOrbitTangent) < 0 ? -1 : 1;
      const aheadRadians = aheadMagnitude * directionSign;
      const respawned = createCircularOrbitBody(
        {
          id: definition.id,
          mass: definition.mass,
          radius: definition.orbitRadius,
          angleRadians: aheadRadians,
          orbitNormal: definition.orbitNormal,
          radialDirection: player.position,
          direction:
            directionSign < 0 ? "clockwise" : "counterclockwise",
        },
        PHYSICS,
      );
      this.simulation = {
        ...this.simulation,
        bodies: [...this.simulation.bodies, respawned],
      };
      this.targetRespawnAtS.delete(definition.id);
      this.targetRespawnCount.set(
        definition.id,
        (this.targetRespawnCount.get(definition.id) ?? 0) + 1,
      );
      this.lastBehaviorRespawnLeadDegrees =
        aheadMagnitude / DEGREES_TO_RADIANS;
      this.setTargetActive(definition.id, true);
      this.lastTransition =
        `target-respawned-ahead:${definition.id}:${round(
          this.lastBehaviorRespawnLeadDegrees,
          1,
        )}deg`;
    }
  }

  private resolveTargetContacts(): void {
    for (const definition of ALL_TARGETS) {
      if (this.driftPendingOffers.has(definition.id)) continue;
      const target = this.bodyByIdOrNull(definition.id);
      if (target === null) continue;
      if (
        definition.id === MILITARY_SATELLITE_ID &&
        this.militarySatelliteState.captured
      ) {
        continue;
      }
      const player = this.playerBody();
      const dimensions = targetDimensions(definition);

      if (definition.interaction !== "anchor") {
        const hook = this.simulation.hook;
        const intakeArmed =
          this.grappleState === "latched" &&
          this.pointerHeld &&
          hook?.bodyBId === definition.id &&
          hook.length <= hook.minLength + 0.08;
        const contact = detectBodyContact(
          player,
          TUNING.objectScales.playerDrone.visualDiameter / 2,
          target,
          dimensions.visualDiameter / 2,
          FOOD_INTAKE_TOLERANCE,
        );
        if (
          shouldCollectOrbitContact(
            contact,
            definition.interaction === "food"
              ? "pass-through"
              : "grapple-only",
            intakeArmed,
          )
        ) {
          if (definition.interaction === "food") {
            this.absorbTarget(
              definition,
              intakeArmed ? "grapple-intake" : "contact-pass",
            );
          } else {
            this.collectSpecialTarget(definition);
          }
          return;
        }
        continue;
      }

      // The stage boss is a dismantle target rather than a generic impact
      // anchor. Its missiles and tension loop provide the danger; treating
      // the large virtual hull as a collision sphere made later re-hooks
      // deal unavoidable damage while the bodies were still close.
      if (definition.id === MILITARY_SATELLITE_ID) continue;

      const approach = computeCollisionApproach(
        player,
        TUNING.objectScales.playerDrone.collisionRadius,
        target,
        dimensions.collisionRadius,
        CONTACT_TOLERANCE,
      );
      const hook = this.simulation.hook;
      const fullyReeledAnchor =
        this.grappleState === "latched" &&
        this.pointerHeld &&
        hook?.bodyBId === definition.id &&
        hook.length <= hook.minLength + 0.08;
      const reelCollision = detectBodyContact(
        player,
        TUNING.objectScales.playerDrone.visualDiameter / 2,
        target,
        dimensions.visualDiameter / 2,
        ANCHOR_REEL_COLLISION_TOLERANCE,
      );
      if (
        (approach.isContact ||
          (fullyReeledAnchor && reelCollision.isContact)) &&
        this.impactInvulnerabilityS <= 0 &&
        (approach.approachSpeed > 0.05 ||
          fullyReeledAnchor)
      ) {
        this.applyAnchorImpact(definition, approach.approachSpeed);
        return;
      }
    }
  }

  private absorbTarget(
    definition: TargetDefinition,
    collectionMethod: CollectionSnapshot["method"],
  ): void {
    const target = this.bodyByIdOrNull(definition.id);
    if (target === null || definition.interaction !== "food") return;
    const playerBefore = this.playerBody();
    const now = this.simulation.elapsedSeconds;
    const nitrogenFuelBefore = this.nitrogenState.fuel;
    const hookTargetsItem =
      this.simulation.hook?.bodyBId === definition.id ||
      this.pendingTargetId === definition.id;
    const modifiers = this.runModifiers();
    const nitrogenYield =
      definition.nitrogenYield > 0
        ? definition.nitrogenYield + modifiers.nitrogenPickupBonus
        : 0;

    if (hookTargetsItem) {
      this.pointerHeld = false;
      this.releaseGrapple("absorbed");
    }
    this.simulation = collectOrbitBody(
      this.simulation,
      PLAYER_ID,
      definition.id,
      {
        velocityMode: "damped-relative-impact",
        impactRelativeVelocityRetention:
          TUNING.hook.foodImpactRelativeVelocityRetention,
      },
    );
    const playerAfter = this.playerBody();
    const isDriftRescueTarget =
      this.driftRescueTargetIds.has(definition.id);
    if (isDriftRescueTarget) {
      this.flowMultiplier = 1;
      this.lastFlowEventAtS = null;
    } else {
      const continuedFlow =
        this.lastFlowEventAtS !== null &&
        now - this.lastFlowEventAtS <=
          this.effectiveFlowWindowSeconds();
      this.flowMultiplier = continuedFlow
        ? Math.min(FLOW_MAX, this.flowMultiplier + FLOW_STEP)
        : 1;
      this.lastFlowEventAtS = now;
    }
    this.resources += definition.resourceYield;
    if (nitrogenYield > 0) {
      this.nitrogenState = refillNitrogen(
        this.nitrogenState,
        nitrogenYield,
      );
      this.lastNitrogenEvent = {
        atS: now,
        type: "pickup",
        fuel: this.nitrogenState.fuel,
        stopReason: null,
        targetId: definition.id,
      };
    }
    const assembly = advanceOrbitAssembly(this.runProgression, {
      progress: Math.max(1, definition.resourceYield),
      affinity: this.materialAffinityFor(definition),
      optionalResourceBonus: definition.resourceYield,
    });
    this.runProgression = assembly.state;
    this.services.run.replaceState(this.runProgression);
    this.collectionCount += 1;
    if (
      this.resources >= this.collectionGoal &&
      this.collectionGoalReachedAtS === null
    ) {
      this.collectionGoalReachedAtS = now;
    }
    this.score += Math.round(
      definition.resourceYield *
        100 *
        this.flowMultiplier *
        modifiers.scoreMultiplier,
    );
    this.lastCollection = {
      atS: now,
      targetId: definition.id,
      method: collectionMethod,
      resourceYield: definition.resourceYield,
      nitrogenYield,
      nitrogenFuelBefore,
      nitrogenFuelAfter: this.nitrogenState.fuel,
      playerMassBefore: playerBefore.mass,
      playerMassAfter: playerAfter.mass,
      playerVelocityBefore: { ...playerBefore.velocity },
      playerVelocityAfter: { ...playerAfter.velocity },
    };
    this.lastTransition = `absorbed:${definition.id}`;
    if (!definition.reserve) {
      this.targetRespawnAtS.set(
        definition.id,
        now + definition.respawnDelaySeconds,
      );
    }
    this.setTargetActive(definition.id, false);
    this.driftRescueTargetIds.delete(definition.id);
    if (this.driftGuidanceTargetId === definition.id) {
      this.driftGuidanceTargetId = null;
    }
    if (this.selectedTarget === definition.id) {
      this.selectedTarget = null;
    }
    if (this.pendingTargetId === definition.id) {
      this.pendingTargetId = null;
    }
    this.collectedCargoVisuals.forEach((cargo, index) => {
      cargo.setEnabled(index < Math.min(6, this.collectionCount));
    });
    this.startFeedbackPulse(
      nitrogenYield > 0 ? "#63e8ff" : "#5dffca",
    );
    this.services.audio.playCue("collect");
    this.services.toast(
      `${definition.label} 흡수 · 자원 +${definition.resourceYield}${
        nitrogenYield > 0
          ? ` · N₂ +${Math.min(
              nitrogenYield,
              this.nitrogenState.fuel - nitrogenFuelBefore,
            ).toFixed(0)}`
          : ""
      } · 질량 ${playerAfter.mass.toFixed(2)}×`,
      2200,
    );

    if (assembly.levelsGained > 0) {
      this.services.announce(
        `조립 Lv.${this.runProgression.assemblyLevel} · 청사진 선택 신호 포착`,
        { durationMs: 3000, cue: "event" },
      );
      this.spawnPendingBlueprintChoice();
    }

    if (
      !this.bossStageEnabled &&
      this.resources >= this.collectionGoal &&
      now >= this.extractionUnlockSeconds
    ) {
      this.finishRun("complete");
    } else if (
      !this.bossStageEnabled &&
      this.resources >= this.collectionGoal
    ) {
      this.services.toast(
        `자원 목표 확보 · ${Math.max(0, this.extractionUnlockSeconds - now).toFixed(1)}초까지 생존`,
        2600,
      );
    } else if (
      this.bossStageEnabled &&
      this.resources >= this.collectionGoal &&
      this.collectionGoalReachedAtS === now
    ) {
      this.services.toast(
        "폐기물 20 보너스 확보 · 클리어 조건은 군사위성 코어 5/5",
        3000,
      );
    }
  }

  private applyAnchorImpact(
    definition: TargetDefinition,
    approachSpeed: number,
  ): void {
    const target = this.bodyByIdOrNull(definition.id);
    if (target === null) return;
    this.pointerHeld = false;
    this.releaseGrapple("anchor-impact");
    const player = this.playerBody();
    const separation = subtractVector3(player.position, target.position);
    const away =
      magnitudeVector3(separation) > 1e-6
        ? normalizeVector3(separation)
        : normalizeVector3(player.position);
    const kickSpeed = 2.8 + Math.min(2.2, approachSpeed * 0.35);
    const kickedPlayer: OrbitBody3D = {
      ...player,
      position: addVector3(
        player.position,
        scaleVector3(away, CONTACT_TOLERANCE + 0.08),
      ),
      velocity: addVector3(
        player.velocity,
        scaleVector3(away, kickSpeed),
      ),
    };
    this.simulation = {
      ...this.simulation,
      bodies: this.simulation.bodies.map((body) =>
        body.id === PLAYER_ID ? kickedPlayer : body,
      ),
    };

    const damage = applyDurabilityDamage(this.durability, 1);
    this.durability = damage.next;
    this.impactInvulnerabilityS = IMPACT_INVULNERABILITY_SECONDS;
    this.missileWarningSuppressS = MISSILE_WARNING_SUPPRESS_SECONDS;
    this.flowMultiplier = 1;
    this.lastFlowEventAtS = null;
    this.score = Math.max(0, this.score - 50);
    this.lastImpact = {
      atS: this.simulation.elapsedSeconds,
      source: "anchor",
      sourceId: definition.id,
      approachSpeed,
      hullAfter: this.durability.current,
    };
    this.lastTransition = `anchor-impact:${definition.id}`;
    this.startFeedbackPulse("#ff645e");
    this.services.audio.playCue("impact");
    this.services.toast(
      `${definition.label} 충돌 · HULL ${this.durability.current}/${this.durability.maximum}`,
      2600,
    );
    if (damage.becameDestroyed) {
      this.finishRun("crashed");
    }
  }

  private updateEarthDefense(
    deltaS: number,
    playerStart: OrbitBody3D,
    playerEnd: OrbitBody3D,
  ): void {
    const missileTuning = this.militarySatelliteMissileTuning();
    const director = this.threatDirector();
    const result = advanceOrbitMissileState(this.missileState, {
      deltaSeconds: deltaS,
      playerStart: {
        position: playerStart.position,
        velocity: playerStart.velocity,
        collisionRadius:
          TUNING.objectScales.playerDrone.collisionRadius,
      },
      playerEnd: {
        position: playerEnd.position,
        velocity: playerEnd.velocity,
        collisionRadius:
          TUNING.objectScales.playerDrone.collisionRadius,
      },
      suppressNewWarnings:
        this.militarySatelliteState.captured ||
        (this.bossStageEnabled &&
          this.bossStageState.phase !== "active") ||
        !director.allowedStarts.missile,
    }, missileTuning);
    this.missileState = result.state;
    result.events.forEach((event) =>
      this.handleEarthDefenseEvent(event),
    );
    this.tryInterceptEarthDefenseMissile();
  }

  private updateThreatHistory(): void {
    const cutoff = this.simulation.elapsedSeconds - 20;
    this.recentThreatHitTimes =
      this.recentThreatHitTimes.filter((at) => at >= cutoff);
    this.recentThreatEvadeTimes =
      this.recentThreatEvadeTimes.filter((at) => at >= cutoff);
  }

  private updateTetherDisruption(deltaS: number): void {
    const targetId =
      this.grappleState === "latched"
        ? (this.simulation.hook?.bodyBId ?? null)
        : null;
    const director = this.threatDirector();
    const partBreakImminent =
      targetId === MILITARY_SATELLITE_ID &&
      militarySatelliteTearProgress(
        this.militarySatelliteState,
        DEFAULT_MILITARY_SATELLITE_TUNING,
      ) >= 0.72;
    const result = advanceOrbitTetherDisruption(
      this.tetherDisruptionState,
      {
        deltaSeconds: deltaS,
        grappleTargetId: targetId,
        suppressNewWarnings:
          this.militarySatelliteState.captured ||
          !director.allowedStarts["tether-pulse"],
        cancelActiveWarning: partBreakImminent,
      },
      {
        ...this.tetherDisruptionTuning,
        intervalSeconds:
          this.tetherDisruptionTuning.intervalSeconds *
          director.intervalMultiplier,
      },
    );
    this.tetherDisruptionState = result.state;
    result.events.forEach((event) =>
      this.handleTetherDisruptionEvent(event),
    );
  }

  private handleTetherDisruptionEvent(
    event: OrbitTetherDisruptionEvent,
  ): void {
    if (event.type === "warning-started") {
      this.lastTransition = `tether-pulse-warning:${event.targetId}`;
      this.services.audio.playCue("alert");
      this.services.toast(
        "⚠ 갈고리 역전류 · 붉은 펄스가 닿기 전에 갈고리를 해제하세요",
        2200,
      );
      return;
    }
    if (event.type === "avoided") {
      this.flowMultiplier = Math.min(
        FLOW_MAX,
        this.flowMultiplier + FLOW_STEP,
      );
      this.lastFlowEventAtS = event.atSeconds;
      this.recentThreatEvadeTimes.push(event.atSeconds);
      this.score += 100;
      this.lastTransition = `tether-pulse-avoided:${event.targetId}`;
      this.services.audio.playCue("event");
      return;
    }
    this.pointerHeld = false;
    this.releaseGrapple("tether-disruption");
    this.flowMultiplier = 1;
    this.lastFlowEventAtS = null;
    this.score = Math.max(0, this.score - 75);
    this.lastTransition = `tether-pulse-cut:${event.targetId}`;
    this.startFeedbackPulse("#ff365d");
    this.services.audio.playCue("impact");
    this.services.toast(
      "갈고리 절단 · FLOW 초기화 · SCORE -75",
      2400,
    );
  }

  private updateElectronicWarfare(deltaS: number): void {
    const player = this.playerBody();
    const director = this.threatDirector();
    const result = advanceOrbitElectronicWarfare(
      this.electronicWarfareState,
      {
        deltaSeconds: deltaS,
        playerPosition: player.position,
        playerVelocity: player.velocity,
        suppressNewWarnings:
          this.militarySatelliteState.captured ||
          !director.allowedStarts["electronic-warfare"],
      },
      {
        ...this.electronicWarfareTuning,
        intervalSeconds:
          this.electronicWarfareTuning.intervalSeconds *
          director.intervalMultiplier,
      },
    );
    this.electronicWarfareState = result.state;
    result.events.forEach((event) =>
      this.handleElectronicWarfareEvent(event),
    );
  }

  private handleElectronicWarfareEvent(
    event: OrbitElectronicWarfareEvent,
  ): void {
    if (event.type === "warning-started") {
      this.lastTransition = `ew-warning:${event.zoneId}`;
      this.services.audio.playCue("alert");
      this.services.toast(
        "⚠ 전자전 구역 전개 · 보라색 영역에서 N₂ 충전과 원거리 표식이 차단됩니다",
        2600,
      );
      return;
    }
    if (event.type === "activated") {
      this.lastTransition = `ew-active:${event.zoneId}`;
      return;
    }
    if (event.type === "entered") {
      this.lastTransition = `ew-entered:${event.zoneId}`;
      this.services.audio.playCue("alert");
      return;
    }
    if (event.type === "exited") {
      this.lastTransition = `ew-exited:${event.zoneId}`;
      return;
    }
    this.lastTransition = `ew-ended:${event.zoneId}`;
  }

  private updateSafetyTelemetry(): void {
    const player = this.playerBody();
    const radius = magnitudeVector3(player.position);
    const metrics = calculateOrbitMetrics3D(
      player.position,
      player.velocity,
      PHYSICS.gravityMu,
    );
    this.safetyTelemetry = advanceOrbitSafetyTelemetry(
      this.safetyTelemetry,
      {
        sample: {
          atSeconds: this.simulation.elapsedSeconds,
          radius,
          periapsis: metrics.periapsis,
          apoapsis:
            metrics.apoapsis ??
            TUNING.orbit.outerDangerRadius * 2,
        },
        forecast: this.orbitSafety.forecast,
        insideActivityBand:
          radius >= TUNING.orbit.activityRadius.min &&
          radius <= TUNING.orbit.activityRadius.max,
        nitrogenConsumed: this.pendingNitrogenConsumed,
        rescueTriggered: this.pendingOrbitRescueTriggered,
        release:
          this.pendingTelemetryReleaseTargetId === null
            ? undefined
            : {
                targetId:
                  this.pendingTelemetryReleaseTargetId,
              },
      },
    );
    this.pendingNitrogenConsumed = 0;
    this.pendingOrbitRescueTriggered = false;
    this.pendingTelemetryReleaseTargetId = null;
  }

  private threatDirector(): OrbitThreatDirectorSnapshot {
    const activeThreats: OrbitThreatKind[] = [];
    if (
      this.missileState.warning !== null ||
      this.missileState.missile !== null
    ) {
      activeThreats.push("missile");
    }
    if (
      this.debrisState.warning !== null ||
      this.debrisState.debris !== null
    ) {
      activeThreats.push("debris");
    }
    if (this.tetherDisruptionState.phase === "warning") {
      activeThreats.push("tether-pulse");
    }
    if (
      this.electronicWarfareState.phase === "warning" ||
      this.electronicWarfareState.phase === "active"
    ) {
      activeThreats.push("electronic-warfare");
    }
    return resolveOrbitThreatDirector({
      elapsedSeconds: this.simulation.elapsedSeconds,
      stageProfile: this.stageProfile.id,
      bossActive: this.bossStageState.phase === "active",
      bossActivatedAtSeconds:
        this.bossStageState.activatedAtSeconds,
      removedMilitaryParts:
        this.militarySatelliteState.removedParts,
      hull: this.durability.current,
      recentHits: this.recentThreatHitTimes.length,
      recentEvasions: this.recentThreatEvadeTimes.length,
      hardSuppressed:
        this.missileWarningSuppressS > 0 ||
        this.orbitGuardrailState.phase === "guard" ||
        this.orbitGuardrailState.phase === "rescue" ||
        this.dangerExposureS > 0,
      partBreakImminent:
        this.grappleState === "latched" &&
        this.simulation.hook?.bodyBId ===
          MILITARY_SATELLITE_ID &&
        militarySatelliteTearProgress(
          this.militarySatelliteState,
          DEFAULT_MILITARY_SATELLITE_TUNING,
        ) >= 0.72,
      activeThreats,
      activeCost: this.activeThreatCost(),
    });
  }

  private activeThreatCost(): number {
    const missileCost =
      this.missileState.warning !== null ||
      this.missileState.missile !== null
        ? 2
        : 0;
    const debrisKind =
      this.debrisState.warning?.kind ??
      this.debrisState.debris?.kind ??
      "light";
    const debrisCost =
      this.debrisState.warning !== null ||
      this.debrisState.debris !== null
        ? orbitThreatCost("debris", debrisKind)
        : 0;
    const tetherCost =
      this.tetherDisruptionState.phase === "warning" ? 1 : 0;
    const ewCost =
      this.electronicWarfareState.phase === "warning" ||
      this.electronicWarfareState.phase === "active"
        ? 1
        : 0;
    return missileCost + debrisCost + tetherCost + ewCost;
  }

  private primaryThreat():
    | "missile"
    | "debris"
    | "tether-pulse"
    | "electronic-warfare"
    | null {
    if (
      this.missileState.warning !== null ||
      this.missileState.missile !== null
    ) {
      return "missile";
    }
    if (
      this.debrisState.warning !== null ||
      this.debrisState.debris !== null
    ) {
      return "debris";
    }
    if (this.tetherDisruptionState.phase === "warning") {
      return "tether-pulse";
    }
    if (
      this.electronicWarfareState.phase === "warning" ||
      this.electronicWarfareState.phase === "active"
    ) {
      return "electronic-warfare";
    }
    return null;
  }

  private updateDebrisThreat(
    deltaS: number,
    playerStart: OrbitBody3D,
    playerEnd: OrbitBody3D,
  ): void {
    const director = this.threatDirector();
    const requestedVariant =
      this.debrisTestVariant ??
      orbitDebrisVariantForSequence(
        this.debrisState.nextSequence,
        director.intensity,
      );
    const variant: OrbitDebrisKind =
      this.debrisTestVariant !== null ||
      orbitThreatCost("debris", requestedVariant) <=
      director.availableBudget
        ? requestedVariant
        : "light";
    const tuning = this.effectiveDebrisTuning(director);
    const result = advanceOrbitDebrisState(
      this.debrisState,
      {
        deltaSeconds: deltaS,
        playerStart: {
          position: playerStart.position,
          velocity: playerStart.velocity,
          collisionRadius:
            TUNING.objectScales.playerDrone.collisionRadius,
        },
        playerEnd: {
          position: playerEnd.position,
          velocity: playerEnd.velocity,
          collisionRadius:
            TUNING.objectScales.playerDrone.collisionRadius,
        },
        suppressNewWarnings:
          !director.allowedStarts.debris ||
          this.impactInvulnerabilityS > 0,
        variant,
      },
      tuning,
    );
    this.debrisState = result.state;
    result.events.forEach((event) =>
      this.handleDebrisEvent(event),
    );
  }

  private effectiveDebrisTuning(
    director = this.threatDirector(),
  ): OrbitDebrisTuning {
    return {
      ...this.debrisTuning,
      intervalSeconds:
        this.debrisTuning.intervalSeconds *
        director.intervalMultiplier,
    };
  }

  private handleDebrisEvent(event: OrbitDebrisEvent): void {
    if (event.type === "warning-started") {
      this.lastTransition = `debris-warning:${event.debrisId}`;
      this.services.audio.playCue("alert");
      this.services.toast(
        "⚠ 고속 파편 접근 · 주황 진행선을 벗어나세요",
        2400,
      );
      return;
    }
    if (event.type === "launched") {
      this.lastTransition = `debris-launched:${event.debrisId}`;
      return;
    }
    if (event.type === "evaded") {
      this.flowMultiplier = Math.min(
        FLOW_MAX,
        this.flowMultiplier + FLOW_STEP,
      );
      this.lastFlowEventAtS = event.atSeconds;
      this.recentThreatEvadeTimes.push(event.atSeconds);
      const reward = Math.round(100 * this.flowMultiplier);
      this.score += reward;
      this.lastTransition = `debris-evaded:${event.debrisId}`;
      this.startFeedbackPulse("#ffb347");
      this.services.audio.playCue("event");
      this.services.toast(
        `${event.kind.toUpperCase()} DEBRIS EVADED · +${reward} · 최근접 ${event.closestApproach.toFixed(1)} GU`,
        2200,
      );
      return;
    }
    if (event.type === "impact") {
      this.applyDebrisImpact(event);
      return;
    }
    this.lastTransition = `debris-expired:${event.debrisId}`;
  }

  private applyDebrisImpact(
    event: Extract<OrbitDebrisEvent, { readonly type: "impact" }>,
  ): void {
    if (this.impactInvulnerabilityS > 0) {
      this.lastTransition =
        `debris-impact-guarded:${event.debrisId}`;
      return;
    }
    this.pointerHeld = false;
    this.releaseGrapple("debris-impact");
    const player = this.playerBody();
    const kickedPlayer: OrbitBody3D = {
      ...player,
      velocity: addVector3(
        player.velocity,
        scaleVector3(event.impulse, 1 / player.mass),
      ),
    };
    this.simulation = {
      ...this.simulation,
      bodies: this.simulation.bodies.map((body) =>
        body.id === PLAYER_ID ? kickedPlayer : body,
      ),
    };
    const damage = applyDurabilityDamage(
      this.durability,
      event.damage,
    );
    this.durability = damage.next;
    this.recentThreatHitTimes.push(event.atSeconds);
    this.impactInvulnerabilityS =
      IMPACT_INVULNERABILITY_SECONDS;
    this.missileWarningSuppressS =
      MISSILE_WARNING_SUPPRESS_SECONDS;
    this.flowMultiplier = 1;
    this.lastFlowEventAtS = null;
    this.score = Math.max(0, this.score - 50);
    this.lastImpact = {
      atS: event.atSeconds,
      source: "debris",
      sourceId: event.debrisId,
      approachSpeed: event.relativeSpeed,
      hullAfter: this.durability.current,
    };
    this.lastTransition = `debris-impact:${event.debrisId}`;
    this.startFeedbackPulse("#ff8c42", event.position);
    this.services.audio.playCue("impact");
    this.services.toast(
      `고속 파편 피격 · HULL ${this.durability.current}/${this.durability.maximum}`,
      2600,
    );
    if (damage.becameDestroyed) {
      this.finishRun("crashed");
    }
  }

  private tryInterceptEarthDefenseMissile(): void {
    const missile = this.missileState.missile;
    if (
      missile === null ||
      !this.runModifiers().missileInterceptor ||
      this.missileInterceptorCooldownS > 0
    ) {
      return;
    }
    const distance = magnitudeVector3(
      subtractVector3(
        missile.position,
        this.playerBody().position,
      ),
    );
    if (distance > MISSILE_INTERCEPT_RANGE_GU) return;

    this.missileState = {
      ...this.missileState,
      phase: "waiting",
      nextLaunchAtSeconds:
        this.missileState.elapsedSeconds +
        this.militarySatelliteMissileTuning().launchIntervalSeconds,
      warning: null,
      missile: null,
      detonation: null,
      lastEvent: null,
    };
    this.missileInterceptorCooldownS =
      MISSILE_INTERCEPT_COOLDOWN_SECONDS;
    this.missileVisual.setEnabled(false);
    this.missileTrailLine.setEnabled(false);
    this.lastTransition = `missile-intercepted:${missile.id}`;
    this.services.announce(
      `미사일 포드 자동 요격 · 재장전 ${MISSILE_INTERCEPT_COOLDOWN_SECONDS}초`,
      { durationMs: 2400, cue: "event" },
    );
  }

  private militarySatelliteMissileTuning(): OrbitMissileTuning {
    const modifiers = militarySatelliteAttackModifiers(
      this.militarySatelliteState,
    );
    const intervalMultiplier =
      this.threatDirector().intervalMultiplier;
    return {
      ...DEFAULT_ORBIT_MISSILE_TUNING,
      warningSeconds: modifiers.warningSeconds,
      warningPredictionLeadSeconds:
        modifiers.warningPredictionLeadSeconds,
      launchIntervalSeconds:
        modifiers.launchIntervalSeconds * intervalMultiplier,
      maximumTurnRadiansPerSecond:
        DEFAULT_ORBIT_MISSILE_TUNING.maximumTurnRadiansPerSecond *
        modifiers.maximumTurnMultiplier,
    };
  }

  private advanceMilitarySatellite(
    deltaS: number,
    orbitAngleDeltaRadians: number,
  ): void {
    const latchedToSatellite =
      this.grappleState === "latched" &&
      this.simulation.hook?.bodyBId === MILITARY_SATELLITE_ID;
    const result = advanceMilitarySatelliteState(
      this.militarySatelliteState,
      {
        deltaSeconds: deltaS,
        latchedToSatellite,
        orbitAngleDeltaRadians: latchedToSatellite
          ? orbitAngleDeltaRadians
          : 0,
      },
      DEFAULT_MILITARY_SATELLITE_TUNING,
    );
    this.militarySatelliteState = result.state;
    if (result.shouldReleaseHook && latchedToSatellite) {
      this.releaseGrapple("military-part-removed");
    }
    if (result.event !== null) {
      this.handleMilitarySatellitePartRemoved(result.event);
    }
  }

  private handleMilitarySatellitePartRemoved(
    event: MilitarySatellitePartRemovedEvent,
  ): void {
    const satellite = this.bodyByIdOrNull(MILITARY_SATELLITE_ID);
    this.militarySatelliteBadgePulseS = 0.7;
    if (satellite !== null) {
      this.startFeedbackPulse("#ffb21c", satellite.position);
    }
    this.score += event.captured ? 1000 : 250;
    const moduleWasInstalled =
      this.runProgression.installedMilitaryModules.includes(
        event.part.id,
      );
    this.runProgression = installOrbitMilitaryModule(
      this.runProgression,
      event.part.id,
    );
    this.services.run.replaceState(this.runProgression);
    if (event.part.id === "outer-armor" && !moduleWasInstalled) {
      this.durability = createDurabilityState(
        this.durability.maximum + 1,
        {
          current: this.durability.current + 1,
          criticalThreshold: 1,
        },
      );
    }
    this.lastTransition =
      `military-part-removed:${event.part.id}:${event.removedParts}/` +
      `${DEFAULT_MILITARY_SATELLITE_TUNING.totalParts}`;
    this.militaryAwaitingRepress = !event.captured;
    this.services.audio.playCue(event.captured ? "collect" : "event");
    this.services.toast(
      event.captured
        ? `중앙 코어 탈취 · ${event.removedParts}/${DEFAULT_MILITARY_SATELLITE_TUNING.totalParts} · 궤도 방위망 정지`
        : `${event.part.message} · ${event.removedParts}/${DEFAULT_MILITARY_SATELLITE_TUNING.totalParts} · 손을 떼고 다시 눌러 다음 부품`,
      event.captured ? 3200 : 3600,
    );

    if (!event.captured) return;

    this.missileState = {
      ...this.missileState,
      phase: "waiting",
      nextLaunchAtSeconds: Number.MAX_SAFE_INTEGER,
      warning: null,
      missile: null,
      detonation: null,
      lastEvent: null,
    };
    this.missileWarningLine.setEnabled(false);
    this.missileWarningMarker.setEnabled(false);
    this.missileLaunchMarker.setEnabled(false);
    this.missileVisual.setEnabled(false);
    this.missileTrailLine.setEnabled(false);
    this.missileDetonation.setEnabled(false);
    if (this.bossStageEnabled) {
      this.runProgression = bankOrbitNextStageAssemblyBonus(
        this.runProgression,
        this.resources,
      );
      this.services.run.replaceState(this.runProgression);
      this.bossStageState = captureOrbitStageBoss(
        this.bossStageState,
      );
      this.finishRun("complete");
    }
  }

  private handleEarthDefenseEvent(event: OrbitMissileEvent): void {
    if (event.type === "warning-started") {
      this.lastTransition = `missile-warning:${event.missileId}`;
      this.services.audio.playCue("alert");
      this.services.toast(
        "⚠ 군사위성 조준 · 갈고리로 진행 방향을 바꾸세요",
        2600,
      );
      return;
    }
    if (event.type === "launched") {
      this.lastTransition = `missile-launched:${event.missileId}`;
      this.missileTrail = Array.from(
        { length: MISSILE_TRAIL_SAMPLE_COUNT },
        () => toBabylon(event.position),
      );
      this.services.audio.playCue("alert");
      return;
    }
    if (event.type === "near-miss") {
      this.flowMultiplier = Math.min(
        FLOW_MAX,
        this.flowMultiplier + FLOW_STEP,
      );
      this.lastFlowEventAtS = event.atSeconds;
      this.recentThreatEvadeTimes.push(event.atSeconds);
      this.score += Math.round(150 * this.flowMultiplier);
      this.lastTransition = `missile-near-miss:${event.missileId}`;
      this.startFeedbackPulse("#ffd166");
      this.services.audio.playCue("event");
      this.services.toast(
        `미사일 회피 · +${Math.round(150 * this.flowMultiplier)} · 최근접 ${event.closestApproach.toFixed(1)} GU`,
        2200,
      );
      return;
    }
    if (event.type === "impact") {
      this.applyMissileImpact(event);
      return;
    }
    if (event.type === "expired") {
      this.lastTransition = `missile-expired:${event.missileId}:${event.reason}`;
      return;
    }
    this.lastTransition = `missile-despawned:${event.missileId}`;
  }

  private applyMissileImpact(
    event: Extract<OrbitMissileEvent, { readonly type: "impact" }>,
  ): void {
    if (this.impactInvulnerabilityS > 0) {
      this.lastTransition = `missile-impact-guarded:${event.missileId}`;
      return;
    }

    this.pointerHeld = false;
    this.releaseGrapple("missile-impact");
    const player = this.playerBody();
    const kickedPlayer: OrbitBody3D = {
      ...player,
      velocity: addVector3(
        player.velocity,
        scaleVector3(event.impulse, 1 / player.mass),
      ),
    };
    this.simulation = {
      ...this.simulation,
      bodies: this.simulation.bodies.map((body) =>
        body.id === PLAYER_ID ? kickedPlayer : body,
      ),
    };

    const damage = applyDurabilityDamage(
      this.durability,
      event.damage,
    );
    this.durability = damage.next;
    this.recentThreatHitTimes.push(event.atSeconds);
    this.impactInvulnerabilityS = IMPACT_INVULNERABILITY_SECONDS;
    this.missileWarningSuppressS = MISSILE_WARNING_SUPPRESS_SECONDS;
    this.flowMultiplier = 1;
    this.lastFlowEventAtS = null;
    this.score = Math.max(0, this.score - 50);
    this.lastImpact = {
      atS: event.atSeconds,
      source: "missile",
      sourceId: event.missileId,
      approachSpeed: event.relativeSpeed,
      hullAfter: this.durability.current,
    };
    this.lastTransition = `missile-impact:${event.missileId}`;
    this.startFeedbackPulse("#ff334d");
    this.services.audio.playCue("impact");
    this.services.toast(
      `지구 방위 미사일 피격 · HULL ${this.durability.current}/${this.durability.maximum}`,
      2600,
    );
    if (damage.becameDestroyed) {
      this.finishRun("crashed");
    }
  }

  private setTargetActive(targetId: string, active: boolean): void {
    this.targetVisuals.get(targetId)?.setEnabled(active);
    const pickVolume = this.targetPickVolumes.get(targetId);
    if (pickVolume) {
      pickVolume.isPickable = active;
      pickVolume.visibility =
        active && this.cameraMode === "TACTICAL" ? 0.16 : 0;
    }
    if (!active) {
      this.targetLabels.get(targetId)?.setEnabled(false);
      this.targetMarkers.get(targetId)?.mesh.setEnabled(false);
      this.visibleTargetMarkerIds.delete(targetId);
      this.targetMarkerDistanceBands.delete(targetId);
      if (this.selectedTarget === targetId) this.selectedTarget = null;
      if (this.pendingTargetId === targetId) this.pendingTargetId = null;
      if (this.recoveryAnchorId === targetId) {
        this.recoveryAnchorId = null;
      }
    }
  }

  private startFeedbackPulse(
    hex: string,
    worldPosition: PhysicsVector3 | null = null,
  ): void {
    this.feedbackPulseWorldPosition =
      worldPosition === null ? null : { ...worldPosition };
    this.feedbackPulse.position.copyFrom(
      toBabylon(
        this.feedbackPulseWorldPosition ??
          this.playerBody().position,
      ),
    );
    this.feedbackPulse.scaling.setAll(0.8);
    const pulseColor = color(hex);
    this.feedbackPulseMaterial.diffuseColor.copyFrom(pulseColor);
    this.feedbackPulseMaterial.emissiveColor.copyFrom(pulseColor);
    this.feedbackPulseMaterial.alpha = 0.82;
    this.feedbackPulseRemainingS = 0.55;
    this.feedbackPulse.setEnabled(true);
  }

  private updateFeedbackPulse(deltaS: number): void {
    if (this.feedbackPulseRemainingS <= 0) {
      this.feedbackPulse.setEnabled(false);
      return;
    }
    this.feedbackPulseRemainingS = Math.max(
      0,
      this.feedbackPulseRemainingS - Math.max(0, deltaS),
    );
    const progress = 1 - this.feedbackPulseRemainingS / 0.55;
    this.feedbackPulse.position.copyFrom(
      toBabylon(
        this.feedbackPulseWorldPosition ??
          this.playerBody().position,
      ),
    );
    this.feedbackPulse.scaling.setAll(0.8 + progress * 2.5);
    this.feedbackPulseMaterial.alpha = (1 - progress) * 0.82;
    if (this.feedbackPulseRemainingS <= 0) {
      this.feedbackPulse.setEnabled(false);
      this.feedbackPulseWorldPosition = null;
    }
  }

  private updateOrbitProgress(): void {
    const current = normalizeVector3(this.playerBody().position);
    const delta = signedOrbitAngleDelta(
      this.previousRadial,
      current,
      { x: 0, y: 1, z: 0 },
    );
    if (Number.isFinite(delta)) {
      this.lapProgress = advanceOrbitLapProgress(
        this.lapProgress,
        delta,
      ).progress;
    }
    this.previousRadial = current;
  }

  private beginHook(): void {
    const selected = this.selectedTarget;
    if (!selected) {
      this.lastTransition = "hook-missed";
      return;
    }
    if (selected === MILITARY_SATELLITE_ID) {
      if (this.militarySatelliteState.captured) {
        this.lastTransition = "military-satellite-already-captured";
        this.services.toast("군사위성 코어 탈취 완료", 1400);
        return;
      }
      if (
        this.militarySatelliteState.reattachCooldownSeconds > 0
      ) {
        this.lastTransition = "military-satellite-reattach-cooldown";
        this.services.toast(
          `갈고리 재동기화 ${this.militarySatelliteState.reattachCooldownSeconds.toFixed(1)}초`,
          1200,
        );
        return;
      }
      this.militaryAwaitingRepress = false;
    }
    const player = this.playerBody();
    const target = this.bodyByIdOrNull(selected);
    if (
      target === null ||
      this.driftPendingOffers.has(selected)
    ) {
      this.selectedTarget = null;
      this.lastTransition = "hook-target-inactive";
      return;
    }
    const distance = magnitudeVector3(
      subtractVector3(target.position, player.position),
    );
    if (
      distance > this.effectiveHookRange() ||
      this.isEarthOccluded(target.position)
    ) {
      this.lastTransition = "hook-blocked";
      return;
    }
    this.pendingTargetId = selected;
    if (this.driftRescueTargetIds.has(selected)) {
      this.lastDriftRescueAction = `target-hooked:${selected}`;
    }
    this.grappleState = "flying";
    this.orientPlayer();
    this.hookFlightElapsedS = 0;
    this.hookFlightStart = { ...player.position };
    this.hookFlightEnd = { ...target.position };
    this.hookFlightDurationS = Math.max(
      TUNING.hook.targetFlightTimeSeconds.min,
      Math.min(
        TUNING.hook.targetFlightTimeSeconds.max,
        distance / this.effectiveHookFlightSpeed(),
      ),
    );
    this.lastTransition = `hook-fired:${selected}`;
    this.hookHead.setEnabled(true);
    this.ropeTube.setEnabled(true);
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
    const target = this.bodyByIdOrNull(this.pendingTargetId);
    if (target === null) {
      this.releaseGrapple("target-inactive");
      return;
    }
    this.hookFlightEnd = { ...target.position };
    if (this.hookFlightElapsedS < this.hookFlightDurationS) return;
    const player = this.playerBody();
    const distance = magnitudeVector3(
      subtractVector3(target.position, player.position),
    );
    if (distance > this.effectiveHookRange()) {
      this.releaseGrapple("target-left-range");
      return;
    }
    this.simulation = attachHook(this.simulation, {
      bodyAId: PLAYER_ID,
      bodyBId: this.pendingTargetId,
      length: distance,
      minLength: Math.min(
        this.minimumRopeLengthFor(this.pendingTargetId),
        distance,
      ),
      reelSpeed: this.effectiveReelSpeed(),
      stiffness: HOOK_STIFFNESS,
      damping: HOOK_DAMPING,
      ...(TARGET_BY_ID.get(this.pendingTargetId)?.interaction !== "anchor"
        ? {
            tangentialCapture: {
              timeConstantSeconds:
                TUNING.hook.foodTangentialCaptureTimeConstantSeconds,
              range: TUNING.hook.foodTangentialCaptureRange,
            },
          }
        : {}),
    });
    this.grappleState = "latched";
    if (this.pendingTargetId === MILITARY_SATELLITE_ID) {
      const relativeOffset = subtractVector3(
        player.position,
        target.position,
      );
      const radial = normalizeVector3(relativeOffset);
      const positiveTangent = normalizeVector3(
        crossVector3(this.orbitalNormal(target), radial),
      );
      const relativeVelocity = subtractVector3(
        player.velocity,
        target.velocity,
      );
      this.militaryOrbitDirection =
        dotVector3(relativeVelocity, positiveTangent) < 0 ? -1 : 1;
      this.militaryOrbitTargetRadius = clamp(
        distance * 0.78,
        MILITARY_ORBIT_MANEUVER.minimumRadius,
        MILITARY_ORBIT_MANEUVER.maximumRadius,
      );
      this.militaryOrbitDeltaRadians = 0;
      this.militaryAwaitingRepress = false;
      this.services.toast(
        "누른 채 유지 · 군사위성 주위를 360° 돌면 부품이 분리됩니다.",
        3000,
      );
    }
    this.lastTransition = `hook-latched:${this.pendingTargetId}`;
    this.tetherDurationS = 0;
    this.accumulatedHookImpulse = 0;
    this.services.audio.playCue("collect");
    this.services.audio.setThruster(true);
    this.tutorial.classList.add("is-hidden");
  }

  private releaseGrapple(reason: string): void {
    const releasedActiveGrapple =
      this.grappleState !== "idle" ||
      Boolean(this.simulation?.hook);
    const targetId =
      this.simulation?.hook?.bodyBId ?? this.pendingTargetId;
    if (this.simulation?.hook) {
      const hookForces = this.hookForces();
      const before = { ...this.playerBody().velocity };
      const captureEnabled =
        this.simulation.hook.tangentialCapture !== undefined;
      this.simulation = releaseHook(this.simulation);
      const after = { ...this.playerBody().velocity };
      if (targetId) {
        this.lastRelease = {
          atS: this.simulation.elapsedSeconds,
          targetId,
          playerVelocityBefore: before,
          playerVelocityAfter: after,
          captureEnabled,
          relativeTangentialSpeed: hookForces?.tangentialSpeed ?? 0,
          captureBlend: hookForces?.captureBlend ?? 0,
          captureForce: hookForces?.captureForceMagnitude ?? 0,
        };
        if (reason !== "restart" && reason !== "dispose") {
          this.pendingTelemetryReleaseTargetId = targetId;
        }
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
    if (targetId === MILITARY_SATELLITE_ID) {
      this.militaryOrbitDeltaRadians = 0;
    }
    this.services.audio.setThruster(false);
    this.hookHead.setEnabled(false);
    this.ropeTube.setEnabled(false);
    if (
      releasedActiveGrapple &&
      reason !== "restart" &&
      reason !== "dispose"
    ) {
      this.guardrailReleaseGraceTriggered = true;
    }
    if (
      !this.pointerHeld &&
      this.activeTouchPointers.size > 0 &&
      this.touchGesture.kind === "grapple"
    ) {
      this.suppressTouchUntilAllReleased = true;
      this.touchGesture = { kind: "await-release" };
    }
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

  private releaseTrajectory() {
    return predictTrajectory(
      releaseHook(this.simulation),
      PLAYER_ID,
      {},
      PHYSICS,
    );
  }

  private updateCamera(deltaS: number): void {
    const desiredFocus = toBabylon(this.playerBody().position).scale(0.42);
    const smoothing = 1 - Math.exp(-Math.max(0, deltaS) * 3.8);
    Vector3.LerpToRef(
      this.cameraFocus,
      desiredFocus,
      smoothing,
      this.cameraFocus,
    );
    this.tacticalCamera.target.copyFrom(this.cameraFocus);

    const player = this.playerBody();
    this.cameraFrame = computeOrbitCameraFrame(
      player.position,
      player.velocity,
      { previousFrame: this.cameraFrame },
    );
    if (this.cameraMode === "TACTICAL") {
      if (this.scene.activeCamera !== this.tacticalCamera) {
        this.scene.activeCamera = this.tacticalCamera;
      }
      this.setTacticalVisuals(true);
      return;
    }

    const speedRatio =
      magnitudeVector3(player.velocity) / TUNING.orbit.circularSpeed;
    const speedFovOffsetDegrees = clamp((speedRatio - 1) * 12, 0, 6);
    const playSetIncomplete =
      this.phase === "running" &&
      (this.driftReachability.actionableTotal <
        DRIFT_SOFTLOCK.minimumReachableTargets ||
        this.driftReachability.reachableFood <
          DRIFT_SOFTLOCK.minimumReachableTargets);
    const assistedFreeLook = playSetIncomplete
      ? {
          ...this.freeLook,
          zoomScale: Math.min(2.2, this.freeLook.zoomScale * 1.12),
        }
      : this.freeLook;
    const desired = computeOrbitCameraPose({
      mode: this.cameraMode,
      playerPosition: player.position,
      frame: this.cameraFrame,
      freeLook: assistedFreeLook,
      ...chaseBaseLook(this.cameraMode),
      speedFovOffsetDegrees,
    });
    this.cameraPose =
      this.cameraPose === null
        ? desired
        : smoothOrbitCameraPose(this.cameraPose, desired, deltaS);
    this.applyFollowCameraPose(this.cameraPose);
    if (this.scene.activeCamera !== this.followCamera) {
      this.scene.activeCamera = this.followCamera;
    }
    this.setTacticalVisuals(false);
  }

  private resetCamera(): void {
    this.tacticalCamera.alpha = CAMERA_DEFAULT.alpha;
    this.tacticalCamera.beta = CAMERA_DEFAULT.beta;
    this.tacticalCamera.radius = CAMERA_DEFAULT.radius;
    this.cameraFocus.copyFrom(
      toBabylon(this.playerBody().position).scale(0.42),
    );
    this.tacticalCamera.target.copyFrom(this.cameraFocus);
    this.cameraMode = "CHASE";
    this.freeLook = resetOrbitFreeLook();
    this.zoomInputSource = "none";
    const player = this.playerBody();
    this.cameraFrame = computeOrbitCameraFrame(
      player.position,
      player.velocity,
      { previousFrame: this.cameraFrame },
    );
    this.cameraPose = computeOrbitCameraPose({
      mode: "CHASE",
      playerPosition: player.position,
      frame: this.cameraFrame,
      freeLook: this.freeLook,
      ...chaseBaseLook("CHASE"),
    });
    this.applyFollowCameraPose(this.cameraPose);
    this.scene.activeCamera = this.followCamera;
    this.setTacticalVisuals(false);
    this.lastTransition = "camera-reset:CHASE";
  }

  private cycleCameraMode(): void {
    const cycle = TUNING.camera.modeCycle;
    const currentIndex = cycle.indexOf(this.cameraMode);
    const next = cycle[(currentIndex + 1) % cycle.length] ?? "CHASE";
    const previousMode = this.cameraMode;
    this.cameraMode = next;
    this.freeLook = resetOrbitFreeLook();
    this.zoomInputSource = "none";
    if (next === "TACTICAL") {
      this.scene.activeCamera = this.tacticalCamera;
      this.setTacticalVisuals(true);
    } else {
      const player = this.playerBody();
      this.cameraFrame = computeOrbitCameraFrame(
        player.position,
        player.velocity,
        { previousFrame: this.cameraFrame },
      );
      const desired = computeOrbitCameraPose({
        mode: next,
        playerPosition: player.position,
        frame: this.cameraFrame,
        freeLook: this.freeLook,
        ...chaseBaseLook(next),
      });
      this.cameraPose =
        previousMode === "TACTICAL" || this.cameraPose === null
          ? desired
          : this.cameraPose;
      this.applyFollowCameraPose(this.cameraPose);
      this.scene.activeCamera = this.followCamera;
      this.setTacticalVisuals(false);
    }
    this.lastTransition = `camera-mode:${next}`;
    this.updateHud(true);
  }

  private applyFollowCameraPose(pose: OrbitCameraPose): void {
    this.followCamera.position.copyFrom(toBabylon(pose.position));
    this.followCamera.upVector.copyFrom(toBabylon(pose.up));
    this.followCamera.fov = (pose.fovDegrees * Math.PI) / 180;
    this.followCamera.setTarget(toBabylon(pose.target));
  }

  private setTacticalVisuals(enabled: boolean): void {
    this.playerOrbitLine.setEnabled(enabled);
    this.targetOrbitLines.forEach((line) => line.setEnabled(enabled));
    this.targetPickVolumes.forEach((volume) => {
      const targetId =
        typeof volume.metadata?.hookTargetId === "string"
          ? (volume.metadata.hookTargetId as string)
          : null;
      volume.visibility =
        enabled &&
        targetId !== null &&
        this.bodyByIdOrNull(targetId) !== null
          ? 0.16
          : 0;
    });
  }

  private syncVisuals(deltaS: number, forceTrajectory = false): void {
    for (const body of this.simulation.bodies) {
      const visual =
        body.id === PLAYER_ID
          ? this.playerVisual
          : this.targetVisuals.get(body.id);
      if (!visual) continue;
      visual.position.copyFrom(toBabylon(body.position));
    }

    this.orientPlayer();
    this.updateVelocityIndicator();
    this.updateNitrogenVisual();
    this.spinTargets(deltaS);
    this.updateMilitaryOrbitGuide(deltaS);
    this.updateSceneryVisuals(deltaS);
    this.updateMissileVisuals();
    this.updateDebrisVisuals();
    this.updateDisruptionVisuals();

    if (!this.pointerInitialized) {
      const rect = this.canvas.getBoundingClientRect();
      const preferredBody = ALL_TARGETS.map((definition) =>
        this.bodyByIdOrNull(definition.id),
      ).find((body) => body !== null);
      const preferred =
        preferredBody === undefined
          ? null
          : this.projectToScreen(preferredBody.position);
      this.pointerCanvas = {
        x:
          preferred?.visible === true
            ? preferred.x
            : rect.width * 0.5,
        y:
          preferred?.visible === true
            ? preferred.y
            : rect.height * 0.5,
      };
      this.pointerInitialized = preferred?.visible === true;
    }

    if (this.touchGesture.kind === "idle") {
      this.updateSelection();
    } else {
      this.updateReticleState();
    }
    this.updateTargetMarkers();
    this.updateDriftIndicator();
    this.updateMilitarySatelliteBadge();
    this.updateLabels();
    this.updateAimVisual();
    this.updateRopeVisual();
    this.updateTrailVisual(deltaS);
    this.trajectoryAccumulatorS += deltaS;
    if (forceTrajectory || this.trajectoryAccumulatorS >= 0.12) {
      this.trajectoryAccumulatorS = 0;
      this.updateTrajectoryVisual();
    }
    this.spaceBackdrop.update(this.activeCamera());
  }

  private orientPlayer(): void {
    const player = this.playerBody();
    const targetId =
      this.simulation.hook?.bodyBId ?? this.pendingTargetId;
    const target = targetId ? this.bodyByIdOrNull(targetId) : null;
    this.playerFacing = resolveOrbitPlayerFacingState(
      this.playerFacing,
      player.position,
      player.velocity,
      target
        ? {
            id: target.id,
            position: target.position,
          }
        : null,
    );

    const forward = toBabylon(this.playerFacing.direction);
    const outward = toBabylon(player.position).normalize();
    let right = Vector3.Cross(outward, forward);
    if (right.lengthSquared() < 1e-6) right = Vector3.Right();
    right.normalize();
    const up = Vector3.Cross(forward, right).normalize();
    // These visuals are authored with their nose on local +Z. Babylon's
    // FromLookDirectionLH rotates local -Z onto the supplied direction.
    this.playerVisual.rotationQuaternion =
      Quaternion.FromLookDirectionLH(forward.scale(-1), up);
  }

  private updateVelocityIndicator(): void {
    const player = this.playerBody();
    const speed = magnitudeVector3(player.velocity);
    if (speed <= 1e-9) {
      this.velocityIndicator.hidden = true;
      return;
    }

    const direction = normalizeVector3(player.velocity);
    const playerProjection = this.projectToScreen(player.position);
    const aheadProjection = this.projectToScreen(
      addVector3(
        player.position,
        scaleVector3(
          direction,
          VELOCITY_INDICATOR_LOOK_AHEAD_GU,
        ),
      ),
    );
    if (
      !playerProjection.visible ||
      playerProjection.occluded ||
      !Number.isFinite(playerProjection.x) ||
      !Number.isFinite(playerProjection.y)
    ) {
      this.velocityIndicator.hidden = true;
      return;
    }

    const deltaX = aheadProjection.x - playerProjection.x;
    const deltaY = aheadProjection.y - playerProjection.y;
    const projectedLength = Math.hypot(deltaX, deltaY);
    const hasProjectedDirection =
      Number.isFinite(projectedLength) && projectedLength >= 2;
    const unitX = hasProjectedDirection
      ? deltaX / projectedLength
      : Math.cos(
          (this.velocityIndicatorAngleDegrees * Math.PI) / 180,
        );
    const unitY = hasProjectedDirection
      ? deltaY / projectedLength
      : Math.sin(
          (this.velocityIndicatorAngleDegrees * Math.PI) / 180,
        );
    if (hasProjectedDirection) {
      this.velocityIndicatorAngleDegrees =
        (Math.atan2(deltaY, deltaX) * 180) / Math.PI;
    }

    const rect = this.canvas.getBoundingClientRect();
    this.velocityIndicatorScreen = {
      x: clamp(
        playerProjection.x +
          unitX * VELOCITY_INDICATOR_OFFSET_PX,
        28,
        Math.max(28, rect.width - 28),
      ),
      y: clamp(
        playerProjection.y +
          unitY * VELOCITY_INDICATOR_OFFSET_PX,
        34,
        Math.max(34, rect.height - 34),
      ),
    };
    this.velocityIndicator.style.left =
      `${this.velocityIndicatorScreen.x.toFixed(1)}px`;
    this.velocityIndicator.style.top =
      `${this.velocityIndicatorScreen.y.toFixed(1)}px`;
    this.velocityIndicator.style.setProperty(
      "--velocity-angle",
      `${this.velocityIndicatorAngleDegrees.toFixed(2)}deg`,
    );
    this.velocityIndicator.classList.toggle(
      "is-depth-aligned",
      !hasProjectedDirection,
    );
    this.velocityIndicatorReadout.textContent =
      `지구 기준 ${speed.toFixed(1)}`;
    this.velocityIndicator.setAttribute(
      "aria-label",
      `지구 기준 실제 속도 ${speed.toFixed(1)} GU/s 방향`,
    );
    this.velocityIndicator.hidden = false;
  }

  private updateNitrogenVisual(): void {
    const active =
      this.phase === "running" &&
      !this.paused &&
      this.nitrogenState.phase === "burning";
    if (!active) {
      this.nitrogenPlumeRoot.setEnabled(false);
      return;
    }
    const player = this.playerBody();
    if (
      magnitudeVector3(player.velocity) <=
      NITROGEN_RECOVERY.lowSpeedCutoff
    ) {
      this.nitrogenPlumeRoot.setEnabled(false);
      return;
    }
    const gasDirection = toBabylon(
      normalizeVector3(player.velocity),
    );
    const outward = toBabylon(player.position).normalize();
    let right = Vector3.Cross(outward, gasDirection);
    if (right.lengthSquared() < 1e-6) right = Vector3.Right();
    right.normalize();
    const up = Vector3.Cross(gasDirection, right).normalize();
    const emitterOffset =
      TUNING.objectScales.playerDrone.collisionRadius * 0.82;
    this.nitrogenPlumeRoot.position.copyFrom(
      toBabylon(player.position).add(
        gasDirection.scale(emitterOffset),
      ),
    );
    this.nitrogenPlumeRoot.rotationQuaternion =
      Quaternion.FromLookDirectionLH(gasDirection.scale(-1), up);
    const pulse = 0.94 + Math.sin(this.visualElapsedS * 34) * 0.06;
    this.nitrogenPlumeRoot.scaling.set(
      pulse,
      pulse,
      0.96 + pulse * 0.08,
    );
    this.nitrogenPlumeMaterial.alpha =
      0.46 + Math.sin(this.visualElapsedS * 41) * 0.08;
    this.nitrogenPlumeCoreMaterial.alpha =
      0.84 + Math.sin(this.visualElapsedS * 47) * 0.1;
    this.nitrogenPlumePuffs.forEach((puff, index) => {
      const travel =
        (this.visualElapsedS * 18 + index * 2.25) % 11.25;
      const width = 0.5 + travel * 0.1;
      puff.position.set(0, 0, 0.8 + travel);
      puff.scaling.set(width, width, 0.75 + travel * 0.08);
    });
    this.nitrogenPlumeRoot.setEnabled(true);
  }

  private spinTargets(deltaS: number): void {
    ALL_TARGETS.forEach((definition, index) => {
      const visual = this.targetVisuals.get(definition.id);
      if (!visual) return;
      const direction = index % 2 === 0 ? 1 : -1;
      visual.rotation.x += deltaS * (0.26 + index * 0.08) * direction;
      visual.rotation.y += deltaS * (0.18 + index * 0.06);
      visual.rotation.z += deltaS * 0.12 * direction;
    });
  }

  private updateMilitaryOrbitGuide(deltaS: number): void {
    const satellite = this.bodyByIdOrNull(MILITARY_SATELLITE_ID);
    if (
      satellite === null ||
      this.militarySatelliteState.captured
    ) {
      this.militaryOrbitGuide.setEnabled(false);
      return;
    }
    const latched =
      this.grappleState === "latched" &&
      this.simulation.hook?.bodyBId === MILITARY_SATELLITE_ID;
    this.militaryOrbitGuide.position.copyFrom(
      toBabylon(satellite.position),
    );
    const targetScale = latched
      ? this.militaryOrbitTargetRadius /
        MILITARY_ORBIT_MANEUVER.guideRadius
      : 1;
    const pulse =
      latched
        ? 1 + Math.sin(this.visualElapsedS * 12) * 0.035
        : 1;
    this.militaryOrbitGuide.scaling.setAll(targetScale * pulse);
    this.militaryOrbitGuide.rotation.y +=
      Math.max(0, deltaS) *
      (latched ? 2.4 * this.militaryOrbitDirection : 0.35);
    this.militaryOrbitGuide.rotation.z =
      Math.sin(this.visualElapsedS * 1.8) * (latched ? 0.08 : 0.03);
    this.militaryOrbitGuide.alpha = latched ? 0.92 : 0.42;
    this.militaryOrbitGuide.setEnabled(true);
  }

  private visibleBehaviorTargetCount(): number {
    let visible = 0;
    for (const definition of TARGETS) {
      const body = this.bodyByIdOrNull(definition.id);
      if (body === null) continue;
      const projection = this.projectToScreen(body.position);
      if (projection.visible && !projection.occluded) visible += 1;
    }
    return visible;
  }

  private visibleSceneryCount(): number {
    let visible = 0;
    for (const visual of this.sceneryVisuals.values()) {
      if (!visual.isEnabled()) continue;
      const projection = this.projectToScreen({
        x: visual.position.x,
        y: visual.position.y,
        z: visual.position.z,
      });
      if (projection.visible && !projection.occluded) visible += 1;
    }
    return visible;
  }

  private updateSceneryVisuals(deltaS: number): void {
    this.densityAuditAccumulatorS += Math.max(0, deltaS);
    const shouldAudit =
      this.densityAuditAccumulatorS >=
      ORBIT_SPAWN_DENSITY_BUDGET.auditIntervalSeconds;
    let behaviorVisible = 0;
    if (shouldAudit) {
      this.densityAuditAccumulatorS = 0;
      behaviorVisible = this.visibleBehaviorTargetCount();
    }

    for (const slot of ORBIT_SCENERY_SLOTS) {
      const visual = this.sceneryVisuals.get(slot.id);
      if (!visual) continue;
      const active = slot.slotIndex < this.sceneryActiveCount;
      visual.setEnabled(active);
      if (!active) continue;

      const worldState = computeOrbitSceneryWorldState(
        slot,
        this.visualElapsedS,
        PHYSICS.gravityMu,
        this.sceneryPhaseOffsets.get(slot.id) ?? 0,
      );
      visual.position.copyFrom(toBabylon(worldState.position));
      visual.rotation.x +=
        deltaS * slot.spinRadiansPerSecond * 0.63;
      visual.rotation.y += deltaS * slot.spinRadiansPerSecond;
      visual.rotation.z +=
        deltaS * slot.spinRadiansPerSecond * 0.37;
      visual.scaling.setAll(slot.visualScale);
    }

    if (shouldAudit) {
      this.replenishWorldSceneryAhead(behaviorVisible);
    }
  }

  private replenishWorldSceneryAhead(
    visibleBehaviorTargets: number,
  ): void {
    if (this.cameraMode === "TACTICAL") return;
    if (this.visualElapsedS - this.lastSceneryRebaseAtS < 1.25) return;

    const player = this.playerBody();
    const playerRadius = magnitudeVector3(player.position);
    const visibleScenery = this.visibleSceneryCount();
    const missing = orbitSceneryRebaseNeed({
      playerRadius,
      activityRadiusMin: TUNING.orbit.activityRadius.min,
      activityRadiusMax: TUNING.orbit.activityRadius.max,
      visibleBehaviorTargets,
      visibleScenery,
      totalVisibleMinimum:
        ORBIT_SPAWN_DENSITY_BUDGET.screen.totalVisible.min,
    });
    if (missing <= 0) return;

    const candidates = ORBIT_SCENERY_SLOTS.filter((slot) => {
      if (slot.slotIndex >= this.sceneryActiveCount) return false;
      const visual = this.sceneryVisuals.get(slot.id);
      if (!visual?.isEnabled()) return false;
      const projection = this.projectToScreen({
        x: visual.position.x,
        y: visual.position.y,
        z: visual.position.z,
      });
      return !projection.visible || projection.occluded;
    }).slice(0, missing);
    if (candidates.length === 0) return;

    const playerOrbitAngle = Math.atan2(
      -player.position.z,
      player.position.x,
    );
    candidates.forEach((slot, index) => {
      const desiredAheadDegrees =
        10 + (index % 8) * 4 + Math.floor(index / 8) * 2;
      const desiredAngle =
        playerOrbitAngle +
        desiredAheadDegrees * DEGREES_TO_RADIANS;
      const unshifted = computeOrbitSceneryWorldState(
        slot,
        this.visualElapsedS,
        PHYSICS.gravityMu,
      );
      const phaseOffset =
        desiredAngle - unshifted.orbitAngleRadians;
      this.sceneryPhaseOffsets.set(slot.id, phaseOffset);
      const rebased = computeOrbitSceneryWorldState(
        slot,
        this.visualElapsedS,
        PHYSICS.gravityMu,
        phaseOffset,
      );
      const visual = this.sceneryVisuals.get(slot.id);
      visual?.position.copyFrom(toBabylon(rebased.position));
    });
    this.sceneryRebaseCount += candidates.length;
    this.lastSceneryRebaseAtS = this.visualElapsedS;
  }

  private focusTargetId(): string | null {
    return (
      this.simulation.hook?.bodyBId ??
      this.pendingTargetId ??
      this.selectedTarget
    );
  }

  private targetApparentRadiusPixels(
    definition: TargetDefinition,
    bodyPosition: PhysicsVector3,
  ): number {
    const camera = this.activeCamera();
    const viewportHeight = Math.max(
      1,
      this.canvas.getBoundingClientRect().height,
    );
    const distanceFromCamera = Vector3.Distance(
      camera.position,
      toBabylon(bodyPosition),
    );
    const visibleWorldHeight =
      2 * Math.max(0.001, distanceFromCamera) * Math.tan(camera.fov / 2);
    return clamp(
      ((targetDimensions(definition).visualDiameter / 2) /
        Math.max(0.001, visibleWorldHeight)) *
        viewportHeight,
      0,
      512,
    );
  }

  private targetReadabilityCandidates(): OrbitTargetReadabilityCandidate[] {
    const player = this.playerBody();
    const focusTargetId = this.focusTargetId();
    const missileEvasionChoices = new Set(
      this.missileEvasionChoices(),
    );
    const grappleTargetId =
      this.simulation.hook?.bodyBId ?? this.pendingTargetId;
    return ALL_TARGETS.map((definition) => {
      const body = this.bodyByIdOrNull(definition.id);
      if (body === null) {
        return {
          id: definition.id,
          role: targetReadabilityRole(definition),
          worldDistance: 0,
          screen: { x: 0, y: 0 },
          apparentRadiusPx: 0,
          resourceYield: definition.resourceYield,
          active: false,
          visible: false,
          occluded: false,
          focused: focusTargetId === definition.id,
          selected:
            this.selectedTarget === definition.id ||
            this.recoveryAnchorId === definition.id ||
            missileEvasionChoices.has(definition.id),
          grappled: grappleTargetId === definition.id,
        };
      }
      const projection = this.projectToScreen(body.position);
      const screenX = Number.isFinite(projection.x)
        ? projection.x
        : 0;
      const screenY = Number.isFinite(projection.y)
        ? projection.y
        : 0;
      return {
        id: definition.id,
        role: targetReadabilityRole(definition),
        worldDistance: magnitudeVector3(
          subtractVector3(body.position, player.position),
        ),
        screen: { x: screenX, y: screenY },
        apparentRadiusPx: this.targetApparentRadiusPixels(
          definition,
          body.position,
        ),
        resourceYield: definition.resourceYield,
        active: !this.driftPendingOffers.has(definition.id),
        visible: projection.visible,
        occluded: projection.occluded,
        focused: focusTargetId === definition.id,
        selected:
          this.selectedTarget === definition.id ||
          this.recoveryAnchorId === definition.id ||
          missileEvasionChoices.has(definition.id),
        grappled: grappleTargetId === definition.id,
      };
    });
  }

  private missileEvasionChoices(): readonly string[] {
    if (
      this.missileState.warning === null &&
      this.missileState.missile === null
    ) {
      return [];
    }
    const player = this.playerBody();
    const playerRadius = magnitudeVector3(player.position);
    const candidates = ALL_TARGETS.flatMap((definition) => {
      const body = this.bodyByIdOrNull(definition.id);
      if (
        body === null ||
        definition.id === MILITARY_SATELLITE_ID ||
        this.driftPendingOffers.has(definition.id)
      ) {
        return [];
      }
      return [
        {
          id: definition.id,
          radius: magnitudeVector3(body.position),
          distance: magnitudeVector3(
            subtractVector3(body.position, player.position),
          ),
        },
      ];
    });
    const closest = (
      side: "inner" | "outer",
    ): string | null =>
      candidates
        .filter((candidate) =>
          side === "inner"
            ? candidate.radius < playerRadius - 1
            : candidate.radius > playerRadius + 1,
        )
        .sort((a, b) => a.distance - b.distance)[0]?.id ?? null;
    return [closest("inner"), closest("outer")].filter(
      (id): id is string => id !== null,
    );
  }

  private updateTargetMarkers(): void {
    const markerCandidates = this.targetReadabilityCandidates();
    const ewFilteredCandidates =
      this.electronicWarfareState.inside
        ? markerCandidates.filter(
            (candidate) =>
              candidate.focused ||
              candidate.selected ||
              candidate.grappled ||
              candidate.worldDistance <=
                this.effectiveHookRange() * 1.25,
          )
        : markerCandidates;
    const selection = selectOrbitTargetIndicators(
      ewFilteredCandidates,
      {
        hookRange: this.effectiveHookRange(),
        markerBudget:
          this.electronicWarfareState.inside
            ? Math.min(
                3,
                ORBIT_SPAWN_DENSITY_BUDGET.screen.markerMaximum,
              )
            : ORBIT_SPAWN_DENSITY_BUDGET.screen.markerMaximum,
        labelBudget: 1,
      },
    );
    const markerEntries = new Map(
      selection.markers.map((entry) => [entry.id, entry]),
    );
    const camera = this.activeCamera();
    const viewportHeight = Math.max(
      1,
      this.canvas.getBoundingClientRect().height,
    );
    const focusTargetId = this.focusTargetId();
    this.visibleTargetMarkerIds.clear();
    this.targetMarkerDistanceBands.clear();

    for (const definition of ALL_TARGETS) {
      const marker = this.targetMarkers.get(definition.id);
      const entry = markerEntries.get(definition.id);
      const body = this.bodyByIdOrNull(definition.id);
      if (!marker || !entry || body === null) {
        marker?.mesh.setEnabled(false);
        continue;
      }

      const bodyPosition = toBabylon(body.position);
      const focused = focusTargetId === definition.id;
      const isRecoveryAnchor =
        this.recoveryAnchorId === definition.id &&
        this.orbitSafety.forecast === "inner-risk";
      const markerPixelDiameter = focused
        ? TARGET_MARKER_FOCUS_PIXEL_DIAMETER
        : TARGET_MARKER_PIXEL_DIAMETER;
      const markerWorldDiameter = computePrototypeLabelWorldHeight({
        distanceFromCamera: Vector3.Distance(
          camera.position,
          bodyPosition,
        ),
        verticalFovRadians: camera.fov,
        viewportHeightPixels: viewportHeight,
        targetPixelHeight: markerPixelDiameter,
        minimumWorldHeight: 0.8,
        maximumWorldHeight: 18,
      });
      const bodyEnvelope =
        targetDimensions(definition).visualDiameter * 1.18;
      const pulse = isRecoveryAnchor
        ? 1.14 + Math.sin(this.visualElapsedS * 9) * 0.1
        : focused
          ? 1 + Math.sin(this.visualElapsedS * 6) * 0.06
          : 1;
      const markerColor = color(
        isRecoveryAnchor
          ? "#ff8a3d"
          : TARGET_ROLE_COLORS[definition.interaction],
      );
      marker.material.diffuseColor.copyFrom(markerColor);
      marker.material.emissiveColor.copyFrom(markerColor);
      marker.mesh.position.copyFrom(bodyPosition);
      const boundedBodyEnvelope = Math.min(
        bodyEnvelope,
        markerWorldDiameter * 1.45,
      );
      marker.mesh.scaling.setAll(
        Math.max(markerWorldDiameter, boundedBodyEnvelope) * pulse,
      );
      marker.material.alpha =
        isRecoveryAnchor
          ? 1
          : entry.distanceBand === "in-range"
            ? focused
              ? 0.98
              : 0.78
            : focused
              ? 0.55
              : 0.25;
      marker.mesh.setEnabled(true);
      this.visibleTargetMarkerIds.add(definition.id);
      this.targetMarkerDistanceBands.set(
        definition.id,
        entry.distanceBand,
      );
    }
  }

  private updateDriftIndicator(): void {
    const targetId = this.driftGuidanceTargetId;
    const showScanner =
      this.phase === "running" &&
      this.grappleState === "idle" &&
      (this.driftSoftlockState.stage === "scanning" ||
        this.driftSoftlockState.stage === "rebase-pending" ||
        (targetId !== null &&
          this.driftRescueTargetIds.has(targetId)));
    if (!showScanner) {
      this.driftIndicator.hidden = true;
      return;
    }

    const arrow =
      this.driftIndicator.querySelector<HTMLElement>("b");
    const copy =
      this.driftIndicator.querySelector<HTMLElement>("span");
    const rect = this.canvas.getBoundingClientRect();
    if (targetId === null) {
      this.driftIndicator.style.left = `${rect.width * 0.5}px`;
      this.driftIndicator.style.top = "168px";
      if (arrow) {
        arrow.textContent = "◎";
        arrow.style.transform = "rotate(0deg)";
      }
      if (copy) copy.textContent = "SCANNING · 구조 경로 탐색";
      this.driftIndicator.hidden = false;
      return;
    }

    const body = this.bodyByIdOrNull(targetId);
    const definition = TARGET_BY_ID.get(targetId);
    if (body === null || definition === undefined) {
      this.driftIndicator.hidden = true;
      return;
    }
    const projection = this.projectToScreen(body.position);
    const centerX = rect.width * 0.5;
    const centerY = rect.height * 0.5;
    let directionX = projection.x - centerX;
    let directionY = projection.y - centerY;
    if (
      !Number.isFinite(directionX) ||
      !Number.isFinite(directionY) ||
      Math.hypot(directionX, directionY) < 1
    ) {
      const camera = this.activeCamera();
      const relative = toBabylon(body.position).subtract(
        camera.position,
      );
      directionX = Vector3.Dot(
        relative,
        camera.getDirection(Vector3.Right()),
      );
      directionY = -Vector3.Dot(
        relative,
        camera.getDirection(Vector3.Up()),
      );
    }
    if (Math.hypot(directionX, directionY) < 1) {
      directionY = -1;
    }

    const marginX = 92;
    const marginTop = 118;
    const marginBottom = 112;
    let indicatorX = clamp(
      projection.x,
      marginX,
      Math.max(marginX, rect.width - marginX),
    );
    let indicatorY = clamp(
      projection.y - 36,
      marginTop,
      Math.max(marginTop, rect.height - marginBottom),
    );
    if (!projection.visible || projection.occluded) {
      const horizontalScale =
        (rect.width * 0.5 - marginX) /
        Math.max(1, Math.abs(directionX));
      const verticalScale =
        (rect.height * 0.5 - marginBottom) /
        Math.max(1, Math.abs(directionY));
      const edgeScale = Math.min(horizontalScale, verticalScale);
      indicatorX = centerX + directionX * edgeScale;
      indicatorY = centerY + directionY * edgeScale;
    }
    this.driftIndicator.style.left = `${indicatorX.toFixed(1)}px`;
    this.driftIndicator.style.top = `${indicatorY.toFixed(1)}px`;
    if (arrow) {
      arrow.textContent = "▲";
      arrow.style.transform =
        `rotate(${(
          Math.atan2(directionY, directionX) *
            (180 / Math.PI) +
          90
        ).toFixed(1)}deg)`;
    }
    if (copy) {
      copy.textContent =
        definition.interaction === "food"
          ? "RESCUE SIGNAL · 먹이"
          : "RESCUE SIGNAL · 앵커";
    }
    this.driftIndicator.classList.toggle(
      "is-anchor",
      definition.interaction === "anchor",
    );
    this.driftIndicator.classList.toggle(
      "is-pending",
      this.driftPendingOffers.has(targetId),
    );
    this.driftIndicator.hidden = false;
  }

  private updateMilitarySatelliteBadge(): void {
    const body = this.bodyByIdOrNull(MILITARY_SATELLITE_ID);
    if (body === null) {
      this.militarySatelliteBadge.hidden = true;
      return;
    }

    const totalParts =
      DEFAULT_MILITARY_SATELLITE_TUNING.totalParts;
    const removedParts = this.militarySatelliteState.removedParts;
    const currentPart = militarySatelliteCurrentPart(
      this.militarySatelliteState,
    );
    const progress = militarySatelliteTearProgress(
      this.militarySatelliteState,
      DEFAULT_MILITARY_SATELLITE_TUNING,
    );
    const latched =
      this.grappleState === "latched" &&
      this.simulation.hook?.bodyBId === MILITARY_SATELLITE_ID;
    const straining = latched;
    const label =
      this.militarySatelliteBadge.querySelector<HTMLElement>("span");
    const arrow =
      this.militarySatelliteBadge.querySelector<HTMLElement>("i");
    if (label !== null) {
      label.textContent = this.militarySatelliteState.captured
        ? "탈취 완료"
        : latched
          ? `360° 선회 · ${Math.round(progress * 360)}°`
          : this.militaryAwaitingRepress
            ? "손 떼고 다시 누르기"
            : "군사위성 · 붉은 보스";
    }
    this.militarySatelliteBadgeCount.textContent =
      `${removedParts}/${totalParts}`;
    this.militarySatelliteTearFill.style.width =
      `${(progress * 100).toFixed(1)}%`;
    this.militarySatelliteBadge.style.setProperty(
      "--tear-progress",
      `${(progress * 100).toFixed(1)}%`,
    );
    this.militarySatelliteBadge.classList.toggle(
      "is-latched",
      latched,
    );
    this.militarySatelliteBadge.classList.toggle(
      "is-straining",
      straining,
    );
    this.militarySatelliteBadge.classList.toggle(
      "is-captured",
      this.militarySatelliteState.captured,
    );

    const rect = this.canvas.getBoundingClientRect();
    const projection = this.projectToScreen(body.position);
    const centerX = rect.width * 0.5;
    const centerY = rect.height * 0.5;
    let directionX = projection.x - centerX;
    let directionY = projection.y - centerY;
    if (
      !Number.isFinite(directionX) ||
      !Number.isFinite(directionY) ||
      Math.hypot(directionX, directionY) < 1
    ) {
      const camera = this.activeCamera();
      const relative = toBabylon(body.position).subtract(
        camera.position,
      );
      directionX = Vector3.Dot(
        relative,
        camera.getDirection(Vector3.Right()),
      );
      directionY = -Vector3.Dot(
        relative,
        camera.getDirection(Vector3.Up()),
      );
    }
    if (Math.hypot(directionX, directionY) < 1) directionY = -1;

    const offscreen = !projection.visible || projection.occluded;
    const marginX = 76;
    const marginTop = 116;
    const marginBottom = 112;
    let badgeX = clamp(
      projection.x,
      marginX,
      Math.max(marginX, rect.width - marginX),
    );
    let badgeY = clamp(
      projection.y -
        Math.max(
          36,
          this.targetApparentRadiusPixels(
            TARGET_BY_ID.get(MILITARY_SATELLITE_ID)!,
            body.position,
          ) + 18,
        ),
      marginTop,
      Math.max(marginTop, rect.height - marginBottom),
    );
    if (offscreen) {
      const horizontalScale =
        (rect.width * 0.5 - marginX) /
        Math.max(1, Math.abs(directionX));
      const verticalScale =
        (rect.height * 0.5 - marginBottom) /
        Math.max(1, Math.abs(directionY));
      const edgeScale = Math.max(
        0,
        Math.min(horizontalScale, verticalScale),
      );
      badgeX = centerX + directionX * edgeScale;
      badgeY = centerY + directionY * edgeScale;
    }
    this.militarySatelliteBadge.style.left =
      `${badgeX.toFixed(1)}px`;
    this.militarySatelliteBadge.style.top =
      `${badgeY.toFixed(1)}px`;
    this.militarySatelliteBadge.classList.toggle(
      "is-offscreen",
      offscreen,
    );
    this.militarySatelliteBadge.classList.toggle(
      "is-breaking",
      this.militarySatelliteBadgePulseS > 0 && !offscreen,
    );
    if (arrow !== null) {
      arrow.style.transform =
        `rotate(${(
          Math.atan2(directionY, directionX) *
            (180 / Math.PI) +
          90
        ).toFixed(1)}deg)`;
    }
    this.militarySatelliteBadge.setAttribute(
      "aria-label",
      this.militarySatelliteState.captured
        ? `군사위성 부품 ${removedParts}/${totalParts}, 탈취 완료`
        : `붉은 군사위성, 뜯은 부품 ${removedParts}/${totalParts}, ${currentPart?.label ?? "현재 부품"} 360도 선회 진행 ${Math.round(progress * 360)}도`,
    );
    this.militarySatelliteBadge.hidden = false;
  }

  private updateLabels(): void {
    const focusTargetId =
      this.focusTargetId() ??
      (this.orbitSafety.forecast === "inner-risk"
        ? this.recoveryAnchorId
        : null);
    if (
      !ORBIT_TARGET_PROTOTYPE_IDENTIFICATION_ENABLED ||
      focusTargetId === null
    ) {
      this.targetLabels.forEach((label) => label.setEnabled(false));
      return;
    }
    const camera = this.activeCamera();
    const viewportHeight = Math.max(
      1,
      this.canvas.getBoundingClientRect().height,
    );
    const cameraUp = camera.getDirection(Vector3.Up()).normalize();

    for (const definition of ALL_TARGETS) {
      const label = this.targetLabels.get(definition.id);
      if (!label) continue;
      if (definition.id === MILITARY_SATELLITE_ID) {
        label.setEnabled(false);
        continue;
      }
      const body = this.bodyByIdOrNull(definition.id);
      if (body === null || definition.id !== focusTargetId) {
        label.setEnabled(false);
        continue;
      }
      const projection = this.projectToScreen(body.position);
      if (!projection.visible || projection.occluded) {
        label.setEnabled(false);
        continue;
      }
      const bodyPosition = toBabylon(body.position);
      const labelWorldHeight = computePrototypeLabelWorldHeight({
        distanceFromCamera: Vector3.Distance(
          camera.position,
          bodyPosition,
        ),
        verticalFovRadians: camera.fov,
        viewportHeightPixels: viewportHeight,
        targetPixelHeight:
          ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT.apparentHeightPixels,
      });
      const visualDiameter =
        targetDimensions(definition).visualDiameter;
      label.scaling.setAll(labelWorldHeight);
      label.position.copyFrom(
        bodyPosition.add(
          cameraUp.scale(
            visualDiameter * 0.62 + labelWorldHeight * 0.75,
          ),
        ),
      );
      label.setEnabled(true);
    }
  }

  private updateMissileVisuals(): void {
    const threatVisualsEnabled = this.phase === "running";
    const warning = threatVisualsEnabled
      ? this.missileState.warning
      : null;
    if (warning) {
      this.missileWarningLine = MeshBuilder.CreateLines(
        "orbit-3d-missile-warning-line",
        {
          points: [
            toBabylon(warning.launchPosition),
            toBabylon(warning.predictedInterceptPosition),
          ],
          instance: this.missileWarningLine,
        },
        this.scene,
      );
      this.missileWarningLine.setEnabled(true);
      this.missileWarningMarker.position.copyFrom(
        toBabylon(warning.predictedInterceptPosition),
      );
      this.missileLaunchMarker.position.copyFrom(
        toBabylon(warning.launchPosition),
      );
      const warningPulse =
        1 + Math.sin(this.visualElapsedS * 12) * 0.18;
      this.missileWarningMarker.scaling.setAll(warningPulse);
      this.missileLaunchMarker.scaling.setAll(
        1 + Math.sin(this.visualElapsedS * 16) * 0.12,
      );
      this.missileWarningMarker.setEnabled(true);
      this.missileLaunchMarker.setEnabled(true);
    } else {
      this.missileWarningLine.setEnabled(false);
      this.missileWarningMarker.setEnabled(false);
      this.missileLaunchMarker.setEnabled(false);
    }

    const missile = threatVisualsEnabled
      ? this.missileState.missile
      : null;
    if (missile) {
      this.missileVisual.position.copyFrom(
        toBabylon(missile.position),
      );
      const forward = toBabylon(missile.velocity).normalize();
      const outward = toBabylon(missile.position).normalize();
      let right = Vector3.Cross(outward, forward);
      if (right.lengthSquared() < 1e-6) right = Vector3.Right();
      right.normalize();
      const up = Vector3.Cross(forward, right).normalize();
      this.missileVisual.rotationQuaternion =
        Quaternion.FromLookDirectionLH(forward.scale(-1), up);
      this.missileVisual.setEnabled(true);

      if (!this.paused && this.screenshotLayer.hidden) {
        this.missileTrail.shift();
        this.missileTrail.push(toBabylon(missile.position));
      }
      this.missileTrailLine = MeshBuilder.CreateLines(
        "orbit-3d-missile-trail",
        { points: this.missileTrail, instance: this.missileTrailLine },
        this.scene,
      );
      this.missileTrailLine.setEnabled(true);
    } else {
      this.missileVisual.setEnabled(false);
      this.missileTrailLine.setEnabled(false);
    }

    const detonation = threatVisualsEnabled
      ? this.missileState.detonation
      : null;
    if (detonation) {
      const progress =
        1 -
        clamp01(
          detonation.remainingSeconds /
            DEFAULT_ORBIT_MISSILE_TUNING.detonationSeconds,
        );
      this.missileDetonation.position.copyFrom(
        toBabylon(detonation.position),
      );
      this.missileDetonation.scaling.setAll(0.7 + progress * 3.2);
      this.missileDetonationMaterial.alpha = (1 - progress) * 0.9;
      this.missileDetonation.setEnabled(true);
    } else {
      this.missileDetonation.setEnabled(false);
    }
  }

  private updateDebrisVisuals(): void {
    const threatVisualsEnabled = this.phase === "running";
    const warning = threatVisualsEnabled
      ? this.debrisState.warning
      : null;
    if (warning) {
      this.debrisWarningLine = MeshBuilder.CreateDashedLines(
        "orbit-3d-debris-warning-line",
        {
          points: [
            toBabylon(warning.pathStart),
            toBabylon(warning.pathEnd),
          ],
          instance: this.debrisWarningLine,
        },
        this.scene,
      );
      this.debrisWarningLine.setEnabled(true);
      this.debrisWarningMarker.position.copyFrom(
        toBabylon(warning.interceptPosition),
      );
      const pulse =
        1 + Math.sin(this.visualElapsedS * 14) * 0.2;
      this.debrisWarningMarker.scaling.setAll(pulse);
      this.debrisWarningMarker.setEnabled(true);
    } else {
      this.debrisWarningLine.setEnabled(false);
      this.debrisWarningMarker.setEnabled(false);
    }

    const debris = threatVisualsEnabled
      ? this.debrisState.debris
      : null;
    if (debris) {
      this.debrisVisual.position.copyFrom(
        toBabylon(debris.position),
      );
      this.debrisVisual.scaling.setAll(
        debris.kind === "cluster"
          ? 1.65
          : debris.kind === "panel"
            ? 1.35
            : 1,
      );
      const forward = toBabylon(debris.velocity).normalize();
      const outward = toBabylon(debris.position).normalize();
      let right = Vector3.Cross(outward, forward);
      if (right.lengthSquared() < 1e-6) {
        right = Vector3.Right();
      }
      right.normalize();
      const up = Vector3.Cross(forward, right).normalize();
      this.debrisVisual.rotationQuaternion =
        Quaternion.FromLookDirectionLH(forward.scale(-1), up);
      this.debrisVisual.setEnabled(true);
    } else {
      this.debrisVisual.setEnabled(false);
    }
  }

  private updateDisruptionVisuals(): void {
    const tether = this.tetherDisruptionState;
    const tetherTarget =
      tether.phase === "warning" && tether.targetId !== null
        ? this.bodyByIdOrNull(tether.targetId)
        : null;
    if (
      tetherTarget !== null &&
      tether.warningStartedAtSeconds !== null &&
      tether.warningEndsAtSeconds !== null
    ) {
      const duration = Math.max(
        1e-6,
        tether.warningEndsAtSeconds -
          tether.warningStartedAtSeconds,
      );
      const progress = clamp01(
        (tether.elapsedSeconds -
          tether.warningStartedAtSeconds) /
          duration,
      );
      const start = tetherTarget.position;
      const end = this.playerBody().position;
      this.tetherDisruptionPulse.position.copyFrom(
        toBabylon(
          addVector3(
            start,
            scaleVector3(subtractVector3(end, start), progress),
          ),
        ),
      );
      this.tetherDisruptionPulse.scaling.setAll(
        0.85 + Math.sin(this.visualElapsedS * 18) * 0.18,
      );
      this.tetherDisruptionPulse.setEnabled(true);
    } else {
      this.tetherDisruptionPulse.setEnabled(false);
    }

    const ew = this.electronicWarfareState;
    if (
      this.phase === "running" &&
      ew.zone !== null &&
      (ew.phase === "warning" || ew.phase === "active")
    ) {
      this.ewZoneVisual.position.copyFrom(
        toBabylon(ew.zone.center),
      );
      const pulse =
        1 + Math.sin(this.visualElapsedS * 6) * 0.035;
      this.ewZoneVisual.scaling.setAll(pulse);
      this.ewZoneMaterial.alpha =
        ew.phase === "warning" ? 0.08 : ew.inside ? 0.2 : 0.13;
      this.ewZoneVisual.setEnabled(true);
      const camera = this.activeCamera();
      const zonePosition = toBabylon(ew.zone.center);
      const projection = this.projectToScreen(ew.zone.center);
      const labelWorldHeight = computePrototypeLabelWorldHeight({
        distanceFromCamera: Vector3.Distance(
          camera.position,
          zonePosition,
        ),
        verticalFovRadians: camera.fov,
        viewportHeightPixels: Math.max(
          1,
          this.canvas.getBoundingClientRect().height,
        ),
        targetPixelHeight: 72,
        minimumWorldHeight: 1.2,
        maximumWorldHeight: 12,
      });
      this.ewZoneLabel.scaling.setAll(labelWorldHeight);
      this.ewZoneLabel.position.copyFrom(
        zonePosition.add(
          camera
            .getDirection(Vector3.Up())
            .normalize()
            .scale(
              this.electronicWarfareTuning.zoneRadius +
                labelWorldHeight * 0.85,
            ),
        ),
      );
      this.ewZoneLabel.setEnabled(
        projection.visible && !projection.occluded,
      );
    } else {
      this.ewZoneVisual.setEnabled(false);
      this.ewZoneLabel.setEnabled(false);
    }
  }

  private updateSelection(preferProjected = false): void {
    const candidates = this.targetReadabilityCandidates();
    let exactPickedId: string | null = null;
    if (!preferProjected) {
      const pick = this.scene.pick(
        this.pointerCanvas.x,
        this.pointerCanvas.y,
        (mesh) => {
          const targetId = mesh.metadata?.hookTargetId;
          return (
            typeof targetId === "string" &&
            this.bodyByIdOrNull(targetId) !== null &&
            !this.driftPendingOffers.has(targetId)
          );
        },
        false,
        this.activeCamera(),
      );
      const pickedId =
        pick?.hit &&
        typeof pick.pickedMesh?.metadata?.hookTargetId === "string"
          ? (pick.pickedMesh.metadata.hookTargetId as string)
          : null;
      const pickedCandidate = pickedId
        ? candidates.find(({ id }) => id === pickedId)
        : undefined;
      if (
        pickedCandidate?.active === true &&
        pickedCandidate.visible &&
        !pickedCandidate.occluded &&
        classifyOrbitTargetDistance(
          pickedCandidate.worldDistance,
          this.effectiveHookRange(),
          DEFAULT_ORBIT_TARGET_READABILITY_CONFIG.nearOutMargin,
        ) !== "far"
      ) {
        exactPickedId = pickedCandidate.id;
      }
    }

    const projectedSelection = selectOrbitTouchTarget(
      candidates,
      this.pointerCanvas,
      {
        hookRange: this.effectiveHookRange(),
        focusedTargetId: this.selectedTarget,
      },
    );
    this.selectedTarget =
      exactPickedId ?? projectedSelection?.id ?? null;
    this.updateReticleState();
  }

  private updateReticleState(): void {
    this.reticle.style.left = `${this.pointerCanvas.x.toFixed(1)}px`;
    this.reticle.style.top = `${this.pointerCanvas.y.toFixed(1)}px`;
    const selectedBody = this.selectedTarget
      ? this.bodyByIdOrNull(this.selectedTarget)
      : null;
    const selectedDistance =
      selectedBody === null
        ? null
        : magnitudeVector3(
            subtractVector3(
              selectedBody.position,
              this.playerBody().position,
            ),
          );
    const selectedBand =
      selectedDistance === null
        ? null
        : classifyOrbitTargetDistance(
            selectedDistance,
            this.effectiveHookRange(),
            DEFAULT_ORBIT_TARGET_READABILITY_CONFIG.nearOutMargin,
          );
    if (this.selectedTarget !== null && selectedBody === null) {
      this.selectedTarget = null;
    }
    this.reticle.classList.toggle(
      "is-lock",
      this.selectedTarget !== null,
    );
    const selectedDefinition = this.selectedTarget
      ? TARGET_BY_ID.get(this.selectedTarget)
      : undefined;
    this.reticle.classList.toggle(
      "is-danger",
      selectedDefinition?.interaction === "anchor",
    );
    this.reticle.classList.toggle(
      "is-out-of-range",
      selectedBand !== null && selectedBand !== "in-range",
    );
    const reticleLabel = this.reticle.querySelector("span");
    if (reticleLabel) {
      const roundedDistance =
        selectedDistance === null ? null : Math.round(selectedDistance);
      const roleText =
        this.selectedTarget === MILITARY_SATELLITE_ID
          ? `군사위성 ${this.militarySatelliteState.removedParts}/${DEFAULT_MILITARY_SATELLITE_TUNING.totalParts}`
          : selectedDefinition?.interaction === "anchor"
          ? "금지 앵커"
          : selectedDefinition
            ? "먹이"
            : null;
      reticleLabel.textContent =
        roleText !== null && roundedDistance !== null
          ? `${roleText} · ${roundedDistance} / ${HOOK_RANGE} GU${
              selectedBand === "in-range" ? "" : " · 사거리 밖"
            }`
          : "3D LOCK";
    }
  }

  private updateAimVisual(): void {
    const activeTargetId = this.focusTargetId();
    if (activeTargetId) {
      const target = this.bodyByIdOrNull(activeTargetId);
      if (target === null) {
        this.selectionMarker.setEnabled(false);
        this.aimLine.setEnabled(false);
        return;
      }
      const definition = TARGET_BY_ID.get(activeTargetId);
      this.selectionMarker.position.copyFrom(toBabylon(target.position));
      const pulse = 1 + Math.sin(this.visualElapsedS * 6) * 0.08;
      const camera = this.activeCamera();
      const viewportHeight = Math.max(
        1,
        this.canvas.getBoundingClientRect().height,
      );
      const minimumScreenDiameter = computePrototypeLabelWorldHeight({
        distanceFromCamera: Vector3.Distance(
          camera.position,
          toBabylon(target.position),
        ),
        verticalFovRadians: camera.fov,
        viewportHeightPixels: viewportHeight,
        targetPixelHeight: TARGET_SELECTION_PIXEL_DIAMETER,
        minimumWorldHeight: 1,
        maximumWorldHeight: 22,
      });
      const bodyEnvelope = definition
        ? targetDimensions(definition).visualDiameter * 1.4
        : 8;
      this.selectionMarker.scaling.setAll(
        pulse * Math.max(minimumScreenDiameter, bodyEnvelope),
      );
      if (definition) {
        const roleColor = color(TARGET_ROLE_COLORS[definition.interaction]);
        const material = this.selectionMarker
          .material as StandardMaterial | null;
        material?.diffuseColor.copyFrom(roleColor);
        material?.emissiveColor.copyFrom(roleColor);
      }
      this.selectionMarker.setEnabled(true);
    } else {
      this.selectionMarker.setEnabled(false);
    }

    if (this.grappleState === "idle" && this.selectedTarget) {
      const player = toBabylon(this.playerBody().position);
      const selectedBody = this.bodyByIdOrNull(this.selectedTarget);
      if (selectedBody === null) {
        this.selectedTarget = null;
        this.aimLine.setEnabled(false);
        return;
      }
      const target = toBabylon(selectedBody.position);
      const definition = TARGET_BY_ID.get(this.selectedTarget);
      const distance = Vector3.Distance(player, target);
      const inRange = distance <= this.effectiveHookRange();
      this.aimLine = MeshBuilder.CreateLines(
        "orbit-3d-aim-line",
        { points: [player, target], instance: this.aimLine },
        this.scene,
      );
      this.aimLine.color = color(
        definition
          ? TARGET_ROLE_COLORS[definition.interaction]
          : "#6de8ff",
      );
      this.aimLine.alpha = inRange ? 0.48 : 0.2;
      this.aimLine.setEnabled(true);
    } else {
      this.aimLine.setEnabled(false);
    }
  }

  private updateRopeVisual(): void {
    if (this.grappleState === "idle") {
      this.ropeTube.setEnabled(false);
      this.hookHead.setEnabled(false);
      return;
    }
    const player = this.playerBody();
    let end: PhysicsVector3;
    if (this.grappleState === "flying") {
      const progress = clamp01(
        this.hookFlightElapsedS /
          Math.max(0.001, this.hookFlightDurationS),
      );
      end = lerpPhysicsVector(
        this.hookFlightStart,
        this.hookFlightEnd,
        progress,
      );
    } else {
      const targetId = this.simulation.hook?.bodyBId;
      const target = targetId
        ? this.bodyByIdOrNull(targetId)
        : null;
      end = target?.position ?? player.position;
    }

    this.ropeTube = MeshBuilder.CreateTube(
      "orbit-3d-hook-rope",
      {
        path: [toBabylon(player.position), toBabylon(end)],
        radius: 0.18,
        tessellation: 6,
        instance: this.ropeTube,
      },
      this.scene,
    );
    const ratio = clamp01(this.currentTension / DISPLAY_TENSION_MAX);
    const ropeColor =
      ratio < 0.55
        ? Color3.Lerp(color("#68e6ff"), color("#ffd166"), ratio / 0.55)
        : Color3.Lerp(
            color("#ffd166"),
            color("#ff645e"),
            (ratio - 0.55) / 0.45,
          );
    const material = this.ropeTube.material as StandardMaterial;
    material.diffuseColor.copyFrom(ropeColor);
    material.emissiveColor.copyFrom(ropeColor);
    this.ropeTube.setEnabled(true);
    this.hookHead.position.copyFrom(toBabylon(end));
    this.hookHead.setEnabled(true);
  }

  private updateTrajectoryVisual(): void {
    const points = this.releaseTrajectory().map((sample) =>
      toBabylon(sample.position),
    );
    this.trajectoryLine = MeshBuilder.CreateLines(
      "orbit-3d-release-trajectory",
      { points, instance: this.trajectoryLine },
      this.scene,
    );
  }

  private updateTrailVisual(deltaS: number): void {
    if (this.phase !== "running" || this.paused) return;
    const targetId = this.simulation.hook?.bodyBId ?? null;
    const target =
      targetId === null ? undefined : TARGET_BY_ID.get(targetId);
    const pullDriveActive =
      this.grappleState === "latched" &&
      this.pointerHeld &&
      target?.interaction !== "anchor";
    const speed = magnitudeVector3(this.playerBody().velocity);
    this.trailLine.alpha = pullDriveActive
      ? 0.9
      : this.feedbackPulseRemainingS > 0
        ? 0.62
        : speed > TUNING.orbit.circularSpeed * 1.5
          ? 0.5
          : 0.34;
    this.trailSampleAccumulatorS += deltaS;
    const sampleIntervalS = pullDriveActive ? 0.035 : 0.075;
    if (this.trailSampleAccumulatorS < sampleIntervalS) return;
    this.trailSampleAccumulatorS %= sampleIntervalS;
    this.trail.shift();
    this.trail.push(toBabylon(this.playerBody().position));
    this.trailLine = MeshBuilder.CreateLines(
      "orbit-3d-player-trail",
      { points: this.trail, instance: this.trailLine },
      this.scene,
    );
  }

  private syncTimeLimitButton(): void {
    const unlimited = !this.timeLimitEnabled;
    this.timeLimitButton.textContent = unlimited
      ? "DEBUG · 시간 제한 OFF · ∞"
      : "DEBUG · 시간 제한 ON · 5:00";
    this.timeLimitButton.classList.toggle("is-unlimited", unlimited);
    this.timeLimitButton.setAttribute(
      "aria-pressed",
      String(unlimited),
    );
    this.timeLimitButton.setAttribute(
      "aria-label",
      unlimited
        ? "디버그 시간 제한 없음. 누르면 5분 제한 켜기"
        : "5분 시간 제한 켜짐. 누르면 디버그 시간 제한 없애기",
    );
  }

  private toggleTimeLimit(): void {
    this.timeLimitEnabled = !this.timeLimitEnabled;
    this.syncTimeLimitButton();
    this.lastTransition = this.timeLimitEnabled
      ? "time-limit:on"
      : "time-limit:off";
    this.services.toast(
      this.timeLimitEnabled
        ? "플레이 시간 제한: 5분"
        : "디버그 시간 제한 없음: 타이머로 종료되지 않습니다.",
      2400,
    );
    this.updateHud(true);
  }

  private updateHud(force = false): void {
    const elapsed = this.simulation.elapsedSeconds;
    const remainingTime = this.remainingTimeSeconds();
    const targetId =
      this.simulation.hook?.bodyBId ??
      this.pendingTargetId ??
      this.selectedTarget;
    const key =
      `${this.phase}:${this.paused}:${this.grappleState}:${targetId ?? "none"}:` +
      `${this.resources}:${this.durability.current}:${this.flowMultiplier.toFixed(1)}:` +
      `${this.missileState.phase}:${this.timeLimitEnabled}:${this.lastTransition}:` +
      `${this.nitrogenState.phase}:${this.nitrogenState.fuel.toFixed(1)}:` +
      `${this.orbitSafety.forecast}:${this.orbitSafety.recoveryPhase}:${this.dangerExposureS.toFixed(2)}:` +
      `${this.orbitGuardrailState.phase}:${this.orbitGuardrailState.risk.toFixed(2)}:` +
      `${this.debrisState.phase}:${this.debrisState.lastEvent?.type ?? "none"}:` +
      `${this.tetherDisruptionState.phase}:${this.electronicWarfareState.phase}:${this.electronicWarfareState.inside}:` +
      `${this.recoveryAnchorId ?? "no-recovery-anchor"}:` +
      `${this.runProgression.assemblyLevel}:${this.runProgression.assemblyProgress}:` +
      `${this.runProgression.pendingBlueprintChoices}:${this.runProgression.installedMilitaryModules.join(",")}:` +
      `${this.missileInterceptorCooldownS.toFixed(1)}:` +
      `${Object.values(this.runProgression.upgradeRanks).join(",")}:${this.bossStageState.phase}:` +
      `${this.militarySatelliteState.removedParts}:${this.militarySatelliteState.currentPartOrbitRadians.toFixed(3)}:` +
      `${this.militarySatelliteState.reattachCooldownSeconds.toFixed(2)}:${this.militarySatelliteState.captured}:` +
      `${this.driftSoftlockState.stage}:${this.driftSoftlockState.strandedSeconds.toFixed(2)}:` +
      `${this.driftGuidanceTargetId ?? "no-drift-guidance"}`;
    if (
      !force &&
      key === this.lastHudKey &&
      elapsed - this.lastHudUpdateS < 0.08
    ) {
      return;
    }
    this.lastHudKey = key;
    this.lastHudUpdateS = elapsed;

    const player = this.playerBody();
    const radius = magnitudeVector3(player.position);
    const speed = magnitudeVector3(player.velocity);
    const progress =
      this.lapProgress.furthestForwardAngleRadians / TAU;
    const warningRemainingS = this.missileState.warning
      ? Math.max(
          0,
          this.missileState.warning.launchAtSeconds -
            this.missileState.elapsedSeconds,
        )
      : null;
    const missileDistance = this.missileState.missile
      ? magnitudeVector3(
          subtractVector3(
            this.missileState.missile.position,
            player.position,
          ),
        )
      : null;
    const debrisWarningRemainingS = this.debrisState.warning
      ? Math.max(
          0,
          this.debrisState.warning.launchAtSeconds -
            this.debrisState.elapsedSeconds,
        )
      : null;
    const debrisDistance = this.debrisState.debris
      ? magnitudeVector3(
          subtractVector3(
            this.debrisState.debris.position,
            player.position,
          ),
        )
      : null;
    const defenseReadout =
      this.militarySatelliteState.captured
        ? "SECURED"
        : this.bossStageEnabled &&
            this.bossStageState.phase === "preparation"
          ? "DORMANT"
          : this.bossStageEnabled &&
              this.bossStageState.phase === "signal-ready"
            ? "CALL READY"
        : warningRemainingS !== null
        ? `LOCK ${warningRemainingS.toFixed(1)}s`
        : missileDistance !== null
          ? `INBOUND ${missileDistance.toFixed(0)}`
          : debrisWarningRemainingS !== null
            ? `DEBRIS ${debrisWarningRemainingS.toFixed(1)}s`
            : debrisDistance !== null
              ? `DEBRIS ${debrisDistance.toFixed(0)}`
          : `SCAN ${Math.max(0, this.missileState.nextLaunchAtSeconds - this.missileState.elapsedSeconds - DEFAULT_ORBIT_MISSILE_TUNING.warningSeconds).toFixed(1)}s`;
    const extractionReadout =
      this.resources >= this.collectionGoal
        ? Math.max(
            0,
            this.extractionUnlockSeconds -
              this.simulation.elapsedSeconds,
          ).toFixed(1)
        : "LOCKED";
    const timerReadout =
      remainingTime === null ? "∞ · DEBUG" : `${remainingTime.toFixed(1)}s`;
    const hullReadout =
      `${"◆".repeat(this.durability.current)}` +
      `${"◇".repeat(this.durability.maximum - this.durability.current)}`;
    this.hudTelemetry.innerHTML = `
      <div><span>${this.stageProfile.displayName}</span><b>${timerReadout}</b></div>
      <div><span>SCRAP${this.bossStageEnabled ? " BONUS" : ""}</span><b>${this.resources} / ${this.collectionGoal}</b></div>
      <div><span>${this.bossStageEnabled ? "CORE" : "EXTRACT"}</span><b>${this.bossStageEnabled ? `${this.militarySatelliteState.removedParts}/5` : `${extractionReadout}${extractionReadout === "LOCKED" ? "" : "s"}`}</b></div>
      <div><span>DEFENSE</span><b>${defenseReadout}</b></div>
      <div><span>FLOW</span><b>×${this.flowMultiplier.toFixed(1)}</b></div>
      <div><span>SCORE</span><b>${this.score}</b></div>
      <div><span>VIEW</span><b>${this.cameraMode}</b></div>
      <div><span>ORBIT / R</span><b>${Math.max(0, progress).toFixed(2)} / ${radius.toFixed(0)}</b></div>
      <div><span>SPEED</span><b>${speed.toFixed(1)} GU/s</b></div>
    `;
    this.hudHull.innerHTML = `
      <span class="orbit-hook-stage-profile is-${this.stageProfile.id}">${this.stageProfile.displayName} STAGE</span>
      <i aria-hidden="true">·</i>
      <span>HULL</span>
      <b>${hullReadout}</b>
      <small>${this.durability.current}/${this.durability.maximum}</small>
    `;
    this.hudHull.classList.toggle(
      "is-critical",
      this.durability.current <= 1,
    );
    this.hudHull.setAttribute(
      "aria-label",
      `${this.stageProfile.displayName} 스테이지, 선체 내구도 ${this.durability.current}/${this.durability.maximum}`,
    );
    const assemblyRequirement = orbitAssemblyRequirement(
      this.runProgression.assemblyLevel,
    );
    const assemblyPercent = clamp01(
      this.runProgression.assemblyProgress / assemblyRequirement,
    );
    const blueprintChoices = [...this.blueprintChoicesByTarget]
      .map(
        ([targetId, choice]) =>
          `${targetId === BLUEPRINT_CAPSULE_IDS[0] ? "A" : "B"} ${choice.label} Mk${this.runProgression.upgradeRanks[choice.id] + 1}`,
      )
      .join(" · ");
    this.hudAssembly.innerHTML = `
      <div><span>ASSEMBLY</span><b>Lv.${this.runProgression.assemblyLevel}</b></div>
      <em><i style="width:${(assemblyPercent * 100).toFixed(1)}%"></i></em>
      <small>${this.runProgression.assemblyProgress.toFixed(0)} / ${assemblyRequirement} · 구조 ${this.runProgression.materialAffinities.structure.toFixed(0)} · 회로 ${this.runProgression.materialAffinities.circuit.toFixed(0)} · 추진 ${this.runProgression.materialAffinities.propellant.toFixed(0)}</small>
      ${blueprintChoices ? `<strong>${blueprintChoices}</strong>` : ""}
    `;
    this.hudAssembly.classList.toggle(
      "has-choice",
      this.blueprintChoicesByTarget.size > 0,
    );
    this.hudAssembly.setAttribute(
      "aria-label",
      `조립 레벨 ${this.runProgression.assemblyLevel}, 진행도 ${this.runProgression.assemblyProgress}/${assemblyRequirement}${blueprintChoices ? `, 선택지 ${blueprintChoices}` : ""}`,
    );
    const moduleSlots = [
      ["sensor-panel", "SENSOR"],
      ["outer-armor", "ARMOR"],
      [
        "missile-pod",
        this.runProgression.installedMilitaryModules.includes(
          "missile-pod",
        )
          ? this.missileInterceptorCooldownS > 0
            ? `INT ${Math.ceil(this.missileInterceptorCooldownS)}s`
            : "INT READY"
          : "INTERCEPT",
      ],
      ["attitude-control", "ATTITUDE"],
      ["central-core", "CORE"],
    ] as const;
    this.hudModules.innerHTML = `
      <span>MILITARY MODULES</span>
      <div>${moduleSlots
        .map(
          ([id, label]) =>
            `<i class="${this.runProgression.installedMilitaryModules.includes(id) ? "is-installed" : ""}">${label}</i>`,
        )
        .join("")}</div>
    `;
    const nitrogenPercent = clamp01(
      this.nitrogenState.fuel / this.nitrogenState.maxFuel,
    );
    const remainingDeltaV = nitrogenDeltaVRemaining(
      this.nitrogenState,
      this.effectiveNitrogenTuning(),
    );
    const nitrogenEligibility = this.nitrogenEligibility(
      this.orbitSafety,
    );
    this.nitrogenFill.style.width =
      `${(nitrogenPercent * 100).toFixed(1)}%`;
    this.nitrogenValue.textContent =
      `${Math.round(nitrogenPercent * 100)}%`;
    this.nitrogenDeltaV.textContent =
      this.electronicWarfareState.inside
        ? `Δv ${remainingDeltaV.toFixed(1)} GU/s · EW JAMMED`
        : `Δv ${remainingDeltaV.toFixed(1)} GU/s · +${(
            NITROGEN_RECOVERY.autoRechargeFractionPerSecond * 100
          ).toFixed(0)}%/s`;
    this.hudNitrogen.classList.toggle(
      "is-burning",
      this.nitrogenState.phase === "burning",
    );
    this.hudNitrogen.classList.toggle(
      "is-low",
      this.nitrogenState.fuel <= 25 && this.nitrogenState.fuel > 0,
    );
    this.hudNitrogen.classList.toggle(
      "is-empty",
      this.nitrogenState.fuel <= 0,
    );
    this.hudNitrogen.classList.toggle(
      "is-ready",
      nitrogenEligibility.allowed && this.nitrogenState.fuel > 0,
    );
    this.hudNitrogen.classList.toggle(
      "is-blocked",
      this.nitrogenState.phase === "blocked",
    );
    this.nitrogenButton.disabled = this.nitrogenState.fuel <= 0;
    this.nitrogenButton.setAttribute(
      "aria-pressed",
      String(this.nitrogenState.phase === "burning"),
    );
    this.nitrogenButton.setAttribute(
      "aria-label",
      nitrogenEligibility.allowed
        ? `질소 역분사 가능, 연료 ${Math.round(nitrogenPercent * 100)}퍼센트`
        : `속도가 너무 낮아 질소 역분사 사용 불가, 연료 ${Math.round(nitrogenPercent * 100)}퍼센트`,
    );

    const missileThreatActive =
      this.phase === "running" &&
      (warningRemainingS !== null || missileDistance !== null);
    const missileEvasionLabel = this.missileEvasionChoices()
      .map((id) => TARGET_BY_ID.get(id)?.shortLabel ?? id)
      .join(" / ");
    const debrisThreatActive =
      this.phase === "running" &&
      (debrisWarningRemainingS !== null || debrisDistance !== null);
    const tetherThreatActive =
      this.phase === "running" &&
      this.tetherDisruptionState.phase === "warning";
    const ewThreatActive =
      this.phase === "running" &&
      (this.electronicWarfareState.phase === "warning" ||
        this.electronicWarfareState.phase === "active");
    this.missileAlert.hidden =
      !missileThreatActive &&
      !debrisThreatActive &&
      !tetherThreatActive &&
      !ewThreatActive;
    this.missileAlert.classList.toggle(
      "is-inbound",
      missileDistance !== null,
    );
    this.missileAlert.classList.toggle(
      "is-debris",
      !missileThreatActive &&
        !tetherThreatActive &&
        debrisThreatActive,
    );
    this.missileAlert.classList.toggle(
      "is-tether",
      !missileThreatActive && tetherThreatActive,
    );
    this.missileAlert.classList.toggle(
      "is-ew",
      !missileThreatActive &&
        !tetherThreatActive &&
        !debrisThreatActive &&
        ewThreatActive,
    );
    if (missileThreatActive) {
      this.missileAlert.innerHTML = warningRemainingS !== null
        ? `
          <small>MIL-SAT DEFENSE · TARGET LOCK</small>
          <strong>MISSILE WARNING</strong>
          <span>${warningRemainingS.toFixed(1)}s · ${missileEvasionLabel || "내측/외측 표식"} 중 하나로 궤도를 변경</span>
        `
        : `
          <small>MIL-SAT DEFENSE · INBOUND</small>
          <strong>MISSILE ${missileDistance?.toFixed(1)} GU</strong>
          <span>유도 한계 밖으로 급선회</span>
        `;
    } else if (tetherThreatActive) {
      const remaining = Math.max(
        0,
        (this.tetherDisruptionState.warningEndsAtSeconds ?? 0) -
          this.tetherDisruptionState.elapsedSeconds,
      );
      this.missileAlert.innerHTML = `
        <small>TETHER COUNTERMEASURE · REVERSE CURRENT</small>
        <strong>HOOK CUT ${remaining.toFixed(1)}s</strong>
        <span>붉은 펄스가 닿기 전에 갈고리를 해제</span>
      `;
    } else if (debrisThreatActive) {
      const debrisKind =
        this.debrisState.warning?.kind ??
        this.debrisState.debris?.kind ??
        "light";
      this.missileAlert.innerHTML =
        debrisWarningRemainingS !== null
          ? `
            <small>ORBITAL DEBRIS · CROSSING PATH</small>
            <strong>${debrisKind.toUpperCase()} DEBRIS WARNING</strong>
            <span>${debrisWarningRemainingS.toFixed(1)}s · 주황 진행선을 벗어나세요</span>
          `
          : `
            <small>ORBITAL DEBRIS · INBOUND</small>
            <strong>${debrisKind.toUpperCase()} DEBRIS ${debrisDistance?.toFixed(1)} GU</strong>
            <span>갈고리로 교차 지점을 회피</span>
          `;
    } else if (ewThreatActive) {
      const zone = this.electronicWarfareState.zone;
      const remaining =
        zone === null
          ? 0
          : this.electronicWarfareState.phase === "warning"
            ? Math.max(
                0,
                zone.activatesAtSeconds -
                  this.electronicWarfareState.elapsedSeconds,
              )
            : Math.max(
                0,
                zone.endsAtSeconds -
                  this.electronicWarfareState.elapsedSeconds,
              );
      this.missileAlert.innerHTML = `
        <small>ELECTRONIC WARFARE · ${this.electronicWarfareState.inside ? "SIGNAL JAMMED" : "ZONE DEPLOYED"}</small>
        <strong>EW ${remaining.toFixed(1)}s</strong>
        <span>${this.electronicWarfareState.inside ? "N₂ 자동 충전 및 원거리 표식 차단" : "보라색 구역을 우회하세요"}</span>
      `;
    }

    const target = targetId
      ? TARGET_BY_ID.get(targetId)
      : undefined;
    const targetBody = targetId
      ? this.bodyByIdOrNull(targetId)
      : null;
    const targetApproach =
      target?.interaction === "anchor" && targetBody !== null
        ? computeCollisionApproach(
            player,
            TUNING.objectScales.playerDrone.collisionRadius,
            targetBody,
            TUNING.objectScales[target.scaleId].collisionRadius,
            CONTACT_TOLERANCE,
          )
        : null;
    const militarySatelliteLatched =
      this.grappleState === "latched" &&
      targetId === MILITARY_SATELLITE_ID;
    const militarySatellitePart = militarySatelliteCurrentPart(
      this.militarySatelliteState,
    );
    const militarySatelliteProgress = militarySatelliteTearProgress(
      this.militarySatelliteState,
      DEFAULT_MILITARY_SATELLITE_TUNING,
    );
    const recoveryAnchorDefinition = this.recoveryAnchorId
      ? TARGET_BY_ID.get(this.recoveryAnchorId)
      : undefined;
    const recoveryAnchorBody = this.recoveryAnchorId
      ? this.bodyByIdOrNull(this.recoveryAnchorId)
      : null;
    const recoveryAnchorDistance =
      recoveryAnchorBody === null
        ? null
        : magnitudeVector3(
            subtractVector3(
              recoveryAnchorBody.position,
              player.position,
            ),
          );
    if (this.nitrogenState.phase === "burning") {
      this.hudStatus.innerHTML = `
        <strong>N₂ 역분사 · 현재 속도 ${speed.toFixed(1)} GU/s · 연료 ${Math.round(nitrogenPercent * 100)}%</strong>
        <span>현재 속도의 반대 방향으로 감속 중입니다. 입력 해제·연료 소진·연속 분사 한계에서 멈춥니다.</span>
      `;
    } else if (this.electronicWarfareState.inside) {
      this.hudStatus.innerHTML = `
        <strong>EW JAMMED · N₂ 자동 충전 정지</strong>
        <span>갈고리와 N₂ 입력은 정상입니다. 보라색 구역을 벗어나면 충전과 원거리 표식이 즉시 복구됩니다.</span>
      `;
    } else if (this.orbitGuardrailState.phase === "rescue") {
      this.hudStatus.innerHTML = `
        <strong>EMERGENCY ORBIT RECOVERY · 보호 ${this.orbitGuardrailState.rescueProtectionRemainingSeconds.toFixed(1)}초</strong>
        <span>플레이 영역 밖 표류를 막기 위해 활동 궤도로 자동 복귀했습니다. HULL·점수 비용은 없습니다.</span>
      `;
    } else if (this.orbitGuardrailState.phase === "guard") {
      this.hudStatus.innerHTML = `
        <strong>ORBIT GUARD · 경계 활주 중</strong>
        <span>총속도는 유지하면서 이탈 방향만 궤도 경계의 접선 방향으로 돌립니다.</span>
      `;
    } else if (this.orbitGuardrailState.phase === "assist") {
      this.hudStatus.innerHTML = `
        <strong>ORBIT ASSIST · 방향 보정 중</strong>
        <span>속력을 줄이지 않고 이탈 방향만 서서히 안전한 궤도 방향으로 돌립니다.</span>
      `;
    } else if (
      this.orbitSafety.recoveryPhase === "committed" &&
      this.orbitSafety.actualZone !== "nominal"
    ) {
      this.hudStatus.innerHTML = `
        <strong>회수 궤도 확보 · 복귀 중 · 위험 ${this.dangerExposureS.toFixed(1)} / ${DANGER_GRACE_SECONDS.toFixed(1)}초</strong>
        <span>위험 게이지가 동결됐습니다. 활동 띠에 돌아오면 두 배 속도로 감소합니다.</span>
      `;
    } else if (this.dangerState !== "safe") {
      const warning =
        this.dangerState === "inner-warning"
          ? "재진입 위험"
          : this.dangerState === "unbound"
            ? "비결합 탈출 궤도"
            : "외측 이탈 위험";
      this.hudStatus.innerHTML = `
        <strong>${warning} · ${this.dangerExposureS.toFixed(1)} / ${DANGER_GRACE_SECONDS.toFixed(1)}초</strong>
        <span>${
          this.dangerState === "inner-warning"
            ? recoveryAnchorDefinition && recoveryAnchorDistance !== null
              ? `N₂를 직접 쓰거나 주황 점멸 ${recoveryAnchorDefinition.label} (${recoveryAnchorDistance.toFixed(0)} GU)를 이용하세요.`
              : "N₂를 직접 쓰거나 바깥 방향 회수 앵커를 찾으세요."
            : "SPACE 또는 오른쪽 N₂ 버튼을 눌러 현재 속도를 줄이세요."
        }</span>
      `;
    } else if (debrisWarningRemainingS !== null) {
      this.hudStatus.innerHTML = `
        <strong>⚠ 고속 파편 교차 · ${debrisWarningRemainingS.toFixed(1)}초 후 진입</strong>
        <span>주황 진행선 밖의 먹이 또는 앵커를 한 번 잡아 경로를 바꾸세요.</span>
      `;
    } else if (debrisDistance !== null) {
      this.hudStatus.innerHTML = `
        <strong>⚠ 고속 파편 통과 중 · ${debrisDistance.toFixed(1)} GU</strong>
        <span>큰 물리 반동 없이 HULL 1 피해를 줍니다. 진행선으로 돌아가지 마세요.</span>
      `;
    } else if (this.blueprintChoicesByTarget.size > 0) {
      const choices = [...this.blueprintChoicesByTarget].map(
        ([choiceTargetId, choice]) =>
          `${choiceTargetId === BLUEPRINT_CAPSULE_IDS[0] ? "A" : "B"} ${choice.label} Mk${this.runProgression.upgradeRanks[choice.id] + 1}`,
      );
      this.hudStatus.innerHTML = `
        <strong>청사진 선택 · ${choices.join(" / ")}</strong>
        <span>보라색 캡슐 하나를 끝까지 당기면 선택하지 않은 캡슐은 사라집니다.</span>
      `;
    } else if (
      this.bossStageEnabled &&
      this.bossStageState.phase === "signal-ready"
    ) {
      this.hudStatus.innerHTML = `
        <strong>군사위성 조기 호출 신호 준비</strong>
        <span>자홍색 신호 캡슐을 당겨 지금 보스를 호출하거나 ${Math.max(0, this.bossStageState.autoSpawnAtSeconds - elapsed).toFixed(0)}초까지 준비하세요.</span>
      `;
    } else if (militarySatelliteLatched) {
      this.hudStatus.innerHTML = `
        <strong>360° 뜯기 기동 · ${militarySatellitePart?.label ?? "코어"} · ${(militarySatelliteProgress * 360).toFixed(0)}° / 360°</strong>
        <span>계속 누르고 있으세요. 한 바퀴 뒤 자동 해제되면 손을 떼고 다시 눌러 다음 부품을 뜯습니다.</span>
      `;
    } else if (this.militaryAwaitingRepress) {
      const cooldown =
        this.militarySatelliteState.reattachCooldownSeconds;
      this.hudStatus.innerHTML = this.pointerHeld
        ? `
          <strong>부품 분리 완료 · 버튼에서 손을 떼세요</strong>
          <span>갈고리가 자동 해제됐습니다. 손을 뗀 다음 붉은 군사위성을 다시 누르세요.</span>
        `
        : cooldown > 0
          ? `
            <strong>다음 부품 준비 · ${cooldown.toFixed(1)}초</strong>
            <span>재동기화가 끝나면 붉은 군사위성을 다시 눌러 360° 선회하세요.</span>
          `
          : `
            <strong>다시 누르기 · 다음 부품 ${this.militarySatelliteState.removedParts + 1}/5</strong>
            <span>붉은 군사위성을 눌러 갈고리를 다시 걸고, 누른 채 한 바퀴 도세요.</span>
          `;
    } else if (warningRemainingS !== null) {
      this.hudStatus.innerHTML = `
        <strong>⚠ 지구 방위군 조준 · 발사 ${warningRemainingS.toFixed(1)}초</strong>
        <span>먹이 또는 앵커에 갈고리를 걸어 현재 진행선을 벗어나세요.</span>
      `;
    } else if (missileDistance !== null) {
      this.hudStatus.innerHTML = `
        <strong>⚠ 미사일 접근 · ${missileDistance.toFixed(1)} GU</strong>
        <span>초기 유도 0.9초가 끝나기 전에 크게 궤도를 꺾으면 회피할 수 있습니다.</span>
      `;
    } else if (
      this.driftGuidanceTargetId !== null &&
      this.driftRescueTargetIds.has(this.driftGuidanceTargetId)
    ) {
      const driftDefinition = TARGET_BY_ID.get(
        this.driftGuidanceTargetId,
      );
      const pending = this.driftPendingOffers.get(
        this.driftGuidanceTargetId,
      );
      this.hudStatus.innerHTML = pending
        ? `
          <strong>구조 신호 동기화 · ${Math.max(0, pending.activateAtSeconds - this.simulation.elapsedSeconds).toFixed(1)}초</strong>
          <span>표시 방향에 먹이와 앵커 선택지를 배치하고 있습니다.</span>
        `
        : `
          <strong>구조 선택지 확보 · ${driftDefinition?.interaction === "anchor" ? "황색 앵커" : "청록 먹이"}</strong>
          <span>표시 방향으로 시야를 돌려 직접 갈고리를 거세요. 자동으로 이동하지 않습니다.</span>
        `;
    } else if (
      this.driftSoftlockState.stage === "scanning" ||
      this.driftSoftlockState.stage === "rebase-pending"
    ) {
      this.hudStatus.innerHTML = `
        <strong>주변 갈고리 신호 탐색 · ${this.driftSoftlockState.strandedSeconds.toFixed(1)}초</strong>
        <span>현재와 3초 접근 경로에 잡을 대상이 없어 구조 선택지를 찾고 있습니다.</span>
      `;
    } else if (
      !this.bossStageEnabled &&
      this.resources >= this.collectionGoal &&
      this.simulation.elapsedSeconds < this.extractionUnlockSeconds
    ) {
      this.hudStatus.innerHTML = `
        <strong>자원 목표 확보 · 추출 동기화 ${(this.extractionUnlockSeconds - this.simulation.elapsedSeconds).toFixed(1)}초</strong>
        <span>지구 방위 미사일을 피하면서 자원을 보존하세요.</span>
      `;
    } else if (this.phase === "ready") {
      this.hudStatus.innerHTML = `
        <strong>${this.bossStageEnabled ? "일반 오브젝트로 조립 레벨을 올리세요" : `청록 먹이를 스치거나 당겨 자원 ${this.collectionGoal}개를 모으세요`}</strong>
        <span>${this.bossStageEnabled ? "붉은 군사위성을 누른 채 360° 선회 → 자동 해제 → 손을 떼고 다시 누르기를 5회 반복하면 클리어입니다." : "붉은 군사위성은 누른 채 360° 선회해 부품을 순서대로 뜯습니다."}</span>
      `;
    } else if (this.grappleState === "flying") {
      const blueprint = targetId
        ? this.blueprintChoicesByTarget.get(targetId)
        : undefined;
      this.hudStatus.innerHTML = `
        <strong>갈고리 비행 · ${blueprint?.label ?? target?.label ?? "대상"} · ${target?.interaction === "anchor" ? "금지 앵커" : target?.interaction === "blueprint" ? "청사진 선택" : target?.interaction === "boss-signal" ? "보스 호출" : "먹이"}</strong>
        <span>누르고 있으면 체결 후 세 축 방향으로 함께 가속합니다.</span>
      `;
    } else if (
      this.grappleState === "latched" &&
      target?.interaction === "anchor"
    ) {
      const eta = targetApproach?.timeToContactSeconds;
      this.hudStatus.innerHTML = `
        <strong>⚠ 금지 앵커 견인 · 충돌 ${eta == null ? "경로 불확실" : `${eta.toFixed(1)}초`} · 간격 ${Math.max(0, targetApproach?.surfaceGap ?? 0).toFixed(1)}</strong>
        <span>방향 전환에 이용한 뒤 충돌 전에 좌클릭을 놓거나 E로 긴급 절단하세요.</span>
      `;
    } else if (
      this.grappleState === "latched" &&
      target?.interaction === "blueprint"
    ) {
      const blueprint = targetId
        ? this.blueprintChoicesByTarget.get(targetId)
        : undefined;
      this.hudStatus.innerHTML = `
        <strong>${blueprint?.label ?? "청사진"} 선택 중 · 장력 ${this.currentTension.toFixed(0)}</strong>
        <span>끝까지 당겨 장착하면 반대편 청사진은 소멸합니다.</span>
      `;
    } else if (
      this.grappleState === "latched" &&
      target?.interaction === "boss-signal"
    ) {
      this.hudStatus.innerHTML = `
        <strong>군사위성 호출 신호 회수 중</strong>
        <span>끝까지 당기면 준비 시간을 건너뛰고 군사위성이 접근합니다.</span>
      `;
    } else if (this.grappleState === "latched") {
      this.hudStatus.innerHTML = `
        <strong>GRAPPLE DRIVE · ${target?.label ?? "먹이"} 돌진 · ${magnitudeVector3(this.playerBody().velocity).toFixed(1)} GU/s</strong>
        <span>계속 누르면 빠르게 가속하고, 분쇄기 충돌 순간 돌진 속도를 잃으며 흡수합니다.</span>
      `;
    } else if (
      this.bossStageEnabled &&
      this.bossStageState.phase === "preparation"
    ) {
      this.hudStatus.innerHTML = `
        <strong>ASSEMBLY Lv.${this.runProgression.assemblyLevel} · 보스 자동 접근 ${Math.max(0, this.bossStageState.autoSpawnAtSeconds - elapsed).toFixed(0)}초</strong>
        <span>Lv.3을 달성하면 군사위성을 조기에 호출할 수 있습니다.</span>
      `;
    } else {
      this.hudStatus.innerHTML = `
        <strong>3D RELEASE TRAJECTORY</strong>
        <span>노란 선은 지금 놓았을 때 공간을 가르는 3초 궤적입니다.</span>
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

  private applyScreenshotCameraPose(): void {
    if (this.cameraMode === "TACTICAL") return;

    const player = this.playerBody();
    this.cameraFrame = computeOrbitCameraFrame(
      player.position,
      player.velocity,
      { previousFrame: this.cameraFrame },
    );
    const speedRatio =
      magnitudeVector3(player.velocity) / TUNING.orbit.circularSpeed;
    const speedFovOffsetDegrees = clamp((speedRatio - 1) * 12, 0, 6);
    this.cameraPose = computeOrbitCameraPose({
      mode: this.cameraMode,
      playerPosition: player.position,
      frame: this.cameraFrame,
      freeLook: this.freeLook,
      ...chaseBaseLook(this.cameraMode),
      speedFovOffsetDegrees,
    });
    this.applyFollowCameraPose(this.cameraPose);
    this.scene.activeCamera = this.followCamera;
    this.setTacticalVisuals(false);
  }

  private screenshotSaveCopy(method: ScreenshotSaveMethod): {
    readonly button: string;
    readonly copy: string;
  } {
    if (method === "file-picker") {
      return {
        button: "저장 위치 선택",
        copy:
          "버튼을 누르면 Windows·macOS의 파일 저장 창이 열립니다. 위치를 고른 뒤에만 PNG가 저장됩니다.",
      };
    }
    if (method === "web-share") {
      return {
        button: "저장·공유 위치 선택",
        copy:
          "버튼을 누르면 모바일 장비의 기본 저장·공유 시트가 열립니다. 사진 또는 파일 저장 위치를 선택하세요.",
      };
    }
    return {
      button: "PNG 새 탭으로 열기",
      copy:
        "이 브라우저는 저장 위치 선택 API를 지원하지 않습니다. PNG를 새 탭으로 연 뒤 브라우저의 ‘다른 이름으로 저장’을 사용하세요.",
    };
  }

  private captureWebGpuFrameAsPng(
    width: number,
    height: number,
  ): Promise<Blob> {
    return new Promise((resolve, reject) => {
      this.scene.onAfterRenderObservable.addOnce(() => {
        void this.scene
          .getEngine()
          .readPixels(0, 0, width, height, true, true)
          .then((pixels) => {
            const expectedLength = width * height * 4;
            if (pixels.byteLength < expectedLength) {
              throw new Error("WebGPU screenshot returned incomplete pixels");
            }
            const source = new Uint8Array(
              pixels.buffer,
              pixels.byteOffset,
              expectedLength,
            );
            const bytes = new Uint8ClampedArray(expectedLength);
            const sourceIsBgra =
              navigator.gpu?.getPreferredCanvasFormat() ===
              "bgra8unorm";
            if (sourceIsBgra) {
              for (let index = 0; index < expectedLength; index += 4) {
                bytes[index] = source[index + 2] ?? 0;
                bytes[index + 1] = source[index + 1] ?? 0;
                bytes[index + 2] = source[index] ?? 0;
                bytes[index + 3] = source[index + 3] ?? 255;
              }
            } else {
              bytes.set(source);
            }
            const screenshotCanvas = document.createElement("canvas");
            screenshotCanvas.width = width;
            screenshotCanvas.height = height;
            const context = screenshotCanvas.getContext("2d");
            if (context === null) {
              throw new Error("PNG canvas context is unavailable");
            }
            context.putImageData(
              new ImageData(bytes, width, height),
              0,
              0,
            );
            screenshotCanvas.toBlob((blob) => {
              if (blob === null) {
                reject(new Error("WebGPU screenshot PNG encoding failed"));
                return;
              }
              resolve(blob);
            }, "image/png");
          })
          .catch(reject);
      });
    });
  }

  private async captureScreenshot(): Promise<void> {
    if (
      this.screenshotState === "capturing" ||
      this.screenshotState === "saving"
    ) {
      return;
    }

    this.screenshotState = "capturing";
    this.screenshotMessage = "현재 유지된 카메라 구도로 PNG를 만드는 중";
    this.screenshotButton.disabled = true;
    this.screenshotButton.textContent = "T · 📷 촬영 중…";
    this.applyScreenshotCameraPose();
    this.lastTransition = "screenshot-capturing";

    try {
      const engine = this.scene.getEngine();
      const screenshotSize = {
        width: engine.getRenderWidth(),
        height: engine.getRenderHeight(),
      };
      const activeCamera = this.activeCamera();
      const blob =
        this.services.runtime.renderer === "webgpu"
          ? await this.captureWebGpuFrameAsPng(
              screenshotSize.width,
              screenshotSize.height,
            )
          : dataUrlToBlob(
              await CreateScreenshotAsync(
                engine,
                activeCamera,
                screenshotSize,
                "image/png",
                1,
                true,
                true,
                false,
              ),
            );
      const fileName = createScreenshotFilename();
      const file = new File([blob], fileName, { type: "image/png" });
      const method = getPreferredScreenshotSaveMethod(file);

      if (this.screenshotPreviewUrl !== null) {
        URL.revokeObjectURL(this.screenshotPreviewUrl);
      }
      this.screenshotBlob = blob;
      this.screenshotFileName = fileName;
      this.screenshotSaveMethod = method;
      this.screenshotPreviewUrl = URL.createObjectURL(blob);
      this.screenshotPreview.src = this.screenshotPreviewUrl;
      const saveCopy = this.screenshotSaveCopy(method);
      this.screenshotCopy.textContent = saveCopy.copy;
      this.screenshotSave.textContent = saveCopy.button;
      this.screenshotSave.disabled = false;
      this.screenshotCancel.disabled = false;
      this.screenshotLayer.hidden = false;
      this.screenshotState = "preview";
      this.screenshotMessage = saveCopy.copy;
      this.lastTransition = `screenshot-preview:${method}`;
      this.screenshotSave.focus({ preventScroll: true });
    } catch (error) {
      this.screenshotState = "error";
      this.screenshotMessage =
        error instanceof Error ? error.message : "PNG 촬영 실패";
      this.lastTransition = "screenshot-capture-error";
      this.services.toast(
        "스크린샷을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.",
        3200,
      );
    } finally {
      this.screenshotButton.disabled = false;
      this.screenshotButton.textContent = "T · 📷 스크린샷";
    }
  }

  private async savePreparedScreenshot(): Promise<void> {
    if (
      this.screenshotBlob === null ||
      this.screenshotFileName === null ||
      this.screenshotState === "saving"
    ) {
      return;
    }

    this.screenshotState = "saving";
    this.screenshotMessage = "기기의 저장 위치 선택 창을 여는 중";
    this.screenshotSave.disabled = true;
    this.screenshotCancel.disabled = true;
    this.lastTransition = "screenshot-saving";

    try {
      const result = await saveScreenshotBlob(
        this.screenshotBlob,
        undefined,
        this.screenshotFileName,
      );
      this.screenshotSaveMethod = result.method;
      if (result.status === "cancelled") {
        this.screenshotState = "preview";
        this.screenshotMessage =
          "저장이 취소되었습니다. 미리보기는 그대로 유지됩니다.";
        this.screenshotCopy.textContent = this.screenshotMessage;
        this.lastTransition = `screenshot-cancelled:${result.method}`;
        return;
      }

      if (result.status === "opened") {
        window.setTimeout(() => {
          URL.revokeObjectURL(result.objectUrl);
        }, 60_000);
      }
      this.screenshotState = "saved";
      this.screenshotMessage =
        result.status === "shared"
          ? "모바일 저장·공유 시트로 PNG를 전달했습니다."
          : result.status === "opened"
            ? "PNG를 새 탭으로 열었습니다."
            : "선택한 위치에 PNG를 저장했습니다.";
      this.lastTransition = `screenshot-${result.status}:${result.method}`;
      this.services.toast(this.screenshotMessage, 3000);
      this.closeScreenshotPreview("saved");
    } catch (error) {
      this.screenshotState = "error";
      this.screenshotMessage =
        error instanceof Error ? error.message : "PNG 저장 실패";
      this.screenshotCopy.textContent =
        "저장 창을 열지 못했습니다. 다시 시도하거나 취소해 주세요.";
      this.lastTransition = "screenshot-save-error";
      this.services.toast("스크린샷 저장 창을 열지 못했습니다.", 3000);
    } finally {
      if (!this.screenshotLayer.hidden) {
        this.screenshotSave.disabled = false;
        this.screenshotCancel.disabled = false;
      }
    }
  }

  private closeScreenshotPreview(nextState: ScreenshotUiState): void {
    this.screenshotLayer.hidden = true;
    this.screenshotPreview.removeAttribute("src");
    if (this.screenshotPreviewUrl !== null) {
      URL.revokeObjectURL(this.screenshotPreviewUrl);
      this.screenshotPreviewUrl = null;
    }
    this.screenshotBlob = null;
    this.screenshotState = nextState;
    if (nextState === "idle") {
      this.screenshotFileName = null;
      this.screenshotSaveMethod = null;
      this.screenshotMessage = "";
      this.lastTransition = "screenshot-preview-closed";
    }
  }

  private buildUi(): {
    telemetry: HTMLElement;
    hull: HTMLElement;
    assembly: HTMLElement;
    modules: HTMLElement;
    nitrogen: HTMLElement;
    nitrogenFill: HTMLElement;
    nitrogenValue: HTMLElement;
    nitrogenDeltaV: HTMLElement;
    nitrogenButton: HTMLButtonElement;
    telemetryPanel: HTMLElement;
    telemetryToggle: HTMLButtonElement;
    telemetryToggleLabel: HTMLElement;
    status: HTMLElement;
    velocityIndicator: HTMLElement;
    velocityIndicatorReadout: HTMLElement;
    driftIndicator: HTMLElement;
    militarySatelliteBadge: HTMLElement;
    militarySatelliteBadgeCount: HTMLElement;
    militarySatelliteTearFill: HTMLElement;
    tension: HTMLElement;
    tutorial: HTMLElement;
    reticle: HTMLElement;
    modalLayer: HTMLElement;
    modalTitle: HTMLElement;
    modalCopy: HTMLElement;
    modalPrimary: HTMLButtonElement;
    screenshotButton: HTMLButtonElement;
    timeLimitButton: HTMLButtonElement;
    screenshotLayer: HTMLElement;
    screenshotPreview: HTMLImageElement;
    screenshotCopy: HTMLElement;
    screenshotSave: HTMLButtonElement;
    screenshotCancel: HTMLButtonElement;
    missileAlert: HTMLElement;
  } {
    const layer = document.createElement("div");
    layer.className = "hud orbit-hook-hud orbit-hook-3d-hud";
    layer.innerHTML = `
      <div class="orbit-hook-brand">
        <span>P1 · ORBITAL INGESTION 3D</span>
        <strong>ORBIT EATER</strong>
        <small>COLLECT · SLINGSHOT · SURVIVE</small>
      </div>
      <div class="orbit-hook-actions">
        <button class="hud-button" data-view>V · 시점 전환</button>
        <button class="hud-button" data-camera>C · 기본 시점</button>
        <button class="hud-button" data-restart>R · 재시작</button>
        <button class="hud-button" data-2d>2D 모드</button>
        <button class="hud-button" data-menu>메뉴</button>
      </div>
      <div class="orbit-hook-debug-tools">
        <button
          class="hud-button orbit-hook-screenshot-trigger"
          data-screenshot
          aria-label="현재 게임 화면 촬영"
        >T · 📷 스크린샷</button>
        <button
          class="hud-button orbit-hook-time-limit-toggle"
          data-time-limit
          aria-pressed="false"
          aria-label="5분 시간 제한 켜짐. 누르면 디버그 시간 제한 없애기"
        >DEBUG · 시간 제한 ON · 5:00</button>
      </div>
      <section class="orbit-hook-telemetry-panel" data-telemetry-panel>
        <button
          class="orbit-hook-telemetry-toggle"
          type="button"
          data-telemetry-toggle
          aria-expanded="true"
          aria-controls="orbit-hook-telemetry-readout"
        >
          <span>FLIGHT DATA</span>
          <b data-telemetry-toggle-label>접기</b>
        </button>
        <div
          id="orbit-hook-telemetry-readout"
          class="orbit-hook-telemetry"
          data-telemetry
        ></div>
      </section>
      <div
        class="orbit-hook-hull"
        data-hull
        role="status"
        aria-label="선체 내구도"
      ></div>
      <section
        class="orbit-hook-assembly"
        data-assembly
        role="status"
        aria-label="조립 진행도"
      ></section>
      <section
        class="orbit-hook-modules"
        data-modules
        aria-label="군사 부품 모듈"
      ></section>
      <section
        class="orbit-hook-nitrogen"
        data-nitrogen-panel
        aria-label="질소 역분사 연료"
      >
        <div class="orbit-hook-nitrogen-readout">
          <span>N₂</span>
          <b data-nitrogen-value>100%</b>
        </div>
        <div class="orbit-hook-nitrogen-track">
          <i data-nitrogen-fill></i>
        </div>
        <small data-nitrogen-delta-v>Δv 20.0 GU/s</small>
        <button
          type="button"
          class="orbit-hook-nitrogen-button"
          data-nitrogen
          aria-pressed="false"
        >SPACE · N₂ 역분사</button>
      </section>
      <div class="orbit-hook-missile-alert" data-missile-alert hidden>
        <small>EARTH DEFENSE</small>
        <strong>MISSILE LOCK</strong>
        <span>1.2s</span>
      </div>
      <section class="orbit-hook-legend">
        <span><i class="orbit-hook-dot is-food"></i>청록 원 · 먹이 · 접촉 또는 끝까지 감기</span>
        <span><i class="orbit-hook-dot is-anchor"></i>황색 마름모 · 금지 앵커</span>
        <span><i class="orbit-hook-dot is-military"></i>붉은 위성 · 누른 채 360° → 다시 누르기</span>
        <span><i class="orbit-hook-dot is-blueprint"></i>보라 캡슐 · 청사진 1개 선택</span>
        <span><i class="orbit-hook-dot is-near"></i>흐린 테두리 · 곧 사거리 진입</span>
      </section>
      <div class="orbit-hook-tutorial" data-tutorial>
        <strong>일반 오브젝트로 조립 레벨을 올리세요</strong>
        <span>붉은 군사위성: 누른 채 한 바퀴 → 자동 해제 → 손 떼고 다시 누르기 · 5/5 클리어</span>
      </div>
      <div class="orbit-hook-reticle" data-reticle aria-hidden="true">
        <i></i><span>3D LOCK</span>
      </div>
      <div
        class="orbit-hook-velocity-indicator"
        data-velocity-indicator
        aria-label="실제 속도 방향"
      >
        <b>➤</b>
        <small data-velocity-readout>지구 기준 0.0</small>
      </div>
      <div
        class="orbit-hook-drift-indicator"
        data-drift-indicator
        role="status"
        aria-live="polite"
        hidden
      >
        <b>▲</b>
        <span>RESCUE SIGNAL</span>
      </div>
      <div
        class="orbit-hook-military-satellite-badge"
        data-military-satellite-badge
        role="status"
        aria-live="polite"
        hidden
      >
        <i>▲</i>
        <span>군사위성</span>
        <b data-military-satellite-count>0/5</b>
        <em><u data-military-satellite-tear-fill></u></em>
      </div>
      <section class="orbit-hook-status" data-status>
        <strong>조립 레벨을 높이고 군사위성을 호출하세요</strong>
        <span>먹이는 끝까지 견인, 청사진은 둘 중 하나만 선택합니다.</span>
        <div class="orbit-hook-tension"><i data-tension></i></div>
      </section>
      <div
        class="orbit-hook-screenshot-dialog"
        data-screenshot-dialog
        role="dialog"
        aria-modal="true"
        aria-labelledby="orbit-screenshot-title"
        hidden
      >
        <div class="modal orbit-hook-screenshot-modal">
          <p class="eyebrow">PHOTO MODE · PNG</p>
          <h1 id="orbit-screenshot-title">스크린샷 미리보기</h1>
          <img
            data-screenshot-preview
            alt="현재 카메라로 촬영된 Trashtronaut 게임 화면"
          />
          <p data-screenshot-copy>
            저장 위치 선택을 누르면 이 기기의 기본 저장 창이 열립니다.
          </p>
          <div class="modal-actions">
            <button class="primary-button" data-screenshot-save>
              저장 위치 선택
            </button>
            <button class="secondary-button" data-screenshot-cancel>
              취소
            </button>
          </div>
        </div>
      </div>
      <div class="orbit-hook-pause" data-modal hidden>
        <div class="modal">
          <p class="eyebrow">ORBIT HOOK · 3D</p>
          <h1 data-modal-title>일시정지</h1>
          <p data-modal-copy>세 축의 공전 계산을 멈췄습니다.</p>
          <div class="modal-actions">
            <button class="primary-button" data-modal-primary>계속</button>
            <button class="secondary-button" data-modal-menu>메뉴로</button>
          </div>
        </div>
      </div>
    `;
    this.services.uiRoot.append(layer);

    const telemetry = layer.querySelector<HTMLElement>("[data-telemetry]");
    const hull = layer.querySelector<HTMLElement>("[data-hull]");
    const assembly = layer.querySelector<HTMLElement>("[data-assembly]");
    const modules = layer.querySelector<HTMLElement>("[data-modules]");
    const nitrogen =
      layer.querySelector<HTMLElement>("[data-nitrogen-panel]");
    const nitrogenFill =
      layer.querySelector<HTMLElement>("[data-nitrogen-fill]");
    const nitrogenValue =
      layer.querySelector<HTMLElement>("[data-nitrogen-value]");
    const nitrogenDeltaV =
      layer.querySelector<HTMLElement>("[data-nitrogen-delta-v]");
    const nitrogenButton =
      layer.querySelector<HTMLButtonElement>("[data-nitrogen]");
    const telemetryPanel =
      layer.querySelector<HTMLElement>("[data-telemetry-panel]");
    const telemetryToggle =
      layer.querySelector<HTMLButtonElement>("[data-telemetry-toggle]");
    const telemetryToggleLabel =
      layer.querySelector<HTMLElement>("[data-telemetry-toggle-label]");
    const status = layer.querySelector<HTMLElement>("[data-status]");
    const velocityIndicator =
      layer.querySelector<HTMLElement>("[data-velocity-indicator]");
    const velocityIndicatorReadout =
      layer.querySelector<HTMLElement>("[data-velocity-readout]");
    const driftIndicator =
      layer.querySelector<HTMLElement>("[data-drift-indicator]");
    const militarySatelliteBadge =
      layer.querySelector<HTMLElement>(
        "[data-military-satellite-badge]",
      );
    const militarySatelliteBadgeCount =
      layer.querySelector<HTMLElement>(
        "[data-military-satellite-count]",
      );
    const militarySatelliteTearFill =
      layer.querySelector<HTMLElement>(
        "[data-military-satellite-tear-fill]",
      );
    const tension = layer.querySelector<HTMLElement>("[data-tension]");
    const tutorial = layer.querySelector<HTMLElement>("[data-tutorial]");
    const reticle = layer.querySelector<HTMLElement>("[data-reticle]");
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
    const resetCamera =
      layer.querySelector<HTMLButtonElement>("[data-camera]");
    const cycleView =
      layer.querySelector<HTMLButtonElement>("[data-view]");
    const mode2d = layer.querySelector<HTMLButtonElement>("[data-2d]");
    const menu = layer.querySelector<HTMLButtonElement>("[data-menu]");
    const screenshotButton =
      layer.querySelector<HTMLButtonElement>("[data-screenshot]");
    const timeLimitButton =
      layer.querySelector<HTMLButtonElement>("[data-time-limit]");
    const screenshotLayer =
      layer.querySelector<HTMLElement>("[data-screenshot-dialog]");
    const screenshotPreview =
      layer.querySelector<HTMLImageElement>("[data-screenshot-preview]");
    const screenshotCopy =
      layer.querySelector<HTMLElement>("[data-screenshot-copy]");
    const screenshotSave =
      layer.querySelector<HTMLButtonElement>("[data-screenshot-save]");
    const screenshotCancel =
      layer.querySelector<HTMLButtonElement>("[data-screenshot-cancel]");
    const missileAlert =
      layer.querySelector<HTMLElement>("[data-missile-alert]");

    if (
      !telemetry ||
      !hull ||
      !assembly ||
      !modules ||
      !nitrogen ||
      !nitrogenFill ||
      !nitrogenValue ||
      !nitrogenDeltaV ||
      !nitrogenButton ||
      !telemetryPanel ||
      !telemetryToggle ||
      !telemetryToggleLabel ||
      !status ||
      !velocityIndicator ||
      !velocityIndicatorReadout ||
      !driftIndicator ||
      !militarySatelliteBadge ||
      !militarySatelliteBadgeCount ||
      !militarySatelliteTearFill ||
      !tension ||
      !tutorial ||
      !reticle ||
      !modalLayer ||
      !modalTitle ||
      !modalCopy ||
      !modalPrimary ||
      !modalMenu ||
      !restart ||
      !resetCamera ||
      !cycleView ||
      !mode2d ||
      !menu ||
      !screenshotButton ||
      !timeLimitButton ||
      !screenshotLayer ||
      !screenshotPreview ||
      !screenshotCopy ||
      !screenshotSave ||
      !screenshotCancel ||
      !missileAlert
    ) {
      throw new Error("Orbit Hook 3D HUD was not created");
    }

    const restartRun = (): void => this.reset();
    const toggleTelemetry = (): void => {
      this.setTelemetryCollapsed(!this.telemetryCollapsed);
    };
    const restoreCamera = (): void => this.resetCamera();
    const cycleCamera = (): void => this.cycleCameraMode();
    const toggleTimeLimit = (): void => this.toggleTimeLimit();
    const captureScreenshot = (): void => {
      void this.captureScreenshot();
    };
    const saveScreenshot = (): void => {
      void this.savePreparedScreenshot();
    };
    const cancelScreenshot = (): void => {
      this.closeScreenshotPreview("idle");
    };
    const go2d = (): void => void this.services.navigate("orbit-2d");
    const goMenu = (): void => void this.services.navigate("menu");
    const primaryAction = (): void => {
      if (this.paused) {
        this.togglePause();
      } else if (
        this.phase === "complete" &&
        this.bossStageEnabled
      ) {
        void this.services.navigate("result", {
          outcome: "success",
          score: this.score,
          massScore: this.resources,
          attachedCount:
            this.collectionCount +
            this.militarySatelliteState.removedParts,
          elapsedS: this.simulation.elapsedSeconds,
          orbitRun: this.runProgression,
          militaryParts: this.militarySatelliteState.removedParts,
          resourceBonus: Math.min(
            this.collectionGoal,
            this.resources,
          ),
        });
      } else {
        this.reset();
      }
    };
    const startNitrogenPointer = (event: PointerEvent): void => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      this.nitrogenMobileHeld = true;
      this.nitrogenMobilePointerId = event.pointerId;
      this.startRun();
      try {
        nitrogenButton.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture can be unavailable in embedded browsers.
      }
      this.updateHud(true);
    };
    const stopNitrogenPointer = (event: PointerEvent): void => {
      if (
        this.nitrogenMobilePointerId !== null &&
        event.pointerId !== this.nitrogenMobilePointerId
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      this.nitrogenMobileHeld = false;
      this.nitrogenMobilePointerId = null;
      try {
        if (nitrogenButton.hasPointerCapture(event.pointerId)) {
          nitrogenButton.releasePointerCapture(event.pointerId);
        }
      } catch {
        // The browser may already have released pointer capture.
      }
      this.updateHud(true);
    };
    restart.addEventListener("click", restartRun);
    telemetryToggle.addEventListener("click", toggleTelemetry);
    resetCamera.addEventListener("click", restoreCamera);
    cycleView.addEventListener("click", cycleCamera);
    screenshotButton.addEventListener("click", captureScreenshot);
    timeLimitButton.addEventListener("click", toggleTimeLimit);
    screenshotSave.addEventListener("click", saveScreenshot);
    screenshotCancel.addEventListener("click", cancelScreenshot);
    mode2d.addEventListener("click", go2d);
    menu.addEventListener("click", goMenu);
    modalMenu.addEventListener("click", goMenu);
    modalPrimary.addEventListener("click", primaryAction);
    nitrogenButton.addEventListener("pointerdown", startNitrogenPointer);
    nitrogenButton.addEventListener("pointerup", stopNitrogenPointer);
    nitrogenButton.addEventListener("pointercancel", stopNitrogenPointer);
    nitrogenButton.addEventListener(
      "lostpointercapture",
      stopNitrogenPointer,
    );
    this.disposers.push(
      () => restart.removeEventListener("click", restartRun),
      () =>
        telemetryToggle.removeEventListener("click", toggleTelemetry),
      () => resetCamera.removeEventListener("click", restoreCamera),
      () => cycleView.removeEventListener("click", cycleCamera),
      () =>
        screenshotButton.removeEventListener("click", captureScreenshot),
      () =>
        timeLimitButton.removeEventListener("click", toggleTimeLimit),
      () => screenshotSave.removeEventListener("click", saveScreenshot),
      () =>
        screenshotCancel.removeEventListener("click", cancelScreenshot),
      () => mode2d.removeEventListener("click", go2d),
      () => menu.removeEventListener("click", goMenu),
      () => modalMenu.removeEventListener("click", goMenu),
      () => modalPrimary.removeEventListener("click", primaryAction),
      () =>
        nitrogenButton.removeEventListener(
          "pointerdown",
          startNitrogenPointer,
        ),
      () =>
        nitrogenButton.removeEventListener(
          "pointerup",
          stopNitrogenPointer,
        ),
      () =>
        nitrogenButton.removeEventListener(
          "pointercancel",
          stopNitrogenPointer,
        ),
      () =>
        nitrogenButton.removeEventListener(
          "lostpointercapture",
          stopNitrogenPointer,
        ),
    );

    return {
      telemetry,
      hull,
      assembly,
      modules,
      nitrogen,
      nitrogenFill,
      nitrogenValue,
      nitrogenDeltaV,
      nitrogenButton,
      telemetryPanel,
      telemetryToggle,
      telemetryToggleLabel,
      status,
      velocityIndicator,
      velocityIndicatorReadout,
      driftIndicator,
      militarySatelliteBadge,
      militarySatelliteBadgeCount,
      militarySatelliteTearFill,
      tension,
      tutorial,
      reticle,
      modalLayer,
      modalTitle,
      modalCopy,
      modalPrimary,
      screenshotButton,
      timeLimitButton,
      screenshotLayer,
      screenshotPreview,
      screenshotCopy,
      screenshotSave,
      screenshotCancel,
      missileAlert,
    };
  }

  private setTelemetryCollapsed(collapsed: boolean): void {
    this.telemetryCollapsed = collapsed;
    this.telemetryPanel.classList.toggle("is-collapsed", collapsed);
    this.telemetryToggle.setAttribute(
      "aria-expanded",
      String(!collapsed),
    );
    this.telemetryToggle.setAttribute(
      "aria-label",
      collapsed ? "비행 정보 패널 펼치기" : "비행 정보 패널 접기",
    );
    this.telemetryToggleLabel.textContent = collapsed ? "펼치기" : "접기";
  }

  private applyCameraZoomFactor(
    factor: number,
    source: Exclude<ZoomInputSource, "none">,
  ): void {
    if (this.cameraMode === "TACTICAL") {
      this.tacticalCamera.radius = applyBoundedZoomFactor(
        this.tacticalCamera.radius,
        factor,
        TACTICAL_ZOOM_RANGE,
      );
    } else {
      const current = this.freeLook.zoomScale;
      const next = applyBoundedZoomFactor(
        current,
        factor,
        TUNING.camera.freeLook.zoomRatio,
      );
      this.freeLook = applyOrbitFreeLookDelta(this.freeLook, {
        zoomScale: next - current,
      });
    }
    this.zoomInputSource = source;
    this.lastTransition = `camera-zoom:${source}`;
  }

  private applyCameraDragDelta(deltaX: number, deltaY: number): void {
    if (this.cameraMode === "TACTICAL") {
      this.tacticalCamera.alpha -= deltaX * 0.006;
      this.tacticalCamera.beta = clamp(
        this.tacticalCamera.beta + deltaY * 0.006,
        this.tacticalCamera.lowerBetaLimit ?? 0.22,
        this.tacticalCamera.upperBetaLimit ?? Math.PI - 0.22,
      );
    } else {
      this.freeLook = applyOrbitFreeLookDelta(this.freeLook, {
        yawRadians: -deltaX * 0.006,
        pitchRadians: deltaY * 0.006,
      });
    }
    this.lastTransition = `camera-free-look:${this.cameraMode}`;
  }

  private touchDistance(
    pointerIds: readonly [number, number],
  ): number | null {
    const first = this.activeTouchPointers.get(pointerIds[0]);
    const second = this.activeTouchPointers.get(pointerIds[1]);
    if (!first || !second) return null;
    return Math.hypot(second.x - first.x, second.y - first.y);
  }

  private tryStartPinchGesture(): boolean {
    if (this.touchGesture.kind === "grapple") return false;
    if (this.activeTouchPointers.size < 2) return false;
    const pointerIds = Array.from(this.activeTouchPointers.keys()).slice(
      0,
      2,
    );
    const pair: readonly [number, number] = [
      pointerIds[0] as number,
      pointerIds[1] as number,
    ];
    const distance = this.touchDistance(pair);
    if (distance === null || distance < PINCH_MIN_DISTANCE_PIXELS) {
      return false;
    }
    this.touchGesture = {
      kind: "pinch",
      pointerIds: pair,
      previousDistancePixels: distance,
    };
    this.suppressTouchUntilAllReleased = true;
    this.lastTransition = "camera-pinch-start";
    return true;
  }

  private updatePinchGesture(): void {
    if (
      this.touchGesture.kind !== "pinch" &&
      !this.tryStartPinchGesture()
    ) {
      return;
    }
    if (this.touchGesture.kind !== "pinch") return;
    const { pointerIds, previousDistancePixels } = this.touchGesture;
    const currentDistance = this.touchDistance(pointerIds);
    if (
      currentDistance === null ||
      currentDistance < PINCH_MIN_DISTANCE_PIXELS
    ) {
      return;
    }
    const ratioDelta = Math.abs(
      currentDistance / previousDistancePixels - 1,
    );
    if (ratioDelta < PINCH_JITTER_RATIO) return;
    this.applyCameraZoomFactor(
      pinchDistancesToZoomFactor(
        previousDistancePixels,
        currentDistance,
      ),
      "pinch",
    );
    this.touchGesture = {
      kind: "pinch",
      pointerIds,
      previousDistancePixels: currentDistance,
    };
  }

  private clearPendingTouchGameplay(): void {
    if (this.pendingTouchGameplayTimer === null) return;
    window.clearTimeout(this.pendingTouchGameplayTimer);
    this.pendingTouchGameplayTimer = null;
  }

  private clearTouchGestureState(): void {
    const pointerIds = Array.from(this.activeTouchPointers.keys());
    this.clearPendingTouchGameplay();
    this.activeTouchPointers.clear();
    this.touchGesture = { kind: "idle" };
    this.suppressTouchUntilAllReleased = false;
    this.canvas.classList.remove("is-touch-looking");
    for (const pointerId of pointerIds) {
      try {
        if (this.canvas.hasPointerCapture(pointerId)) {
          this.canvas.releasePointerCapture(pointerId);
        }
      } catch {
        // Pointer capture may already have been released by the browser.
      }
    }
  }

  private bindInputs(): void {
    const activateGameplayPointer = (): boolean => {
      if (this.paused) return false;
      if (
        this.phase === "complete" ||
        this.phase === "failed" ||
        this.phase === "crashed"
      ) {
        return false;
      }
      this.startRun();
      this.pointerHeld = true;
      if (this.grappleState === "idle") this.beginHook();
      return this.grappleState !== "idle";
    };
    const beginGameplayPointer = (event: PointerEvent): void => {
      this.updatePointer(event);
      this.updateSelection();
      activateGameplayPointer();
    };

    const pointerMove = (event: PointerEvent): void => {
      if (event.pointerType === "touch") {
        const previous = this.activeTouchPointers.get(event.pointerId);
        if (!previous) return;
        event.preventDefault();
        const current = {
          x: event.clientX,
          y: event.clientY,
        };
        this.activeTouchPointers.set(event.pointerId, current);

        if (this.touchGesture.kind === "pinch") {
          this.updatePinchGesture();
          return;
        }
        if (
          this.touchGesture.kind === "await-release" &&
          this.suppressTouchUntilAllReleased &&
          this.activeTouchPointers.size >= 2
        ) {
          this.updatePinchGesture();
          return;
        }
        if (
          this.touchGesture.kind === "grapple" &&
          this.touchGesture.pointerId === event.pointerId
        ) {
          this.updatePointer(event);
          return;
        }
        if (
          (this.touchGesture.kind === "pending-grapple" ||
            this.touchGesture.kind === "pending-camera") &&
          this.touchGesture.pointerId === event.pointerId
        ) {
          const movement = Math.hypot(
            current.x - this.touchGesture.start.x,
            current.y - this.touchGesture.start.y,
          );
          if (this.touchGesture.kind === "pending-grapple") {
            this.updatePointer(event);
          }
          if (movement < TOUCH_CAMERA_DRAG_SLOP_PIXELS) {
            this.touchGesture = {
              ...this.touchGesture,
              last: current,
            };
            return;
          }
          this.clearPendingTouchGameplay();
          this.pointerHeld = false;
          const { start, pointerId } = this.touchGesture;
          this.touchGesture = {
            kind: "camera",
            pointerId,
            last: current,
          };
          this.canvas.classList.add("is-touch-looking");
          this.applyCameraDragDelta(
            current.x - start.x,
            current.y - start.y,
          );
          return;
        }
        if (
          this.touchGesture.kind === "camera" &&
          this.touchGesture.pointerId === event.pointerId
        ) {
          this.applyCameraDragDelta(
            current.x - this.touchGesture.last.x,
            current.y - this.touchGesture.last.y,
          );
          this.touchGesture = {
            kind: "camera",
            pointerId: event.pointerId,
            last: current,
          };
        }
        return;
      }

      if (
        this.cameraDragging &&
        this.cameraPointerId === event.pointerId
      ) {
        const deltaX = event.clientX - this.cameraDragLast.x;
        const deltaY = event.clientY - this.cameraDragLast.y;
        this.applyCameraDragDelta(deltaX, deltaY);
        this.cameraDragLast = { x: event.clientX, y: event.clientY };
        return;
      }
      this.updatePointer(event);
    };

    const pointerDown = (event: PointerEvent): void => {
      if (
        this.screenshotState === "capturing" ||
        this.screenshotState === "saving"
      ) {
        event.preventDefault();
        return;
      }

      if (event.pointerType === "touch") {
        if (event.button !== 0) return;
        event.preventDefault();
        this.activeTouchPointers.set(event.pointerId, {
          x: event.clientX,
          y: event.clientY,
        });
        try {
          this.canvas.setPointerCapture(event.pointerId);
        } catch {
          // Pointer capture can be unavailable in embedded browsers.
        }

        if (this.activeTouchPointers.size >= 2) {
          if (this.touchGesture.kind === "grapple") {
            this.lastTransition = "camera-pinch-blocked:grapple-owned";
            return;
          }
          this.clearPendingTouchGameplay();
          this.suppressTouchUntilAllReleased = true;
          this.pointerHeld = false;
          this.touchGesture = { kind: "await-release" };
          this.tryStartPinchGesture();
          return;
        }
        if (this.suppressTouchUntilAllReleased) return;
        this.updatePointer(event);
        this.updateSelection(true);
        this.clearPendingTouchGameplay();
        const start = { x: event.clientX, y: event.clientY };
        const targetId = this.selectedTarget;
        if (targetId === null) {
          this.touchGesture = {
            kind: "pending-camera",
            pointerId: event.pointerId,
            start,
            last: start,
          };
          this.lastTransition = "camera-touch-pending";
          return;
        }
        this.touchGesture = {
          kind: "pending-grapple",
          pointerId: event.pointerId,
          targetId,
          start,
          last: start,
        };
        const pendingPointerId = event.pointerId;
        this.pendingTouchGameplayTimer = window.setTimeout(() => {
          this.pendingTouchGameplayTimer = null;
          const gesture = this.touchGesture;
          if (
            gesture.kind !== "pending-grapple" ||
            gesture.pointerId !== pendingPointerId ||
            !this.activeTouchPointers.has(pendingPointerId) ||
            this.activeTouchPointers.size !== 1 ||
            this.suppressTouchUntilAllReleased
          ) {
            return;
          }
          this.selectedTarget = gesture.targetId;
          this.updateReticleState();
          const ownsGrapple = activateGameplayPointer();
          this.touchGesture = ownsGrapple
            ? {
                kind: "grapple",
                pointerId: pendingPointerId,
                targetId: gesture.targetId,
              }
            : { kind: "await-release" };
          if (!ownsGrapple) this.pointerHeld = false;
        }, TOUCH_GAMEPLAY_COMMIT_DELAY_MS);
        return;
      }

      if (event.button === 2) {
        event.preventDefault();
        this.cameraDragging = true;
        this.cameraPointerId = event.pointerId;
        this.cameraDragLast = { x: event.clientX, y: event.clientY };
        this.canvas.classList.add("is-free-looking");
        try {
          this.canvas.setPointerCapture(event.pointerId);
        } catch {
          // Pointer capture can be unavailable in embedded browsers.
        }
        return;
      }
      if (event.button !== 0) return;
      event.preventDefault();
      beginGameplayPointer(event);
    };

    const pointerEnd = (
      event: PointerEvent,
      reason: "pointer-up" | "pointer-cancel",
    ): void => {
      if (event.pointerType === "touch") {
        if (!this.activeTouchPointers.has(event.pointerId)) return;
        event.preventDefault();
        const gesture = this.touchGesture;
        this.activeTouchPointers.delete(event.pointerId);

        if (
          gesture.kind === "pending-grapple" &&
          gesture.pointerId === event.pointerId
        ) {
          this.clearPendingTouchGameplay();
        }
        if (
          gesture.kind === "grapple" &&
          gesture.pointerId === event.pointerId
        ) {
          this.pointerHeld = false;
          this.releaseGrapple(reason);
        }
        if (
          (gesture.kind === "camera" ||
            gesture.kind === "pending-camera") &&
          gesture.pointerId === event.pointerId
        ) {
          this.canvas.classList.remove("is-touch-looking");
        }
        try {
          if (this.canvas.hasPointerCapture(event.pointerId)) {
            this.canvas.releasePointerCapture(event.pointerId);
          }
        } catch {
          // The browser may have released capture already.
        }
        if (this.activeTouchPointers.size === 0) {
          this.suppressTouchUntilAllReleased = false;
          this.touchGesture = { kind: "idle" };
          this.canvas.classList.remove("is-touch-looking");
        } else if (
          !(
            gesture.kind === "grapple" &&
            gesture.pointerId !== event.pointerId
          )
        ) {
          this.suppressTouchUntilAllReleased = true;
          this.touchGesture = { kind: "await-release" };
        }
        return;
      }

      if (this.cameraPointerId === event.pointerId) {
        this.cameraDragging = false;
        this.cameraPointerId = null;
        this.canvas.classList.remove("is-free-looking");
        try {
          if (this.canvas.hasPointerCapture(event.pointerId)) {
            this.canvas.releasePointerCapture(event.pointerId);
          }
        } catch {
          // The browser may have released capture already.
        }
        return;
      }
      if (event.button !== 0 && reason !== "pointer-cancel") return;
      this.pointerHeld = false;
      this.releaseGrapple(reason);
    };

    const pointerUp = (event: PointerEvent): void =>
      pointerEnd(event, "pointer-up");
    const pointerCancel = (event: PointerEvent): void =>
      pointerEnd(event, "pointer-cancel");
    const lostPointerCapture = (event: PointerEvent): void => {
      if (
        (event.pointerType === "touch" &&
          this.activeTouchPointers.has(event.pointerId)) ||
        this.cameraPointerId === event.pointerId
      ) {
        pointerEnd(event, "pointer-cancel");
      }
    };
    const wheel = (event: WheelEvent): void => {
      event.preventDefault();
      this.applyCameraZoomFactor(
        wheelDeltaToZoomFactor(
          event.deltaY,
          event.deltaMode,
          this.canvas.clientHeight,
        ),
        "wheel",
      );
    };
    const contextMenu = (event: Event): void => event.preventDefault();
    const keyDown = (event: KeyboardEvent): void => {
      if (event.repeat) return;
      if (
        this.screenshotState === "capturing" ||
        this.screenshotState === "saving"
      ) {
        event.preventDefault();
        return;
      }
      if (!this.screenshotLayer.hidden) {
        event.preventDefault();
        if (event.code === "Escape") {
          this.closeScreenshotPreview("idle");
        }
        return;
      }
      if (event.code === "KeyR") {
        event.preventDefault();
        this.reset();
      } else if (event.code === "KeyC") {
        event.preventDefault();
        this.resetCamera();
      } else if (event.code === "KeyV") {
        event.preventDefault();
        this.cycleCameraMode();
      } else if (event.code === "KeyT") {
        event.preventDefault();
        void this.captureScreenshot();
      } else if (event.code === "KeyE") {
        event.preventDefault();
        this.pointerHeld = false;
        this.releaseGrapple("emergency-cut");
      } else if (event.code === "Space") {
        event.preventDefault();
        this.nitrogenKeyboardHeld = true;
        this.startRun();
        this.updateHud(true);
      } else if (event.code === "Enter") {
        this.startRun();
      } else if (event.code === "Escape") {
        if (document.fullscreenElement) return;
        event.preventDefault();
        this.togglePause();
      }
    };
    const keyUp = (event: KeyboardEvent): void => {
      if (event.code !== "Space") return;
      event.preventDefault();
      this.nitrogenKeyboardHeld = false;
      this.updateHud(true);
    };
    const blur = (): void => {
      this.pointerHeld = false;
      this.nitrogenKeyboardHeld = false;
      this.nitrogenMobileHeld = false;
      this.nitrogenGamepadHeld = false;
      this.nitrogenMobilePointerId = null;
      this.cameraDragging = false;
      this.cameraPointerId = null;
      this.canvas.classList.remove("is-free-looking");
      this.clearTouchGestureState();
      this.releaseGrapple("window-blur");
      this.services.audio.setThruster(false);
    };

    this.canvas.addEventListener("pointermove", pointerMove);
    this.canvas.addEventListener("pointerdown", pointerDown);
    this.canvas.addEventListener(
      "lostpointercapture",
      lostPointerCapture,
    );
    this.canvas.addEventListener("wheel", wheel, { passive: false });
    this.canvas.addEventListener("contextmenu", contextMenu);
    window.addEventListener("pointerup", pointerUp);
    window.addEventListener("pointercancel", pointerCancel);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", blur);
    this.disposers.push(
      () => this.canvas.removeEventListener("pointermove", pointerMove),
      () => this.canvas.removeEventListener("pointerdown", pointerDown),
      () =>
        this.canvas.removeEventListener(
          "lostpointercapture",
          lostPointerCapture,
        ),
      () => this.canvas.removeEventListener("wheel", wheel),
      () => this.canvas.removeEventListener("contextmenu", contextMenu),
      () => window.removeEventListener("pointerup", pointerUp),
      () => window.removeEventListener("pointercancel", pointerCancel),
      () => window.removeEventListener("keydown", keyDown),
      () => window.removeEventListener("keyup", keyUp),
      () => window.removeEventListener("blur", blur),
    );
  }

  private togglePause(): void {
    if (this.phase !== "running") return;
    this.paused = !this.paused;
    this.pointerHeld = false;
    this.nitrogenKeyboardHeld = false;
    this.nitrogenMobileHeld = false;
    this.nitrogenGamepadHeld = false;
    this.nitrogenMobilePointerId = null;
    this.nitrogenPlumeRoot.setEnabled(false);
    this.clearTouchGestureState();
    this.releaseGrapple(this.paused ? "pause" : "resume");
    this.services.audio.setThruster(false);
    this.modalLayer.hidden = !this.paused;
    if (this.paused) {
      this.modalTitle.textContent = "일시정지";
      this.modalCopy.textContent =
        "3D 공전 계산을 멈췄습니다. 계속하면 현재 XYZ 속도에서 이어집니다.";
      this.modalPrimary.textContent = "계속";
    }
    this.lastTransition = this.paused ? "paused" : "resumed";
  }

  private updatePointer(event: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerCanvas = {
      x: clamp(event.clientX - rect.left, 0, rect.width),
      y: clamp(event.clientY - rect.top, 0, rect.height),
    };
    this.pointerInitialized = true;
  }

  private activeCamera(): Camera {
    return this.scene.activeCamera ?? this.followCamera;
  }

  private minimumRopeLengthFor(targetId: string): number {
    const definition = TARGET_BY_ID.get(targetId);
    const targetCollisionRadius = definition
      ? targetDimensions(definition).collisionRadius
      : TUNING.hook.minimumRopeLength;
    const anchorPenetrationAllowance =
      definition?.interaction === "anchor" ? 2 : 0;
    return clamp(
      TUNING.objectScales.playerDrone.collisionRadius +
        targetCollisionRadius -
        anchorPenetrationAllowance,
      TUNING.hook.minimumRopeLengthRange.min,
      TUNING.hook.minimumRopeLengthRange.max,
    );
  }

  private earthFullGlobeVisible(): boolean {
    const camera = this.activeCamera();
    const distance = camera.position.length();
    if (distance <= PHYSICS.earthRadius) return false;
    const angularRadius = Math.asin(
      clamp(PHYSICS.earthRadius / distance, 0, 1),
    );
    const target =
      this.cameraMode === "TACTICAL"
        ? this.tacticalCamera.target
        : toBabylon(this.cameraPose?.target ?? this.playerBody().position);
    const viewDirection = target.subtract(camera.position).normalize();
    const earthDirection = camera.position.scale(-1).normalize();
    const centerAngle = Math.acos(
      clamp(Vector3.Dot(viewDirection, earthDirection), -1, 1),
    );
    const engine = this.scene.getEngine();
    const aspect =
      Math.max(1, engine.getRenderWidth()) /
      Math.max(1, engine.getRenderHeight());
    const horizontalFov =
      2 * Math.atan(Math.tan(camera.fov / 2) * aspect);
    const halfSmallestFov = Math.min(camera.fov, horizontalFov) / 2;
    return centerAngle + angularRadius <= halfSmallestFov;
  }

  private projectToScreen(value: PhysicsVector3): ScreenProjection {
    const activeCamera = this.activeCamera();
    const engine = this.scene.getEngine();
    const renderWidth = Math.max(1, engine.getRenderWidth());
    const renderHeight = Math.max(1, engine.getRenderHeight());
    const viewport = activeCamera.viewport.toGlobal(
      renderWidth,
      renderHeight,
    );
    const projected = Vector3.Project(
      toBabylon(value),
      Matrix.IdentityReadOnly,
      this.scene.getTransformMatrix(),
      viewport,
    );
    const rect = this.canvas.getBoundingClientRect();
    const visible =
      projected.z >= 0 &&
      projected.z <= 1 &&
      projected.x >= 0 &&
      projected.x <= renderWidth &&
      projected.y >= 0 &&
      projected.y <= renderHeight;
    return {
      x: (projected.x / renderWidth) * rect.width,
      y: (projected.y / renderHeight) * rect.height,
      depth: projected.z,
      visible,
      occluded: this.isEarthOccluded(value),
    };
  }

  private isEarthOccluded(value: PhysicsVector3): boolean {
    const origin = this.activeCamera().position;
    const target = toBabylon(value);
    const towardTarget = target.subtract(origin);
    const targetDistance = towardTarget.length();
    if (targetDistance <= 0.001) return false;
    const direction = towardTarget.scale(1 / targetDistance);
    const closestT = clamp(-Vector3.Dot(origin, direction), 0, targetDistance);
    const closest = origin.add(direction.scale(closestT));
    return (
      closestT > 0.001 &&
      closestT < targetDistance - 0.001 &&
      closest.length() < PHYSICS.earthRadius + 2
    );
  }

  private playerBody(): OrbitBody3D {
    return this.bodyById(PLAYER_ID);
  }

  private bodyByIdOrNull(id: string): OrbitBody3D | null {
    return (
      this.simulation.bodies.find((candidate) => candidate.id === id) ??
      null
    );
  }

  private bodyById(id: string): OrbitBody3D {
    const body = this.bodyByIdOrNull(id);
    if (!body) throw new Error(`3D orbit body "${id}" is missing`);
    return body;
  }

  private orbitalNormal(body: OrbitBody3D): PhysicsVector3 {
    const angularMomentum = crossVector3(body.position, body.velocity);
    if (magnitudeVector3(angularMomentum) < 1e-6) {
      return { x: 0, y: 1, z: 0 };
    }
    return normalizeVector3(angularMomentum);
  }

  private vectorState(
    value: PhysicsVector3,
    digits = 3,
  ): { x: number; y: number; z: number } {
    return {
      x: round(value.x, digits),
      y: round(value.y, digits),
      z: round(value.z, digits),
    };
  }

  private projectionState(projection: ScreenProjection): {
    x: number;
    y: number;
    depth: number;
    visible: boolean;
    occluded: boolean;
  } {
    return {
      x: round(projection.x, 1),
      y: round(projection.y, 1),
      depth: round(projection.depth, 4),
      visible: projection.visible,
      occluded: projection.occluded,
    };
  }

  private createMaterial(
    name: string,
    diffuseHex: string,
    emissiveHex: string,
    alpha = 1,
  ): StandardMaterial {
    const material = new StandardMaterial(name, this.scene);
    material.diffuseColor = color(diffuseHex);
    material.emissiveColor = color(emissiveHex).scale(0.4);
    material.specularColor = color("#243a4e");
    material.roughness = 0.48;
    material.alpha = alpha;
    return material;
  }

  private createMissileVisual(): TransformNode {
    const root = new TransformNode(
      "orbit-3d-earth-defense-missile",
      this.scene,
    );
    root.rotationQuaternion = Quaternion.Identity();

    const bodyMaterial = this.createMaterial(
      "orbit-3d-missile-body-material",
      "#e9edf3",
      "#ff4f63",
    );
    const body = MeshBuilder.CreateCylinder(
      "orbit-3d-missile-body",
      {
        height: 3.3,
        diameter: 0.78,
        tessellation: 12,
      },
      this.scene,
    );
    body.parent = root;
    body.rotation.x = Math.PI / 2;
    body.material = bodyMaterial;
    body.isPickable = false;

    const nose = MeshBuilder.CreateCylinder(
      "orbit-3d-missile-nose",
      {
        height: 1.25,
        diameterTop: 0,
        diameterBottom: 0.8,
        tessellation: 12,
      },
      this.scene,
    );
    nose.parent = root;
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 2.18;
    nose.material = this.createMaterial(
      "orbit-3d-missile-nose-material",
      "#ff4f63",
      "#ff193d",
    );
    nose.isPickable = false;

    const finMaterial = this.createMaterial(
      "orbit-3d-missile-fin-material",
      "#ff9d42",
      "#ff4f2f",
    );
    [
      { x: 0.75, y: 0 },
      { x: -0.75, y: 0 },
      { x: 0, y: 0.75 },
      { x: 0, y: -0.75 },
    ].forEach(({ x, y }, index) => {
      const fin = MeshBuilder.CreateBox(
        `orbit-3d-missile-fin-${index}`,
        { width: 1.05, height: 0.18, depth: 1.1 },
        this.scene,
      );
      fin.parent = root;
      fin.position.set(x, y, -1.1);
      fin.rotation.z = index >= 2 ? Math.PI / 2 : 0;
      fin.material = finMaterial;
      fin.isPickable = false;
    });

    const flame = MeshBuilder.CreateSphere(
      "orbit-3d-missile-flame",
      { diameter: 1.05, segments: 8 },
      this.scene,
    );
    flame.parent = root;
    flame.position.z = -2.1;
    flame.scaling.z = 2.1;
    flame.material = this.createMaterial(
      "orbit-3d-missile-flame-material",
      "#ffe17a",
      "#ff3b30",
      0.94,
    );
    flame.isPickable = false;

    return root;
  }

  private createDebrisVisual(): TransformNode {
    const root = new TransformNode(
      "orbit-3d-high-speed-debris",
      this.scene,
    );
    root.rotationQuaternion = Quaternion.Identity();
    const bodyMaterial = this.createMaterial(
      "orbit-3d-debris-body-material",
      "#9d7956",
      "#ff7a2f",
    );
    const core = MeshBuilder.CreatePolyhedron(
      "orbit-3d-debris-core",
      {
        type: 2,
        size: 1.7,
      },
      this.scene,
    );
    core.parent = root;
    core.scaling.set(1.7, 0.72, 2.4);
    core.rotation.set(0.4, 0.7, 0.2);
    core.material = bodyMaterial;
    core.isPickable = false;

    const shardMaterial = this.createMaterial(
      "orbit-3d-debris-shard-material",
      "#c9a06f",
      "#ff9d42",
      0.96,
    );
    [
      { x: 1.7, y: 0.45, z: -0.2, scale: 0.75 },
      { x: -1.45, y: -0.35, z: 0.55, scale: 0.58 },
    ].forEach((part, index) => {
      const shard = MeshBuilder.CreateBox(
        `orbit-3d-debris-shard-${index}`,
        { size: 1 },
        this.scene,
      );
      shard.parent = root;
      shard.position.set(part.x, part.y, part.z);
      shard.scaling.set(
        part.scale * 1.8,
        part.scale * 0.22,
        part.scale,
      );
      shard.rotation.set(index * 0.8, 0.45, index * 0.6);
      shard.material = shardMaterial;
      shard.isPickable = false;
    });

    return root;
  }

  private createPlayerVisual(): TransformNode {
    const root = new TransformNode("munch-01-3d-visual", this.scene);
    root.rotationQuaternion = Quaternion.Identity();
    root.scaling.setAll(
      TUNING.objectScales.playerDrone.visualDiameter / 37,
    );

    const core = MeshBuilder.CreateCylinder(
      "munch-3d-core",
      {
        height: 17,
        diameter: 11,
        tessellation: 18,
      },
      this.scene,
    );
    core.parent = root;
    core.rotation.x = Math.PI / 2;
    core.material = this.createMaterial(
      "munch-3d-core-material",
      "#143044",
      "#1d7d9d",
    );
    core.isPickable = false;

    const nose = MeshBuilder.CreateCylinder(
      "munch-3d-nose",
      {
        height: 8,
        diameterTop: 0,
        diameterBottom: 8,
        tessellation: 16,
      },
      this.scene,
    );
    nose.parent = root;
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 12;
    nose.material = this.createMaterial(
      "munch-3d-nose-material",
      "#dffaff",
      "#83eeff",
    );
    nose.isPickable = false;

    const ring = MeshBuilder.CreateTorus(
      "munch-3d-ring",
      { diameter: 19, thickness: 2.2, tessellation: 32 },
      this.scene,
    );
    ring.parent = root;
    ring.rotation.x = Math.PI / 2;
    ring.position.z = -2;
    ring.material = this.createMaterial(
      "munch-3d-ring-material",
      "#4dcce9",
      "#55e4ff",
    );
    ring.isPickable = false;

    const panelMaterial = this.createMaterial(
      "munch-3d-panel-material",
      "#1d3f7d",
      "#2858a0",
    );
    [-12, 12].forEach((x, index) => {
      const panel = MeshBuilder.CreateBox(
        `munch-3d-panel-${index}`,
        { width: 13, height: 5, depth: 1.2 },
        this.scene,
      );
      panel.parent = root;
      panel.position.set(x, 0, -1);
      panel.material = panelMaterial;
      panel.isPickable = false;
    });

    const eye = MeshBuilder.CreateSphere(
      "munch-3d-eye",
      { diameter: 3.2, segments: 10 },
      this.scene,
    );
    eye.parent = root;
    eye.position.set(0, 3, 8);
    eye.material = this.createMaterial(
      "munch-3d-eye-material",
      "#ffffff",
      "#8ef5ff",
    );
    eye.isPickable = false;

    const cargoMaterial = this.createMaterial(
      "munch-3d-collected-cargo-material",
      "#5dffca",
      "#39cfa7",
    );
    const cargoSockets = [
      [-8, 5, -7],
      [8, 4, -8],
      [-7, -5, -5],
      [7, -5, -6],
      [-5, 8, 0],
      [5, 8, -1],
    ] as const;
    cargoSockets.forEach(([x, y, z], index) => {
      const cargo = MeshBuilder.CreateBox(
        `munch-3d-collected-cargo-${index}`,
        {
          width: 4.2 + (index % 2) * 1.2,
          height: 3.2,
          depth: 3.6,
        },
        this.scene,
      );
      cargo.parent = root;
      cargo.position.set(x, y, z);
      cargo.rotation.set(index * 0.37, index * 0.21, index * -0.29);
      cargo.material = cargoMaterial;
      cargo.isPickable = false;
      cargo.setEnabled(false);
      this.collectedCargoVisuals.push(cargo);
    });

    return root;
  }

  private createSceneryVisuals(): void {
    const sources = new Map<OrbitScenerySlot["visualKind"], Mesh>();

    for (const slot of ORBIT_SCENERY_SLOTS) {
      const source = sources.get(slot.visualKind);
      const visual =
        source === undefined
          ? this.createScenerySource(slot)
          : source.createInstance(`${slot.id}-instance`);
      if (source === undefined) sources.set(slot.visualKind, visual as Mesh);
      visual.name = slot.id;
      visual.isPickable = false;
      visual.metadata = {
        orbitScenery: true,
        coordinateSpace: "earth-centered-world",
        cameraRelative: false,
        interactive: false,
        hasPhysics: false,
      };
      visual.setEnabled(false);
      this.sceneryVisuals.set(slot.id, visual);
    }
  }

  private createScenerySource(slot: OrbitScenerySlot): Mesh {
    const source =
      slot.visualKind === "scrap"
        ? MeshBuilder.CreatePolyhedron(
            `${slot.id}-source`,
            { type: 1, size: 1.8 },
            this.scene,
          )
        : slot.visualKind === "cargo"
          ? MeshBuilder.CreateBox(
              `${slot.id}-source`,
              { width: 2.4, height: 1.5, depth: 1.8 },
              this.scene,
            )
          : MeshBuilder.CreateCylinder(
              `${slot.id}-source`,
              {
                height: 2.8,
                diameter: 1.15,
                tessellation: 8,
              },
              this.scene,
            );
    const palette =
      slot.visualKind === "scrap"
        ? { diffuse: "#7896a2", emissive: "#28424e" }
        : slot.visualKind === "cargo"
          ? { diffuse: "#738299", emissive: "#33445b" }
          : { diffuse: "#928460", emissive: "#4d432b" };
    source.material = this.createMaterial(
      `orbit-scenery-${slot.visualKind}-material`,
      palette.diffuse,
      palette.emissive,
      0.74,
    );
    source.isPickable = false;
    return source;
  }

  private createTargetVisual(
    definition: TargetDefinition,
  ): TransformNode {
    const root = new TransformNode(`${definition.id}-visual`, this.scene);
    const dimensions = targetDimensions(definition);
    const isMilitarySatellite =
      definition.id === MILITARY_SATELLITE_ID;
    const bodyColor = isMilitarySatellite
      ? "#a82132"
      : targetBodyColor(definition);
    const sourceDiameter =
      definition.visualKind === "scrap"
        ? 20
        : definition.visualKind === "cargo"
          ? 16
          : definition.visualKind === "nitrogen"
            ? 18
          : 90;
    const visualScale = dimensions.visualDiameter / sourceDiameter;
    root.scaling.setAll(visualScale);
    const material = this.createMaterial(
      `${definition.id}-material`,
      bodyColor,
      isMilitarySatellite ? "#ff3d35" : bodyColor,
    );

    if (definition.visualKind === "scrap") {
      const scrap = MeshBuilder.CreatePolyhedron(
        `${definition.id}-mesh`,
        { type: 1, size: 8 },
        this.scene,
      );
      scrap.parent = root;
      scrap.scaling.set(1.35, 0.55, 1);
      scrap.material = material;
      scrap.isPickable = false;
      const shard = MeshBuilder.CreateBox(
        `${definition.id}-shard`,
        { width: 11, height: 1.8, depth: 4 },
        this.scene,
      );
      shard.parent = root;
      shard.position.set(5, -2, 2);
      shard.rotation.z = 0.7;
      shard.material = material;
      shard.isPickable = false;
    } else if (definition.visualKind === "cargo") {
      const cargo = MeshBuilder.CreateBox(
        `${definition.id}-mesh`,
        { width: 16, height: 13, depth: 11 },
        this.scene,
      );
      cargo.parent = root;
      cargo.material = material;
      cargo.isPickable = false;
      const strapMaterial = this.createMaterial(
        `${definition.id}-strap-material`,
        "#e8f0f3",
        "#3f5260",
      );
      const strap = MeshBuilder.CreateBox(
        `${definition.id}-strap`,
        { width: 3, height: 14, depth: 11.5 },
        this.scene,
      );
      strap.parent = root;
      strap.material = strapMaterial;
      strap.isPickable = false;
    } else if (definition.visualKind === "nitrogen") {
      const cartridge = MeshBuilder.CreateCylinder(
        `${definition.id}-mesh`,
        {
          height: 18,
          diameter: 8,
          tessellation: 18,
        },
        this.scene,
      );
      cartridge.parent = root;
      cartridge.material = material;
      cartridge.isPickable = false;
      const capMaterial = this.createMaterial(
        `${definition.id}-cap-material`,
        "#dffeff",
        "#63e8ff",
      );
      [-6.5, 6.5].forEach((y, index) => {
        const band = MeshBuilder.CreateTorus(
          `${definition.id}-band-${index}`,
          {
            diameter: 8.8,
            thickness: 1.1,
            tessellation: 20,
          },
          this.scene,
        );
        band.parent = root;
        band.position.y = y;
        band.material = capMaterial;
        band.isPickable = false;
      });
    } else {
      const core = MeshBuilder.CreateBox(
        `${definition.id}-core`,
        { width: 18, height: 18, depth: 16 },
        this.scene,
      );
      core.parent = root;
      core.material = material;
      core.isPickable = false;
      const panelMaterial = this.createMaterial(
        `${definition.id}-panel-material`,
        isMilitarySatellite ? "#641326" : "#1c3474",
        isMilitarySatellite ? "#ff5a36" : "#3458b0",
      );
      [-28, 28].forEach((x, index) => {
        const panel = MeshBuilder.CreateBox(
          `${definition.id}-panel-${index}`,
          { width: 34, height: 12, depth: 2.2 },
          this.scene,
        );
        panel.parent = root;
        panel.position.x = x;
        panel.material = panelMaterial;
        panel.isPickable = false;
      });
      const dish = MeshBuilder.CreateSphere(
        `${definition.id}-dish`,
        {
          diameter: 11,
          segments: 14,
          slice: 0.5,
        },
        this.scene,
      );
      dish.parent = root;
      dish.position.y = 12;
      dish.material = this.createMaterial(
        `${definition.id}-dish-material`,
        isMilitarySatellite ? "#ffb347" : "#e6edf0",
        isMilitarySatellite ? "#ff3b30" : "#5d6970",
      );
      dish.isPickable = false;

      if (isMilitarySatellite) {
        const hazardMaterial = this.createMaterial(
          `${definition.id}-hazard-material`,
          "#ffcf5a",
          "#ff4d2e",
        );
        [-7, 7].forEach((y, index) => {
          const hazardBand = MeshBuilder.CreateTorus(
            `${definition.id}-hazard-band-${index}`,
            {
              diameter: 22,
              thickness: 1.8,
              tessellation: 28,
            },
            this.scene,
          );
          hazardBand.parent = root;
          hazardBand.position.y = y;
          hazardBand.rotation.x = Math.PI / 2;
          hazardBand.material = hazardMaterial;
          hazardBand.isPickable = false;
        });
      }
    }

    const roleRing = MeshBuilder.CreateTorus(
      `${definition.id}-role-ring`,
      {
        diameter: sourceDiameter * 1.28,
        thickness: Math.max(0.8, sourceDiameter * 0.035),
        tessellation: 32,
      },
      this.scene,
    );
    roleRing.parent = root;
    roleRing.rotation.x = Math.PI / 2;
    roleRing.material = this.createMaterial(
      `${definition.id}-role-ring-material`,
      isMilitarySatellite
        ? "#ff5a36"
        : TARGET_ROLE_COLORS[definition.interaction],
      isMilitarySatellite
        ? "#ff3b30"
        : TARGET_ROLE_COLORS[definition.interaction],
      isMilitarySatellite
        ? 0.58
        : definition.interaction === "food"
          ? 0.16
          : 0.22,
    );
    roleRing.isPickable = false;

    const halo = MeshBuilder.CreateSphere(
      `${definition.id}-pick-volume`,
      {
        diameter: (dimensions.pickRadius * 2) / visualScale,
        segments: 12,
      },
      this.scene,
    );
    halo.parent = root;
    const haloMaterial = this.createMaterial(
      `${definition.id}-pick-material`,
      TARGET_ROLE_COLORS[definition.interaction],
      TARGET_ROLE_COLORS[definition.interaction],
      0.055,
    );
    haloMaterial.wireframe = true;
    halo.material = haloMaterial;
    halo.visibility = 0;
    halo.isPickable = true;
    halo.metadata = {
      hookTargetId: definition.id,
      interaction: definition.interaction,
    };
    this.targetPickVolumes.set(definition.id, halo);

    if (ORBIT_TARGET_PROTOTYPE_IDENTIFICATION_ENABLED) {
      const label = this.createLabel(
        definition.id,
        targetWorldLabel(definition),
        bodyColor,
      );
      this.targetLabels.set(definition.id, label);
    }
    return root;
  }

  private createTargetMarker(
    definition: TargetDefinition,
  ): TargetMarkerVisual {
    const material = this.createMaterial(
      `${definition.id}-readability-marker-material`,
      TARGET_ROLE_COLORS[definition.interaction],
      TARGET_ROLE_COLORS[definition.interaction],
      0.78,
    );
    const roleColor = color(TARGET_ROLE_COLORS[definition.interaction]);
    material.disableLighting = true;
    material.diffuseColor.copyFrom(roleColor);
    material.emissiveColor.copyFrom(roleColor);
    material.specularColor = Color3.Black();
    material.disableDepthWrite = true;

    const mesh = MeshBuilder.CreateTorus(
      `${definition.id}-readability-marker`,
      {
        diameter: 1,
        thickness: definition.interaction === "food" ? 0.07 : 0.09,
        tessellation: definition.interaction === "food" ? 36 : 4,
      },
      this.scene,
    );
    mesh.material = material;
    mesh.rotation.x = Math.PI / 2;
    if (definition.interaction === "anchor") {
      mesh.rotation.z = Math.PI / 4;
    }
    mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    mesh.renderingGroupId = 2;
    mesh.isPickable = false;
    mesh.metadata = {
      readabilityMarker: true,
      role: definition.interaction,
      targetId: definition.id,
    };
    mesh.setEnabled(false);
    return { mesh, material };
  }

  private createLabel(
    id: string,
    text: string,
    textColor: string,
  ): Mesh {
    const texture = new DynamicTexture(
      `${id}-label-texture`,
      {
        width:
          ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT.textureWidthPixels,
        height:
          ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT.textureHeightPixels,
      },
      this.scene,
      false,
    );
    texture.hasAlpha = true;
    const lines = splitPrototypeWorldLabel(text);
    const baselines = prototypeLabelLineBaselines(lines.length);
    lines.forEach((line, index) => {
      texture.drawText(
        line,
        null,
        baselines[index] ??
          ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT.centerBaselinePixels,
        `700 ${ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT.fontSizePixels}px Arial`,
        textColor,
        index === 0 ? "rgba(3, 8, 18, 0.84)" : null,
        true,
        index === lines.length - 1,
      );
    });
    const material = new StandardMaterial(
      `${id}-label-material`,
      this.scene,
    );
    material.disableLighting = true;
    material.emissiveColor = Color3.White();
    material.diffuseTexture = texture;
    material.opacityTexture = texture;
    material.backFaceCulling = false;
    const plane = MeshBuilder.CreatePlane(
      `${id}-label`,
      {
        width:
          ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT.textureWidthPixels /
          ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT.textureHeightPixels,
        height: 1,
      },
      this.scene,
    );
    plane.material = material;
    plane.billboardMode = Mesh.BILLBOARDMODE_ALL;
    plane.isPickable = false;
    return plane;
  }
}
