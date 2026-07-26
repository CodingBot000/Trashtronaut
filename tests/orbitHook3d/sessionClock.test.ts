import { describe, expect, it } from "vitest";
import {
  isOrbitSessionTimeExpired,
  orbitSessionStepSeconds,
  remainingOrbitSessionSeconds,
} from "../../src/gameplay/orbitHook3d/OrbitSessionClock";

describe("orbit session clock", () => {
  it("clamps a limited step to the remaining session time", () => {
    const input = {
      elapsedSeconds: 299.8,
      durationSeconds: 300,
      timeLimitEnabled: true,
    };

    expect(remainingOrbitSessionSeconds(input)).toBeCloseTo(0.2, 10);
    expect(orbitSessionStepSeconds(1, input)).toBeCloseTo(0.2, 10);
    expect(isOrbitSessionTimeExpired(input)).toBe(false);
  });

  it("keeps advancing without a remaining time in unlimited debug mode", () => {
    const input = {
      elapsedSeconds: 900,
      durationSeconds: 300,
      timeLimitEnabled: false,
    };

    expect(remainingOrbitSessionSeconds(input)).toBeNull();
    expect(orbitSessionStepSeconds(12, input)).toBe(12);
    expect(isOrbitSessionTimeExpired(input)).toBe(false);
  });

  it("expires immediately when a past-limit unlimited clock is enabled", () => {
    expect(
      isOrbitSessionTimeExpired({
        elapsedSeconds: 301,
        durationSeconds: 300,
        timeLimitEnabled: true,
      }),
    ).toBe(true);
  });
});
