import { describe, expect, it } from "vitest";
import {
  DEFAULT_ORBIT_SCENERY_SEED,
  ORBIT_BEHAVIOR_SPAWN_RECIPES,
  ORBIT_BEHAVIOR_RESPAWN_CORRIDOR,
  ORBIT_DRIFT_RESCUE_RESERVE_RECIPES,
  ORBIT_SCENERY_SLOTS,
  ORBIT_SPAWN_DENSITY_BUDGET,
  ORBIT_SPAWN_INCLINATION_LANES,
  ORBIT_SPAWN_RADIUS_LANES,
  computeOrbitSceneryWorldState,
  createOrbitScenerySlots,
  orbitBehaviorRespawnLeadRadians,
  orbitRecoveryAnchorOutwardScore,
  orbitSceneryRebaseNeed,
  shouldGuaranteeNitrogenPickup,
  type OrbitBehaviorSpawnRecipe,
  type OrbitSpawnSector,
} from "../../src/gameplay/orbitHook3d/OrbitSpawnDensity";
import { ORBIT_HOOK_3D_TUNING } from "../../src/gameplay/orbitHook3d/OrbitHookTuning";

const REFERENCE_PLAYER_RADIUS = 145;
const HOOK_RANGE = 42;

const countBy = <Value extends string>(
  values: readonly Value[],
): Readonly<Record<Value, number>> =>
  values.reduce(
    (counts, value) => ({
      ...counts,
      [value]: (counts[value] ?? 0) + 1,
    }),
    {} as Record<Value, number>,
  );

const chordDistanceFromPlayer = (
  recipe: OrbitBehaviorSpawnRecipe,
): number => {
  const angleRadians = recipe.aheadAngleDegrees * (Math.PI / 180);
  return Math.sqrt(
    REFERENCE_PLAYER_RADIUS ** 2 +
      recipe.radius ** 2 -
      2 *
        REFERENCE_PLAYER_RADIUS *
        recipe.radius *
        Math.cos(angleRadians),
  );
};

