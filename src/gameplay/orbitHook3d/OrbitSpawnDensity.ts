import type { OrbitObjectScaleId } from "./OrbitHookTuning";
import type { Vector3 } from "./Vector3";

const DEGREES_TO_RADIANS = Math.PI / 180;
const UINT32_RANGE = 0x1_0000_0000;

export type OrbitSpawnRole = "food" | "anchor";
export type OrbitSpawnSector = "hookable" | "approach" | "horizon";
export type OrbitSpawnArchetypeId =
  | "scrap"
  | "cargo"
  | "nitrogen"
  | "satellite";
export type OrbitSpawnVisualKind = OrbitSpawnArchetypeId;
export type OrbitBehaviorSizeClass = "small" | "medium" | "large";
export type OrbitScenerySizeClass =
  | "micro"
  | "small"
  | "medium"
  | "large";

export interface OrbitSpawnArchetype {
  readonly id: OrbitSpawnArchetypeId;
  readonly label: string;
  readonly shortLabel: string;
  readonly interaction: OrbitSpawnRole;
  readonly mass: number;
  readonly resourceYield: number;
  readonly nitrogenYield: number;
  readonly respawnDelaySeconds: number;
  readonly visualKind: OrbitSpawnVisualKind;
  readonly scaleId: Exclude<OrbitObjectScaleId, "playerDrone">;
  readonly fallbackColor: string;
}

export interface OrbitBehaviorSpawnRecipe {
  /** Stable initial instance ID. The original three prototype IDs are retained. */
  readonly id: string;
  readonly slotId: string;
  readonly archetypeId: OrbitSpawnArchetypeId;
  readonly label: string;
  readonly shortLabel: string;
  readonly interaction: OrbitSpawnRole;
  readonly mass: number;
  readonly resourceYield: number;
  readonly nitrogenYield: number;
  readonly respawnDelaySeconds: number;
  readonly visualKind: OrbitSpawnVisualKind;
  readonly scaleId: Exclude<OrbitObjectScaleId, "playerDrone">;
  readonly color: string;
  readonly sizeClass: OrbitBehaviorSizeClass;
  readonly sizeMultiplier: number;
  readonly sector: OrbitSpawnSector;
  readonly radius: OrbitSpawnRadiusLane;
  readonly aheadAngleDegrees: number;
  readonly angleRadians: number;
  readonly respawnAheadRadians: number;
  readonly inclinationDegrees: OrbitSpawnInclinationLane;
  readonly inclinationLabel: string;
  readonly orbitNormal: Vector3;
}

export interface OrbitDriftRescueReserveRecipe
  extends OrbitBehaviorSpawnRecipe {
  readonly reserve: true;
}

export interface OrbitScenerySlot {
  readonly id: string;
  readonly slotIndex: number;
  readonly visualKind: OrbitSpawnVisualKind;
  readonly initialAheadDegrees: number;
  readonly orbitRadius: number;
  readonly inclinationDegrees: number;
  readonly orbitNormal: Vector3;
  readonly orbitDirection: 1 | -1;
  readonly angularSpeedRatio: number;
  readonly sizeClass: OrbitScenerySizeClass;
  readonly visualScale: number;
  readonly spinRadiansPerSecond: number;
  readonly interactive: false;
  readonly hasPhysics: false;
  readonly pickable: false;
  readonly hasLabel: false;
}

export interface OrbitSceneryWorldState {
  readonly position: Vector3;
  readonly orbitAngleRadians: number;
  readonly angularSpeedRadiansPerSecond: number;
}

export interface OrbitSceneryRebaseInput {
  readonly playerRadius: number;
  readonly activityRadiusMin: number;
  readonly activityRadiusMax: number;
  readonly visibleBehaviorTargets: number;
  readonly visibleScenery: number;
  readonly totalVisibleMinimum: number;
}

