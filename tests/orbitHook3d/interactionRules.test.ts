import { describe, expect, it } from "vitest";
import {
  accelerateOrbitBodyTowardTarget,
  applyDurabilityDamage,
  attachHook,
  collectOrbitBody,
  computeCollisionApproach,
  createDurabilityState,
  createOrbitSimulation,
  detectBodyContact,
  shouldCollectOrbitContact,
  type OrbitBody3D,
} from "../../src/gameplay/orbitHook3d";

const body = (
  id: string,
  mass: number,
  position: readonly [number, number, number],
  velocity: readonly [number, number, number],
): OrbitBody3D => ({
  id,
  mass,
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
});

describe("orbit interaction contact rules", () => {
  it("detects touching and overlapping sphere collision volumes", () => {
    const player = body("player", 2, [0, 0, 0], [0, 0, 0]);
    const cargo = body("cargo", 3, [3, 0, 0], [0, 0, 0]);

    expect(detectBodyContact(player, 1, cargo, 2)).toMatchObject({
      distance: 3,
      combinedRadius: 3,
      surfaceGap: 0,
      penetrationDepth: 0,
      isContact: true,
    });

    const overlapping = detectBodyContact(
      player,
      1,
      body("overlap", 1, [2.25, 0, 0], [0, 0, 0]),
      1.5,
    );
    expect(overlapping.surfaceGap).toBeCloseTo(-0.25, 12);
    expect(overlapping.penetrationDepth).toBeCloseTo(0.25, 12);
    expect(overlapping.isContact).toBe(true);
  });

  it("supports a small contact tolerance without changing collision radii", () => {
    const player = body("player", 2, [0, 0, 0], [0, 0, 0]);
    const cargo = body("cargo", 3, [3.01, 0, 0], [0, 0, 0]);

    expect(detectBodyContact(player, 1, cargo, 2).isContact).toBe(false);
    const withSkin = detectBodyContact(player, 1, cargo, 2, 0.02);
    expect(withSkin.isContact).toBe(true);
    expect(withSkin.combinedRadius).toBe(3);
    expect(withSkin.surfaceGap).toBeCloseTo(0.01, 12);
  });

  it("collects pass-through food without a grapple but gates special pickups", () => {
    const contact = { isContact: true };
    const noContact = { isContact: false };

    expect(
      shouldCollectOrbitContact(contact, "pass-through", false),
    ).toBe(true);
    expect(
      shouldCollectOrbitContact(contact, "grapple-only", false),
    ).toBe(false);
    expect(
      shouldCollectOrbitContact(contact, "grapple-only", true),
    ).toBe(true);
    expect(
      shouldCollectOrbitContact(noContact, "pass-through", true),
    ).toBe(false);
  });

  it("computes approach speed and exact constant-velocity contact ETA", () => {
    const player = body("player", 2, [0, 0, 0], [1, 0, 0]);
    const cargo = body("cargo", 3, [10, 0, 0], [-1, 0, 0]);

    const approach = computeCollisionApproach(player, 1, cargo, 1);
    expect(approach.relativeVelocity).toEqual({ x: -2, y: 0, z: 0 });
    expect(approach.radialSeparationSpeed).toBe(-2);
    expect(approach.approachSpeed).toBe(2);
    expect(approach.timeToContactSeconds).toBe(4);
  });

  it("returns null ETA for a missed or receding path and zero for contact", () => {
    const origin = body("origin", 1, [0, 0, 0], [0, 0, 0]);
    const receding = computeCollisionApproach(
      origin,
      1,
      body("receding", 1, [4, 0, 0], [1, 0, 0]),
      1,
    );
    expect(receding.approachSpeed).toBe(0);
    expect(receding.timeToContactSeconds).toBeNull();

    const missed = computeCollisionApproach(
      origin,
      1,
      body("missed", 1, [4, 3, 0], [-1, 0, 0]),
      1,
    );
    expect(missed.timeToContactSeconds).toBeNull();

    const touching = computeCollisionApproach(
      origin,
      1,
      body("touching", 1, [2, 0, 0], [1, 0, 0]),
      1,
    );
    expect(touching.timeToContactSeconds).toBe(0);
  });
});

