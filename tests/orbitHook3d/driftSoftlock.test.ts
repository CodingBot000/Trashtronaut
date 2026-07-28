import { describe, expect, it } from "vitest";
import {
  DEFAULT_DRIFT_SOFTLOCK_TUNING,
  advanceDriftSoftlock,
  createCircularOrbitBody,
  createDriftSoftlockState,
  createOrbitHookPhysicsConfig,
  createOrbitSimulation,
  driftRescuePlacement,
  evaluateDriftReachability,
  isDriftTargetEarthOccluded,
  markDriftRescueActivated,
  selectDriftRescueCandidates,
  type DriftReachabilitySummary,
  type DriftSoftlockState,
} from "../../src/gameplay/orbitHook3d";
import { distanceVector3 } from "../../src/gameplay/orbitHook3d/Vector3";

const PHYSICS = createOrbitHookPhysicsConfig({
  earthRadius: 100,
  orbitRadius: 145,
  orbitPeriodSeconds: 90,
  maxStepSeconds: 1 / 120,
  predictionSeconds: 3,
  predictionSampleSeconds: 0.1,
});
const PLAYER_ID = "player";

const summary = (
  actionableTotal = 0,
): DriftReachabilitySummary => ({
  targets: [],
  reachableNow: actionableTotal,
  approachingWithinPrediction: 0,
  reachableFood: actionableTotal > 0 ? 1 : 0,
  reachableAnchor: Math.max(0, actionableTotal - 1),
  actionableTotal,
});

const advance = (
  state: DriftSoftlockState,
  deltaSeconds: number,
  elapsedSeconds: number,
  reachable = 0,
) =>
  advanceDriftSoftlock(state, {
    deltaSeconds,
    elapsedSeconds,
    eligible: true,
    grappleActive: false,
    reachability: summary(reachable),
    tuning: DEFAULT_DRIFT_SOFTLOCK_TUNING,
  });

describe("drift target reachability", () => {
  it("recognizes a communicated in-range target that stays hookable", () => {
    const player = createCircularOrbitBody(
      {
        id: PLAYER_ID,
        mass: 1,
        radius: 145,
        angleRadians: 0,
        orbitNormal: { x: 0, y: 1, z: 0 },
      },
      PHYSICS,
    );
    const food = createCircularOrbitBody(
      {
        id: "food",
        mass: 0.25,
        radius: 145,
        angleRadians: 8 * (Math.PI / 180),
        orbitNormal: { x: 0, y: 1, z: 0 },
      },
      PHYSICS,
    );

    const result = evaluateDriftReachability(
      createOrbitSimulation([player, food]),
      PLAYER_ID,
      [
        {
          id: "food",
          role: "food",
          active: true,
          communicated: true,
        },
      ],
      102,
      DEFAULT_DRIFT_SOFTLOCK_TUNING,
      PHYSICS,
    );

    expect(result.reachableNow).toBe(1);
    expect(result.actionableTotal).toBe(1);
    expect(result.targets[0]).toMatchObject({
      targetId: "food",
      kind: "reachable-now",
      actionable: true,
    });
  });

  it("predicts a target entering hook range within three seconds", () => {
    const player = createCircularOrbitBody(
      {
        id: PLAYER_ID,
        mass: 1,
        radius: 145,
        angleRadians: 0,
        orbitNormal: { x: 0, y: 1, z: 0 },
      },
      PHYSICS,
    );
    const anchor = createCircularOrbitBody(
      {
        id: "anchor",
        mass: 6,
        radius: 145,
        angleRadians: 20 * (Math.PI / 180),
        orbitNormal: { x: 0, y: 1, z: 0 },
        direction: "clockwise",
      },
      PHYSICS,
    );

    const result = evaluateDriftReachability(
      createOrbitSimulation([player, anchor]),
      PLAYER_ID,
      [
        {
          id: "anchor",
          role: "anchor",
          active: true,
          communicated: true,
        },
      ],
      102,
      DEFAULT_DRIFT_SOFTLOCK_TUNING,
      PHYSICS,
    );

    expect(result.reachableNow).toBe(0);
    expect(result.approachingWithinPrediction).toBe(1);
    expect(result.targets[0].kind).toBe("approaching");
    expect(
      result.targets[0].predictedClosestTimeSeconds,
    ).toBeGreaterThan(0);
    expect(
      result.targets[0].predictedClosestTimeSeconds,
    ).toBeLessThanOrEqual(3);
  });

  it("does not count an uncommunicated or Earth-occluded target", () => {
    const player = createCircularOrbitBody(
      {
        id: PLAYER_ID,
        mass: 1,
        radius: 145,
        angleRadians: 0,
        orbitNormal: { x: 0, y: 1, z: 0 },
      },
      PHYSICS,
    );
    const hidden = createCircularOrbitBody(
      {
        id: "hidden",
        mass: 1,
        radius: 145,
        angleRadians: Math.PI,
        orbitNormal: { x: 0, y: 1, z: 0 },
      },
      PHYSICS,
    );
    const nearby = createCircularOrbitBody(
      {
        id: "nearby",
        mass: 1,
        radius: 145,
        angleRadians: 6 * (Math.PI / 180),
        orbitNormal: { x: 0, y: 1, z: 0 },
      },
      PHYSICS,
    );

    expect(
      isDriftTargetEarthOccluded(
        player.position,
        hidden.position,
        102,
      ),
    ).toBe(true);
    const result = evaluateDriftReachability(
      createOrbitSimulation([player, hidden, nearby]),
      PLAYER_ID,
      [
        {
          id: "hidden",
          role: "anchor",
          active: true,
          communicated: true,
        },
        {
          id: "nearby",
          role: "food",
          active: true,
          communicated: false,
        },
      ],
      102,
      DEFAULT_DRIFT_SOFTLOCK_TUNING,
      PHYSICS,
    );

    expect(result.actionableTotal).toBe(0);
    expect(result.targets.find(({ targetId }) => targetId === "nearby"))
      .toMatchObject({
        kind: "reachable-now",
        communicated: false,
        actionable: false,
      });
    expect(result.targets.find(({ targetId }) => targetId === "hidden"))
      .toMatchObject({
        kind: "unreachable",
        actionable: false,
      });
  });
});

