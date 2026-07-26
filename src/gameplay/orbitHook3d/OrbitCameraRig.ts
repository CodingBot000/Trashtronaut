import {
  UNIT_X_VECTOR_3,
  UNIT_Y_VECTOR_3,
  UNIT_Z_VECTOR_3,
  addVector3,
  crossVector3,
  dotVector3,
  isFiniteVector3,
  magnitudeVector3,
  normalizeVector3,
  projectVector3OntoPlane,
  scaleVector3,
  subtractVector3,
  type Vector3,
} from "./Vector3";

const DEFAULT_OUTWARD: Vector3 = UNIT_X_VECTOR_3;
const DEFAULT_TANGENT: Vector3 = Object.freeze({ x: 0, y: 0, z: -1 });
const MIN_VECTOR_MAGNITUDE = 1e-9;

export type OrbitCameraMode = "CHASE" | "EARTHSIDE" | "TACTICAL";
export type DynamicOrbitCameraMode = Exclude<OrbitCameraMode, "TACTICAL">;

export interface OrbitCameraFrame {
  /** Unit vector from the Earth centre toward the player. */
  readonly outward: Vector3;
  /** Stable, unit-length direction of travel around the Earth. */
  readonly tangentForward: Vector3;
  /** Actual flight direction used as the chase direction at useful speeds. */
  readonly forward: Vector3;
  /** Unit vector normal to the local outward/forward plane. */
  readonly right: Vector3;
  /** Unit camera-up vector, orthogonal to forward and right. */
  readonly up: Vector3;
  readonly speed: number;
  readonly radialSpeed: number;
  readonly tangentialSpeed: number;
  readonly fallback: OrbitCameraFrameFallback;
}

export interface OrbitCameraFrameFallback {
  readonly outward: "position" | "previous" | "default";
  readonly tangent: "velocity" | "previous" | "default";
  readonly heldPreviousAxis: boolean;
}

export interface OrbitCameraFrameOptions {
  readonly earthCenter?: Vector3;
  readonly previousFrame?: OrbitCameraFrame | null;
  /**
   * Speeds below this threshold do not define a useful actual-velocity
   * direction. Game-scale defaults are intentionally much larger than
   * Number.EPSILON so tiny integration noise cannot steer the camera.
   */
  readonly minimumSpeed?: number;
  /**
   * Tangential speeds below this threshold reuse the previous orbit axis.
   */
  readonly minimumTangentialSpeed?: number;
  /**
   * A measured tangent opposing the previous tangent is ignored until its
   * speed exceeds this value. This prevents a one-frame 180-degree flip near
   * radial motion while still allowing a real high-speed reversal.
   */
  readonly reverseDirectionConfirmationSpeed?: number;
}

export interface OrbitFreeLookState {
  readonly yawRadians: number;
  readonly pitchRadians: number;
  /** 1 is the preset distance; smaller is closer and larger is farther. */
  readonly zoomScale: number;
}

export interface OrbitFreeLookLimits {
  readonly minimumYawRadians: number;
  readonly maximumYawRadians: number;
  readonly minimumPitchRadians: number;
  readonly maximumPitchRadians: number;
  readonly minimumZoomScale: number;
  readonly maximumZoomScale: number;
}

export interface OrbitFreeLookDelta {
  readonly yawRadians?: number;
  readonly pitchRadians?: number;
  readonly zoomScale?: number;
}

export interface OrbitCameraPose {
  readonly mode: DynamicOrbitCameraMode;
  readonly position: Vector3;
  readonly target: Vector3;
  readonly up: Vector3;
  readonly fovDegrees: number;
}

export interface OrbitCameraPoseOptions {
  readonly mode: OrbitCameraMode;
  readonly playerPosition: Vector3;
  readonly frame: OrbitCameraFrame;
  readonly freeLook?: OrbitFreeLookState;
  /**
   * Stable preset staging composed with temporary free-look. Scene code uses
   * this for CHASE while keeping the user-controlled neutral state at zero.
   */
  readonly baseYawRadians?: number;
  readonly basePitchRadians?: number;
  /**
   * Optional speed-effect FOV increase. CHASE clamps this to six degrees;
   * EARTHSIDE deliberately ignores it for a calmer presentation.
   */
  readonly speedFovOffsetDegrees?: number;
}

