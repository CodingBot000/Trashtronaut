import { describe, expect, it } from "vitest";
import { normalizeGameplayKey } from "../../src/gameplay/player/InputBindings";

describe("normalizeGameplayKey", () => {
  it("uses the physical key code while a Korean IME is composing", () => {
    expect(normalizeGameplayKey("KeyA", "Process")).toBe("a");
    expect(normalizeGameplayKey("KeyQ", "ㅂ")).toBe("q");
    expect(normalizeGameplayKey("KeyR", "ㄱ")).toBe("r");
    expect(normalizeGameplayKey("KeyV", "ㅍ")).toBe("v");
    expect(normalizeGameplayKey("Space", " ")).toBe(" ");
  });

  it("falls back to the printable key for unmapped controls", () => {
    expect(normalizeGameplayKey("BracketLeft", "[")).toBe("[");
  });
});