export interface OrbitNitrogenGuaranteeInput {
  readonly fuel: number;
  readonly lowFuelThreshold: number;
  readonly playerRadius: number;
  readonly activityRadiusMin: number;
  readonly activityRadiusMax: number;
  readonly dangerExposureSeconds: number;
  readonly activeNitrogenInHookRange: number;
}

export interface OrbitBehaviorRespawnLeadInput {
  readonly baseAheadRadians: number;
  readonly playerPosition: Vector3;
  readonly playerVelocity: Vector3;
}

export interface OrbitVisibleCountBudget {
  readonly min: number;
  readonly target: number;
  readonly max: number;
}

export const ORBIT_SPAWN_RADIUS_LANES = Object.freeze([
  136,
  145,
  156,
] as const);
export type OrbitSpawnRadiusLane =
  (typeof ORBIT_SPAWN_RADIUS_LANES)[number];

export const ORBIT_SPAWN_INCLINATION_LANES = Object.freeze([
  -24,
  -12,
  0,
  12,
  24,
] as const);
export type OrbitSpawnInclinationLane =
  (typeof ORBIT_SPAWN_INCLINATION_LANES)[number];

export const ORBIT_SPAWN_DENSITY_BUDGET = Object.freeze({
  auditIntervalSeconds: 0.25,
  emergencyTelegraphSeconds: 0.35,
  behavior: Object.freeze({
    activeCount: 24,
    poolCapacity: 32,
    reserveCount: 8,
    foodCount: 18,
    anchorCount: 6,
    visible: Object.freeze({
      min: 12,
      target: 14,
      max: 18,
    } satisfies OrbitVisibleCountBudget),
    inHookRange: Object.freeze({
      min: 6,
      target: 7,
      max: 9,
    } satisfies OrbitVisibleCountBudget),
    foodInHookRangeMin: 3,
    anchorInHookRangeMin: 1,
  }),
  scenery: Object.freeze({
    activeCount: 40,
    poolCapacity: 56,
    visible: Object.freeze({
      min: 20,
      target: 28,
      max: 30,
    } satisfies OrbitVisibleCountBudget),
  }),
  screen: Object.freeze({
    totalVisible: Object.freeze({
      min: 32,
      target: 42,
      max: 48,
    } satisfies OrbitVisibleCountBudget),
    markerMaximum: 8,
    labelMaximum: 1,
  }),
});

export const ORBIT_BEHAVIOR_RESPAWN_CORRIDOR = Object.freeze({
  lookAheadSeconds: 4.5,
  minimumAheadDegrees: 23,
  maximumAheadDegrees: 72,
  sectorOffsetDegrees: Object.freeze({
    hookable: 18,
    approach: 14,
    horizon: 10,
  } satisfies Readonly<Record<OrbitSpawnSector, number>>),
});

export const ORBIT_SPAWN_ARCHETYPES: Readonly<
  Record<OrbitSpawnArchetypeId, OrbitSpawnArchetype>
> = Object.freeze({
  scrap: Object.freeze({
    id: "scrap",
    label: "경사 고철",
    shortLabel: "고철 · 먹이 · 자원 +1",
    interaction: "food",
    mass: 0.25,
    resourceYield: 1,
    nitrogenYield: 0,
    respawnDelaySeconds: 2.5,
    visualKind: "scrap",
    scaleId: "smallScrap",
    fallbackColor: "#5dffca",
  }),
  cargo: Object.freeze({
    id: "cargo",
    label: "회수 화물",
    shortLabel: "회수 화물 · 먹이 · 자원 +2",
    interaction: "food",
    mass: 1,
    resourceYield: 2,
    nitrogenYield: 0,
    respawnDelaySeconds: 4,
    visualKind: "cargo",
    scaleId: "cargo",
    fallbackColor: "#63e8ff",
  }),
  nitrogen: Object.freeze({
    id: "nitrogen",
    label: "폐기 질소 카트리지",
    shortLabel: "N₂ 카트리지 · 먹이 · N₂ +15",
    interaction: "food",
    mass: 0.25,
    resourceYield: 1,
    nitrogenYield: 15,
    respawnDelaySeconds: 21.5,
    visualKind: "nitrogen",
    scaleId: "smallScrap",
    fallbackColor: "#63e8ff",
  }),
  satellite: Object.freeze({
    id: "satellite",
    label: "작동 중인 위성",
    shortLabel: "작동 위성 · 금지 · 충돌 피해",
    interaction: "anchor",
    mass: 6,
    resourceYield: 0,
    nitrogenYield: 0,
    respawnDelaySeconds: 0,
    visualKind: "satellite",
    scaleId: "largeSatellite",
    fallbackColor: "#ffd166",
  }),
});

