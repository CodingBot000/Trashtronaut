export type OrbitTargetPrototypeKind =
  | "scrap"
  | "cargo"
  | "nitrogen"
  | "satellite";

export interface OrbitTargetPrototypePresentation {
  readonly bodyColor: string;
  readonly worldLabel: string;
  readonly tacticalOffsetInLabelHeights: Readonly<{
    readonly x: number;
    readonly y: number;
  }>;
}

export interface PrototypeLabelWorldHeightInput {
  readonly distanceFromCamera: number;
  readonly verticalFovRadians: number;
  readonly viewportHeightPixels: number;
  readonly targetPixelHeight?: number;
  readonly minimumWorldHeight?: number;
  readonly maximumWorldHeight?: number;
}

export const ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT = Object.freeze({
  textureWidthPixels: 384,
  textureHeightPixels: 256,
  fontSizePixels: 50,
  lineHeightPixels: 72,
  centerBaselinePixels: 140,
  apparentHeightPixels: 42,
  overlapWidthPixels: 88,
  overlapHeightPixels: 54,
});

/**
 * Temporary identification aid for primitive prototype objects.
 * Disable this single flag when final models make every target readable.
 */
export const ORBIT_TARGET_PROTOTYPE_IDENTIFICATION_ENABLED = true;

export const ORBIT_TARGET_PROTOTYPE_PRESENTATION: Readonly<
  Record<OrbitTargetPrototypeKind, OrbitTargetPrototypePresentation>
> = Object.freeze({
  scrap: Object.freeze({
    bodyColor: "#68ff82",
    worldLabel: "고철 · 먹이 · 자원 +1",
    tacticalOffsetInLabelHeights: Object.freeze({ x: 3.45, y: 0.25 }),
  }),
  cargo: Object.freeze({
    bodyColor: "#ff70d5",
    worldLabel: "회수 화물 · 먹이 · 자원 +2",
    tacticalOffsetInLabelHeights: Object.freeze({ x: 3.45, y: 1.75 }),
  }),
  nitrogen: Object.freeze({
    bodyColor: "#63e8ff",
    worldLabel: "폐기 N₂ 카트리지 · 먹이 · N₂ +15",
    tacticalOffsetInLabelHeights: Object.freeze({ x: 3.45, y: 0.95 }),
  }),
  satellite: Object.freeze({
    bodyColor: "#ffb21c",
    worldLabel: "작동 위성 · 금지 · 충돌 피해",
    tacticalOffsetInLabelHeights: Object.freeze({ x: 3.45, y: -1.25 }),
  }),
});

const clamp = (value: number, minimum: number, maximum: number): number =>
  Math.max(minimum, Math.min(maximum, value));

export const prototypePresentationFor = (
  kind: OrbitTargetPrototypeKind,
): OrbitTargetPrototypePresentation =>
  ORBIT_TARGET_PROTOTYPE_PRESENTATION[kind];

export const splitPrototypeWorldLabel = (
  label: string,
): readonly string[] => {
  const parts = label
    .split(/\s*·\s*/u)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  if (parts.length <= 3) return Object.freeze(parts);
  return Object.freeze([
    parts[0] ?? "",
    parts[1] ?? "",
    parts.slice(2).join(" · "),
  ]);
};

export const prototypeLabelLineBaselines = (
  lineCount: number,
): readonly number[] => {
  const count = Math.max(1, Math.min(3, Math.trunc(lineCount)));
  const first =
    ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT.centerBaselinePixels -
    ((count - 1) *
      ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT.lineHeightPixels) /
      2;
  return Object.freeze(
    Array.from(
      { length: count },
      (_, index) =>
        first +
        index *
          ORBIT_TARGET_PROTOTYPE_LABEL_LAYOUT.lineHeightPixels,
    ),
  );
};

/**
 * Keeps a billboard label close to a constant apparent pixel height across
 * CHASE, EARTHSIDE, TACTICAL, zoom, and different viewport sizes.
 */
export const computePrototypeLabelWorldHeight = ({
  distanceFromCamera,
  verticalFovRadians,
  viewportHeightPixels,
  targetPixelHeight = 34,
  minimumWorldHeight = 0.9,
  maximumWorldHeight = 16,
}: PrototypeLabelWorldHeightInput): number => {
  const safeDistance = Math.max(0, distanceFromCamera);
  const safeFov = clamp(verticalFovRadians, 0.01, Math.PI - 0.01);
  const safeViewportHeight = Math.max(1, viewportHeightPixels);
  const safePixelHeight = Math.max(1, targetPixelHeight);
  const visibleWorldHeight =
    2 * safeDistance * Math.tan(safeFov / 2);
  return clamp(
    (visibleWorldHeight * safePixelHeight) / safeViewportHeight,
    Math.max(0, minimumWorldHeight),
    Math.max(minimumWorldHeight, maximumWorldHeight),
  );
};
