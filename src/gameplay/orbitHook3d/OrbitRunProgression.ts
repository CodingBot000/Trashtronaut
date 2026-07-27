import type { MilitarySatellitePartId } from "./OrbitMilitarySatellite";

export type OrbitMaterialAffinityId =
  | "structure"
  | "circuit"
  | "propellant";

export interface OrbitMaterialAffinities {
  readonly structure: number;
  readonly circuit: number;
  readonly propellant: number;
}

export type OrbitBlueprintUpgradeId =
  | "longshot-hook"
  | "swift-launch"
  | "traction-reel"
  | "tension-amplifier"
  | "dense-sorter"
  | "flow-stabilizer"
  | "efficient-nozzle"
  | "recovery-cell";

export interface OrbitBlueprintUpgradeDefinition {
  readonly id: OrbitBlueprintUpgradeId;
  readonly label: string;
  readonly shortLabel: string;
  readonly family: OrbitMaterialAffinityId;
  readonly maxRank: number;
  readonly description: string;
}

export const ORBIT_BLUEPRINT_UPGRADES: readonly OrbitBlueprintUpgradeDefinition[] =
  Object.freeze([
    Object.freeze({
      id: "longshot-hook",
      label: "장거리 갈고리",
      shortLabel: "RANGE",
      family: "structure",
      maxRank: 3,
      description: "갈고리 사거리가 4 GU 증가합니다.",
    }),
    Object.freeze({
      id: "traction-reel",
      label: "고토크 릴",
      shortLabel: "REEL",
      family: "structure",
      maxRank: 3,
      description: "갈고리 회수 속도가 15% 증가합니다.",
    }),
    Object.freeze({
      id: "swift-launch",
      label: "고속 사출기",
      shortLabel: "LAUNCH",
      family: "circuit",
      maxRank: 3,
      description: "갈고리 비행 속도가 20% 증가합니다.",
    }),
    Object.freeze({
      id: "tension-amplifier",
      label: "장력 증폭기",
      shortLabel: "TEAR",
      family: "circuit",
      maxRank: 3,
      description: "군사위성 부품 분리에 필요한 장력이 10% 감소합니다.",
    }),
    Object.freeze({
      id: "dense-sorter",
      label: "고밀도 선별기",
      shortLabel: "SCORE",
      family: "structure",
      maxRank: 3,
      description: "일반 수집물 점수가 10% 증가합니다.",
    }),
    Object.freeze({
      id: "flow-stabilizer",
      label: "플로우 안정기",
      shortLabel: "FLOW",
      family: "circuit",
      maxRank: 3,
      description: "연속 수집 판정 시간이 0.75초 늘어납니다.",
    }),
    Object.freeze({
      id: "efficient-nozzle",
      label: "고효율 노즐",
      shortLabel: "N₂ ECO",
      family: "propellant",
      maxRank: 3,
      description: "N₂ 분사 소비량이 8% 감소합니다.",
    }),
    Object.freeze({
      id: "recovery-cell",
      label: "회수 셀",
      shortLabel: "N₂ CELL",
      family: "propellant",
      maxRank: 3,
      description: "질소 캡슐 회수량이 4 증가합니다.",
    }),
  ]);

export const ORBIT_BLUEPRINT_UPGRADE_BY_ID: ReadonlyMap<
  OrbitBlueprintUpgradeId,
  OrbitBlueprintUpgradeDefinition
> = new Map(
  ORBIT_BLUEPRINT_UPGRADES.map((definition) => [
    definition.id,
    definition,
  ]),
);

export interface OrbitRunProgressionState {
  readonly assemblyLevel: number;
  readonly assemblyProgress: number;
  readonly materialAffinities: OrbitMaterialAffinities;
  readonly upgradeRanks: Readonly<
    Record<OrbitBlueprintUpgradeId, number>
  >;
  readonly pendingBlueprintChoices: number;
  readonly installedMilitaryModules: readonly MilitarySatellitePartId[];
  readonly optionalResourceBonus: number;
  readonly nextStageAssemblyBonus: number;
}

export interface OrbitAssemblyGain {
  readonly progress: number;
  readonly affinity: OrbitMaterialAffinityId;
  readonly affinityAmount?: number;
  readonly optionalResourceBonus?: number;
}

export interface OrbitAssemblyGainResult {
  readonly state: OrbitRunProgressionState;
  readonly levelsGained: number;
}

export interface OrbitRunUpgradeModifiers {
  readonly hookRangeMultiplier: number;
  readonly hookFlightSpeedMultiplier: number;
  readonly reelSpeedMultiplier: number;
  readonly dismantleRequirementMultiplier: number;
  readonly scoreMultiplier: number;
  readonly flowWindowBonusSeconds: number;
  readonly nitrogenBurnRateMultiplier: number;
  readonly nitrogenPickupBonus: number;
  readonly sensorScanner: boolean;
  readonly hullBonus: number;
  readonly missileInterceptor: boolean;
  readonly attitudeControl: boolean;
  readonly centralCore: boolean;
}

