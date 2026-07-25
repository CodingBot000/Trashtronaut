import { describe, expect, it } from "vitest";
import { COLLECTIBLE_BY_ID } from "../../src/data/objects";
import {
  capsuleSurfaceGapM,
  checkAttachmentEligibility,
  isWithinAttachmentBoundary,
} from "../../src/gameplay/attachment/AttachmentSystem";

describe("checkAttachmentEligibility", () => {
  it("accepts a slow small item", () => {
    const glove = COLLECTIBLE_BY_ID.get("glove");
    if (!glove) throw new Error("test fixture missing");
    expect(checkAttachmentEligibility(glove, 0.5, 0, 0, 40).eligible).toBe(
      true,
    );
  });

  it("rejects hazards and high-speed impacts", () => {
    const battery = COLLECTIBLE_BY_ID.get("battery");
    const toolbox = COLLECTIBLE_BY_ID.get("toolbox");
    if (!battery || !toolbox) throw new Error("test fixture missing");
    expect(checkAttachmentEligibility(battery, 0.1, 4, 0, 40).reason).toBe(
      "hazard",
    );
    expect(checkAttachmentEligibility(toolbox, 4, 2, 0, 40).reason).toBe(
      "too-fast",
    );
  });
});

describe("capsule attachment boundary", () => {
  const itemRadiusM = 0.32 * 0.62;
  const baseBoundary = {
    pointX: 0,
    pointY: 0,
    pointZ: 0,
    itemRadiusM,
    capsuleRadiusM: 0.58,
    capsuleHalfSegmentM: 0.38,
  };

  it("attaches only when an item reaches the capsule surface margin", () => {
    expect(
      isWithinAttachmentBoundary(
        { ...baseBoundary, pointZ: 0.84 },
        0.08,
      ),
    ).toBe(true);
    expect(
      isWithinAttachmentBoundary(
        { ...baseBoundary, pointZ: 1.05 },
        0.08,
      ),
    ).toBe(false);
  });

  it("measures from the rounded capsule end instead of its center", () => {
    expect(
      capsuleSurfaceGapM({
        ...baseBoundary,
        pointY: 1.1,
      }),
    ).toBeCloseTo(1.1 - 0.38 - 0.58 - itemRadiusM, 6);
  });
});