describe("orbit body collection", () => {
  it("adds mass, conserves linear momentum, and removes the item", () => {
    const collector = body("player", 2, [7, 8, 9], [3, -1, 0.5]);
    const item = body("cargo", 6, [7.5, 8, 9], [-1, 3, -0.5]);
    const bystander = body("bystander", 4, [30, 0, 0], [0, 1, 0]);
    const initial = createOrbitSimulation([collector, item, bystander], 12.5);

    const collected = collectOrbitBody(initial, "player", "cargo");
    expect(collected.elapsedSeconds).toBe(12.5);
    expect(collected.bodies.map((candidate) => candidate.id)).toEqual([
      "player",
      "bystander",
    ]);
    expect(collected.bodies[0]).toEqual({
      id: "player",
      mass: 8,
      position: { x: 7, y: 8, z: 9 },
      velocity: { x: 0, y: 2, z: -0.25 },
    });
    expect(collected.bodies[1]).toEqual(initial.bodies[2]);

    const momentumBefore = {
      x:
        collector.mass * collector.velocity.x +
        item.mass * item.velocity.x,
      y:
        collector.mass * collector.velocity.y +
        item.mass * item.velocity.y,
      z:
        collector.mass * collector.velocity.z +
        item.mass * item.velocity.z,
    };
    const nextCollector = collected.bodies[0];
    expect(nextCollector).toBeDefined();
    expect({
      x: nextCollector!.mass * nextCollector!.velocity.x,
      y: nextCollector!.mass * nextCollector!.velocity.y,
      z: nextCollector!.mass * nextCollector!.velocity.z,
    }).toEqual(momentumBefore);

    expect(initial.bodies).toHaveLength(3);
    expect(initial.bodies[0]).toEqual(collector);
    expect(initial.bodies[1]).toEqual(item);
  });

  it("releases a hook that referenced the removed item", () => {
    const initial = attachHook(
      createOrbitSimulation([
        body("player", 2, [0, 0, 0], [0, 0, 0]),
        body("cargo", 3, [4, 0, 0], [0, 0, 0]),
      ]),
      {
        bodyAId: "player",
        bodyBId: "cargo",
      },
    );

    const collected = collectOrbitBody(initial, "player", "cargo");
    expect(collected.hook).toBeNull();
  });

  it("can preserve the collector velocity for arcade grapple consumption", () => {
    const collector = body(
      "player",
      1,
      [145, 0, 0],
      [0.873, 1.82, -16.494],
    );
    const item = body(
      "cargo",
      1,
      [145, 0, -3],
      [-4.929, 0.128, -2.706],
    );
    const initial = attachHook(
      createOrbitSimulation([collector, item]),
      {
        bodyAId: collector.id,
        bodyBId: item.id,
      },
    );

    const collected = collectOrbitBody(
      initial,
      collector.id,
      item.id,
      { velocityMode: "preserve-collector-velocity" },
    );
    const nextCollector = collected.bodies[0];

    expect(nextCollector).toEqual({
      ...collector,
      mass: collector.mass + item.mass,
    });
    expect(nextCollector?.velocity).toEqual(collector.velocity);
    expect(collected.hook).toBeNull();
    expect(collected.bodies).toHaveLength(1);
  });

  it("keeps most incoming relative speed on a rhythmic intake impact", () => {
    const collector = body("player", 1, [0, 0, 0], [20, 10, 0]);
    const item = body("cargo", 1, [1, 0, 0], [0, 10, 0]);
    const collected = collectOrbitBody(
      createOrbitSimulation([collector, item]),
      collector.id,
      item.id,
      {
        velocityMode: "damped-relative-impact",
        impactRelativeVelocityRetention: 0.72,
      },
    );

    expect(collected.bodies[0]?.velocity.x).toBeCloseTo(14.4, 12);
    expect(collected.bodies[0]?.velocity.y).toBeCloseTo(10, 12);
    expect(collected.bodies[0]?.velocity.z).toBeCloseTo(0, 12);
    expect(collected.bodies[0]?.mass).toBe(2);
  });

  it("rejects an invalid damped-impact retention", () => {
    const initial = createOrbitSimulation([
      body("player", 1, [0, 0, 0], [1, 0, 0]),
      body("cargo", 1, [1, 0, 0], [0, 0, 0]),
    ]);

    expect(() =>
      collectOrbitBody(initial, "player", "cargo", {
        velocityMode: "damped-relative-impact",
        impactRelativeVelocityRetention: 1.1,
      }),
    ).toThrow(/between 0 and 1/);
  });

  it("keeps an unrelated valid hook", () => {
    const initial = attachHook(
      createOrbitSimulation([
        body("player", 2, [0, 0, 0], [0, 0, 0]),
        body("anchor", 3, [4, 0, 0], [0, 0, 0]),
        body("cargo", 1, [0, 2, 0], [0, 0, 0]),
      ]),
      {
        bodyAId: "player",
        bodyBId: "anchor",
      },
    );

    const collected = collectOrbitBody(initial, "player", "cargo");
    expect(collected.hook).toEqual(initial.hook);
  });

  it("rejects missing bodies and self-collection", () => {
    const initial = createOrbitSimulation([
      body("player", 2, [0, 0, 0], [0, 0, 0]),
      body("cargo", 1, [1, 0, 0], [0, 0, 0]),
    ]);

    expect(() => collectOrbitBody(initial, "player", "player")).toThrow(
      /cannot collect itself/,
    );
    expect(() => collectOrbitBody(initial, "player", "missing")).toThrow(
      /does not exist/,
    );
  });
});

