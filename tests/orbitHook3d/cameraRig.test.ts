import { describe, expect, it } from "vitest";
import {
  DEFAULT_ORBIT_FREE_LOOK_LIMITS,
  applyOrbitFreeLookDelta,
  computeOrbitCameraFrame,
  computeOrbitCameraPose,
  createOrbitFreeLook,
  resetOrbitFreeLook,
  smoothOrbitCameraPose,
  type OrbitCameraFrame,
  type OrbitCameraPose,
} from "../../src/gameplay/orbitHook3d/OrbitCameraRig";
import {
  dotVector3,
  isFiniteVector3,
  magnitudeVector3,
  subtractVector3,
} from "../../src/gameplay/orbitHook3d/Vector3";

const expectUnitVector = (value: {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}): void => {
  expect(isFiniteVector3(value)).toBe(true);
  expect(magnitudeVector3(value)).toBeCloseTo(1, 10);
};

const expectOrthonormalFrame = (frame: OrbitCameraFrame): void => {
  expectUnitVector(frame.outward);
  expectUnitVector(frame.tangentForward);
  expectUnitVector(frame.forward);
  expectUnitVector(frame.right);
  expectUnitVector(frame.up);
  expect(Math.abs(dotVector3(frame.forward, frame.right))).toBeLessThan(1e-10);
  expect(Math.abs(dotVector3(frame.forward, frame.up))).toBeLessThan(1e-10);
  expect(Math.abs(dotVector3(frame.right, frame.up))).toBeLessThan(1e-10);
};

describe("3D orbit camera frame", () => {
  it("builds the expected stable frame for the reference XZ orbit", () => {
    const frame = computeOrbitCameraFrame(
      { x: 145, y: 0, z: 0 },
      { x: 0, y: 0, z: -10.123 },
    );

    expectOrthonormalFrame(frame);
    expect(frame.outward.x).toBeCloseTo(1, 12);
    expect(frame.tangentForward.z).toBeCloseTo(-1, 12);
    expect(frame.forward.z).toBeCloseTo(-1, 12);
    expect(frame.right.y).toBeCloseTo(1, 12);
    expect(frame.up.x).toBeCloseTo(1, 12);
    expect(frame.fallback).toEqual({
      outward: "position",
      tangent: "velocity",
      heldPreviousAxis: false,
    });
  });

  it("uses the previous tangent during pure radial motion without NaN", () => {
    const previous = computeOrbitCameraFrame(
      { x: 145, y: 0, z: 0 },
      { x: 0, y: 0, z: -10 },
    );
    const radial = computeOrbitCameraFrame(
      { x: 144, y: 0, z: 0 },
      { x: -8, y: 0, z: 0 },
      { previousFrame: previous },
    );

    expectOrthonormalFrame(radial);
    expect(radial.fallback.tangent).toBe("previous");
    expect(dotVector3(radial.tangentForward, previous.tangentForward)).toBeGreaterThan(
      0.999999,
    );
    expect(dotVector3(radial.right, previous.right)).toBeGreaterThan(0.999999);
    expect(dotVector3(radial.forward, { x: -1, y: 0, z: 0 })).toBeCloseTo(
      1,
      12,
    );
  });

  it("points the chase frame along mixed radial and tangential velocity", () => {
    const velocity = { x: -4, y: 3, z: -12 };
    const frame = computeOrbitCameraFrame(
      { x: 145, y: 0, z: 0 },
      velocity,
    );
    const velocityDirection = {
      x: velocity.x / 13,
      y: velocity.y / 13,
      z: velocity.z / 13,
    };

    expectOrthonormalFrame(frame);
    expect(dotVector3(frame.forward, velocityDirection)).toBeCloseTo(
      1,
      12,
    );
  });

  it("holds the previous axes across low-speed tangential sign noise", () => {
    const previous = computeOrbitCameraFrame(
      { x: 145, y: 0, z: 0 },
      { x: 0, y: 0, z: -10 },
    );
    const noisyReverse = computeOrbitCameraFrame(
      { x: 145, y: 0, z: 0 },
      { x: 0, y: 0, z: 0.02 },
      { previousFrame: previous },
    );

    expectOrthonormalFrame(noisyReverse);
    expect(noisyReverse.fallback.heldPreviousAxis).toBe(true);
    expect(dotVector3(noisyReverse.tangentForward, previous.tangentForward)).toBe(
      1,
    );
    expect(dotVector3(noisyReverse.forward, previous.forward)).toBe(1);
    expect(dotVector3(noisyReverse.right, previous.right)).toBe(1);
    expect(dotVector3(noisyReverse.up, previous.up)).toBe(1);
  });

  it("accepts a confirmed high-speed reversal while remaining finite", () => {
    const previous = computeOrbitCameraFrame(
      { x: 145, y: 0, z: 0 },
      { x: 0, y: 0, z: -10 },
    );
    const reversed = computeOrbitCameraFrame(
      { x: 145, y: 0, z: 0 },
      { x: 0, y: 0, z: 3 },
      { previousFrame: previous },
    );

    expectOrthonormalFrame(reversed);
    expect(reversed.fallback.heldPreviousAxis).toBe(false);
    expect(dotVector3(reversed.tangentForward, previous.tangentForward)).toBe(
      -1,
    );
    expect(dotVector3(reversed.forward, { x: 0, y: 0, z: 1 })).toBe(1);
  });

  it("uses a deterministic finite frame at the Earth centre with zero speed", () => {
    const frame = computeOrbitCameraFrame(
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
    );

    expectOrthonormalFrame(frame);
    expect(frame.outward).toEqual({ x: 1, y: 0, z: 0 });
    expect(frame.tangentForward).toEqual({ x: 0, y: 0, z: -1 });
    expect(frame.fallback.outward).toBe("default");
    expect(frame.fallback.tangent).toBe("default");
  });

  it("rejects non-finite simulation input instead of emitting NaN", () => {
    expect(() =>
      computeOrbitCameraFrame(
        { x: Number.NaN, y: 0, z: 0 },
        { x: 0, y: 0, z: 1 },
      ),
    ).toThrow(/must be finite/);
    expect(() =>
      computeOrbitCameraFrame(
        { x: 145, y: 0, z: 0 },
        { x: 0, y: Number.POSITIVE_INFINITY, z: 1 },
      ),
    ).toThrow(/must be finite/);
  });
});