interface BehaviorSpawnBlueprint {
  readonly id: string;
  readonly archetypeId: OrbitSpawnArchetypeId;
  readonly sector: OrbitSpawnSector;
  readonly radius: OrbitSpawnRadiusLane;
  readonly aheadAngleDegrees: number;
  readonly inclinationDegrees: OrbitSpawnInclinationLane;
}

const BEHAVIOR_SPAWN_BLUEPRINTS: readonly BehaviorSpawnBlueprint[] =
  Object.freeze([
    // Immediate hook-range choices: five foods and one recovery anchor.
    {
      id: "light-scrap-3d",
      archetypeId: "scrap",
      sector: "hookable",
      radius: 145,
      aheadAngleDegrees: 6,
      inclinationDegrees: -24,
    },
    {
      id: "equal-cargo-3d",
      archetypeId: "cargo",
      sector: "hookable",
      radius: 156,
      aheadAngleDegrees: 9,
      inclinationDegrees: 12,
    },
    {
      id: "heavy-satellite-3d",
      archetypeId: "satellite",
      sector: "hookable",
      radius: 136,
      aheadAngleDegrees: -14,
      inclinationDegrees: 0,
    },
    {
      id: "orbit-scrap-hook-04",
      archetypeId: "scrap",
      sector: "hookable",
      radius: 136,
      aheadAngleDegrees: 5,
      inclinationDegrees: 24,
    },
    {
      id: "orbit-cargo-hook-05",
      archetypeId: "cargo",
      sector: "hookable",
      radius: 145,
      aheadAngleDegrees: 11,
      inclinationDegrees: -12,
    },
    {
      id: "orbit-scrap-hook-06",
      archetypeId: "nitrogen",
      sector: "hookable",
      radius: 156,
      aheadAngleDegrees: 13,
      inclinationDegrees: 0,
    },

    // Approach choices: seven foods and three anchors.
    {
      id: "orbit-scrap-approach-01",
      archetypeId: "scrap",
      sector: "approach",
      radius: 136,
      aheadAngleDegrees: 18,
      inclinationDegrees: -12,
    },
    {
      id: "orbit-cargo-approach-02",
      archetypeId: "cargo",
      sector: "approach",
      radius: 145,
      aheadAngleDegrees: 20,
      inclinationDegrees: 24,
    },
    {
      id: "orbit-satellite-approach-03",
      archetypeId: "satellite",
      sector: "approach",
      radius: 156,
      aheadAngleDegrees: -22,
      inclinationDegrees: -24,
    },
    {
      id: "orbit-scrap-approach-04",
      archetypeId: "scrap",
      sector: "approach",
      radius: 145,
      aheadAngleDegrees: 24,
      inclinationDegrees: 0,
    },
    {
      id: "orbit-cargo-approach-05",
      archetypeId: "cargo",
      sector: "approach",
      radius: 136,
      aheadAngleDegrees: 26,
      inclinationDegrees: 12,
    },
    {
      id: "orbit-scrap-approach-06",
      archetypeId: "scrap",
      sector: "approach",
      radius: 156,
      aheadAngleDegrees: 28,
      inclinationDegrees: -12,
    },
    {
      id: "orbit-satellite-approach-07",
      archetypeId: "satellite",
      sector: "approach",
      radius: 145,
      aheadAngleDegrees: -30,
      inclinationDegrees: 24,
    },
    {
      id: "orbit-cargo-approach-08",
      archetypeId: "nitrogen",
      sector: "approach",
      radius: 156,
      aheadAngleDegrees: 32,
      inclinationDegrees: 0,
    },
    {
      id: "orbit-scrap-approach-09",
      archetypeId: "scrap",
      sector: "approach",
      radius: 136,
      aheadAngleDegrees: 33,
      inclinationDegrees: -24,
    },
    {
      id: "orbit-satellite-approach-10",
      archetypeId: "satellite",
      sector: "approach",
      radius: 156,
      aheadAngleDegrees: -34,
      inclinationDegrees: 12,
    },

    // Horizon choices: six foods and two anchors.
    {
      id: "orbit-cargo-horizon-01",
      archetypeId: "nitrogen",
      sector: "horizon",
      radius: 145,
      aheadAngleDegrees: 38,
      inclinationDegrees: -24,
    },
    {
      id: "orbit-scrap-horizon-02",
      archetypeId: "scrap",
      sector: "horizon",
      radius: 156,
      aheadAngleDegrees: 41,
      inclinationDegrees: 12,
    },
    {
      id: "orbit-satellite-horizon-03",
      archetypeId: "satellite",
      sector: "horizon",
      radius: 136,
      aheadAngleDegrees: -44,
      inclinationDegrees: 24,
    },
    {
      id: "orbit-cargo-horizon-04",
      archetypeId: "cargo",
      sector: "horizon",
      radius: 136,
      aheadAngleDegrees: 47,
      inclinationDegrees: 0,
    },
    {
      id: "orbit-scrap-horizon-05",
      archetypeId: "scrap",
      sector: "horizon",
      radius: 145,
      aheadAngleDegrees: 50,
      inclinationDegrees: -12,
    },
    {
      id: "orbit-cargo-horizon-06",
      archetypeId: "cargo",
      sector: "horizon",
      radius: 156,
      aheadAngleDegrees: 53,
      inclinationDegrees: -24,
    },
    {
      id: "orbit-satellite-horizon-07",
      archetypeId: "satellite",
      sector: "horizon",
      radius: 145,
      aheadAngleDegrees: -56,
      inclinationDegrees: 12,
    },
    {
      id: "orbit-cargo-horizon-08",
      archetypeId: "cargo",
      sector: "horizon",
      radius: 136,
      aheadAngleDegrees: 58,
      inclinationDegrees: 24,
    },
  ]);

