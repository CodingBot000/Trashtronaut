import { describe, expect, it } from "vitest";
import {
  ORBIT_TARGET_PROTOTYPE_IDENTIFICATION_ENABLED,
  ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT,
  ORBIT_TARGET_PROTOTYPE_PRESENTATION,
  computePrototypeLabelWorldHeight,
  prototypeLabelLineBaselines,
  splitPrototypeWorldLabel,
} from "../../src/gameplay/orbitHook3d/OrbitTargetPrototypePresentation";

describe("temporary orbit target presentation", () => {
  it("gives every current prototype target a unique color and explicit name", () => {
    const presentations = Object.values(
      ORBIT_TARGET_PROTOTYPE_PRESENTATION,
    );
    const colors = new Set(
      presentations.map((presentation) => presentation.bodyColor),
    );

    expect(ORBIT_TARGET_PROTOTYPE_IDENTIFICATION_ENABLED).toBe(true);
    expect(colors.size).toBe(presentations.length);
    expect(
      ORBIT_TARGET_PROTOTYPE_PRESENTATION.scrap.worldLabel,
    ).toContain("고철");
    expect(
      ORBIT_TARGET_PROTOTYPE_PRESENTATION.cargo.worldLabel,
    ).toContain("회수 화물");
    expect(
      ORBIT_TARGET_PROTOTYPE_PRESENTATION.nitrogen.worldLabel,
    ).toContain("N₂");
    expect(
      ORBIT_TARGET_PROTOTYPE_PRESENTATION.satellite.worldLabel,
    ).toContain("작동 위성");
  });

  it("formats every temporary label as three short centered lines", () => {
    expect(
      splitPrototypeWorldLabel(
        ORBIT_TARGET_PROTOTYPE_PRESENTATION.scrap.worldLabel,
      ),
    ).toEqual(["고철", "먹이", "자원 +1"]);
    expect(
      splitPrototypeWorldLabel(
        ORBIT_TARGET_PROTOTYPE_PRESENTATION.cargo.worldLabel,
      ),
    ).toEqual(["회수 화물", "먹이", "자원 +2"]);
    expect(
      splitPrototypeWorldLabel(
        ORBIT_TARGET_PROTOTYPE_PRESENTATION.nitrogen.worldLabel,
      ),
    ).toEqual(["폐기 N₂ 카트리지", "먹이", "N₂ +15"]);
    expect(
      splitPrototypeWorldLabel(
        ORBIT_TARGET_PROTOTYPE_PRESENTATION.satellite.worldLabel,
      ),
    ).toEqual(["작동 위성", "금지", "충돌 피해"]);
    expect(prototypeLabelLineBaselines(3)).toEqual([68, 140, 212]);
  });

  it("renders glyphs at about 60 percent of the previous screen size", () => {
    const previousGlyphPixels = (82 / 160) * 26;
    const currentGlyphPixels =
      (ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT.fontSizePixels /
        ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT.textureHeightPixels) *
      ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT.apparentHeightPixels;

    expect(currentGlyphPixels / previousGlyphPixels).toBeGreaterThan(
      0.58,
    );
    expect(currentGlyphPixels / previousGlyphPixels).toBeLessThan(0.65);
    expect(
      (ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT.textureWidthPixels /
        ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT.textureHeightPixels) *
        ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT.apparentHeightPixels,
    ).toBeLessThan(70);
  });

  it("keeps an unclamped label at its requested apparent pixel height", () => {
    const distanceFromCamera = 80;
    const verticalFovRadians = Math.PI / 3;
    const viewportHeightPixels = 720;
    const targetPixelHeight = 24;
    const worldHeight = computePrototypeLabelWorldHeight({
      distanceFromCamera,
      verticalFovRadians,
      viewportHeightPixels,
      targetPixelHeight,
      minimumWorldHeight: 0,
      maximumWorldHeight: 100,
    });
    const projectedPixelHeight =
      (worldHeight /
        (2 *
          distanceFromCamera *
          Math.tan(verticalFovRadians / 2))) *
      viewportHeightPixels;

    expect(projectedPixelHeight).toBeCloseTo(targetPixelHeight, 10);
  });

  it("clamps labels at very near and very far camera distances", () => {
    expect(
      computePrototypeLabelWorldHeight({
        distanceFromCamera: 0,
        verticalFovRadians: Math.PI / 3,
        viewportHeightPixels: 720,
      }),
    ).toBe(0.9);
    expect(
      computePrototypeLabelWorldHeight({
        distanceFromCamera: 10_000,
        verticalFovRadians: Math.PI / 3,
        viewportHeightPixels: 720,
      }),
    ).toBe(16);
  });
});