export interface OrbitCameraSmoothingOptions {
  readonly positionHalfLifeSeconds?: number;
  readonly targetHalfLifeSeconds?: number;
  readonly upHalfLifeSeconds?: number;
  readonly fovHalfLifeSeconds?: number;
}

export const DEFAULT_ORBIT_FREE_LOOK_LIMITS: OrbitFreeLookLimits =
  Object.freeze({
    minimumYawRadians: (-100 * Math.PI) / 180,
    maximumYawRadians: (100 * Math.PI) / 180,
    minimumPitchRadians: (-35 * Math.PI) / 180,
    maximumPitchRadians: (50 * Math.PI) / 180,
    minimumZoomScale: 0.55,
    maximumZoomScale: 2.2,
  });

export const NEUTRAL_ORBIT_FREE_LOOK: OrbitFreeLookState = Object.freeze({
  yawRadians: 0,
  pitchRadians: 0,
  zoomScale: 1,
});

const requireFinite = (value: number, label: string): number => {
  if (!Number.isFinite(value)) {
    throw new Error(`${label} must be finite`);
  }
  return value;
};

const requireNonNegativeFinite = (value: number, label: string): number => {
  requireFinite(value, label);
  if (value < 0) {
    throw new Error(`${label} must be non-negative`);
  }
  return value;
};

const requirePositiveFinite = (value: number, label: string): number => {
  requireFinite(value, label);
  if (value <= 0) {
    throw new Error(`${label} must be positive`);
  }
  return value;
};

const clamp = (value: number, minimum: number, maximum: number): number =>
  Math.min(maximum, Math.max(minimum, value));

const finiteUnitVectorOrNull = (value: Vector3 | undefined): Vector3 | null => {
  if (value === undefined || !isFiniteVector3(value)) {
    return null;
  }
  if (magnitudeVector3(value) <= MIN_VECTOR_MAGNITUDE) {
    return null;
  }
  return normalizeVector3(value);
};

const projectedUnitVectorOrNull = (
  value: Vector3 | undefined,
  unitPlaneNormal: Vector3,
): Vector3 | null => {
  if (value === undefined || !isFiniteVector3(value)) {
    return null;
  }
  const projected = projectVector3OntoPlane(value, unitPlaneNormal);
  if (magnitudeVector3(projected) <= MIN_VECTOR_MAGNITUDE) {
    return null;
  }
  return normalizeVector3(projected);
};

const deterministicTangentFor = (outward: Vector3): Vector3 => {
  const axes = [UNIT_Y_VECTOR_3, UNIT_X_VECTOR_3, UNIT_Z_VECTOR_3] as const;
  let leastAlignedAxis = axes[0];
  let leastAlignment = Math.abs(dotVector3(outward, leastAlignedAxis));

  for (const axis of axes.slice(1)) {
    const alignment = Math.abs(dotVector3(outward, axis));
    if (alignment < leastAlignment) {
      leastAlignedAxis = axis;
      leastAlignment = alignment;
    }
  }

  return normalizeVector3(crossVector3(leastAlignedAxis, outward));
};

const validateFrameOptions = (
  options: OrbitCameraFrameOptions,
): {
  readonly earthCenter: Vector3;
  readonly minimumSpeed: number;
  readonly minimumTangentialSpeed: number;
  readonly reverseDirectionConfirmationSpeed: number;
} => {
  const earthCenter = options.earthCenter ?? { x: 0, y: 0, z: 0 };
  if (!isFiniteVector3(earthCenter)) {
    throw new Error("earthCenter must be finite");
  }

  const minimumSpeed = requireNonNegativeFinite(
    options.minimumSpeed ?? 1e-4,
    "minimumSpeed",
  );
  const minimumTangentialSpeed = requireNonNegativeFinite(
    options.minimumTangentialSpeed ?? 1e-3,
    "minimumTangentialSpeed",
  );
  const reverseDirectionConfirmationSpeed = requireNonNegativeFinite(
    options.reverseDirectionConfirmationSpeed ?? 0.5,
    "reverseDirectionConfirmationSpeed",
  );
  return {
    earthCenter,
    minimumSpeed,
    minimumTangentialSpeed,
    reverseDirectionConfirmationSpeed,
  };
};

