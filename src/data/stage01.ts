export const STAGE_01 = Object.freeze({
  id: "hab01_emergency_cleanup",
  displayName: "HAB-01 비상 대청소",
  timeLimitS: 300,
  targetMassScore: 120,
  recoveryMaxSpeedMps: 2,
  maxAttachedItems: 40,
  ringActivationDelayS: 3,
  stageRadiusM: 58,
});

export interface StageSpawn {
  readonly definitionId: string;
  readonly position: readonly [number, number, number];
  readonly velocity: readonly [number, number, number];
}

export const STAGE_01_SPAWNS: readonly StageSpawn[] = [
  { definitionId: "water_gun", position: [0, 0, -0.78], velocity: [0, 0, 0] },
  { definitionId: "bolt", position: [0, 0, 5], velocity: [0, 0, -0.15] },
  { definitionId: "glove", position: [-2.4, 1, 7], velocity: [0.08, 0, -0.1] },
  { definitionId: "toothbrush", position: [2.6, -1, 8.5], velocity: [-0.05, 0.02, -0.1] },
  { definitionId: "food_pouch", position: [-1, 2.4, 10], velocity: [0.04, -0.03, -0.15] },
  { definitionId: "rubber_duck", position: [4.2, 0.5, 12], velocity: [-0.12, 0, -0.12] },
  { definitionId: "camera", position: [-4, -1.4, 13.5], velocity: [0.1, 0.02, -0.1] },
  { definitionId: "toolbox", position: [0.5, 3, 16], velocity: [0, -0.05, -0.12] },
  { definitionId: "helmet", position: [-5.5, 2, 18], velocity: [0.1, -0.02, -0.1] },
  { definitionId: "sample", position: [5.5, -2, 19], velocity: [-0.1, 0.03, -0.1] },
  { definitionId: "extinguisher", position: [1, -3.5, 22], velocity: [0, 0.08, -0.08] },
  { definitionId: "fan", position: [-6.5, 1, 24], velocity: [0.1, 0, -0.08] },
  { definitionId: "sample", position: [6.5, 2.5, 26], velocity: [-0.1, -0.04, -0.08] },
  { definitionId: "cubesat", position: [0, 5, 29], velocity: [0, -0.08, -0.05] },
  { definitionId: "solar_panel", position: [-8, -1, 32], velocity: [0.08, 0, -0.05] },
  { definitionId: "satellite_dish", position: [8, 0.5, 35], velocity: [-0.08, 0, -0.05] },
  { definitionId: "rubber_duck", position: [-4, 4, 27], velocity: [0.04, -0.04, -0.04] },
  { definitionId: "rubber_duck", position: [4, -4, 31], velocity: [-0.04, 0.04, -0.04] },
  { definitionId: "bolt", position: [-2, -2, 14], velocity: [0.03, 0.03, -0.08] },
  { definitionId: "food_pouch", position: [3, 2, 17], velocity: [-0.03, -0.03, -0.08] },
  { definitionId: "battery", position: [-7, -3, 20], velocity: [0.35, 0.02, -0.15] },
  { definitionId: "sharp_debris", position: [7, 4, 25], velocity: [-0.4, -0.05, -0.1] },
  { definitionId: "fuel_canister", position: [0, -6, 34], velocity: [0, 0.3, -0.1] },
] as const;