const orbitNormalForInclination = (
  inclinationDegrees: number,
): Vector3 =>
  Object.freeze({
    x: 0,
    y: Math.cos(inclinationDegrees * DEGREES_TO_RADIANS),
    z: Math.sin(inclinationDegrees * DEGREES_TO_RADIANS),
  });

const BEHAVIOR_SIZE_MULTIPLIERS: Readonly<
  Record<OrbitSpawnArchetypeId, readonly number[]>
> = Object.freeze({
  scrap: Object.freeze([0.42, 0.48, 0.54, 0.6, 0.68, 0.76, 0.86, 0.98, 1.16]),
  cargo: Object.freeze([0.38, 0.43, 0.48, 0.54, 0.6, 0.66, 0.73, 0.9, 1.1]),
  nitrogen: Object.freeze([0.65, 0.8, 0.95]),
  satellite: Object.freeze([0.92, 0.32, 0.35, 0.42, 0.5, 0.56]),
});

const STABLE_MEDIUM_BEHAVIOR_IDS = new Set([
  "orbit-cargo-horizon-06",
  "orbit-cargo-horizon-08",
  "orbit-satellite-approach-10",
  "orbit-satellite-horizon-03",
  "orbit-satellite-horizon-07",
]);

const STABLE_SIZE_MULTIPLIER_OVERRIDES: Readonly<
  Record<string, number>
> = Object.freeze({
  "orbit-cargo-horizon-06": 0.9,
  "orbit-cargo-horizon-08": 1.1,
});