describe("drift softlock state machine", () => {
  it("scans immediately, schedules a rebase, then escalates once", () => {
    let state = createDriftSoftlockState();
    let result = advance(state, 0.09, 0.09);
    expect(result.state.stage).toBe("idle");
    expect(result.action).toBeNull();

    state = result.state;
    result = advance(state, 0.01, 0.1);
    expect(result.state.stage).toBe("scanning");
    expect(result.action).toBe("start-scan");

    state = result.state;
    result = advance(state, 0.25, 0.35);
    expect(result.state.stage).toBe("rebase-pending");
    expect(result.state.attemptsThisIncident).toBe(1);
    expect(result.action).toBe("schedule-rebase");

    state = result.state;
    result = advance(state, 0.25, 0.6);
    expect(result.state.stage).toBe("rebase-pending");
    expect(result.action).toBeNull();

    state = result.state;
    result = advance(state, 0.25, 0.85);
    expect(result.state.attemptsThisIncident).toBe(2);
    expect(result.action).toBe("schedule-hard-rescue");

    state = result.state;
    result = advance(state, 0.25, 1.1);
    expect(result.action).toBeNull();
  });

  it("requires food and anchor, and repairs a shortage during cooldown", () => {
    let state = createDriftSoftlockState();
    state = advance(state, 0.35, 0.35).state;
    const rescued = markDriftRescueActivated(state, 0.57, 2);
    expect(rescued.stage).toBe("rescue-offer");
    expect(rescued.rebaseCount).toBe(2);

    const available = advance(rescued, 0.03, 0.6, 2);
    expect(available.state.stage).toBe("cooldown");
    expect(available.state.strandedSeconds).toBe(0);

    const oneTargetDuringCooldown = advance(
      available.state,
      0.1,
      0.7,
      1,
    );
    expect(oneTargetDuringCooldown.state.stage).toBe("scanning");
    expect(oneTargetDuringCooldown.action).toBe("start-scan");

    const grappled = advanceDriftSoftlock(
      {
        ...oneTargetDuringCooldown.state,
        lastRescueAtSeconds: null,
        strandedSeconds: 2,
      },
      {
        deltaSeconds: 0.25,
        elapsedSeconds: 12,
        eligible: true,
        grappleActive: true,
        reachability: summary(0),
        tuning: DEFAULT_DRIFT_SOFTLOCK_TUNING,
      },
    );
    expect(grappled.state.stage).toBe("idle");
    expect(grappled.state.strandedSeconds).toBe(0);
  });

  it("does not accept two targets of the same role as a complete play set", () => {
    const result = advanceDriftSoftlock(createDriftSoftlockState(), {
      deltaSeconds: 0.1,
      elapsedSeconds: 0.1,
      eligible: true,
      grappleActive: false,
      reachability: {
        ...summary(2),
        reachableFood: 2,
        reachableAnchor: 0,
      },
      tuning: DEFAULT_DRIFT_SOFTLOCK_TUNING,
    });

    expect(result.state.stage).toBe("scanning");
    expect(result.action).toBe("start-scan");
  });

  it("does not accumulate while orbit recovery owns the situation", () => {
    const state = advanceDriftSoftlock(
      {
        ...createDriftSoftlockState(),
        strandedSeconds: 1,
      },
      {
        deltaSeconds: 1,
        elapsedSeconds: 2,
        eligible: false,
        grappleActive: false,
        reachability: summary(0),
        tuning: DEFAULT_DRIFT_SOFTLOCK_TUNING,
      },
    ).state;

    expect(state.strandedSeconds).toBe(0);
    expect(state.stage).toBe("idle");
  });
});