/**
 * Builds a camera-safe local orbital frame without depending on Babylon.
 *
 * The function deliberately preserves the last useful tangent during radial
 * or very slow motion. As a result, an integration-noise sign change cannot
 * instantly invert the camera's right/up axes.
 */
export const computeOrbitCameraFrame = (
  playerPosition: Vector3,
  playerVelocity: Vector3,
  options: OrbitCameraFrameOptions = {},
): OrbitCameraFrame => {
  if (!isFiniteVector3(playerPosition) || !isFiniteVector3(playerVelocity)) {
    throw new Error("playerPosition and playerVelocity must be finite");
  }

  const settings = validateFrameOptions(options);
  const previousFrame = options.previousFrame ?? null;
  const radialPosition = subtractVector3(
    playerPosition,
    settings.earthCenter,
  );
  const radialDistance = magnitudeVector3(radialPosition);

  let outward: Vector3;
  let outwardFallback: OrbitCameraFrameFallback["outward"];
  if (radialDistance > MIN_VECTOR_MAGNITUDE) {
    outward = normalizeVector3(radialPosition);
    outwardFallback = "position";
  } else {
    const previousOutward = finiteUnitVectorOrNull(previousFrame?.outward);
    outward = previousOutward ?? DEFAULT_OUTWARD;
    outwardFallback = previousOutward === null ? "default" : "previous";
  }

  const speed = magnitudeVector3(playerVelocity);
  const radialSpeed = dotVector3(playerVelocity, outward);
  const tangentialVelocity = subtractVector3(
    playerVelocity,
    scaleVector3(outward, radialSpeed),
  );
  const tangentialSpeed = magnitudeVector3(tangentialVelocity);
  const measuredTangent =
    tangentialSpeed > settings.minimumTangentialSpeed
      ? normalizeVector3(tangentialVelocity)
      : null;
  const previousTangent = projectedUnitVectorOrNull(
    previousFrame?.tangentForward ?? previousFrame?.forward,
    outward,
  );

  let tangentForward: Vector3;
  let tangentFallback: OrbitCameraFrameFallback["tangent"];
  let heldPreviousAxis = false;

  if (
    measuredTangent !== null &&
    previousTangent !== null &&
    dotVector3(measuredTangent, previousTangent) < 0 &&
    tangentialSpeed < settings.reverseDirectionConfirmationSpeed
  ) {
    tangentForward = previousTangent;
    tangentFallback = "previous";
    heldPreviousAxis = true;
  } else if (measuredTangent !== null) {
    tangentForward = measuredTangent;
    tangentFallback = "velocity";
  } else if (previousTangent !== null) {
    tangentForward = previousTangent;
    tangentFallback = "previous";
  } else {
    tangentForward =
      radialDistance <= MIN_VECTOR_MAGNITUDE
        ? DEFAULT_TANGENT
        : deterministicTangentFor(outward);
    tangentFallback = "default";
  }

  // Rebuild the tangent from the local normal to remove accumulated projection
  // error and guarantee a right-handed, orthonormal orbit basis.
  const right = normalizeVector3(crossVector3(outward, tangentForward));
  tangentForward = normalizeVector3(crossVector3(right, outward));

  const forward =
    speed > settings.minimumSpeed && !heldPreviousAxis
      ? normalizeVector3(playerVelocity)
      : tangentForward;
  const up = normalizeVector3(crossVector3(forward, right));

  return {
    outward,
    tangentForward,
    forward,
    right,
    up,
    speed,
    radialSpeed,
    tangentialSpeed,
    fallback: {
      outward: outwardFallback,
      tangent: tangentFallback,
      heldPreviousAxis,
    },
  };
};

