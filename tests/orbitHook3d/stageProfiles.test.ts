import { describe, expect, it } from "vitest";
import {
  ORBIT_HOOK_3D_TUNING,
  deriveCircularOrbitSpeed,
  deriveEscapeSpeed,
  deriveGravityMu,
  deriveHookFlightDurationSeconds,
  isWithinNumericRange,
} from "../../src/gameplay/orbitHook3d/OrbitHookTuning";
import {
  DEFAULT_ORBIT_HOOK_STAGE_ID,
  LONG_ORBIT_HOOK_STAGE,
  MEDIUM_ORBIT_HOOK_STAGE,
  ORBIT_HOOK_STAGE_PROFILES,
  SHORT_ORBIT_HOOK_STAGE,
  advanceOrbitLapProgress,
  createOrbitLapProgress,
  isStageDurationSupported,
  orbitLapCountFromAccumulatedAngle,
  resolveOrbitHookStageProfile,
  signedOrbitAngleDelta,
} from "../../src/data/orbitHookStages";

const TAU = Math.PI * 2;

describe("P0.5 3D orbit tuning", () => {
  it("derives the 145 GU, 90 second reference orbit without duplicate constants", () => {
    const orbit = ORBIT_HOOK_3D_TUNING.orbit;
    const gravityMu = deriveGravityMu(
      orbit.referenceRadius,
      orbit.referencePeriodSeconds,
    );

    expect(orbit.earthRadius).toBe(100);
    expect(orbit.referenceRadius).toBe(145);
    expect(orbit.referenceAltitude).toBe(45);
    expect(orbit.referencePeriodSeconds).toBe(90);
    expect(orbit.gravityMu).toBeCloseTo(14_858.6285, 4);
    expect(orbit.gravityMu).toBe(gravityMu);
    expect(orbit.circularSpeed).toBe(
      deriveCircularOrbitSpeed(gravityMu, orbit.referenceRadius),
    );
    expect(orbit.circularSpeed).toBeCloseTo(10.1229, 4);
    expect(orbit.escapeSpeed).toBe(
      deriveEscapeSpeed(gravityMu, orbit.referenceRadius),
    );
    expect(orbit.escapeSpeed).toBeCloseTo(14.316, 3);
    expect(orbit.innerDangerRadius).toBe(108);
    expect(orbit.outerDangerRadius).toBe(240);
  });

  it("keeps hook distance, speed, and flight time mutually consistent", () => {
    const hook = ORBIT_HOOK_3D_TUNING.hook;

    expect(hook.maxRange).toBe(42);
    expect(hook.flightSpeed).toBe(210);
    expect(hook.reelSpeed).toBe(24);
    expect(hook.reelSpeedRange).toEqual({ min: 20, max: 30 });
    expect(hook.foodPullAcceleration).toBe(36);
    expect(hook.foodPullAccelerationRange).toEqual({
      min: 28,
      max: 44,
    });
    expect(hook.foodPullMaximumClosingSpeed).toBe(28);
    expect(hook.foodPullMaximumClosingSpeedRange).toEqual({
      min: 22,
      max: 34,
    });
    expect(hook.foodImpactRelativeVelocityRetention).toBe(0.72);
    expect(hook.foodImpactRelativeVelocityRetentionRange).toEqual({
      min: 0.62,
      max: 0.82,
    });
    expect(hook.stiffness).toBe(4);
    expect(hook.damping).toBe(1.2);
    expect(hook.foodTangentialCaptureTimeConstantSeconds).toBe(0.4);
    expect(hook.foodTangentialCaptureTimeConstantRange).toEqual({
      min: 0.35,
      max: 0.5,
    });
    expect(hook.foodTangentialCaptureRange).toBe(8);
    expect(hook.foodTangentialCaptureRangeRange).toEqual({
      min: 6,
      max: 10,
    });
    expect(hook.flightTimeAtMaxRangeSeconds).toBe(0.2);
    expect(hook.flightTimeAtMaxRangeSeconds).toBe(
      deriveHookFlightDurationSeconds(hook.maxRange, hook.flightSpeed),
    );
    expect(
      isWithinNumericRange(
        hook.flightTimeAtMaxRangeSeconds,
        hook.targetFlightTimeSeconds,
      ),
    ).toBe(true);
  });

  it("uses the tripled nitrogen counter-thrust acceleration", () => {
    const nitrogen = ORBIT_HOOK_3D_TUNING.nitrogenRecovery;

    expect(nitrogen.acceleration).toBe(18);
    expect(nitrogen.accelerationRange).toEqual({
      min: 15,
      max: 21,
    });
    expect(nitrogen.burnRatePerSecond).toBe(30);
    expect(nitrogen.autoRechargeFractionPerSecond).toBe(0.05);
    expect(nitrogen.autoRechargeFractionRange).toEqual({
      min: 0.03,
      max: 0.08,
    });
  });

  it("separates visual, collision, and picking sizes inside their design ranges", () => {
    for (const scale of Object.values(
      ORBIT_HOOK_3D_TUNING.objectScales,
    )) {
      expect(
        isWithinNumericRange(
          scale.visualDiameter,
          scale.visualDiameterRange,
        ),
      ).toBe(true);
      expect(
        isWithinNumericRange(
          scale.collisionRadius,
          scale.collisionRadiusRange,
        ),
      ).toBe(true);
      expect(
        isWithinNumericRange(scale.pickRadius, scale.pickRadiusRange),
      ).toBe(true);
    }
  });

  it("defines CHASE as default and freezes every shared profile layer", () => {
    const tuning = ORBIT_HOOK_3D_TUNING;

    expect(tuning.camera.defaultMode).toBe("CHASE");
    expect(tuning.camera.modeCycle).toEqual([
      "CHASE",
      "EARTHSIDE",
      "TACTICAL",
    ]);
    expect(
      isWithinNumericRange(
        tuning.camera.chase.trailingDistance,
        tuning.camera.chase.trailingDistanceRange,
      ),
    ).toBe(true);
    expect(
      isWithinNumericRange(
        tuning.camera.chase.baseYawDegrees,
        tuning.camera.chase.baseYawDegreesRange,
      ),
    ).toBe(true);
    expect(
      isWithinNumericRange(
        tuning.camera.chase.basePitchDegrees,
        tuning.camera.chase.basePitchDegreesRange,
      ),
    ).toBe(true);
    expect(
      isWithinNumericRange(
        tuning.camera.earthside.outwardDistance,
        tuning.camera.earthside.outwardDistanceRange,
      ),
    ).toBe(true);
    expect(tuning.camera.freeLook.zoomRatio).toEqual({
      min: 0.55,
      max: 2.2,
    });
    expect(Object.isFrozen(tuning)).toBe(true);
    expect(Object.isFrozen(tuning.orbit)).toBe(true);
    expect(Object.isFrozen(tuning.orbit.activityRadius)).toBe(true);
    expect(Object.isFrozen(tuning.hook)).toBe(true);
    expect(Object.isFrozen(tuning.objectScales)).toBe(true);
    expect(Object.isFrozen(tuning.objectScales.playerDrone)).toBe(true);
    expect(Object.isFrozen(tuning.camera)).toBe(true);
    expect(Object.isFrozen(tuning.camera.modeCycle)).toBe(true);
  });
});

