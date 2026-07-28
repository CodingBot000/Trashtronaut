const TAU = Math.PI * 2;

export interface NumericRange {
  readonly min: number;
  readonly max: number;
}

export type OrbitCameraMode = "CHASE" | "EARTHSIDE" | "TACTICAL";
export type OrbitObjectScaleId =
  | "playerDrone"
  | "smallScrap"
  | "cargo"
  | "largeSatellite";

export interface OrbitReferenceTuning {
  readonly earthRadius: number;
  readonly referenceRadius: number;
  readonly referenceAltitude: number;
  readonly referencePeriodSeconds: number;
  readonly gravityMu: number;
  readonly circularSpeed: number;
  readonly escapeSpeed: number;
  readonly activityRadius: NumericRange;
  readonly innerDangerRadius: number;
  readonly outerDangerRadius: number;
  readonly predictionSeconds: number;
}

export interface HookTuning {
  readonly maxRange: number;
  readonly maxRangeRange: NumericRange;
  readonly flightSpeed: number;
  readonly flightSpeedRange: NumericRange;
  readonly flightTimeAtMaxRangeSeconds: number;
  readonly targetFlightTimeSeconds: NumericRange;
  readonly reelSpeed: number;
  readonly reelSpeedRange: NumericRange;
  readonly foodPullAcceleration: number;
  readonly foodPullAccelerationRange: NumericRange;
  readonly foodPullMaximumClosingSpeed: number;
  readonly foodPullMaximumClosingSpeedRange: NumericRange;
  readonly foodImpactRelativeVelocityRetention: number;
  readonly foodImpactRelativeVelocityRetentionRange: NumericRange;
  readonly minimumRopeLength: number;
  readonly minimumRopeLengthRange: NumericRange;
  readonly missReturnSeconds: number;
  readonly refireDelaySeconds: number;
  readonly stiffness: number;
  readonly damping: number;
  readonly foodTangentialCaptureTimeConstantSeconds: number;
  readonly foodTangentialCaptureTimeConstantRange: NumericRange;
  readonly foodTangentialCaptureRange: number;
  readonly foodTangentialCaptureRangeRange: NumericRange;
}

export interface NitrogenRecoveryTuning {
  readonly startFuel: number;
  readonly maxFuel: number;
  readonly acceleration: number;
  readonly accelerationRange: NumericRange;
  readonly burnRatePerSecond: number;
  readonly burnRateRange: NumericRange;
  readonly autoRechargeFractionPerSecond: number;
  readonly autoRechargeFractionRange: NumericRange;
  readonly maximumContinuousBurnSeconds: number;
  readonly maximumContinuousBurnRange: NumericRange;
  readonly reignitionCooldownSeconds: number;
  readonly reignitionCooldownRange: NumericRange;
  readonly lowSpeedCutoff: number;
  readonly lowSpeedCutoffRange: NumericRange;
  readonly cartridgeFuelYield: number;
  readonly cartridgeFuelYieldRange: NumericRange;
  readonly lowFuelThreshold: number;
  readonly safePeriapsis: number;
  readonly safeApoapsis: number;
  readonly dangerGraceSeconds: number;
  readonly earlyRunProtectionSeconds: number;
  readonly earlyRunExposureMultiplier: number;
  readonly activityBandRecoveryMultiplier: number;
  readonly innerRecoveryHorizonSeconds: number;
  readonly outerRecoveryHorizonSeconds: number;
}

export interface OrbitObjectScale {
  readonly visualDiameter: number;
  readonly visualDiameterRange: NumericRange;
  readonly collisionRadius: number;
  readonly collisionRadiusRange: NumericRange;
  readonly pickRadius: number;
  readonly pickRadiusRange: NumericRange;
}