const validateFreeLookLimits = (
  limits: OrbitFreeLookLimits,
): OrbitFreeLookLimits => {
  requireFinite(limits.minimumYawRadians, "minimumYawRadians");
  requireFinite(limits.maximumYawRadians, "maximumYawRadians");
  requireFinite(limits.minimumPitchRadians, "minimumPitchRadians");
  requireFinite(limits.maximumPitchRadians, "maximumPitchRadians");
  requirePositiveFinite(limits.minimumZoomScale, "minimumZoomScale");
  requirePositiveFinite(limits.maximumZoomScale, "maximumZoomScale");

  if (
    limits.minimumYawRadians > limits.maximumYawRadians ||
    limits.minimumPitchRadians > limits.maximumPitchRadians ||
    limits.minimumZoomScale > limits.maximumZoomScale
  ) {
    throw new Error("Orbit free-look limits are inverted");
  }
  return limits;
};

export const clampOrbitFreeLook = (
  state: OrbitFreeLookState,
  limits: OrbitFreeLookLimits = DEFAULT_ORBIT_FREE_LOOK_LIMITS,
): OrbitFreeLookState => {
  if (
    !Number.isFinite(state.yawRadians) ||
    !Number.isFinite(state.pitchRadians) ||
    !Number.isFinite(state.zoomScale)
  ) {
    throw new Error("Orbit free-look state must be finite");
  }
  const checkedLimits = validateFreeLookLimits(limits);

  return {
    yawRadians: clamp(
      state.yawRadians,
      checkedLimits.minimumYawRadians,
      checkedLimits.maximumYawRadians,
    ),
    pitchRadians: clamp(
      state.pitchRadians,
      checkedLimits.minimumPitchRadians,
      checkedLimits.maximumPitchRadians,
    ),
    zoomScale: clamp(
      state.zoomScale,
      checkedLimits.minimumZoomScale,
      checkedLimits.maximumZoomScale,
    ),
  };
};

export const createOrbitFreeLook = (
  initial: Partial<OrbitFreeLookState> = {},
  limits: OrbitFreeLookLimits = DEFAULT_ORBIT_FREE_LOOK_LIMITS,
): OrbitFreeLookState =>
  clampOrbitFreeLook(
    {
      yawRadians: initial.yawRadians ?? 0,
      pitchRadians: initial.pitchRadians ?? 0,
      zoomScale: initial.zoomScale ?? 1,
    },
    limits,
  );

export const applyOrbitFreeLookDelta = (
  state: OrbitFreeLookState,
  delta: OrbitFreeLookDelta,
  limits: OrbitFreeLookLimits = DEFAULT_ORBIT_FREE_LOOK_LIMITS,
): OrbitFreeLookState => {
  const yawDelta = requireFinite(delta.yawRadians ?? 0, "yaw delta");
  const pitchDelta = requireFinite(delta.pitchRadians ?? 0, "pitch delta");
  const zoomDelta = requireFinite(delta.zoomScale ?? 0, "zoom delta");

  return clampOrbitFreeLook(
    {
      yawRadians: state.yawRadians + yawDelta,
      pitchRadians: state.pitchRadians + pitchDelta,
      zoomScale: state.zoomScale + zoomDelta,
    },
    limits,
  );
};

export const resetOrbitFreeLook = (): OrbitFreeLookState => ({
  ...NEUTRAL_ORBIT_FREE_LOOK,
});

/**
 * Converts a half-life to a frame-rate-independent interpolation coefficient.
 */
export const exponentialHalfLifeAlpha = (
  deltaSeconds: number,
  halfLifeSeconds: number,
): number => {
  requireNonNegativeFinite(deltaSeconds, "deltaSeconds");
  requirePositiveFinite(halfLifeSeconds, "halfLifeSeconds");
  return deltaSeconds === 0
    ? 0
    : 1 - Math.pow(2, -deltaSeconds / halfLifeSeconds);
};

const interpolateNumber = (
  current: number,
  target: number,
  alpha: number,
): number => current + (target - current) * alpha;