describe("3D orbit camera poses", () => {
  const playerPosition = { x: 145, y: 0, z: 0 };
  const frame = computeOrbitCameraFrame(playerPosition, {
    x: 0,
    y: 0,
    z: -10,
  });

  it("computes finite CHASE and EARTHSIDE poses with distinct staging", () => {
    const chase = computeOrbitCameraPose({
      mode: "CHASE",
      playerPosition,
      frame,
    });
    const earthside = computeOrbitCameraPose({
      mode: "EARTHSIDE",
      playerPosition,
      frame,
    });

    for (const pose of [chase, earthside]) {
      expect(isFiniteVector3(pose.position)).toBe(true);
      expect(isFiniteVector3(pose.target)).toBe(true);
      expectUnitVector(pose.up);
      expect(Number.isFinite(pose.fovDegrees)).toBe(true);
    }
    expect(chase.mode).toBe("CHASE");
    expect(chase.fovDegrees).toBe(58);
    expect(earthside.mode).toBe("EARTHSIDE");
    expect(earthside.fovDegrees).toBe(52);
    expect(earthside.position.x).toBeGreaterThan(playerPosition.x);
    expect(earthside.target.x).toBeLessThan(playerPosition.x);
  });

  it("composes a stable CHASE base angle without changing neutral free-look", () => {
    const neutral = createOrbitFreeLook();
    const straight = computeOrbitCameraPose({
      mode: "CHASE",
      playerPosition,
      frame,
      freeLook: neutral,
    });
    const oblique = computeOrbitCameraPose({
      mode: "CHASE",
      playerPosition,
      frame,
      freeLook: neutral,
      baseYawRadians: (-20 * Math.PI) / 180,
      basePitchRadians: (5 * Math.PI) / 180,
    });

    expect(neutral).toEqual({
      yawRadians: 0,
      pitchRadians: 0,
      zoomScale: 1,
    });
    expect(oblique.position).not.toEqual(straight.position);
    expect(oblique.target).not.toEqual(straight.target);
    expect(isFiniteVector3(oblique.position)).toBe(true);
    expectUnitVector(oblique.up);
  });

  it("ignores CHASE base angles in EARTHSIDE", () => {
    const neutral = computeOrbitCameraPose({
      mode: "EARTHSIDE",
      playerPosition,
      frame,
    });
    const withChaseBase = computeOrbitCameraPose({
      mode: "EARTHSIDE",
      playerPosition,
      frame,
      baseYawRadians: (-20 * Math.PI) / 180,
      basePitchRadians: (5 * Math.PI) / 180,
    });

    expect(withChaseBase).toEqual(neutral);
  });

  it("leaves TACTICAL pose ownership to the existing ArcRotate camera", () => {
    const pose = computeOrbitCameraPose({
      mode: "TACTICAL",
      playerPosition,
      frame,
    });

    expect(pose).toBeNull();
  });

  it("smooths even antiparallel up vectors without NaN or zero axes", () => {
    const current: OrbitCameraPose = {
      mode: "CHASE",
      position: { x: 0, y: 0, z: 0 },
      target: { x: 0, y: 0, z: 1 },
      up: { x: 0, y: 1, z: 0 },
      fovDegrees: 58,
    };
    const desired: OrbitCameraPose = {
      mode: "EARTHSIDE",
      position: { x: 10, y: 20, z: 30 },
      target: { x: 1, y: 2, z: 3 },
      up: { x: 0, y: -1, z: 0 },
      fovDegrees: 52,
    };
    const smoothed = smoothOrbitCameraPose(current, desired, 1 / 60);

    expect(smoothed.mode).toBe("EARTHSIDE");
    expect(isFiniteVector3(smoothed.position)).toBe(true);
    expect(isFiniteVector3(smoothed.target)).toBe(true);
    expectUnitVector(smoothed.up);
    expect(Number.isFinite(smoothed.fovDegrees)).toBe(true);
  });
});

