import { describe, expect, it } from "vitest";
import {
  collectDueStageEvents,
  STAGE_EVENT_TIMELINE,
  type StageEventId,
} from "../../src/gameplay/stage/StageEventTimeline";

describe("stage event timeline", () => {
  it("keeps the timeline strictly ordered", () => {
    const times = STAGE_EVENT_TIMELINE.map((event) => event.atS);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(new Set(STAGE_EVENT_TIMELINE.map((event) => event.id)).size).toBe(
      STAGE_EVENT_TIMELINE.length,
    );
  });

  it("collects every event crossed by a large time step", () => {
    expect(collectDueStageEvents(195, new Set()).map((event) => event.id)).toEqual([
      "cargo-release",
      "sunset",
      "panel-spin",
      "debris-wave",
    ]);
  });

  it("does not emit an event that was already handled", () => {
    const triggered = new Set<StageEventId>([
      "cargo-release",
      "sunset",
      "panel-spin",
    ]);
    expect(collectDueStageEvents(195, triggered).map((event) => event.id)).toEqual([
      "debris-wave",
    ]);
  });
});
