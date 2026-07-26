import { describe, expect, it } from "vitest";
import {
  DEFAULT_ORBIT_MISSILE_TUNING,
  advanceOrbitMissileState,
  createOrbitMissileState,
  magnitudeVector3,
  type OrbitMissileEvent,
  type OrbitMissilePlayerSample,
  type OrbitMissileState,
  type OrbitMissileTuning,
} from "../../src/gameplay/orbitHook3d";

const player = (
  position: readonly [number, number, number] = [145, 0, 0],
  velocity: readonly [number, number, number] = [0, 0, 0],
  collisionRadius = 1.75,
): OrbitMissilePlayerSample => ({
  position: {
    x: position[0],
    y: position[1],
    z: position[2],
  },
  velocity: {
    x: velocity[0],
    y: velocity[1],
    z: velocity[2],
  },
  collisionRadius,
});

const advance = (
  state: OrbitMissileState,
  deltaSeconds: number,
  sample: OrbitMissilePlayerSample,
  tuning: OrbitMissileTuning = DEFAULT_ORBIT_MISSILE_TUNING,
  suppressNewWarnings = false,
) =>
  advanceOrbitMissileState(
    state,
    {
      deltaSeconds,
      playerStart: sample,
      suppressNewWarnings,
    },
    tuning,
  );

const eventOfType = <T extends OrbitMissileEvent["type"]>(
  events: readonly OrbitMissileEvent[],
  type: T,
): Extract<OrbitMissileEvent, { readonly type: T }> => {
  const event = events.find(
    (
      candidate,
    ): candidate is Extract<
      OrbitMissileEvent,
      { readonly type: T }
    > => candidate.type === type,
  );
  if (event === undefined) {
    throw new Error(`Expected missile event "${type}"`);
  }
  return event;
};

describe("orbit missile tuning", () => {
  it("matches the telegraphed P1 gameplay-scale profile", () => {
    const tuning = DEFAULT_ORBIT_MISSILE_TUNING;
    expect(tuning.firstLaunchSeconds).toBe(11.25);
    expect(tuning.warningSeconds).toBe(1.25);
    expect(
      tuning.firstLaunchSeconds - tuning.warningSeconds,
    ).toBe(10);
    expect(tuning.warningPredictionLeadSeconds).toBe(2);
    expect(tuning.speed).toBe(30);
    expect(tuning.guidanceSeconds).toBe(0.9);
    expect(
      tuning.speed / tuning.maximumTurnRadiansPerSecond,
    ).toBeCloseTo(42.972, 3);
    expect(tuning.collisionRadius).toBe(0.75);
    expect(tuning.launchIntervalSeconds).toBe(14);
  });
});

describe("orbit missile warning and launch", () => {
  it("locks a two-second predicted intercept and gives the full warning", () => {
    const movingPlayer = player([145, 0, 0], [0, 0, -10]);
    const result = advance(
      createOrbitMissileState(),
      10,
      movingPlayer,
    );
    const warningEvent = eventOfType(
      result.events,
      "warning-started",
    );

    expect(result.state.phase).toBe("warning");
    expect(result.state.warning).not.toBeNull();
    expect(warningEvent.missileId).toBe("earth-defense-001");
    expect(warningEvent.launchAtSeconds - warningEvent.atSeconds).toBeCloseTo(
      1.25,
      9,
    );
    expect(warningEvent.predictedInterceptPosition).toEqual({
      x: 145,
      y: 0,
      z: -20,
    });
    expect(
      magnitudeVector3(warningEvent.launchPosition),
    ).toBeCloseTo(102.5, 10);
  });

  it("launches from the warning origin at constant configured speed", () => {
    const sample = player([145, 0, 0], [0, 0, -10]);
    const warned = advance(
      createOrbitMissileState(),
      10,
      sample,
    ).state;
    const result = advance(warned, 1.25, sample);
    const launched = eventOfType(result.events, "launched");

    expect(result.state.phase).toBe("homing");
    expect(result.state.warning).toBeNull();
    expect(result.state.missile?.id).toBe("earth-defense-001");
    expect(result.state.missile?.position).toEqual(launched.position);
    expect(magnitudeVector3(launched.velocity)).toBeCloseTo(30, 10);
    expect(result.state.stats).toMatchObject({
      warnings: 1,
      launches: 1,
      impacts: 0,
    });
  });

  it("restores a full warning when new warnings were suppressed", () => {
    const sample = player();
    const suppressed = advance(
      createOrbitMissileState(),
      20,
      sample,
      DEFAULT_ORBIT_MISSILE_TUNING,
      true,
    );
    expect(suppressed.state.phase).toBe("waiting");
    expect(suppressed.events).toHaveLength(0);

    const resumed = advance(suppressed.state, 0.1, sample);
    const warning = eventOfType(resumed.events, "warning-started");
    expect(resumed.state.phase).toBe("warning");
    expect(warning.launchAtSeconds - warning.atSeconds).toBeCloseTo(
      DEFAULT_ORBIT_MISSILE_TUNING.warningSeconds,
      9,
    );
  });

  it("falls back safely when prediction reaches the Earth center", () => {
    const centerPrediction = player(
      [145, 0, 0],
      [-72.5, 0, 0],
    );
    const warned = advance(
      createOrbitMissileState(),
      10,
      centerPrediction,
    );
    const warning = eventOfType(
      warned.events,
      "warning-started",
    );

    expect(
      magnitudeVector3(warning.predictedInterceptPosition),
    ).toBeGreaterThan(
      DEFAULT_ORBIT_MISSILE_TUNING.launchRadius,
    );
    const launched = advance(warned.state, 1.25, centerPrediction);
    expect(
      magnitudeVector3(eventOfType(launched.events, "launched").velocity),
    ).toBeCloseTo(DEFAULT_ORBIT_MISSILE_TUNING.speed, 10);
  });

  it("launches outward when prediction exactly matches the launch point", () => {
    const surfacePlayer = player([102.5, 0, 0]);
    const warned = advance(
      createOrbitMissileState(),
      10,
      surfacePlayer,
    ).state;
    const launched = advance(warned, 1.25, surfacePlayer);
    const launch = eventOfType(launched.events, "launched");

    expect(launch.velocity.x).toBeCloseTo(
      DEFAULT_ORBIT_MISSILE_TUNING.speed,
      10,
    );
    expect(magnitudeVector3(launch.velocity)).toBeCloseTo(
      DEFAULT_ORBIT_MISSILE_TUNING.speed,
      10,
    );
  });
});