const interpolateVector = (
  current: Vector3,
  target: Vector3,
  alpha: number,
): Vector3 =>
  addVector3(current, scaleVector3(subtractVector3(target, current), alpha));

const interpolateUnitVector = (
  current: Vector3,
  target: Vector3,
  alpha: number,
): Vector3 => {
  const from = normalizeVector3(current);
  const to = normalizeVector3(target);
  if (alpha <= 0) {
    return from;
  }
  if (alpha >= 1) {
    return to;
  }

  const cosine = clamp(dotVector3(from, to), -1, 1);
  if (cosine > 0.9995) {
    return normalizeVector3(interpolateVector(from, to, alpha));
  }
  if (cosine < -0.9995) {
    const perpendicular = deterministicTangentFor(from);
    const angle = Math.PI * alpha;
    return normalizeVector3(
      addVector3(
        scaleVector3(from, Math.cos(angle)),
        scaleVector3(perpendicular, Math.sin(angle)),
      ),
    );
  }

  const angle = Math.acos(cosine);
  const sine = Math.sin(angle);
  const currentWeight = Math.sin((1 - alpha) * angle) / sine;
  const targetWeight = Math.sin(alpha * angle) / sine;
  return normalizeVector3(
    addVector3(
      scaleVector3(from, currentWeight),
      scaleVector3(to, targetWeight),
    ),
  );
};

const rotateAroundUnitAxis = (
  value: Vector3,
  unitAxis: Vector3,
  radians: number,
): Vector3 => {
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);
  return addVector3(
    addVector3(
      scaleVector3(value, cosine),
      scaleVector3(crossVector3(unitAxis, value), sine),
    ),
    scaleVector3(
      unitAxis,
      dotVector3(unitAxis, value) * (1 - cosine),
    ),
  );
};

const freeLookBasis = (
  baseForward: Vector3,
  baseUp: Vector3,
  freeLook: OrbitFreeLookState,
): {
  readonly forward: Vector3;
  readonly right: Vector3;
  readonly up: Vector3;
} => {
  const yawedForward = normalizeVector3(
    rotateAroundUnitAxis(baseForward, baseUp, freeLook.yawRadians),
  );
  const yawedRight = normalizeVector3(crossVector3(baseUp, yawedForward));
  const forward = normalizeVector3(
    rotateAroundUnitAxis(yawedForward, yawedRight, -freeLook.pitchRadians),
  );
  const up = normalizeVector3(
    rotateAroundUnitAxis(baseUp, yawedRight, -freeLook.pitchRadians),
  );
  const right = normalizeVector3(crossVector3(up, forward));
  return {
    forward,
    right,
    up: normalizeVector3(crossVector3(forward, right)),
  };
};

const validatePoseInput = (options: OrbitCameraPoseOptions): void => {
  if (!isFiniteVector3(options.playerPosition)) {
    throw new Error("playerPosition must be finite");
  }
  for (const [label, vector] of [
    ["frame.outward", options.frame.outward],
    ["frame.forward", options.frame.forward],
    ["frame.right", options.frame.right],
    ["frame.up", options.frame.up],
  ] as const) {
    if (!isFiniteVector3(vector) || magnitudeVector3(vector) <= MIN_VECTOR_MAGNITUDE) {
      throw new Error(`${label} must be a finite non-zero vector`);
    }
  }
  requireFinite(
    options.speedFovOffsetDegrees ?? 0,
    "speedFovOffsetDegrees",
  );
  requireFinite(options.baseYawRadians ?? 0, "baseYawRadians");
  requireFinite(options.basePitchRadians ?? 0, "basePitchRadians");
};

export function computeOrbitCameraPose(
  options: OrbitCameraPoseOptions & { readonly mode: "TACTICAL" },
): null;
export function computeOrbitCameraPose(
  options: OrbitCameraPoseOptions & {
    readonly mode: DynamicOrbitCameraMode;
  },
): OrbitCameraPose;
export function computeOrbitCameraPose(
  options: OrbitCameraPoseOptions,
): OrbitCameraPose | null;
/**
 * Computes a desired dynamic-camera pose. TACTICAL intentionally returns null:
 * the existing user-controlled ArcRotate camera remains authoritative there.
 */
