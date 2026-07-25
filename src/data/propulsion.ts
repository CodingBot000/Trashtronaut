export interface PropulsionDefinition {
  readonly id: string;
  readonly displayName: string;
  readonly mode: "continuous" | "pulse";
  readonly forceN: number;
  readonly impulseNS: number;
  readonly cooldownS: number;
  readonly capacity: number;
  readonly rechargePerS: number;
  readonly torqueMultiplier: number;
  readonly color: string;
}

export const PROPULSION: readonly PropulsionDefinition[] = [
  {
    id: "water_jet",
    displayName: "질소 추진기",
    mode: "continuous",
    forceN: 165,
    impulseNS: 0,
    cooldownS: 0.05,
    capacity: 10,
    rechargePerS: 0.25,
    torqueMultiplier: 0.7,
    color: "#66ddff",
  },
  {
    id: "duck_pulse",
    displayName: "고무 오리",
    mode: "pulse",
    forceN: 0,
    impulseNS: 30,
    cooldownS: 1.2,
    capacity: 5,
    rechargePerS: 0.45,
    torqueMultiplier: 1.15,
    color: "#ffdb31",
  },
  {
    id: "extinguisher_burst",
    displayName: "소화기",
    mode: "continuous",
    forceN: 360,
    impulseNS: 0,
    cooldownS: 0.05,
    capacity: 5.5,
    rechargePerS: 0.08,
    torqueMultiplier: 1.35,
    color: "#f4f7ff",
  },
  {
    id: "precision_fan",
    displayName: "정밀 선풍기",
    mode: "continuous",
    forceN: 70,
    impulseNS: 0,
    cooldownS: 0.05,
    capacity: 12,
    rechargePerS: 0.6,
    torqueMultiplier: 0.35,
    color: "#93ffe0",
  },
] as const;

export const PROPULSION_BY_ID = new Map(
  PROPULSION.map((definition) => [definition.id, definition]),
);