describe("orbit missile flight outcomes", () => {
  it("emits one swept impact with damage and an impulse", () => {
    const result = advance(
      createOrbitMissileState(),
      13.5,
      player(),
    );
    const impact = eventOfType(result.events, "impact");

    expect(impact.damage).toBe(1);
    expect(impact.relativeSpeed).toBeCloseTo(30, 6);
    expect(magnitudeVector3(impact.impulse)).toBeCloseTo(1.2, 10);
    expect(impact.position.x).toBeCloseTo(142.5, 1);
    expect(result.events.filter((event) => event.type === "impact")).toHaveLength(
      1,
    );
    expect(result.events.some((event) => event.type === "near-miss")).toBe(
      false,
    );
    expect(result.state.phase).toBe("cooldown");
    expect(result.state.stats).toMatchObject({
      warnings: 1,
      launches: 1,
      impacts: 1,
      nearMisses: 0,
      despawned: 1,
    });
  });

  it("reports a safe near miss once before expiry and despawn", () => {
    const tuning: OrbitMissileTuning = {
      ...DEFAULT_ORBIT_MISSILE_TUNING,
      guidanceSeconds: 0,
    };
    const launchPlayer = player();
    const launched = advance(
      createOrbitMissileState(tuning),
      tuning.firstLaunchSeconds,
      launchPlayer,
      tuning,
    );
    expect(launched.state.phase).toBe("coasting");

    const offsetPlayer = player([145, 6, 0]);
    const result = advance(
      launched.state,
      tuning.maximumFlightSeconds + tuning.detonationSeconds + 0.1,
      offsetPlayer,
      tuning,
    );
    const nearMiss = eventOfType(result.events, "near-miss");
    const expired = eventOfType(result.events, "expired");
    const despawned = eventOfType(result.events, "despawned");

    expect(nearMiss.closestApproach).toBeCloseTo(6, 4);
    expect(expired.reason).toBe("expired");
    expect(despawned.reason).toBe("expired");
    expect(result.events.filter((event) => event.type === "near-miss")).toHaveLength(
      1,
    );
    expect(result.state.phase).toBe("cooldown");
    expect(result.state.stats).toMatchObject({
      impacts: 0,
      nearMisses: 1,
      expired: 1,
      despawned: 1,
    });
  });

  it("uses relative swept collision so a fast missile cannot tunnel", () => {
    const tuning: OrbitMissileTuning = {
      ...DEFAULT_ORBIT_MISSILE_TUNING,
      firstLaunchSeconds: 0.02,
      warningSeconds: 0.01,
      speed: 1_000,
      guidanceSeconds: 0,
      collisionRadius: 0.1,
      maximumStepSeconds: 0.1,
    };
    const tinyPlayer = player([145, 0, 0], [0, 0, 0], 0.1);
    const warned = advance(
      createOrbitMissileState(tuning),
      0.01,
      tinyPlayer,
      tuning,
    ).state;
    const launched = advance(
      warned,
      0.01,
      tinyPlayer,
      tuning,
    ).state;
    const result = advance(launched, 0.1, tinyPlayer, tuning);
    const impact = eventOfType(result.events, "impact");

    expect(impact.position.x).toBeCloseTo(145, 6);
    expect(result.state.stats.impacts).toBe(1);
  });
});

describe("orbit missile determinism and validation", () => {
  it("matches one large deterministic advance with 60 Hz slices", () => {
    const sample = player([145, 40, 0]);
    const totalSeconds = 11.75;
    const single = advance(
      createOrbitMissileState(),
      totalSeconds,
      sample,
    ).state;

    let sliced = createOrbitMissileState();
    const frames = Math.round(totalSeconds * 60);
    for (let frame = 0; frame < frames; frame += 1) {
      sliced = advance(sliced, 1 / 60, sample).state;
    }

    expect(sliced.phase).toBe(single.phase);
    expect(sliced.elapsedSeconds).toBeCloseTo(
      single.elapsedSeconds,
      9,
    );
    expect(sliced.missile?.position.x).toBeCloseTo(
      single.missile?.position.x ?? Number.NaN,
      8,
    );
    expect(sliced.missile?.position.y).toBeCloseTo(
      single.missile?.position.y ?? Number.NaN,
      8,
    );
    expect(sliced.missile?.position.z).toBeCloseTo(
      single.missile?.position.z ?? Number.NaN,
      8,
    );
    expect(sliced.stats).toEqual(single.stats);
  });

  it("rejects invalid timing and non-finite player samples", () => {
    expect(() =>
      createOrbitMissileState({
        ...DEFAULT_ORBIT_MISSILE_TUNING,
        firstLaunchSeconds: 0.5,
      }),
    ).toThrow(/leave room/);

    expect(() =>
      advanceOrbitMissileState(createOrbitMissileState(), {
        deltaSeconds: 1,
        playerStart: player(
          [Number.POSITIVE_INFINITY, 0, 0],
          [0, 0, 0],
        ),
      }),
    ).toThrow(/must be finite/);
  });
});