describe("orbit spawn-density behavior recipes", () => {
  it("defines 24 unique active recipes while preserving the original IDs", () => {
    const ids = ORBIT_BEHAVIOR_SPAWN_RECIPES.map((recipe) => recipe.id);
    const slotIds = ORBIT_BEHAVIOR_SPAWN_RECIPES.map(
      (recipe) => recipe.slotId,
    );

    expect(ORBIT_BEHAVIOR_SPAWN_RECIPES).toHaveLength(24);
    expect(new Set(ids).size).toBe(24);
    expect(new Set(slotIds).size).toBe(24);
    expect(ids).toEqual(
      expect.arrayContaining([
        "light-scrap-3d",
        "equal-cargo-3d",
        "heavy-satellite-3d",
      ]),
    );
  });

  it("keeps the requested 18 food / 6 anchor composition", () => {
    const roles = countBy(
      ORBIT_BEHAVIOR_SPAWN_RECIPES.map(
        (recipe) => recipe.interaction,
      ),
    );
    const archetypes = countBy(
      ORBIT_BEHAVIOR_SPAWN_RECIPES.map(
        (recipe) => recipe.archetypeId,
      ),
    );

    expect(roles).toMatchObject({ food: 18, anchor: 6 });
    expect(archetypes).toMatchObject({
      scrap: 8,
      cargo: 7,
      nitrogen: 3,
      satellite: 6,
    });
    const nitrogenCartridges = ORBIT_BEHAVIOR_SPAWN_RECIPES.filter(
      (recipe) => recipe.archetypeId === "nitrogen",
    );
    expect(nitrogenCartridges).toHaveLength(3);
    expect(
      nitrogenCartridges.every(
        (recipe) =>
          recipe.interaction === "food" &&
          recipe.nitrogenYield === 15 &&
          recipe.resourceYield === 1 &&
          recipe.respawnDelaySeconds >= 18 &&
          recipe.respawnDelaySeconds <= 25,
      ),
    ).toBe(true);
    expect(
      ORBIT_BEHAVIOR_SPAWN_RECIPES.filter(
        (recipe) => recipe.interaction === "anchor",
      ).every(
        (recipe) =>
          recipe.archetypeId === "satellite" &&
          recipe.resourceYield === 0,
      ),
    ).toBe(true);
  });

  it("defines eight inactive drift-rescue reserve slots with balanced roles", () => {
    expect(ORBIT_DRIFT_RESCUE_RESERVE_RECIPES).toHaveLength(
      ORBIT_SPAWN_DENSITY_BUDGET.behavior.reserveCount,
    );
    expect(
      new Set(
        ORBIT_DRIFT_RESCUE_RESERVE_RECIPES.map(({ id }) => id),
      ).size,
    ).toBe(8);
    expect(
      new Set(
        ORBIT_DRIFT_RESCUE_RESERVE_RECIPES.map(
          ({ slotId }) => slotId,
        ),
      ).size,
    ).toBe(8);
    expect(
      ORBIT_DRIFT_RESCUE_RESERVE_RECIPES.map(({ slotId }) => slotId),
    ).toEqual([
      "behavior-slot-25",
      "behavior-slot-26",
      "behavior-slot-27",
      "behavior-slot-28",
      "behavior-slot-29",
      "behavior-slot-30",
      "behavior-slot-31",
      "behavior-slot-32",
    ]);
    const roles = countBy(
      ORBIT_DRIFT_RESCUE_RESERVE_RECIPES.map(
        ({ interaction }) => interaction,
      ),
    );
    expect(roles).toEqual({ food: 4, anchor: 4 });
    expect(
      ORBIT_DRIFT_RESCUE_RESERVE_RECIPES.every(
        (recipe) =>
          recipe.reserve &&
          recipe.sizeClass === "small" &&
          Object.isFrozen(recipe),
      ),
    ).toBe(true);
  });

  it("makes small targets common and keeps only one rare large target", () => {
    const sizes = countBy(
      ORBIT_BEHAVIOR_SPAWN_RECIPES.map(
        (recipe) => recipe.sizeClass,
      ),
    );

    expect(sizes).toMatchObject({
      small: 18,
      medium: 5,
      large: 1,
    });
    expect(
      ORBIT_BEHAVIOR_SPAWN_RECIPES.filter(
        (recipe) => recipe.sizeClass === "large",
      ).map((recipe) => recipe.id),
    ).toEqual(["heavy-satellite-3d"]);

    for (const recipe of ORBIT_BEHAVIOR_SPAWN_RECIPES) {
      const diameter =
        ORBIT_HOOK_3D_TUNING.objectScales[recipe.scaleId]
          .visualDiameter * recipe.sizeMultiplier;
      expect(recipe.sizeMultiplier).toBeGreaterThan(0);
      if (recipe.sizeClass === "small") {
        expect(diameter).toBeLessThan(5);
      } else if (recipe.sizeClass === "medium") {
        expect(diameter).toBeGreaterThanOrEqual(5);
        expect(diameter).toBeLessThan(10);
      } else {
        expect(diameter).toBeGreaterThanOrEqual(10);
      }
    }
  });

  it("stratifies immediate, approach, and horizon choices across every lane", () => {
    const sectors = countBy(
      ORBIT_BEHAVIOR_SPAWN_RECIPES.map((recipe) => recipe.sector),
    );
    const expectedSectorCounts: Readonly<
      Record<OrbitSpawnSector, number>
    > = {
      hookable: 6,
      approach: 10,
      horizon: 8,
    };

    expect(sectors).toMatchObject(expectedSectorCounts);
    expect(
      new Set(
        ORBIT_BEHAVIOR_SPAWN_RECIPES.map((recipe) => recipe.radius),
      ),
    ).toEqual(new Set(ORBIT_SPAWN_RADIUS_LANES));
    expect(
      new Set(
        ORBIT_BEHAVIOR_SPAWN_RECIPES.map(
          (recipe) => recipe.inclinationDegrees,
        ),
      ),
    ).toEqual(new Set(ORBIT_SPAWN_INCLINATION_LANES));

    for (const recipe of ORBIT_BEHAVIOR_SPAWN_RECIPES) {
      const expectedAngleRange =
        recipe.sector === "hookable"
          ? { min: 5, max: 15 }
          : recipe.sector === "approach"
            ? { min: 18, max: 34 }
            : { min: 38, max: 58 };
      expect(Math.abs(recipe.aheadAngleDegrees)).toBeGreaterThanOrEqual(
        expectedAngleRange.min,
      );
      expect(Math.abs(recipe.aheadAngleDegrees)).toBeLessThanOrEqual(
        expectedAngleRange.max,
      );
      expect(recipe.angleRadians).toBeCloseTo(
        recipe.aheadAngleDegrees * (Math.PI / 180),
        12,
      );
      expect(recipe.respawnAheadRadians).toBeGreaterThan(
        Math.abs(recipe.angleRadians),
      );
      expect(recipe.respawnAheadRadians).toBeLessThanOrEqual(
        ORBIT_BEHAVIOR_RESPAWN_CORRIDOR.maximumAheadDegrees *
          (Math.PI / 180),
      );
      expect(Object.isFrozen(recipe)).toBe(true);
      expect(Object.isFrozen(recipe.orbitNormal)).toBe(true);
    }
  });

  it("keeps food ahead and moves collision anchors to the opposite lane", () => {
    const foods = ORBIT_BEHAVIOR_SPAWN_RECIPES.filter(
      (recipe) => recipe.interaction === "food",
    );
    const anchors = ORBIT_BEHAVIOR_SPAWN_RECIPES.filter(
      (recipe) => recipe.interaction === "anchor",
    );

    expect(
      foods.every((recipe) => recipe.aheadAngleDegrees > 0),
    ).toBe(true);
    expect(
      anchors.every((recipe) => recipe.aheadAngleDegrees < 0),
    ).toBe(true);
  });

  it("expands recycled targets into a speed-aware forward corridor", () => {
    const baseAheadRadians = 23 * (Math.PI / 180);
    const ordinary = orbitBehaviorRespawnLeadRadians({
      baseAheadRadians,
      playerPosition: { x: 145, y: 0, z: 0 },
      playerVelocity: { x: 0, y: 0, z: 10.123 },
    });
    const highSpeed = orbitBehaviorRespawnLeadRadians({
      baseAheadRadians,
      playerPosition: { x: 145, y: 0, z: 0 },
      playerVelocity: { x: 0, y: 0, z: 30 },
    });
    const capped = orbitBehaviorRespawnLeadRadians({
      baseAheadRadians,
      playerPosition: { x: 145, y: 0, z: 0 },
      playerVelocity: { x: 0, y: 0, z: 300 },
    });

    expect(ordinary / (Math.PI / 180)).toBeCloseTo(23, 10);
    expect(highSpeed).toBeGreaterThan(ordinary);
    expect(highSpeed / (Math.PI / 180)).toBeCloseTo(53.34, 2);
    expect(capped / (Math.PI / 180)).toBeCloseTo(
      ORBIT_BEHAVIOR_RESPAWN_CORRIDOR.maximumAheadDegrees,
      10,
    );
  });

  it("starts all immediate choices in range and all later sectors outside it", () => {
    const hookable = ORBIT_BEHAVIOR_SPAWN_RECIPES.filter(
      (recipe) => recipe.sector === "hookable",
    );
    const later = ORBIT_BEHAVIOR_SPAWN_RECIPES.filter(
      (recipe) => recipe.sector !== "hookable",
    );

    expect(hookable).toHaveLength(
      ORBIT_SPAWN_DENSITY_BUDGET.behavior.inHookRange.min,
    );
    expect(
      hookable.every(
        (recipe) => chordDistanceFromPlayer(recipe) <= HOOK_RANGE,
      ),
    ).toBe(true);
    expect(
      later.every(
        (recipe) => chordDistanceFromPlayer(recipe) > HOOK_RANGE,
      ),
    ).toBe(true);

    const hookableRoles = countBy(
      hookable.map((recipe) => recipe.interaction),
    );
    expect(hookableRoles.food).toBeGreaterThanOrEqual(
      ORBIT_SPAWN_DENSITY_BUDGET.behavior.foodInHookRangeMin,
    );
    expect(hookableRoles.anchor).toBeGreaterThanOrEqual(
      ORBIT_SPAWN_DENSITY_BUDGET.behavior.anchorInHookRangeMin,
    );
  });
});

