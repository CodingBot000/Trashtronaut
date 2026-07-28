import { describe, expect, it } from "vitest";
import {
  orbitDebrisVariantForSequence,
  resolveOrbitThreatDirector,
} from "../../src/gameplay/orbitHook3d";

const snapshot = (
  overrides: Partial<
    Parameters<typeof resolveOrbitThreatDirector>[0]
  > = {},
) =>
  resolveOrbitThreatDirector({
    elapsedSeconds: 60,
    stageProfile: "medium",
    bossActive: false,
    bossActivatedAtSeconds: null,
    removedMilitaryParts: 2,
    hull: 3,
    recentHits: 0,
    recentEvasions: 0,
    hardSuppressed: false,
    partBreakImminent: false,
    activeThreats: [],
    activeCost: 0,
    ...overrides,
  });

describe("orbit threat director", () => {
  it("uses profile and boss phase budgets", () => {
    expect(snapshot({ stageProfile: "short" }).budget).toBe(1);
    expect(snapshot({ stageProfile: "long" }).budget).toBe(2);
    expect(
      snapshot({ bossActive: true, bossActivatedAtSeconds: 55 })
        .budget,
    ).toBe(1);
    expect(snapshot({ removedMilitaryParts: 4 }).budget).toBe(3);
  });

  it("eases after repeated hits and forbids unfair overlaps", () => {
    const result = snapshot({
      removedMilitaryParts: 4,
      recentHits: 2,
      activeThreats: ["missile"],
      activeCost: 2,
    });
    expect(result.budget).toBe(2);
    expect(result.recentHitRelief).toBe(true);
    expect(result.allowedStarts.debris).toBe(false);
    expect(result.allowedStarts["tether-pulse"]).toBe(false);
    expect(result.intervalMultiplier).toBeGreaterThan(1);
    expect(snapshot({ hull: 1 }).budget).toBe(0);
  });

  it("cycles panel and cluster variants only at higher intensity", () => {
    expect(orbitDebrisVariantForSequence(3, "relaxed")).toBe(
      "light",
    );
    expect(orbitDebrisVariantForSequence(3, "standard")).toBe(
      "panel",
    );
    expect(orbitDebrisVariantForSequence(5, "escalated")).toBe(
      "cluster",
    );
  });
});
