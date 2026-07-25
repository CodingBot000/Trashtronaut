export type StagePhase =
  | "intro"
  | "playing"
  | "objective-reached"
  | "extraction-open"
  | "extracting"
  | "success"
  | "emergency-recovery"
  | "failure";

export class StageStateMachine {
  private phaseValue: StagePhase = "intro";

  get phase(): StagePhase {
    return this.phaseValue;
  }

  begin(): void {
    if (this.phaseValue === "intro") this.phaseValue = "playing";
  }

  objectiveReached(): void {
    if (this.phaseValue === "playing") {
      this.phaseValue = "objective-reached";
    }
  }

  openExtraction(): void {
    if (
      this.phaseValue === "objective-reached" ||
      this.phaseValue === "playing"
    ) {
      this.phaseValue = "extraction-open";
    }
  }

  beginExtraction(): void {
    if (this.phaseValue === "extraction-open") {
      this.phaseValue = "extracting";
    }
  }

  completeExtraction(): void {
    if (this.phaseValue === "extracting") {
      this.phaseValue = "success";
    }
  }

  timeExpired(hasObjective: boolean): void {
    if (
      this.phaseValue === "success" ||
      this.phaseValue === "failure" ||
      this.phaseValue === "emergency-recovery"
    ) {
      return;
    }
    this.phaseValue = hasObjective ? "emergency-recovery" : "failure";
  }
}