describe("orbit spawn-density scenery and screen budgets", () => {
  it("defines 56 unique, explicitly non-interactive scenery slots", () => {
    expect(ORBIT_SCENERY_SLOTS).toHaveLength(56);
    expect(
      new Set(ORBIT_SCENERY_SLOTS.map((slot) => slot.id)).size,
    ).toBe(56);
    expect(
      ORBIT_SCENERY_SLOTS.every(
        (slot) =>
          slot.interactive === false &&
          slot.hasPhysics === false &&
          slot.pickable === false &&
          slot.hasLabel === false,
      ),
    ).toBe(true);

    expect(
      ORBIT_SCENERY_SLOTS.every(
        (slot) =>
          Math.abs(
            Math.hypot(
              slot.orbitNormal.x,
              slot.orbitNormal.y,
              slot.orbitNormal.z,
            ) - 1,
          ) < 1e-12 &&
          (slot.orbitDirection === 1 || slot.orbitDirection === -1),
      ),
    ).toBe(true);
    expect(
      ORBIT_SCENERY_SLOTS.every((slot) =>
        Object.isFrozen(slot.orbitNormal),
      ),
    ).toBe(true);
  });

  it("rebuilds the same scenery layout for the same seed", () => {
    const first = createOrbitScenerySlots(DEFAULT_ORBIT_SCENERY_SEED);
    const second = createOrbitScenerySlots(DEFAULT_ORBIT_SCENERY_SEED);
    const different = createOrbitScenerySlots(
      DEFAULT_ORBIT_SCENERY_SEED + 1,
    );

    expect(first).toEqual(second);
    expect(first).toEqual(ORBIT_SCENERY_SLOTS);
    expect(different).not.toEqual(first);
    expect(first.every((slot) => Object.isFrozen(slot))).toBe(true);
    expect(Object.isFrozen(first)).toBe(true);
  });

  it("distributes scenery as many micro/small pieces with rare large silhouettes", () => {
    const sizes = countBy(
      ORBIT_SCENERY_SLOTS.map((slot) => slot.sizeClass),
    );
    expect(sizes).toMatchObject({
      micro: 30,
      small: 18,
      medium: 6,
      large: 2,
    });

    const ranges = {
      micro: { min: 0.14, max: 0.28 },
      small: { min: 0.3, max: 0.5 },
      medium: { min: 0.55, max: 0.8 },
      large: { min: 0.95, max: 1.25 },
    } as const;
    for (const slot of ORBIT_SCENERY_SLOTS) {
      const range = ranges[slot.sizeClass];
      expect(slot.visualScale).toBeGreaterThanOrEqual(range.min);
      expect(slot.visualScale).toBeLessThanOrEqual(range.max);
    }

    const initialVisiblePool = ORBIT_SCENERY_SLOTS.slice(
      0,
      ORBIT_SPAWN_DENSITY_BUDGET.scenery.visible.max,
    );
    const initialSizes = countBy(
      initialVisiblePool.map((slot) => slot.sizeClass),
    );
    expect(initialSizes.large).toBe(1);
    expect(initialSizes.micro + initialSizes.small).toBeGreaterThanOrEqual(
      26,
    );
  });

  it("keeps scenery on Earth-centered orbital planes without camera or player input", () => {
    const gravityMu = ORBIT_HOOK_3D_TUNING.orbit.gravityMu;
    const slot = ORBIT_SCENERY_SLOTS[0];
    expect(slot).toBeDefined();
    if (!slot) return;

    const initial = computeOrbitSceneryWorldState(slot, 0, gravityMu);
    const later = computeOrbitSceneryWorldState(slot, 12, gravityMu);
    const repeated = computeOrbitSceneryWorldState(
      slot,
      12,
      gravityMu,
    );
    const radius = (value: typeof initial.position): number =>
      Math.hypot(value.x, value.y, value.z);
    const planeOffset = (value: typeof initial.position): number =>
      value.x * slot.orbitNormal.x +
      value.y * slot.orbitNormal.y +
      value.z * slot.orbitNormal.z;

    expect(radius(initial.position)).toBeCloseTo(slot.orbitRadius, 10);
    expect(radius(later.position)).toBeCloseTo(slot.orbitRadius, 10);
    expect(planeOffset(initial.position)).toBeCloseTo(0, 10);
    expect(planeOffset(later.position)).toBeCloseTo(0, 10);
    expect(later.position).toEqual(repeated.position);
    expect(later.position).not.toEqual(initial.position);
    expect(later.angularSpeedRadiansPerSecond).toBeCloseTo(
      slot.orbitDirection *
        Math.sqrt(gravityMu / slot.orbitRadius ** 3) *
        slot.angularSpeedRatio,
      12,
    );
  });

  it("stops density rebasing when the player leaves the orbital activity band", () => {
    const shared = {
      activityRadiusMin:
        ORBIT_HOOK_3D_TUNING.orbit.activityRadius.min,
      activityRadiusMax:
        ORBIT_HOOK_3D_TUNING.orbit.activityRadius.max,
      visibleBehaviorTargets: 18,
      visibleScenery: 8,
      totalVisibleMinimum:
        ORBIT_SPAWN_DENSITY_BUDGET.screen.totalVisible.min,
    };

    expect(
      orbitSceneryRebaseNeed({
        ...shared,
        playerRadius: ORBIT_HOOK_3D_TUNING.orbit.referenceRadius,
      }),
    ).toBe(6);
    expect(
      orbitSceneryRebaseNeed({
        ...shared,
        playerRadius:
          ORBIT_HOOK_3D_TUNING.orbit.activityRadius.min - 0.01,
      }),
    ).toBe(0);
    expect(
      orbitSceneryRebaseNeed({
        ...shared,
        playerRadius:
          ORBIT_HOOK_3D_TUNING.orbit.activityRadius.max + 0.01,
      }),
    ).toBe(0);
  });

  it("locks the 32/42/48 screen target and eight-label ceiling", () => {
    const budget = ORBIT_SPAWN_DENSITY_BUDGET;

    expect(budget.behavior).toMatchObject({
      activeCount: 24,
      poolCapacity: 32,
      reserveCount: 8,
      foodCount: 18,
      anchorCount: 6,
    });
    expect(budget.scenery).toMatchObject({
      activeCount: 40,
      poolCapacity: 56,
    });
    expect(budget.screen.totalVisible).toEqual({
      min: 32,
      target: 42,
      max: 48,
    });
    expect(budget.screen.markerMaximum).toBe(8);
    expect(budget.screen.labelMaximum).toBe(1);
    expect(
      budget.behavior.visible.min + budget.scenery.visible.min,
    ).toBe(budget.screen.totalVisible.min);
    expect(
      budget.behavior.visible.target +
        budget.scenery.visible.target,
    ).toBe(budget.screen.totalVisible.target);
    expect(
      budget.behavior.visible.max + budget.scenery.visible.max,
    ).toBe(budget.screen.totalVisible.max);
    expect(Object.isFrozen(budget)).toBe(true);
    expect(Object.isFrozen(budget.screen.totalVisible)).toBe(true);
  });
});