describe("3D orbit camera free-look", () => {
  it("dollies the full CHASE offset through the bounded zoom range", () => {
    const playerPosition = { x: 145, y: 0, z: 0 };
    const frame = computeOrbitCameraFrame(playerPosition, {
      x: 0,
      y: 0,
      z: -10,
    });
    const close = computeOrbitCameraPose({
      mode: "CHASE",
      playerPosition,
      frame,
      freeLook: {
        yawRadians: 0,
        pitchRadians: 0,
        zoomScale: DEFAULT_ORBIT_FREE_LOOK_LIMITS.minimumZoomScale,
      },
    });
    const far = computeOrbitCameraPose({
      mode: "CHASE",
      playerPosition,
      frame,
      freeLook: {
        yawRadians: 0,
        pitchRadians: 0,
        zoomScale: DEFAULT_ORBIT_FREE_LOOK_LIMITS.maximumZoomScale,
      },
    });
    const closeDistance = magnitudeVector3(
      subtractVector3(close.position, playerPosition),
    );
    const farDistance = magnitudeVector3(
      subtractVector3(far.position, playerPosition),
    );

    expect(DEFAULT_ORBIT_FREE_LOOK_LIMITS.minimumZoomScale).toBe(0.55);
    expect(DEFAULT_ORBIT_FREE_LOOK_LIMITS.maximumZoomScale).toBe(2.2);
    expect(farDistance / closeDistance).toBeCloseTo(4, 10);
  });

  it("clamps yaw, pitch, and zoom and resets them together", () => {
    const clamped = applyOrbitFreeLookDelta(
      createOrbitFreeLook(),
      {
        yawRadians: Math.PI * 4,
        pitchRadians: -Math.PI * 4,
        zoomScale: 10,
      },
    );

    expect(clamped.yawRadians).toBe(
      DEFAULT_ORBIT_FREE_LOOK_LIMITS.maximumYawRadians,
    );
    expect(clamped.pitchRadians).toBe(
      DEFAULT_ORBIT_FREE_LOOK_LIMITS.minimumPitchRadians,
    );
    expect(clamped.zoomScale).toBe(
      DEFAULT_ORBIT_FREE_LOOK_LIMITS.maximumZoomScale,
    );
    expect(resetOrbitFreeLook()).toEqual({
      yawRadians: 0,
      pitchRadians: 0,
      zoomScale: 1,
    });
  });

});
