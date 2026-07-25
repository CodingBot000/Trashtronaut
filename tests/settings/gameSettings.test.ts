import { describe, expect, it } from "vitest";
import {
  QUALITY_PRESETS,
  recommendQuality,
} from "../../src/settings/GameSettings";

describe("quality presets", () => {
  it("uses the low preset for constrained devices", () => {
    expect(recommendQuality(1, 4, 4)).toBe("low");
    expect(QUALITY_PRESETS.low.earthTextureSize).toBe(1024);
    expect(QUALITY_PRESETS.low.bloomEnabled).toBe(false);
  });

  it("uses the medium preset for high-DPI or mid-range devices", () => {
    expect(recommendQuality(2.5, 12, 16)).toBe("medium");
    expect(recommendQuality(1, 8, 16)).toBe("medium");
    expect(QUALITY_PRESETS.medium.earthTextureSize).toBe(2048);
  });

  it("reserves the high preset for capable devices", () => {
    expect(recommendQuality(1, 12, 16)).toBe("high");
    expect(QUALITY_PRESETS.high.earthTextureSize).toBe(4096);
    expect(QUALITY_PRESETS.high.renderScale).toBe(1);
  });
});