const behaviorSizeFor = (
  blueprint: BehaviorSpawnBlueprint,
  slotIndex: number,
): Readonly<{
  sizeClass: OrbitBehaviorSizeClass;
  sizeMultiplier: number;
}> => {
  const archetypeIndex =
    BEHAVIOR_SPAWN_BLUEPRINTS.slice(0, slotIndex + 1).filter(
      (candidate) => candidate.archetypeId === blueprint.archetypeId,
    ).length - 1;
  const sizeMultiplier =
    STABLE_SIZE_MULTIPLIER_OVERRIDES[blueprint.id] ??
    BEHAVIOR_SIZE_MULTIPLIERS[blueprint.archetypeId][archetypeIndex];
  if (sizeMultiplier === undefined) {
    throw new Error(
      `Missing ${blueprint.archetypeId} size multiplier at ${archetypeIndex}`,
    );
  }
  const sizeClass: OrbitBehaviorSizeClass =
    blueprint.id === "heavy-satellite-3d"
      ? "large"
      : STABLE_MEDIUM_BEHAVIOR_IDS.has(blueprint.id)
        ? "medium"
        : "small";
  return Object.freeze({ sizeClass, sizeMultiplier });
};

const behaviorRecipeFromBlueprint = (
  blueprint: BehaviorSpawnBlueprint,
  slotIndex: number,
): OrbitBehaviorSpawnRecipe => {
  const archetype = ORBIT_SPAWN_ARCHETYPES[blueprint.archetypeId];
  const angleRadians = blueprint.aheadAngleDegrees * DEGREES_TO_RADIANS;
  const respawnAheadRadians =
    (Math.abs(blueprint.aheadAngleDegrees) +
      ORBIT_BEHAVIOR_RESPAWN_CORRIDOR.sectorOffsetDegrees[
        blueprint.sector
      ]) *
    DEGREES_TO_RADIANS;
  const size = behaviorSizeFor(blueprint, slotIndex);
  return Object.freeze({
    id: blueprint.id,
    slotId: `behavior-slot-${String(slotIndex + 1).padStart(2, "0")}`,
    archetypeId: archetype.id,
    label: archetype.label,
    shortLabel: archetype.shortLabel,
    interaction: archetype.interaction,
    mass: archetype.mass,
    resourceYield: archetype.resourceYield,
    nitrogenYield: archetype.nitrogenYield,
    respawnDelaySeconds: archetype.respawnDelaySeconds,
    visualKind: archetype.visualKind,
    scaleId: archetype.scaleId,
    color: archetype.fallbackColor,
    sizeClass: size.sizeClass,
    sizeMultiplier: size.sizeMultiplier,
    sector: blueprint.sector,
    radius: blueprint.radius,
    aheadAngleDegrees: blueprint.aheadAngleDegrees,
    angleRadians,
    respawnAheadRadians,
    inclinationDegrees: blueprint.inclinationDegrees,
    inclinationLabel: `${blueprint.inclinationDegrees >= 0 ? "+" : ""}${blueprint.inclinationDegrees}°`,
    orbitNormal: orbitNormalForInclination(blueprint.inclinationDegrees),
  });
};

export const ORBIT_BEHAVIOR_SPAWN_RECIPES: readonly OrbitBehaviorSpawnRecipe[] =
  Object.freeze(
    BEHAVIOR_SPAWN_BLUEPRINTS.map(behaviorRecipeFromBlueprint),
  );

const DRIFT_RESCUE_RESERVE_ARCHETYPES = Object.freeze([
  "scrap",
  "satellite",
  "cargo",
  "satellite",
  "scrap",
  "satellite",
  "cargo",
  "satellite",
] as const satisfies readonly OrbitSpawnArchetypeId[]);

