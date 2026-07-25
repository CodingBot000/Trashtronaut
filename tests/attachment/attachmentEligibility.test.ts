import { describe, expect, it } from "vitest";
import { COLLECTIBLE_BY_ID } from "../../src/data/objects";
import { checkAttachmentEligibility } from "../../src/gameplay/attachment/AttachmentSystem";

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