const emptyUpgradeRanks = (): Record<OrbitBlueprintUpgradeId, number> => ({
  "longshot-hook": 0,
  "swift-launch": 0,
  "traction-reel": 0,
  "tension-amplifier": 0,
  "dense-sorter": 0,
  "flow-stabilizer": 0,
  "efficient-nozzle": 0,
  "recovery-cell": 0,
});

const requireNonNegativeFinite = (
  value: number,
  label: string,
): number => {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be finite and non-negative`);
  }
  return value;
};

export const orbitAssemblyRequirement = (
  currentLevel: number,
): number => {
  requireNonNegativeFinite(currentLevel, "currentLevel");
  if (!Number.isInteger(currentLevel)) {
    throw new Error("currentLevel must be an integer");
  }
  return 4 + Math.floor(currentLevel / 2);
};

export const createOrbitRunProgressionState =
  (): OrbitRunProgressionState => ({
    assemblyLevel: 0,
    assemblyProgress: 0,
    materialAffinities: {
      structure: 0,
      circuit: 0,
      propellant: 0,
    },
    upgradeRanks: emptyUpgradeRanks(),
    pendingBlueprintChoices: 0,
    installedMilitaryModules: [],
    optionalResourceBonus: 0,
    nextStageAssemblyBonus: 0,
  });

export const advanceOrbitAssembly = (
  state: OrbitRunProgressionState,
  gain: OrbitAssemblyGain,
): OrbitAssemblyGainResult => {
  requireNonNegativeFinite(gain.progress, "gain.progress");
  const affinityAmount = requireNonNegativeFinite(
    gain.affinityAmount ?? gain.progress,
    "gain.affinityAmount",
  );
  const optionalResourceBonus = requireNonNegativeFinite(
    gain.optionalResourceBonus ?? 0,
    "gain.optionalResourceBonus",
  );
  let assemblyLevel = state.assemblyLevel;
  let assemblyProgress = state.assemblyProgress + gain.progress;
  let levelsGained = 0;

  while (
    assemblyProgress + Number.EPSILON >=
    orbitAssemblyRequirement(assemblyLevel)
  ) {
    assemblyProgress -= orbitAssemblyRequirement(assemblyLevel);
    assemblyLevel += 1;
    levelsGained += 1;
  }

  return {
    state: {
      ...state,
      assemblyLevel,
      assemblyProgress,
      materialAffinities: {
        ...state.materialAffinities,
        [gain.affinity]:
          state.materialAffinities[gain.affinity] + affinityAmount,
      },
      pendingBlueprintChoices:
        state.pendingBlueprintChoices + levelsGained,
      optionalResourceBonus:
        state.optionalResourceBonus + optionalResourceBonus,
    },
    levelsGained,
  };
};

const dominantAffinity = (
  affinities: OrbitMaterialAffinities,
): OrbitMaterialAffinityId =>
  (Object.entries(affinities) as Array<
    [OrbitMaterialAffinityId, number]
  >).sort((left, right) => {
    if (right[1] !== left[1]) return right[1] - left[1];
    return left[0].localeCompare(right[0]);
  })[0]?.[0] ?? "structure";

export const selectOrbitBlueprintCandidates = (
  state: OrbitRunProgressionState,
): readonly [
  OrbitBlueprintUpgradeDefinition,
  OrbitBlueprintUpgradeDefinition,
] | null => {
  if (state.pendingBlueprintChoices <= 0) return null;
  const available = ORBIT_BLUEPRINT_UPGRADES.filter(
    (definition) =>
      state.upgradeRanks[definition.id] < definition.maxRank,
  );
  if (available.length < 2) return null;

  const preferredFamily = dominantAffinity(state.materialAffinities);
  const offset =
    (state.assemblyLevel +
      Object.values(state.upgradeRanks).reduce(
        (sum, rank) => sum + rank,
        0,
      )) %
    available.length;
  const rotated = [
    ...available.slice(offset),
    ...available.slice(0, offset),
  ];
  const first =
    rotated.find(
      (definition) => definition.family === preferredFamily,
    ) ?? rotated[0];
  if (!first) return null;
  const second =
    rotated.find(
      (definition) =>
        definition.id !== first.id &&
        definition.family !== first.family,
    ) ??
    rotated.find((definition) => definition.id !== first.id);

  return second ? [first, second] : null;
};

export const applyOrbitBlueprintChoice = (
  state: OrbitRunProgressionState,
  upgradeId: OrbitBlueprintUpgradeId,
): OrbitRunProgressionState => {
  if (state.pendingBlueprintChoices <= 0) {
    throw new Error("No blueprint choice is pending");
  }
  const definition = ORBIT_BLUEPRINT_UPGRADE_BY_ID.get(upgradeId);
  if (!definition) {
    throw new Error(`Unknown blueprint upgrade: ${upgradeId}`);
  }
  const currentRank = state.upgradeRanks[upgradeId];
  if (currentRank >= definition.maxRank) {
    throw new Error(`${upgradeId} is already at maximum rank`);
  }
  return {
    ...state,
    pendingBlueprintChoices: state.pendingBlueprintChoices - 1,
    upgradeRanks: {
      ...state.upgradeRanks,
      [upgradeId]: currentRank + 1,
    },
  };
};

export const installOrbitMilitaryModule = (
  state: OrbitRunProgressionState,
  partId: MilitarySatellitePartId,
): OrbitRunProgressionState => {
  if (state.installedMilitaryModules.includes(partId)) return state;
  return {
    ...state,
    installedMilitaryModules: [
      ...state.installedMilitaryModules,
      partId,
    ],
  };
};

export const bankOrbitNextStageAssemblyBonus = (
  state: OrbitRunProgressionState,
  collectedResources: number,
): OrbitRunProgressionState => {
  requireNonNegativeFinite(collectedResources, "collectedResources");
  return {
    ...state,
    nextStageAssemblyBonus: Math.max(
      state.nextStageAssemblyBonus,
      collectedResources >= 20 ? 2 : 0,
    ),
  };
};

export const orbitRunUpgradeModifiers = (
  state: OrbitRunProgressionState,
): OrbitRunUpgradeModifiers => {
  const rank = (id: OrbitBlueprintUpgradeId) =>
    state.upgradeRanks[id];
  const hasModule = (id: MilitarySatellitePartId) =>
    state.installedMilitaryModules.includes(id);
  return {
    hookRangeMultiplier: 1 + rank("longshot-hook") * (4 / 42),
    hookFlightSpeedMultiplier: 1 + rank("swift-launch") * 0.2,
    reelSpeedMultiplier: 1 + rank("traction-reel") * 0.15,
    dismantleRequirementMultiplier: Math.max(
      0.65,
      1 - rank("tension-amplifier") * 0.1,
    ),
    scoreMultiplier: 1 + rank("dense-sorter") * 0.1,
    flowWindowBonusSeconds: rank("flow-stabilizer") * 0.75,
    nitrogenBurnRateMultiplier: Math.max(
      0.7,
      1 - rank("efficient-nozzle") * 0.08,
    ),
    nitrogenPickupBonus: rank("recovery-cell") * 4,
    sensorScanner: hasModule("sensor-panel"),
    hullBonus: hasModule("outer-armor") ? 1 : 0,
    missileInterceptor: hasModule("missile-pod"),
    attitudeControl: hasModule("attitude-control"),
    centralCore: hasModule("central-core"),
  };
};

export type OrbitStageBossPhase =
  | "preparation"
  | "signal-ready"
  | "active"
  | "captured";

export interface OrbitStageBossState {
  readonly phase: OrbitStageBossPhase;
  readonly autoSpawnAtSeconds: number;
  readonly activatedAtSeconds: number | null;
  readonly activationReason: "early-signal" | "timer" | null;
}

export interface OrbitStageBossAdvanceResult {
  readonly state: OrbitStageBossState;
  readonly becameSignalReady: boolean;
  readonly shouldSpawnBoss: boolean;
}

export const createOrbitStageBossState = (
  autoSpawnAtSeconds = 180,
): OrbitStageBossState => {
  requireNonNegativeFinite(autoSpawnAtSeconds, "autoSpawnAtSeconds");
  return {
    phase: "preparation",
    autoSpawnAtSeconds,
    activatedAtSeconds: null,
    activationReason: null,
  };
};

export const advanceOrbitStageBoss = (
  state: OrbitStageBossState,
  elapsedSeconds: number,
  assemblyLevel: number,
): OrbitStageBossAdvanceResult => {
  requireNonNegativeFinite(elapsedSeconds, "elapsedSeconds");
  requireNonNegativeFinite(assemblyLevel, "assemblyLevel");
  if (state.phase === "active" || state.phase === "captured") {
    return {
      state,
      becameSignalReady: false,
      shouldSpawnBoss: false,
    };
  }
  if (elapsedSeconds + Number.EPSILON >= state.autoSpawnAtSeconds) {
    return {
      state: {
        ...state,
        phase: "active",
        activatedAtSeconds: elapsedSeconds,
        activationReason: "timer",
      },
      becameSignalReady: false,
      shouldSpawnBoss: true,
    };
  }
  if (state.phase === "preparation" && assemblyLevel >= 3) {
    return {
      state: { ...state, phase: "signal-ready" },
      becameSignalReady: true,
      shouldSpawnBoss: false,
    };
  }
  return {
    state,
    becameSignalReady: false,
    shouldSpawnBoss: false,
  };
};

export const activateOrbitStageBossEarly = (
  state: OrbitStageBossState,
  elapsedSeconds: number,
): OrbitStageBossState => {
  requireNonNegativeFinite(elapsedSeconds, "elapsedSeconds");
  if (state.phase !== "signal-ready") return state;
  return {
    ...state,
    phase: "active",
    activatedAtSeconds: elapsedSeconds,
    activationReason: "early-signal",
  };
};

export const captureOrbitStageBoss = (
  state: OrbitStageBossState,
): OrbitStageBossState =>
  state.phase === "active"
    ? { ...state, phase: "captured" }
    : state;