export const ORBIT_DRIFT_RESCUE_RESERVE_RECIPES: readonly OrbitDriftRescueReserveRecipe[] =
  Object.freeze(
    DRIFT_RESCUE_RESERVE_ARCHETYPES.map(
      (archetypeId, index): OrbitDriftRescueReserveRecipe => {
        const archetype = ORBIT_SPAWN_ARCHETYPES[archetypeId];
        const inclinationDegrees =
          ORBIT_SPAWN_INCLINATION_LANES[
            index % ORBIT_SPAWN_INCLINATION_LANES.length
          ] ?? 0;
        return Object.freeze({
          id: `drift-rescue-reserve-${String(index + 1).padStart(2, "0")}`,
          slotId: `behavior-slot-${String(
            ORBIT_SPAWN_DENSITY_BUDGET.behavior.activeCount + index + 1,
          ).padStart(2, "0")}`,
          archetypeId: archetype.id,
          label:
            archetype.interaction === "food"
              ? `구조 신호 ${archetype.label}`
              : "구조 신호 폐위성",
          shortLabel:
            archetype.interaction === "food"
              ? `구조 ${archetype.shortLabel}`
              : "구조 폐위성 · 앵커 · 충돌 주의",
          interaction: archetype.interaction,
          mass: archetype.mass,
          resourceYield: archetype.resourceYield,
          nitrogenYield: archetype.nitrogenYield,
          respawnDelaySeconds: 0,
          visualKind: archetype.visualKind,
          scaleId: archetype.scaleId,
          color: archetype.fallbackColor,
          sizeClass: "small",
          sizeMultiplier:
            archetype.interaction === "food" ? 0.56 : 0.32,
          sector: "hookable",
          radius: 145,
          aheadAngleDegrees: 0,
          angleRadians: 0,
          respawnAheadRadians: 0,
          inclinationDegrees,
          inclinationLabel: `${inclinationDegrees >= 0 ? "+" : ""}${inclinationDegrees}°`,
          orbitNormal: orbitNormalForInclination(inclinationDegrees),
          reserve: true,
        });
      },
    ),
  );

const SCENERY_RADIUS_LANES = Object.freeze([
  128,
  134,
  141,
  149,
  160,
  174,
  190,
  210,
] as const);
const SCENERY_INCLINATION_LANES = Object.freeze([
  -48,
  -36,
  -24,
  -12,
  0,
  12,
  24,
  36,
  48,
] as const);
const SCENERY_VISUAL_KINDS = Object.freeze([
  "scrap",
  "cargo",
  "scrap",
  "satellite",
  "scrap",
  "cargo",
] as const satisfies readonly OrbitSpawnVisualKind[]);

const scenerySizeClassFor = (
  slotIndex: number,
): OrbitScenerySizeClass => {
  const rank = (slotIndex * 3 + 6) % 56;
  if (rank < 30) return "micro";
  if (rank < 48) return "small";
  if (rank < 54) return "medium";
  return "large";
};

const sceneryVisualScaleFor = (
  sizeClass: OrbitScenerySizeClass,
  roll: number,
): number => {
  if (sizeClass === "micro") return 0.14 + roll * 0.14;
  if (sizeClass === "small") return 0.3 + roll * 0.2;
  if (sizeClass === "medium") return 0.55 + roll * 0.25;
  return 0.95 + roll * 0.3;
};

const createDeterministicRandom = (seed: number): (() => number) => {
  let state = Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 0;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / UINT32_RANGE;
  };
};

export const DEFAULT_ORBIT_SCENERY_SEED = 0x5452_4153;

/**
 * Computes a visual-only scenery object's Earth-centered orbit. The result
 * depends only on orbital time and slot data; camera and player transforms are
 * deliberately absent so the object cannot behave like a screen-space layer.
 */
