import { describe, expect, it } from "vitest";
import {
  DEFAULT_ORBIT_TARGET_READABILITY_CONFIG,
  classifyOrbitTargetDistance,
  rankOrbitTargetReadabilityCandidates,
  resolveOrbitTargetReadabilityConfig,
  selectOrbitTargetIndicators,
  selectOrbitTouchTarget,
  type OrbitTargetReadabilityCandidate,
} from "../../src/gameplay/orbitHook3d/OrbitTargetReadability";

const candidate = (
  id: string,
  overrides: Partial<OrbitTargetReadabilityCandidate> = {},
): OrbitTargetReadabilityCandidate => ({
  id,
  role: "food",
  worldDistance: 20,
  screen: { x: 100, y: 100 },
  apparentRadiusPx: 6,
  resourceYield: 1,
  active: true,
  visible: true,
  occluded: false,
  ...overrides,
});

describe("orbit target readability", () => {
  it("publishes immutable prototype defaults with an unambiguous 48px diameter", () => {
    expect(DEFAULT_ORBIT_TARGET_READABILITY_CONFIG).toEqual({
      hookRange: 42,
      nearOutMargin: 12,
      markerBudget: 8,
      labelBudget: 1,
      minimumTouchDiameterPx: 48,
      focusRetainMultiplier: 1.2,
      labelOverlapWidthPx: 88,
      labelOverlapHeightPx: 54,
    });
    expect(Object.isFrozen(DEFAULT_ORBIT_TARGET_READABILITY_CONFIG)).toBe(
      true,
    );

    const resolved = resolveOrbitTargetReadabilityConfig({
      labelBudget: 3,
    });
    expect(resolved.labelBudget).toBe(3);
    expect(resolved.minimumTouchDiameterPx / 2).toBe(24);
    expect(Object.isFrozen(resolved)).toBe(true);
  });

  it("classifies exact hook and near-out boundaries", () => {
    expect(classifyOrbitTargetDistance(0)).toBe("in-range");
    expect(classifyOrbitTargetDistance(42)).toBe("in-range");
    expect(classifyOrbitTargetDistance(42.001)).toBe("near-out");
    expect(classifyOrbitTargetDistance(54)).toBe("near-out");
    expect(classifyOrbitTargetDistance(54.001)).toBe("far");
  });

  it("rejects invalid distances, budgets, and hit-area configuration", () => {
    expect(() => classifyOrbitTargetDistance(Number.NaN)).toThrow(
      "worldDistance",
    );
    expect(() =>
      resolveOrbitTargetReadabilityConfig({ markerBudget: 1.5 }),
    ).toThrow("markerBudget");
    expect(() =>
      resolveOrbitTargetReadabilityConfig({
        minimumTouchDiameterPx: 0,
      }),
    ).toThrow("minimumTouchDiameterPx");
    expect(() =>
      resolveOrbitTargetReadabilityConfig({
        focusRetainMultiplier: 0.9,
      }),
    ).toThrow("focusRetainMultiplier");
  });

  it("filters unreadable candidates and ranks deterministically", () => {
    const candidates = [
      candidate("food-high-yield", { resourceYield: 3 }),
      candidate("anchor", { role: "anchor", resourceYield: 0 }),
      candidate("focused-near", {
        focused: true,
        worldDistance: 50,
      }),
      candidate("selected-far", {
        selected: true,
        worldDistance: 80,
      }),
      candidate("grappled-far", {
        grappled: true,
        worldDistance: 90,
      }),
      candidate("inactive", { active: false, grappled: true }),
      candidate("hidden", { visible: false, selected: true }),
      candidate("occluded", { occluded: true, focused: true }),
    ];

    const forward = rankOrbitTargetReadabilityCandidates(candidates);
    const reverse = rankOrbitTargetReadabilityCandidates(
      [...candidates].reverse(),
    );

    expect(forward.map(({ id }) => id)).toEqual([
      "grappled-far",
      "selected-far",
      "focused-near",
      "food-high-yield",
      "anchor",
    ]);
    expect(reverse.map(({ id }) => id)).toEqual(
      forward.map(({ id }) => id),
    );
    expect(forward[0]?.distanceBand).toBe("far");
    expect(forward[3]?.actionable).toBe(true);
    expect(Object.isFrozen(forward)).toBe(true);
    expect(Object.isFrozen(forward[0])).toBe(true);
  });

  it("uses target id as the final stable tie-break", () => {
    const tied = [
      candidate("zeta"),
      candidate("alpha"),
      candidate("middle"),
    ];

    expect(
      rankOrbitTargetReadabilityCandidates(tied).map(({ id }) => id),
    ).toEqual(["alpha", "middle", "zeta"]);
  });

  it("reserves in-range food and anchor marker roles when the budget permits", () => {
    const selection = selectOrbitTargetIndicators(
      [
        candidate("food-best", { resourceYield: 5 }),
        candidate("food-second", { resourceYield: 4 }),
        candidate("anchor", {
          role: "anchor",
          resourceYield: 0,
          worldDistance: 30,
        }),
      ],
      { markerBudget: 2, labelBudget: 0 },
    );

    expect(selection.markers.map(({ id }) => id)).toEqual([
      "food-best",
      "anchor",
    ]);
    expect(selection.labels).toEqual([]);
    expect(selection.diagnostics.markerRejectedForBudget).toBe(1);
    expect(Object.isFrozen(selection)).toBe(true);
    expect(Object.isFrozen(selection.markers)).toBe(true);
  });

  it("keeps focused labels first and suppresses overlapping ordinary labels", () => {
    const selection = selectOrbitTargetIndicators(
      [
        candidate("focused-anchor", {
          role: "anchor",
          resourceYield: 0,
          focused: true,
          screen: { x: 100, y: 100 },
        }),
        candidate("overlap-food", {
          resourceYield: 4,
          screen: { x: 120, y: 120 },
        }),
        candidate("open-food", {
          resourceYield: 1,
          screen: { x: 300, y: 300 },
        }),
      ],
      { labelBudget: 2, markerBudget: 3 },
    );

    expect(selection.labels.map(({ id }) => id)).toEqual([
      "focused-anchor",
      "open-food",
    ]);
    expect(selection.diagnostics.labelRejectedForOverlap).toBe(1);
    expect(selection.labels.length).toBeLessThanOrEqual(2);
    expect(selection.markers.length).toBeLessThanOrEqual(3);
  });

  it("allows protected labels to overlap without exceeding the hard cap", () => {
    const selection = selectOrbitTargetIndicators(
      [
        candidate("selected", {
          selected: true,
          screen: { x: 100, y: 100 },
        }),
        candidate("grappled", {
          grappled: true,
          screen: { x: 100, y: 100 },
        }),
        candidate("ordinary", {
          screen: { x: 300, y: 300 },
        }),
      ],
      { labelBudget: 2, markerBudget: 2 },
    );

    expect(selection.labels.map(({ id }) => id)).toEqual([
      "grappled",
      "selected",
    ]);
    expect(selection.labels).toHaveLength(2);
    expect(selection.markers).toHaveLength(2);
  });

  it("only gives far targets indicators while they are protected", () => {
    const selection = selectOrbitTargetIndicators(
      [
        candidate("far-ordinary", {
          worldDistance: 60,
          screen: { x: 500, y: 100 },
        }),
        candidate("far-focus", {
          worldDistance: 80,
          focused: true,
          screen: { x: 100, y: 100 },
        }),
        candidate("near", {
          worldDistance: 50,
          screen: { x: 300, y: 100 },
        }),
      ],
      { markerBudget: 8, labelBudget: 8 },
    );

    expect(selection.markers.map(({ id }) => id)).toEqual([
      "far-focus",
      "near",
    ]);
    expect(selection.labels.map(({ id }) => id)).toEqual([
      "far-focus",
      "near",
    ]);
    expect(selection.diagnostics.eligibleCount).toBe(3);
    expect(selection.diagnostics.indicatorCandidateCount).toBe(2);
  });

  it("excludes inactive, hidden, and occluded targets even if focused", () => {
    const selection = selectOrbitTargetIndicators(
      [
        candidate("inactive", { active: false, focused: true }),
        candidate("hidden", { visible: false, focused: true }),
        candidate("occluded", { occluded: true, focused: true }),
        candidate("readable"),
      ],
      { markerBudget: 8, labelBudget: 8 },
    );

    expect(selection.markers.map(({ id }) => id)).toEqual(["readable"]);
    expect(selection.labels.map(({ id }) => id)).toEqual(["readable"]);
    expect(selection.diagnostics).toMatchObject({
      candidateCount: 4,
      eligibleCount: 1,
      excludedCount: 3,
    });
  });

  it("rejects duplicate ids instead of depending on source order", () => {
    expect(() =>
      selectOrbitTargetIndicators([
        candidate("duplicate"),
        candidate("duplicate", { role: "anchor" }),
      ]),
    ).toThrow("duplicate target id");
  });
});

