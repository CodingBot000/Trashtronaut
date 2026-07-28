import { describe, expect, it } from "vitest";
import {
  advanceOrbitTetherDisruption,
  createOrbitTetherDisruptionState,
  DEFAULT_ORBIT_TETHER_DISRUPTION_TUNING,
} from "../../src/gameplay/orbitHook3d";

describe("orbit tether disruption", () => {
  it("warns then cuts a tether that remains attached", () => {
    const warned = advanceOrbitTetherDisruption(
      createOrbitTetherDisruptionState(),
      {
        deltaSeconds:
          DEFAULT_ORBIT_TETHER_DISRUPTION_TUNING
            .firstPulseSeconds,
        grappleTargetId: "anchor",
      },
    );
    expect(warned.events[0]?.type).toBe("warning-started");
    const cut = advanceOrbitTetherDisruption(warned.state, {
      deltaSeconds:
        DEFAULT_ORBIT_TETHER_DISRUPTION_TUNING.warningSeconds,
      grappleTargetId: "anchor",
    });
    expect(cut.events.some((event) => event.type === "cut")).toBe(
      true,
    );
  });

  it("rewards releasing during the telegraph", () => {
    const warned = advanceOrbitTetherDisruption(
      createOrbitTetherDisruptionState(),
      {
        deltaSeconds:
          DEFAULT_ORBIT_TETHER_DISRUPTION_TUNING
            .firstPulseSeconds,
        grappleTargetId: "anchor",
      },
    );
    const avoided = advanceOrbitTetherDisruption(warned.state, {
      deltaSeconds: 0.1,
      grappleTargetId: null,
    });
    expect(
      avoided.events.some((event) => event.type === "avoided"),
    ).toBe(true);
    expect(avoided.state.stats.avoided).toBe(1);
  });
});
