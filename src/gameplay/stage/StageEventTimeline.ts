export type StageEventId =
  | "cargo-release"
  | "sunset"
  | "panel-spin"
  | "debris-wave"
  | "ring-warning"
  | "earth-shadow"
  | "final-recall";

export interface StageEventDefinition {
  readonly id: StageEventId;
  readonly atS: number;
  readonly label: string;
}

export const STAGE_EVENT_TIMELINE: readonly StageEventDefinition[] = [
  { id: "cargo-release", atS: 40, label: "생활 모듈 화물 방출" },
  { id: "sunset", atS: 90, label: "지구 일몰 시작" },
  { id: "panel-spin", atS: 150, label: "회전 패널 작동" },
  { id: "debris-wave", atS: 190, label: "소규모 파편 파도" },
  { id: "ring-warning", atS: 220, label: "회수 링 예고" },
  { id: "earth-shadow", atS: 250, label: "지구 그림자 진입" },
  { id: "final-recall", atS: 270, label: "최종 귀환 촉구" },
] as const;

export const collectDueStageEvents = (
  elapsedS: number,
  triggered: ReadonlySet<StageEventId>,
): StageEventDefinition[] =>
  STAGE_EVENT_TIMELINE.filter(
    (event) => elapsedS >= event.atS && !triggered.has(event.id),
  );