export const computeOrbitSceneryWorldState = (
  slot: OrbitScenerySlot,
  elapsedSeconds: number,
  gravityMu: number,
  phaseOffsetRadians = 0,
): OrbitSceneryWorldState => {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
    throw new Error("elapsedSeconds must be finite and non-negative");
  }
  if (!Number.isFinite(gravityMu) || gravityMu <= 0) {
    throw new Error("gravityMu must be finite and positive");
  }
  if (!Number.isFinite(phaseOffsetRadians)) {
    throw new Error("phaseOffsetRadians must be finite");
  }

  const angularSpeedRadiansPerSecond =
    slot.orbitDirection *
    Math.sqrt(gravityMu / slot.orbitRadius ** 3) *
    slot.angularSpeedRatio;
  const orbitAngleRadians =
    slot.initialAheadDegrees * DEGREES_TO_RADIANS +
    angularSpeedRadiansPerSecond * elapsedSeconds +
    phaseOffsetRadians;
  const tangent = {
    x: 0,
    y: slot.orbitNormal.z,
    z: -slot.orbitNormal.y,
  };
  const radialWeight = Math.cos(orbitAngleRadians) * slot.orbitRadius;
  const tangentWeight = Math.sin(orbitAngleRadians) * slot.orbitRadius;

  return {
    position: {
      x: radialWeight,
      y: tangent.y * tangentWeight,
      z: tangent.z * tangentWeight,
    },
    orbitAngleRadians,
    angularSpeedRadiansPerSecond,
  };
};

/**
 * Returns how many offscreen world slots may be moved into an upcoming orbit
 * sector. Once the player leaves the activity band, replenishment is disabled
 * so scenery remains near Earth instead of following the player into danger.
 */
export const orbitSceneryRebaseNeed = (
  input: OrbitSceneryRebaseInput,
): number => {
  const values = [
    input.playerRadius,
    input.activityRadiusMin,
    input.activityRadiusMax,
    input.visibleBehaviorTargets,
    input.visibleScenery,
    input.totalVisibleMinimum,
  ];
  if (values.some((value) => !Number.isFinite(value))) {
    throw new Error("scenery rebase inputs must be finite");
  }
  if (
    input.playerRadius < input.activityRadiusMin ||
    input.playerRadius > input.activityRadiusMax
  ) {
    return 0;
  }
  return Math.max(
    0,
    Math.ceil(
      input.totalVisibleMinimum -
        input.visibleBehaviorTargets -
        input.visibleScenery,
    ),
  );
};

/**
 * Low-fuel assistance is limited to the ordinary activity band. It never
 * follows a player into actual danger and never adds another cartridge while
 * one is already reachable.
 */
export const shouldGuaranteeNitrogenPickup = (
  input: OrbitNitrogenGuaranteeInput,
): boolean => {
  const values = [
    input.fuel,
    input.lowFuelThreshold,
    input.playerRadius,
    input.activityRadiusMin,
    input.activityRadiusMax,
    input.dangerExposureSeconds,
    input.activeNitrogenInHookRange,
  ];
  if (values.some((value) => !Number.isFinite(value))) {
    throw new Error("nitrogen guarantee inputs must be finite");
  }
  return (
    input.fuel < input.lowFuelThreshold &&
    input.playerRadius >= input.activityRadiusMin &&
    input.playerRadius <= input.activityRadiusMax &&
    input.dangerExposureSeconds <= 0 &&
    input.activeNitrogenInHookRange <= 0
  );
};

/**
 * Keeps recycled behavior targets buffered several seconds ahead of the
 * player's current angular motion. The fixed recipe lead remains the floor,
 * while a fast grapple launch can expand the corridor up to 72 degrees.
 */
