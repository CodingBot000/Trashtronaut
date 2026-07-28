import { describe, expect, it } from "vitest";
import {
  DEFAULT_ORBIT_DEBRIS_TUNING,
  advanceOrbitDebrisState,
  createOrbitDebrisState,
  magnitudeVector3,
  type OrbitDebrisEvent,
  type OrbitDebrisPlayerSample,
  type OrbitDebrisTuning,
} from "../../src/gameplay/orbitHook3d";

const player = (
  position = { x: 145, y: 0, z: 0 },
  velocity = { x: 0, y: 0, z: 0 },
): OrbitDebrisPlayerSample => ({
  position,
  velocity,
  collisionRadius: 1.75,
});

const eventOfType = <T extends OrbitDebrisEvent["type"]>(
  events: readonly OrbitDebrisEvent[],
  type: T,
): Extract<OrbitDebrisEvent, { readonly type: T }> => {
  const event = events.find(
    (
      candidate,
    ): candidate is Extract<
      OrbitDebrisEvent,
      { readonly type: T }
    > => candidate.type === type,
  );
  if (event === undefined) throw new Error(`Missing ${type} event`);
  return event;
};

describe("orbit debris hazard", () => {
  it("gives a full warning before launching across the predicted position", () => {
    const sample = player(
      { x: 145, y: 0, z: 0 },
      { x: 0, y: 0, z: -10 },
    );
    const warned = advanceOrbitDebrisState(
      createOrbitDebrisState(),
      {
        deltaSeconds:
          DEFAULT_ORBIT_DEBRIS_TUNING.firstWarningSeconds,
        playerStart: sample,
      },
    );
    const warning = eventOfType(warned.events, "warning-started");

    expect(
      warning.launchAtSeconds - warning.atSeconds,
    ).toBeCloseTo(DEFAULT_ORBIT_DEBRIS_TUNING.warningSeconds, 9);
    expect(warning.interceptPosition).toEqual({
      x: 145,
      y: 0,
      z: -20,
    });

    const launched = advanceOrbitDebrisState(warned.state, {
      deltaSeconds: DEFAULT_ORBIT_DEBRIS_TUNING.warningSeconds,
      playerStart: sample,
    });
    const launch = eventOfType(launched.events, "launched");
    expect(launched.state.phase).toBe("active");
    expect(magnitudeVector3(launch.velocity)).toBeCloseTo(40, 9);
  });

  it("hits an unmoving player on the telegraphed line", () => {
    const sample = player();
    const result = advanceOrbitDebrisState(
      createOrbitDebrisState(),
      {
        deltaSeconds:
          DEFAULT_ORBIT_DEBRIS_TUNING.firstWarningSeconds +
          DEFAULT_ORBIT_DEBRIS_TUNING.warningSeconds +
          DEFAULT_ORBIT_DEBRIS_TUNING.flightToInterceptSeconds +
          0.1,
        playerStart: sample,
      },
    );
    const impact = eventOfType(result.events, "impact");

    expect(impact.damage).toBe(1);
    expect(magnitudeVector3(impact.impulse)).toBeCloseTo(0.8, 9);
    expect(result.state.stats.impacts).toBe(1);
    expect(result.state.debris).toBeNull();
  });

  it("reports an evasion when the player leaves the path", () => {
    const tuning: OrbitDebrisTuning = {
      ...DEFAULT_ORBIT_DEBRIS_TUNING,
      maximumFlightSeconds: 1.6,
    };
    const initial = player();
    const warned = advanceOrbitDebrisState(
      createOrbitDebrisState(tuning),
      {
        deltaSeconds: tuning.firstWarningSeconds,
        playerStart: initial,
      },
      tuning,
    );
    const launched = advanceOrbitDebrisState(
      warned.state,
      {
        deltaSeconds: tuning.warningSeconds,
        playerStart: initial,
      },
      tuning,
    );
    const moved = player({ x: 145, y: 20, z: 0 });
    const result = advanceOrbitDebrisState(
      launched.state,
      {
        deltaSeconds: tuning.maximumFlightSeconds + 0.02,
        playerStart: moved,
      },
      tuning,
    );
    const evaded = eventOfType(result.events, "evaded");

    expect(evaded.closestApproach).toBeCloseTo(20, 2);
    expect(result.state.stats.evaded).toBe(1);
  });

  it("restores a full warning after suppression", () => {
    const sample = player();
    const suppressed = advanceOrbitDebrisState(
      createOrbitDebrisState(),
      {
        deltaSeconds: 8,
        playerStart: sample,
        suppressNewWarnings: true,
      },
    );
    expect(suppressed.events).toHaveLength(0);

    const resumed = advanceOrbitDebrisState(suppressed.state, {
      deltaSeconds: 0.1,
      playerStart: sample,
    });
    const warning = eventOfType(resumed.events, "warning-started");
    expect(warning.launchAtSeconds - warning.atSeconds).toBeCloseTo(
      DEFAULT_ORBIT_DEBRIS_TUNING.warningSeconds,
      9,
    );
  });

  it("supports wide panel and cluster variants", () => {
    const sample = player();
    const warned = advanceOrbitDebrisState(
      createOrbitDebrisState(),
      {
        deltaSeconds:
          DEFAULT_ORBIT_DEBRIS_TUNING.firstWarningSeconds,
        playerStart: sample,
        variant: "cluster",
      },
    );
    expect(
      eventOfType(warned.events, "warning-started").kind,
    ).toBe("cluster");
    const launched = advanceOrbitDebrisState(warned.state, {
      deltaSeconds: DEFAULT_ORBIT_DEBRIS_TUNING.warningSeconds,
      playerStart: sample,
    });
    const event = eventOfType(launched.events, "launched");
    expect(event.kind).toBe("cluster");
    expect(magnitudeVector3(event.velocity)).toBeCloseTo(35.2, 6);
  });
});