describe("orbit-hook stage profiles", () => {
  it("uses the five-minute long profile by default", () => {
    expect(DEFAULT_ORBIT_HOOK_STAGE_ID).toBe("long");
    expect(resolveOrbitHookStageProfile(null)).toBe(
      LONG_ORBIT_HOOK_STAGE,
    );
    expect(resolveOrbitHookStageProfile("unknown")).toBe(
      LONG_ORBIT_HOOK_STAGE,
    );
    expect(resolveOrbitHookStageProfile("short")).toBe(
      SHORT_ORBIT_HOOK_STAGE,
    );
  });

  it("uses 45, 90, and 300 second immutable defaults", () => {
    expect(SHORT_ORBIT_HOOK_STAGE.durationSeconds).toBe(45);
    expect(MEDIUM_ORBIT_HOOK_STAGE.durationSeconds).toBe(90);
    expect(LONG_ORBIT_HOOK_STAGE.durationSeconds).toBe(300);
    expect(ORBIT_HOOK_STAGE_PROFILES.short).toBe(
      SHORT_ORBIT_HOOK_STAGE,
    );
    expect(Object.isFrozen(ORBIT_HOOK_STAGE_PROFILES)).toBe(true);
    expect(Object.isFrozen(SHORT_ORBIT_HOOK_STAGE)).toBe(true);
    expect(Object.isFrozen(SHORT_ORBIT_HOOK_STAGE.durationRangeSeconds)).toBe(
      true,
    );
  });

  it("checks requested durations against each stage's supported range", () => {
    expect(isStageDurationSupported(SHORT_ORBIT_HOOK_STAGE, 35)).toBe(
      true,
    );
    expect(isStageDurationSupported(SHORT_ORBIT_HOOK_STAGE, 55)).toBe(
      true,
    );
    expect(isStageDurationSupported(SHORT_ORBIT_HOOK_STAGE, 56)).toBe(
      false,
    );
    expect(isStageDurationSupported(MEDIUM_ORBIT_HOOK_STAGE, 120)).toBe(
      true,
    );
    expect(isStageDurationSupported(LONG_ORBIT_HOOK_STAGE, 179.99)).toBe(
      false,
    );
  });
});

