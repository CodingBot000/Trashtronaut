export type ScoreEventType =
  | "collect"
  | "set"
  | "collision"
  | "detach"
  | "extract"
  | "time";

export interface ScoreEvent {
  readonly type: ScoreEventType;
  readonly amount: number;
  readonly sourceId?: string;
  readonly timestampS: number;
}

export class ScoreSystem {
  private readonly eventsValue: ScoreEvent[] = [];

  get events(): readonly ScoreEvent[] {
    return this.eventsValue;
  }

  get total(): number {
    return this.eventsValue.reduce((sum, event) => sum + event.amount, 0);
  }

  add(event: ScoreEvent): void {
    if (!Number.isFinite(event.amount) || !Number.isFinite(event.timestampS)) {
      throw new Error("Score events require finite values");
    }
    this.eventsValue.push(event);
  }
}