describe("orbit recovery spawn-director policies", () => {
  it("guarantees a cartridge only for low fuel in the safe activity band", () => {
    const base = {
      fuel: 20,
      lowFuelThreshold: 35,
      playerRadius: 145,
      activityRadiusMin: 125,
      activityRadiusMax: 185,
      dangerExposureSeconds: 0,
      activeNitrogenInHookRange: 0,
    };

    expect(shouldGuaranteeNitrogenPickup(base)).toBe(true);
    expect(
      shouldGuaranteeNitrogenPickup({
        ...base,
        activeNitrogenInHookRange: 1,
      }),
    ).toBe(false);
    expect(
      shouldGuaranteeNitrogenPickup({
        ...base,
        dangerExposureSeconds: 0.1,
      }),
    ).toBe(false);
    expect(
      shouldGuaranteeNitrogenPickup({ ...base, playerRadius: 220 }),
    ).toBe(false);
    expect(
      shouldGuaranteeNitrogenPickup({ ...base, fuel: 35 }),
    ).toBe(false);
  });

  it("scores recovery anchors by their Earth-outward direction", () => {
    const player = { x: 145, y: 0, z: 0 };
    expect(
      orbitRecoveryAnchorOutwardScore(player, {
        x: 175,
        y: 0,
        z: 0,
      }),
    ).toBeCloseTo(1, 12);
    expect(
      orbitRecoveryAnchorOutwardScore(player, {
        x: 145,
        y: 0,
        z: -30,
      }),
    ).toBeCloseTo(0, 12);
    expect(
      orbitRecoveryAnchorOutwardScore(player, {
        x: 115,
        y: 0,
        z: 0,
      }),
    ).toBeCloseTo(-1, 12);
  });
});