describe("orbit grapple pull acceleration", () => {
  it("accelerates toward the target and caps relative closing speed", () => {
    const initial = createOrbitSimulation([
      body("player", 1, [0, 0, 0], [0, 0, 0]),
      body("cargo", 0.25, [10, 0, 0], [0, 0, 0]),
    ]);
    const accelerated = accelerateOrbitBodyTowardTarget(
      initial,
      "player",
      "cargo",
      0.25,
      36,
      6,
    );
    const capped = accelerateOrbitBodyTowardTarget(
      accelerated,
      "player",
      "cargo",
      0.25,
      36,
      6,
    );

    expect(accelerated.bodies[0]?.velocity).toEqual({
      x: 6,
      y: 0,
      z: 0,
    });
    expect(capped.bodies[0]?.velocity).toEqual({
      x: 6,
      y: 0,
      z: 0,
    });
  });
});

describe("durability damage transitions", () => {
  it("creates intact, critical, and destroyed states from configured values", () => {
    expect(createDurabilityState(100)).toEqual({
      current: 100,
      maximum: 100,
      criticalThreshold: 30,
      status: "intact",
    });
    expect(createDurabilityState(100, { current: 30 }).status).toBe(
      "critical",
    );
    expect(createDurabilityState(100, { current: 0 }).status).toBe(
      "destroyed",
    );
  });

  it("reports the transition into critical durability", () => {
    const state = createDurabilityState(100);
    const transition = applyDurabilityDamage(state, 75);

    expect(transition.previous).toBe(state);
    expect(transition.next).toEqual({
      current: 25,
      maximum: 100,
      criticalThreshold: 30,
      status: "critical",
    });
    expect(transition.appliedDamage).toBe(75);
    expect(transition.enteredCritical).toBe(true);
    expect(transition.becameDestroyed).toBe(false);
  });

  it("clamps lethal damage and emits destruction only once", () => {
    const critical = createDurabilityState(100, { current: 20 });
    const lethal = applyDurabilityDamage(critical, 200);

    expect(lethal.requestedDamage).toBe(200);
    expect(lethal.appliedDamage).toBe(20);
    expect(lethal.next.current).toBe(0);
    expect(lethal.next.status).toBe("destroyed");
    expect(lethal.becameDestroyed).toBe(true);

    const afterDestruction = applyDurabilityDamage(lethal.next, 10);
    expect(afterDestruction.appliedDamage).toBe(0);
    expect(afterDestruction.next).toBe(lethal.next);
    expect(afterDestruction.becameDestroyed).toBe(false);
  });

  it("rejects invalid durability and damage values", () => {
    expect(() => createDurabilityState(0)).toThrow(/positive finite/);
    expect(() =>
      createDurabilityState(100, { current: 101 }),
    ).toThrow(/cannot exceed/);
    expect(() =>
      applyDurabilityDamage(createDurabilityState(100), -1),
    ).toThrow(/non-negative finite/);
  });
});
