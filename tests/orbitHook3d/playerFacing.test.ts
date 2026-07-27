import { describe, expect, it } from "vitest";
import {
  createOrbitPlayerFacingState,
  resolveOrbitPlayerFacingState,
} from "../../src/gameplay/orbitHook3d/OrbitPlayerFacing";
import {
  dotVector3,
  magnitudeVector3,
} from "../../src/gameplay/orbitHook3d/Vector3";

describe("3D orbit player facing", () => {
  it("normalizes the initial inertial direction", () => {
    const facing = createOrbitPlayerFacingState({ x: 0, y: 0, z: -8 });

    expect(facing).toEqual({
      direction: { x: 0, y: 0, z: -1 },
      mode: "inertial",
      targetId: null,
    });
  });

  it("faces the grapple pull direction immediately instead of velocity", () => {
    const initial = createOrbitPlayerFacingState({
      x: 0,
      y: 0,
      z: -1,
    });
    const facing = resolveOrbitPlayerFacingState(
      initial,
      { x: 145, y: 0, z: 0 },
      { x: 0, y: 0, z: -8 },
      {
        id: "food-01",
        position: { x: 120, y: 30, z: -20 },
      },
    );
    const expectedPull = {
      x: -25 / Math.sqrt(1925),
      y: 30 / Math.sqrt(1925),
      z: -20 / Math.sqrt(1925),
    };

    expect(facing.mode).toBe("grapple");
    expect(facing.targetId).toBe("food-01");
    expect(dotVector3(facing.direction, expectedPull)).toBeCloseTo(1, 12);
    expect(magnitudeVector3(facing.direction)).toBeCloseTo(1, 12);
  });

  it("tracks the changing rope direction while the grapple remains active", () => {
    const initial = createOrbitPlayerFacingState();
    const first = resolveOrbitPlayerFacingState(
      initial,
      { x: 145, y: 0, z: 0 },
      { x: 0, y: 0, z: -8 },
      {
        id: "anchor-01",
        position: { x: 130, y: 0, z: -30 },
      },
    );
    const curved = resolveOrbitPlayerFacingState(
      first,
      { x: 138, y: 4, z: -14 },
      { x: -3, y: 0, z: -7 },
      {
        id: "anchor-01",
        position: { x: 125, y: 18, z: -32 },
      },
    );

    expect(curved.targetId).toBe("anchor-01");
    expect(curved.direction).not.toEqual(first.direction);
    expect(
      dotVector3(curved.direction, {
        x: -13 / Math.sqrt(689),
        y: 14 / Math.sqrt(689),
        z: -18 / Math.sqrt(689),
      }),
    ).toBeCloseTo(1, 12);
  });

  it("returns to the actual flight direction immediately after release", () => {
    const grappleFacing = resolveOrbitPlayerFacingState(
      createOrbitPlayerFacingState({ x: 0, y: 0, z: -1 }),
      { x: 145, y: 0, z: 0 },
      { x: 0, y: 0, z: -8 },
      {
        id: "food-01",
        position: { x: 145, y: 40, z: 0 },
      },
    );
    const released = resolveOrbitPlayerFacingState(
      grappleFacing,
      { x: 100, y: 30, z: -80 },
      { x: -3, y: 0, z: 4 },
      null,
    );

    expect(released).toMatchObject({
      mode: "inertial",
      targetId: null,
    });
    expect(released.direction.x).toBeCloseTo(-0.6, 12);
    expect(released.direction.y).toBe(0);
    expect(released.direction.z).toBeCloseTo(0.8, 12);
  });

  it("flips in real time when the actual velocity reverses", () => {
    const forward = resolveOrbitPlayerFacingState(
      createOrbitPlayerFacingState(),
      { x: 145, y: 0, z: 0 },
      { x: 0, y: 0, z: -12 },
      null,
    );
    const reversed = resolveOrbitPlayerFacingState(
      forward,
      { x: 145, y: 0, z: -1 },
      { x: 0, y: 0, z: 5 },
      null,
    );

    expect(forward.direction).toEqual({ x: 0, y: 0, z: -1 });
    expect(reversed.direction).toEqual({ x: 0, y: 0, z: 1 });
    expect(dotVector3(forward.direction, reversed.direction)).toBe(-1);
  });

  it("holds a valid prior direction if player and target overlap", () => {
    const previous = resolveOrbitPlayerFacingState(
      createOrbitPlayerFacingState(),
      { x: 145, y: 0, z: 0 },
      { x: 0, y: 0, z: -8 },
      {
        id: "food-01",
        position: { x: 130, y: 0, z: -30 },
      },
    );
    const overlapping = resolveOrbitPlayerFacingState(
      previous,
      { x: 100, y: 12, z: -20 },
      { x: -2, y: 0, z: -6 },
      {
        id: "food-01",
        position: { x: 100, y: 12, z: -20 },
      },
    );

    expect(overlapping.direction).toEqual(previous.direction);
    expect(overlapping.mode).toBe("grapple");
    expect(overlapping.targetId).toBe("food-01");
  });
});