export const orbitBehaviorRespawnLeadRadians = (
  input: OrbitBehaviorRespawnLeadInput,
): number => {
  const values = [
    input.baseAheadRadians,
    input.playerPosition.x,
    input.playerPosition.y,
    input.playerPosition.z,
    input.playerVelocity.x,
    input.playerVelocity.y,
    input.playerVelocity.z,
  ];
  if (values.some((value) => !Number.isFinite(value))) {
    throw new Error("behavior respawn lead inputs must be finite");
  }
  const radiusSquared =
    input.playerPosition.x * input.playerPosition.x +
    input.playerPosition.y * input.playerPosition.y +
    input.playerPosition.z * input.playerPosition.z;
  const crossX =
    input.playerPosition.y * input.playerVelocity.z -
    input.playerPosition.z * input.playerVelocity.y;
  const crossY =
    input.playerPosition.z * input.playerVelocity.x -
    input.playerPosition.x * input.playerVelocity.z;
  const crossZ =
    input.playerPosition.x * input.playerVelocity.y -
    input.playerPosition.y * input.playerVelocity.x;
  const angularSpeed =
    radiusSquared <= 1e-9
      ? 0
      : Math.hypot(crossX, crossY, crossZ) / radiusSquared;
  const minimum =
    ORBIT_BEHAVIOR_RESPAWN_CORRIDOR.minimumAheadDegrees *
    DEGREES_TO_RADIANS;
  const maximum =
    ORBIT_BEHAVIOR_RESPAWN_CORRIDOR.maximumAheadDegrees *
    DEGREES_TO_RADIANS;
  return Math.min(
    maximum,
    Math.max(
      minimum,
      Math.abs(input.baseAheadRadians),
      angularSpeed *
        ORBIT_BEHAVIOR_RESPAWN_CORRIDOR.lookAheadSeconds,
    ),
  );
};

/**
 * 1 means the target lies directly away from Earth, 0 is tangential, and
 * negative values point back toward Earth.
 */
export const orbitRecoveryAnchorOutwardScore = (
  playerPosition: Vector3,
  anchorPosition: Vector3,
): number => {
  const playerLength = Math.hypot(
    playerPosition.x,
    playerPosition.y,
    playerPosition.z,
  );
  const dx = anchorPosition.x - playerPosition.x;
  const dy = anchorPosition.y - playerPosition.y;
  const dz = anchorPosition.z - playerPosition.z;
  const offsetLength = Math.hypot(dx, dy, dz);
  if (playerLength <= 1e-9 || offsetLength <= 1e-9) return -1;
  return (
    (playerPosition.x * dx +
      playerPosition.y * dy +
      playerPosition.z * dz) /
    (playerLength * offsetLength)
  );
};

/**
 * Builds the non-interactive scenery pool without Math.random().
 * Every slot owns an Earth-centered orbit. Seeded variation changes its orbit,
 * scale, and spin without introducing camera-relative placement.
 */
export const createOrbitScenerySlots = (
  seed = DEFAULT_ORBIT_SCENERY_SEED,
): readonly OrbitScenerySlot[] => {
  const random = createDeterministicRandom(seed);
  return Object.freeze(
    Array.from(
      { length: ORBIT_SPAWN_DENSITY_BUDGET.scenery.poolCapacity },
      (_, index): OrbitScenerySlot => {
        const visualKind =
          SCENERY_VISUAL_KINDS[
            Math.floor(random() * SCENERY_VISUAL_KINDS.length)
          ] ?? "scrap";
        const orbitRadius =
          SCENERY_RADIUS_LANES[
            Math.floor(random() * SCENERY_RADIUS_LANES.length)
          ] ?? 149;
        const inclinationDegrees =
          SCENERY_INCLINATION_LANES[
            Math.floor(random() * SCENERY_INCLINATION_LANES.length)
          ] ?? 0;
        const sizeClass = scenerySizeClassFor(index);
        const direction = index % 2 === 0 ? 1 : -1;
        return Object.freeze({
          id: `orbit-scenery-${String(index + 1).padStart(2, "0")}`,
          slotIndex: index,
          visualKind,
          initialAheadDegrees: -16 + random() * 88,
          orbitRadius,
          inclinationDegrees,
          orbitNormal: orbitNormalForInclination(inclinationDegrees),
          orbitDirection: direction,
          angularSpeedRatio: 0.72 + random() * 0.56,
          sizeClass,
          visualScale: sceneryVisualScaleFor(sizeClass, random()),
          spinRadiansPerSecond:
            direction * (0.08 + random() * 0.42),
          interactive: false,
          hasPhysics: false,
          pickable: false,
          hasLabel: false,
        });
      },
    ),
  );
};

export const ORBIT_SCENERY_SLOTS = createOrbitScenerySlots();