describe("orbit touch candidate selection", () => {
  const pointer = Object.freeze({ x: 0, y: 0 });

  it("treats 48px as a diameter and includes the exact 24px boundary", () => {
    const boundary = selectOrbitTouchTarget(
      [candidate("boundary", { screen: { x: 24, y: 0 } })],
      pointer,
    );
    const outside = selectOrbitTouchTarget(
      [candidate("outside", { screen: { x: 24.001, y: 0 } })],
      pointer,
    );

    expect(boundary).toMatchObject({
      id: "boundary",
      hitRadiusPx: 24,
      screenDistancePx: 24,
      actionable: true,
      retainedFocus: false,
    });
    expect(outside).toBeNull();
  });

  it("expands the hit radius for a visually larger object", () => {
    const selection = selectOrbitTouchTarget(
      [
        candidate("large", {
          screen: { x: 34, y: 0 },
          apparentRadiusPx: 35,
        }),
      ],
      pointer,
    );

    expect(selection).toMatchObject({
      id: "large",
      hitRadiusPx: 35,
      screenDistancePx: 34,
    });
  });

  it("chooses normalized miss before distance band and resolves ties stably", () => {
    const normalizedWinner = selectOrbitTouchTarget(
      [
        candidate("small-near-center", {
          screen: { x: 6, y: 0 },
          apparentRadiusPx: 6,
        }),
        candidate("large-farther-center", {
          screen: { x: 8, y: 0 },
          apparentRadiusPx: 40,
        }),
      ],
      pointer,
    );
    const bandWinner = selectOrbitTouchTarget(
      [
        candidate("near-out", {
          worldDistance: 50,
          screen: { x: 12, y: 0 },
        }),
        candidate("in-range", {
          worldDistance: 30,
          screen: { x: 12, y: 0 },
        }),
      ],
      pointer,
    );
    const idWinner = selectOrbitTouchTarget(
      [
        candidate("zeta", { screen: { x: 12, y: 0 } }),
        candidate("alpha", { screen: { x: 12, y: 0 } }),
      ],
      pointer,
    );

    expect(normalizedWinner?.id).toBe("large-farther-center");
    expect(bandWinner?.id).toBe("in-range");
    expect(idWinner?.id).toBe("alpha");
  });

  it("returns near-out focus information but marks it non-actionable", () => {
    expect(
      selectOrbitTouchTarget(
        [
          candidate("near-out", {
            worldDistance: 50,
            screen: { x: 10, y: 0 },
          }),
        ],
        pointer,
      ),
    ).toMatchObject({
      id: "near-out",
      distanceBand: "near-out",
      actionable: false,
    });
  });

  it("does not acquire a new far target but may retain an existing far focus", () => {
    const far = candidate("far", {
      worldDistance: 60,
      screen: { x: 10, y: 0 },
    });

    expect(selectOrbitTouchTarget([far], pointer)).toBeNull();
    expect(
      selectOrbitTouchTarget([far], pointer, {
        focusedTargetId: "far",
      }),
    ).toMatchObject({
      id: "far",
      distanceBand: "far",
      actionable: false,
      retainedFocus: true,
    });
  });

  it("retains focus inside the 1.2x hysteresis ring and releases beyond it", () => {
    const retained = selectOrbitTouchTarget(
      [
        candidate("focus", {
          screen: { x: 28, y: 0 },
          focused: true,
        }),
      ],
      pointer,
    );
    const released = selectOrbitTouchTarget(
      [
        candidate("focus", {
          screen: { x: 29, y: 0 },
          focused: true,
        }),
      ],
      pointer,
    );

    expect(retained).toMatchObject({
      id: "focus",
      retainedFocus: true,
      hitRadiusPx: 24,
    });
    expect(released).toBeNull();
  });

  it("keeps touch hit testing independent from label and marker budgets", () => {
    const selection = selectOrbitTouchTarget(
      [candidate("touchable", { screen: { x: 10, y: 0 } })],
      pointer,
      { labelBudget: 0, markerBudget: 0 },
    );

    expect(selection?.id).toBe("touchable");
  });

  it("never selects inactive, hidden, or occluded touch candidates", () => {
    expect(
      selectOrbitTouchTarget(
        [
          candidate("inactive", {
            active: false,
            screen: { x: 0, y: 0 },
          }),
          candidate("hidden", {
            visible: false,
            screen: { x: 0, y: 0 },
          }),
          candidate("occluded", {
            occluded: true,
            screen: { x: 0, y: 0 },
          }),
        ],
        pointer,
      ),
    ).toBeNull();
  });
});