export interface ChaseCameraTuning {
  readonly playerScreenX: number;
  readonly playerScreenY: number;
  readonly playerScreenYRange: NumericRange;
  /** Fixed oblique staging applied before the player's temporary free-look. */
  readonly baseYawDegrees: number;
  readonly baseYawDegreesRange: NumericRange;
  /** Positive values give the default chase view a slight top-down angle. */
  readonly basePitchDegrees: number;
  readonly basePitchDegreesRange: NumericRange;
  readonly trailingDistance: number;
  readonly trailingDistanceRange: NumericRange;
  readonly outwardHeight: number;
  readonly outwardHeightRange: NumericRange;
  readonly lookAheadDistance: number;
  readonly lookAheadDistanceRange: NumericRange;
  readonly fieldOfViewDegrees: number;
  readonly fieldOfViewDegreesRange: NumericRange;
  readonly speedFieldOfViewBoostMaxDegrees: number;
  readonly positionHalfLifeSeconds: number;
  readonly positionHalfLifeSecondsRange: NumericRange;
  readonly directionHalfLifeSeconds: number;
  readonly directionHalfLifeSecondsRange: NumericRange;
  readonly maximumBankDegrees: number;
  readonly maximumBankDegreesRange: NumericRange;
}

export interface EarthsideCameraTuning {
  readonly outwardDistance: number;
  readonly outwardDistanceRange: NumericRange;
  readonly fieldOfViewDegrees: number;
  readonly fieldOfViewDegreesRange: NumericRange;
  readonly earthMustBeBehindPlayer: true;
}

export interface FreeLookTuning {
  readonly yawDegrees: NumericRange;
  readonly pitchDegrees: NumericRange;
  readonly zoomRatio: NumericRange;
}

export interface OrbitCameraTuning {
  readonly defaultMode: OrbitCameraMode;
  readonly modeCycle: readonly OrbitCameraMode[];
  readonly chase: ChaseCameraTuning;
  readonly earthside: EarthsideCameraTuning;
  readonly freeLook: FreeLookTuning;
}

export interface OrbitHook3DTuning {
  readonly orbit: OrbitReferenceTuning;
  readonly hook: HookTuning;
  readonly nitrogenRecovery: NitrogenRecoveryTuning;
  readonly objectScales: Readonly<
    Record<OrbitObjectScaleId, OrbitObjectScale>
  >;
  readonly camera: OrbitCameraTuning;
}