describe("drift rescue selection and placement", () => {
  it("prefers one offscreen food and anchor before reserve targets", () => {
    const selected = selectDriftRescueCandidates(
      [
        {
          id: "food-world",
          role: "food",
          active: true,
          reserve: false,
          visible: false,
          occluded: false,
          protected: false,
          distance: 100,
        },
        {
          id: "anchor-world",
          role: "anchor",
          active: true,
          reserve: false,
          visible: false,
          occluded: false,
          protected: false,
          distance: 90,
        },
        {
          id: "food-reserve",
          role: "food",
          active: false,
          reserve: true,
          visible: false,
          occluded: false,
          protected: false,
          distance: Number.POSITIVE_INFINITY,
        },
      ],
      true,
    );

    expect(selected.map(({ id }) => id)).toEqual([
      "food-world",
      "anchor-world",
    ]);
  });

  it("uses inactive reserves only for the hard fallback", () => {
    const reserve = {
      id: "reserve",
      role: "food" as const,
      active: false,
      reserve: true,
      visible: false,
      occluded: false,
      protected: false,
      distance: Number.POSITIVE_INFINITY,
    };

    expect(selectDriftRescueCandidates([reserve], false)).toEqual([]);
    expect(
      selectDriftRescueCandidates([reserve], true, 1).map(({ id }) => id),
    ).toEqual(["reserve"]);
  });

  it("places offers inside hook range on independent world orbits", () => {
    const player = createCircularOrbitBody(
      {
        id: PLAYER_ID,
        mass: 1,
        radius: 145,
        angleRadians: 0,
        orbitNormal: { x: 0, y: 1, z: 0 },
      },
      PHYSICS,
    );
    const food = driftRescuePlacement(player, "food", PHYSICS);
    const anchor = driftRescuePlacement(player, "anchor", PHYSICS);

    expect(distanceVector3(player.position, food.position))
      .toBeGreaterThanOrEqual(30);
    expect(distanceVector3(player.position, food.position))
      .toBeLessThanOrEqual(42);
    expect(distanceVector3(player.position, anchor.position))
      .toBeGreaterThanOrEqual(30);
    expect(distanceVector3(player.position, anchor.position))
      .toBeLessThanOrEqual(42);
    expect(food.velocity).not.toEqual(player.velocity);
    expect(anchor.velocity).not.toEqual(player.velocity);
  });
});