export function computeOrbitCameraPose(
  options: OrbitCameraPoseOptions,
): OrbitCameraPose | null {
  validatePoseInput(options);
  if (options.mode === "TACTICAL") {
    return null;
  }

  const freeLook = clampOrbitFreeLook(
    options.freeLook ?? NEUTRAL_ORBIT_FREE_LOOK,
  );
  const isChase = options.mode === "CHASE";
  const composedLook: OrbitFreeLookState = {
    yawRadians:
      freeLook.yawRadians + (isChase ? options.baseYawRadians ?? 0 : 0),
    pitchRadians:
      freeLook.pitchRadians +
      (isChase ? options.basePitchRadians ?? 0 : 0),
    zoomScale: freeLook.zoomScale,
  };
  const baseForward = isChase
    ? options.frame.forward
    : scaleVector3(options.frame.outward, -1);
  const baseUp = isChase ? options.frame.up : options.frame.right;
  const basis = freeLookBasis(
    normalizeVector3(baseForward),
    normalizeVector3(baseUp),
    composedLook,
  );

  const distance = (isChase ? 29 : 30) * freeLook.zoomScale;
  // A stronger outward offset keeps the player low in frame while letting
  // the nearby Earth horizon occupy a meaningful part of the background.
  const height = isChase ? 26 * freeLook.zoomScale : 0;
  const lookAhead = isChase ? 6 : 8;
  const targetLift = isChase ? 3.5 : 0;
  const cameraPosition = addVector3(
    subtractVector3(
      options.playerPosition,
      scaleVector3(basis.forward, distance),
    ),
    scaleVector3(basis.up, height),
  );
  const target = addVector3(
    addVector3(
      options.playerPosition,
      scaleVector3(basis.forward, lookAhead),
    ),
    scaleVector3(basis.up, targetLift),
  );
  const speedFovOffset = isChase
    ? clamp(options.speedFovOffsetDegrees ?? 0, 0, 6)
    : 0;

  return {
    mode: options.mode,
    position: cameraPosition,
    target,
    up: basis.up,
    fovDegrees: (isChase ? 58 : 52) + speedFovOffset,
  };
}

/**
 * Smooths a desired pose with exponential half-lives. Direction smoothing
 * handles antiparallel up vectors without normalizing a zero vector.
 */
export const smoothOrbitCameraPose = (
  current: OrbitCameraPose,
  desired: OrbitCameraPose,
  deltaSeconds: number,
  options: OrbitCameraSmoothingOptions = {},
): OrbitCameraPose => {
  if (
    !isFiniteVector3(current.position) ||
    !isFiniteVector3(current.target) ||
    !isFiniteVector3(current.up) ||
    !Number.isFinite(current.fovDegrees) ||
    !isFiniteVector3(desired.position) ||
    !isFiniteVector3(desired.target) ||
    !isFiniteVector3(desired.up) ||
    !Number.isFinite(desired.fovDegrees)
  ) {
    throw new Error("Camera poses must contain only finite values");
  }

  const positionAlpha = exponentialHalfLifeAlpha(
    deltaSeconds,
    options.positionHalfLifeSeconds ?? 0.2,
  );
  const targetAlpha = exponentialHalfLifeAlpha(
    deltaSeconds,
    options.targetHalfLifeSeconds ?? 0.3,
  );
  const upAlpha = exponentialHalfLifeAlpha(
    deltaSeconds,
    options.upHalfLifeSeconds ?? 0.3,
  );
  const fovAlpha = exponentialHalfLifeAlpha(
    deltaSeconds,
    options.fovHalfLifeSeconds ?? 0.2,
  );

  return {
    mode: desired.mode,
    position: interpolateVector(
      current.position,
      desired.position,
      positionAlpha,
    ),
    target: interpolateVector(current.target, desired.target, targetAlpha),
    up: interpolateUnitVector(current.up, desired.up, upAlpha),
    fovDegrees: interpolateNumber(
      current.fovDegrees,
      desired.fovDegrees,
      fovAlpha,
    ),
  };
};