const requirePositiveFinite = (value: number, label: string): number => {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be a positive finite number`);
  }
  return value;
};

export const createNumericRange = (
  min: number,
  max: number,
): NumericRange => {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) {
    throw new Error("Numeric range must have finite min <= max");
  }
  return Object.freeze({ min, max });
};

export const isWithinNumericRange = (
  value: number,
  range: NumericRange,
): boolean =>
  Number.isFinite(value) && value >= range.min && value <= range.max;

export const deriveGravityMu = (
  referenceRadius: number,
  referencePeriodSeconds: number,
): number => {
  requirePositiveFinite(referenceRadius, "referenceRadius");
  requirePositiveFinite(referencePeriodSeconds, "referencePeriodSeconds");
  return (
    (TAU * TAU * referenceRadius ** 3) /
    referencePeriodSeconds ** 2
  );
};

export const deriveCircularOrbitSpeed = (
  gravityMu: number,
  radius: number,
): number => {
  requirePositiveFinite(gravityMu, "gravityMu");
  requirePositiveFinite(radius, "radius");
  return Math.sqrt(gravityMu / radius);
};

export const deriveEscapeSpeed = (
  gravityMu: number,
  radius: number,
): number => {
  requirePositiveFinite(gravityMu, "gravityMu");
  requirePositiveFinite(radius, "radius");
  return Math.sqrt((2 * gravityMu) / radius);
};

export const deriveHookFlightDurationSeconds = (
  distance: number,
  flightSpeed: number,
): number => {
  if (!Number.isFinite(distance) || distance < 0) {
    throw new Error("distance must be a non-negative finite number");
  }
  requirePositiveFinite(flightSpeed, "flightSpeed");
  return distance / flightSpeed;
};

const objectScale = (
  visualDiameter: number,
  visualDiameterRange: NumericRange,
  collisionRadius: number,
  collisionRadiusRange: NumericRange,
  pickRadius: number,
  pickRadiusRange: NumericRange,
): OrbitObjectScale =>
  Object.freeze({
    visualDiameter,
    visualDiameterRange,
    collisionRadius,
    collisionRadiusRange,
    pickRadius,
    pickRadiusRange,
  });

const EARTH_RADIUS = 100;
const REFERENCE_RADIUS = 145;
const REFERENCE_PERIOD_SECONDS = 90;
const GRAVITY_MU = deriveGravityMu(
  REFERENCE_RADIUS,
  REFERENCE_PERIOD_SECONDS,
);
const CIRCULAR_SPEED = deriveCircularOrbitSpeed(
  GRAVITY_MU,
  REFERENCE_RADIUS,
);
const ESCAPE_SPEED = deriveEscapeSpeed(GRAVITY_MU, REFERENCE_RADIUS);
const HOOK_MAX_RANGE = 42;
const HOOK_FLIGHT_SPEED = 210;

const ORBIT: OrbitReferenceTuning = Object.freeze({
  earthRadius: EARTH_RADIUS,
  referenceRadius: REFERENCE_RADIUS,
  referenceAltitude: REFERENCE_RADIUS - EARTH_RADIUS,
  referencePeriodSeconds: REFERENCE_PERIOD_SECONDS,
  gravityMu: GRAVITY_MU,
  circularSpeed: CIRCULAR_SPEED,
  escapeSpeed: ESCAPE_SPEED,
  activityRadius: createNumericRange(125, 185),
  innerDangerRadius: 108,
  outerDangerRadius: 240,
  predictionSeconds: 3,
});

const HOOK: HookTuning = Object.freeze({
  maxRange: HOOK_MAX_RANGE,
  maxRangeRange: createNumericRange(38, 45),
  flightSpeed: HOOK_FLIGHT_SPEED,
  flightSpeedRange: createNumericRange(180, 240),
  flightTimeAtMaxRangeSeconds: deriveHookFlightDurationSeconds(
    HOOK_MAX_RANGE,
    HOOK_FLIGHT_SPEED,
  ),
  targetFlightTimeSeconds: createNumericRange(0.15, 0.25),
  reelSpeed: 24,
  reelSpeedRange: createNumericRange(20, 30),
  foodPullAcceleration: 36,
  foodPullAccelerationRange: createNumericRange(28, 44),
  foodPullMaximumClosingSpeed: 28,
  foodPullMaximumClosingSpeedRange: createNumericRange(22, 34),
  foodImpactRelativeVelocityRetention: 0.72,
  foodImpactRelativeVelocityRetentionRange: createNumericRange(0.62, 0.82),
  minimumRopeLength: 5.5,
  minimumRopeLengthRange: createNumericRange(3, 8),
  missReturnSeconds: 0.35,
  refireDelaySeconds: 0.15,
  stiffness: 4,
  damping: 1.2,
  foodTangentialCaptureTimeConstantSeconds: 0.4,
  foodTangentialCaptureTimeConstantRange: createNumericRange(0.35, 0.5),
  foodTangentialCaptureRange: 8,
  foodTangentialCaptureRangeRange: createNumericRange(6, 10),
});

const NITROGEN_RECOVERY: NitrogenRecoveryTuning = Object.freeze({
  startFuel: 100,
  maxFuel: 100,
  acceleration: 18,
  accelerationRange: createNumericRange(15, 21),
  burnRatePerSecond: 30,
  burnRateRange: createNumericRange(25, 35),
  autoRechargeFractionPerSecond: 0.05,
  autoRechargeFractionRange: createNumericRange(0.03, 0.08),
  maximumContinuousBurnSeconds: 2.5,
  maximumContinuousBurnRange: createNumericRange(2, 2.8),
  reignitionCooldownSeconds: 0.25,
  reignitionCooldownRange: createNumericRange(0.2, 0.4),
  lowSpeedCutoff: 2,
  lowSpeedCutoffRange: createNumericRange(1.5, 2.5),
  cartridgeFuelYield: 15,
  cartridgeFuelYieldRange: createNumericRange(12, 20),
  lowFuelThreshold: 35,
  safePeriapsis: 118,
  safeApoapsis: 220,
  dangerGraceSeconds: 4.5,
  earlyRunProtectionSeconds: 40,
  earlyRunExposureMultiplier: 0.5,
  activityBandRecoveryMultiplier: 2,
  innerRecoveryHorizonSeconds: 3,
  outerRecoveryHorizonSeconds: 8,
});

const OBJECT_SCALES: Readonly<
  Record<OrbitObjectScaleId, OrbitObjectScale>
> = Object.freeze({
  playerDrone: objectScale(
    7,
    createNumericRange(6, 8),
    1.75,
    createNumericRange(1.5, 2),
    3.5,
    createNumericRange(3, 4),
  ),
  smallScrap: objectScale(
    3,
    createNumericRange(2, 4),
    1.15,
    createNumericRange(0.8, 1.5),
    4,
    createNumericRange(3, 5),
  ),
  cargo: objectScale(
    6.5,
    createNumericRange(5, 8),
    2.5,
    createNumericRange(2, 3),
    7,
    createNumericRange(5, 9),
  ),
  largeSatellite: objectScale(
    14,
    createNumericRange(12, 16),
    5.5,
    createNumericRange(4, 7),
    14,
    createNumericRange(10, 18),
  ),
});

const CHASE_CAMERA: ChaseCameraTuning = Object.freeze({
  playerScreenX: 0.5,
  playerScreenY: 0.615,
  playerScreenYRange: createNumericRange(0.58, 0.65),
  baseYawDegrees: -20,
  baseYawDegreesRange: createNumericRange(-28, -12),
  basePitchDegrees: 5,
  basePitchDegreesRange: createNumericRange(2, 9),
  trailingDistance: 29,
  trailingDistanceRange: createNumericRange(26, 32),
  outwardHeight: 26,
  outwardHeightRange: createNumericRange(22, 30),
  lookAheadDistance: 6,
  lookAheadDistanceRange: createNumericRange(4, 8),
  fieldOfViewDegrees: 58,
  fieldOfViewDegreesRange: createNumericRange(55, 60),
  speedFieldOfViewBoostMaxDegrees: 6,
  positionHalfLifeSeconds: 0.2,
  positionHalfLifeSecondsRange: createNumericRange(0.15, 0.25),
  directionHalfLifeSeconds: 0.325,
  directionHalfLifeSecondsRange: createNumericRange(0.25, 0.4),
  maximumBankDegrees: 5.5,
  maximumBankDegreesRange: createNumericRange(5, 6),
});

const EARTHSIDE_CAMERA: EarthsideCameraTuning = Object.freeze({
  outwardDistance: 30,
  outwardDistanceRange: createNumericRange(25, 35),
  fieldOfViewDegrees: 52,
  fieldOfViewDegreesRange: createNumericRange(50, 55),
  earthMustBeBehindPlayer: true,
});

const FREE_LOOK: FreeLookTuning = Object.freeze({
  yawDegrees: createNumericRange(-100, 100),
  pitchDegrees: createNumericRange(-35, 50),
  zoomRatio: createNumericRange(0.55, 2.2),
});

const CAMERA: OrbitCameraTuning = Object.freeze({
  defaultMode: "CHASE",
  modeCycle: Object.freeze(["CHASE", "EARTHSIDE", "TACTICAL"] as const),
  chase: CHASE_CAMERA,
  earthside: EARTHSIDE_CAMERA,
  freeLook: FREE_LOOK,
});

/**
 * P0.5's authoritative 3D gameplay-scale profile.
 *
 * The 2D prototype intentionally does not import this profile. Every nested
 * object and range is frozen so scene code can safely share it as immutable
 * configuration.
 */
export const ORBIT_HOOK_3D_TUNING: OrbitHook3DTuning = Object.freeze({
  orbit: ORBIT,
  hook: HOOK,
  nitrogenRecovery: NITROGEN_RECOVERY,
  objectScales: OBJECT_SCALES,
  camera: CAMERA,
});
