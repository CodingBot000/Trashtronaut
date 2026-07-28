import { describe, expect, it } from "vitest";
import {
  advanceOrbitElectronicWarfare,
  createOrbitElectronicWarfareState,
  DEFAULT_ORBIT_ELECTRONIC_WARFARE_TUNING,
} from "../../src/gameplay/orbitHook3d";

const player = {
  playerPosition: { x: 145, y: 0, z: 0 },
  playerVelocity: { x: 0, y: 0, z: 0 },
};

describe("orbit electronic warfare", () => {
  it("telegraphs, activates, detects entry, then ends", () => {
    const warned = advanceOrbitElectronicWarfare(
      createOrbitElectronicWarfareState(),
      {
        deltaSeconds:
          DEFAULT_ORBIT_ELECTRONIC_WARFARE_TUNING
            .firstWarningSeconds,
        ...player,
      },
    );
    expect(warned.state.phase).toBe("warning");
    const active = advanceOrbitElectronicWarfare(warned.state, {
      deltaSeconds:
        DEFAULT_ORBIT_ELECTRONIC_WARFARE_TUNING.warningSeconds,
      ...player,
    });
    expect(active.state.phase).toBe("active");
    expect(active.state.inside).toBe(true);
    expect(
      active.events.some((event) => event.type === "entered"),
    ).toBe(true);
    const ended = advanceOrbitElectronicWarfare(active.state, {
      deltaSeconds:
        DEFAULT_ORBIT_ELECTRONIC_WARFARE_TUNING.activeSeconds,
      ...player,
    });
    expect(ended.state.phase).toBe("cooldown");
    expect(ended.state.inside).toBe(false);
  });
});
