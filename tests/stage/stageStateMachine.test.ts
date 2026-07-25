import { describe, expect, it } from "vitest";
import { StageStateMachine } from "../../src/gameplay/stage/StageStateMachine";

describe("StageStateMachine", () => {
  it("follows the objective to extraction success path", () => {
    const machine = new StageStateMachine();
    machine.begin();
    machine.objectiveReached();
    machine.openExtraction();
    machine.beginExtraction();
    machine.completeExtraction();
    expect(machine.phase).toBe("success");
  });

  it("distinguishes failure from emergency recovery", () => {
    const failure = new StageStateMachine();
    failure.begin();
    failure.timeExpired(false);
    expect(failure.phase).toBe("failure");

    const recovery = new StageStateMachine();
    recovery.begin();
    recovery.timeExpired(true);
    expect(recovery.phase).toBe("emergency-recovery");
  });
});