describe("accumulated-angle lap progress", () => {
  it("calculates signed deltas around the supplied orbit normal", () => {
    expect(
      signedOrbitAngleDelta(
        { x: 1, y: 0, z: 0 },
        { x: 0, y: 1, z: 0 },
        { x: 0, y: 0, z: 1 },
      ),
    ).toBeCloseTo(Math.PI / 2, 12);
    expect(
      signedOrbitAngleDelta(
        { x: 0, y: 1, z: 0 },
        { x: 1, y: 0, z: 0 },
        { x: 0, y: 0, z: 1 },
      ),
    ).toBeCloseTo(-Math.PI / 2, 12);
  });

  it("does not increase or repeat lap events while reversing", () => {
    let progress = createOrbitLapProgress();

    let advance = advanceOrbitLapProgress(progress, TAU * 0.75);
    progress = advance.progress;
    expect(progress.completedLaps).toBe(0);
    expect(progress.currentLapFraction).toBeCloseTo(0.75, 12);

    advance = advanceOrbitLapProgress(progress, -TAU * 0.5);
    progress = advance.progress;
    expect(advance.newlyCompletedLaps).toBe(0);
    expect(progress.furthestForwardAngleRadians).toBeCloseTo(
      TAU * 0.75,
      12,
    );

    advance = advanceOrbitLapProgress(progress, TAU * 0.5);
    progress = advance.progress;
    expect(advance.newlyCompletedLaps).toBe(0);
    expect(progress.completedLaps).toBe(0);

    advance = advanceOrbitLapProgress(progress, TAU * 0.3);
    expect(advance.newlyCompletedLaps).toBe(1);
    expect(advance.progress.completedLaps).toBe(1);

    const reversed = advanceOrbitLapProgress(advance.progress, -TAU);
    const returned = advanceOrbitLapProgress(reversed.progress, TAU);
    expect(reversed.newlyCompletedLaps).toBe(0);
    expect(returned.newlyCompletedLaps).toBe(0);
    expect(returned.progress.completedLaps).toBe(1);
  });

  it("handles several crossed lap boundaries in one deterministic step", () => {
    const advance = advanceOrbitLapProgress(
      createOrbitLapProgress(),
      TAU * 4.25,
    );

    expect(advance.newlyCompletedLaps).toBe(4);
    expect(advance.progress.completedLaps).toBe(4);
    expect(advance.progress.currentLapFraction).toBeCloseTo(0.25, 12);
    expect(orbitLapCountFromAccumulatedAngle(TAU * 4.25)).toBe(4);
    expect(orbitLapCountFromAccumulatedAngle(-TAU)).toBe(0);
  });
});
