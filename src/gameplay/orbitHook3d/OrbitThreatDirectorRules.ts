export type OrbitThreatKind =
  | "missile"
  | "debris"
  | "tether-pulse"
  | "electronic-warfare";

export type OrbitStageProfileId = "short" | "medium" | "long";

export interface OrbitThreatDirectorInput {
  readonly elapsedSeconds: number;
  readonly stageProfile: OrbitStageProfileId;
  readonly bossActive: boolean;
  readonly bossActivatedAtSeconds: number | null;
  readonly removedMilitaryParts: number;
  readonly hull: number;
  readonly recentHits: number;
  readonly recentEvasions: number;
  readonly hardSuppressed: boolean;
  readonly partBreakImminent: boolean;
  readonly activeThreats: readonly OrbitThreatKind[];
  readonly activeCost: number;
}

export interface OrbitThreatDirectorSnapshot {
  readonly budget: number;
  readonly availableBudget: number;
  readonly intensity: "relaxed" | "standard" | "escalated";
  readonly intervalMultiplier: number;
  readonly recentHitRelief: boolean;
  readonly allowedStarts: Readonly<Record<OrbitThreatKind, boolean>>;
}

export type OrbitDebrisVariant = "light" | "panel" | "cluster";

export const orbitThreatCost = (
  kind: OrbitThreatKind,
  debrisVariant: OrbitDebrisVariant = "light",
): number => {
  if (kind === "missile") return 2;
  if (kind === "debris") return debrisVariant === "light" ? 1 : 2;
  return 1;
};

export const orbitDebrisVariantForSequence = (
  sequence: number,
  intensity: OrbitThreatDirectorSnapshot["intensity"],
): OrbitDebrisVariant => {
  if (intensity === "relaxed") return "light";
  if (intensity === "standard") {
    return sequence % 3 === 0 ? "panel" : "light";
  }
  if (sequence % 5 === 0) return "cluster";
  if (sequence % 2 === 0) return "panel";
  return "light";
};

const BASE_INTERVAL_MULTIPLIER: Readonly<
  Record<OrbitStageProfileId, number>
> = Object.freeze({
  short: 1.28,
  medium: 1.08,
  long: 0.94,
});

export const resolveOrbitThreatDirector = (
  input: OrbitThreatDirectorInput,
): OrbitThreatDirectorSnapshot => {
  const bossGrace =
    input.bossActive &&
    input.bossActivatedAtSeconds !== null &&
    input.elapsedSeconds - input.bossActivatedAtSeconds < 10;
  const recentHitRelief = input.recentHits >= 2 || input.hull <= 1;
  let budget =
    input.elapsedSeconds < 30 || bossGrace
      ? 1
      : input.removedMilitaryParts >= 4
        ? 3
        : input.stageProfile === "short"
          ? 1
          : 2;
  if (recentHitRelief) budget = Math.max(1, budget - 1);
  if (input.hull <= 1) budget = 0;
  if (input.hardSuppressed) budget = 0;

  const intensity: OrbitThreatDirectorSnapshot["intensity"] =
    recentHitRelief
      ? "relaxed"
      : input.removedMilitaryParts >= 4 ||
          (input.bossActive && input.recentEvasions >= 2)
        ? "escalated"
        : "standard";
  const intervalMultiplier =
    BASE_INTERVAL_MULTIPLIER[input.stageProfile] *
    (intensity === "relaxed"
      ? 1.35
      : intensity === "escalated"
        ? 0.86
        : 1);
  const availableBudget = Math.max(0, budget - input.activeCost);
  const active = new Set(input.activeThreats);
  const missileOrDebrisActive =
    active.has("missile") || active.has("debris");
  const canAfford = (kind: OrbitThreatKind): boolean =>
    availableBudget >= orbitThreatCost(kind);

  return {
    budget,
    availableBudget,
    intensity,
    intervalMultiplier,
    recentHitRelief,
    allowedStarts: {
      missile:
        canAfford("missile") &&
        !missileOrDebrisActive &&
        !active.has("tether-pulse"),
      debris:
        canAfford("debris") &&
        !missileOrDebrisActive,
      "tether-pulse":
        canAfford("tether-pulse") &&
        !active.has("missile") &&
        !input.partBreakImminent,
      "electronic-warfare":
        canAfford("electronic-warfare") &&
        !active.has("electronic-warfare"),
    },
  };
};
