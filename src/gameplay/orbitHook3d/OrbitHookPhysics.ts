import {
  DEFAULT_ORBIT_HOOK_CONFIG,
  type OrbitHookPhysicsConfig,
} from "./OrbitHookConfig";
import {
  UNIT_X_VECTOR_3,
  UNIT_Y_VECTOR_3,
  ZERO_VECTOR_3,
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

const MIN_DISTANCE = 1e-9;

export interface OrbitBody3D {
  readonly id: string;
  readonly mass: number;
  readonly position: Vector3;
  readonly velocity: Vector3;
}

export type OrbitDirection = "clockwise" | "counterclockwise";

export interface CircularOrbitBodyOptions {
  readonly id: string;
  readonly mass: number;
  readonly radius?: number;
  readonly angleRadians?: number;
  readonly direction?: OrbitDirection;
  /**
   * Normal of the body's orbital plane. Positive angles use the right-hand
   * rule around this normal. Defaults to +Y, yielding an XZ orbit.
   */
  readonly orbitNormal?: Vector3;
  /**
   * Preferred angle-zero radial direction. Its component parallel to the
   * normal is removed, so it need not already lie exactly in the orbit plane.
   */
  readonly radialDirection?: Vector3;
}

export interface HookConstraint {
  readonly bodyAId: string;
  readonly bodyBId: string;
  /** Current maximum rope length. The spring only produces tension beyond it. */
  readonly length: number;
  readonly minLength: number;
  readonly reelSpeed: number;
  readonly stiffness: number;
  readonly damping: number;
  /**
   * Optional motorized intake stabilizer. It removes relative velocity
   * perpendicular to a taut rope while preserving the pair's total linear
   * momentum. Gameplay code enables this for food, never for anchors.
   */
  readonly tangentialCapture?: TangentialCaptureConstraint;
}

export interface TangentialCaptureConstraint {
  /** Exponential decay time for relative tangential velocity at full blend. */
  readonly timeConstantSeconds: number;
  /** Rope-length interval above minLength over which capture ramps in. */
  readonly range: number;
}

export interface AttachHookOptions {
  readonly bodyAId: string;
  readonly bodyBId: string;
  readonly length?: number;
  readonly minLength?: number;
  readonly reelSpeed?: number;
  readonly stiffness?: number;
  readonly damping?: number;
  readonly tangentialCapture?: TangentialCaptureConstraint;
}

export interface OrbitSimulationState {
  readonly bodies: readonly OrbitBody3D[];
  readonly hook: HookConstraint | null;
  readonly elapsedSeconds: number;
}

export interface OrbitStepControls {
  readonly reelIn?: boolean;
  /** Scales all hook forces without changing rope length or reel speed. */
  readonly hookForceMultiplier?: number;
  readonly velocityOpposingAcceleration?: VelocityOpposingAcceleration;
}

export interface VelocityOpposingAcceleration {
  readonly bodyId: string;
  readonly accelerationMagnitude: number;
  readonly lowSpeedCutoff?: number;
}

export interface HookForcePair {
  readonly forceOnA: Vector3;
  readonly forceOnB: Vector3;
  readonly distance: number;
  readonly extension: number;
  readonly separationSpeed: number;
  readonly tension: number;
  readonly tangentialSpeed: number;
  readonly captureBlend: number;
  readonly captureForceMagnitude: number;
}

export interface TrajectoryPredictionOptions {
  readonly seconds?: number;
  readonly sampleSeconds?: number;
  readonly controls?: OrbitStepControls;
}

export interface TrajectorySample {
  readonly timeSeconds: number;
  readonly position: Vector3;
  readonly velocity: Vector3;
}

const requireNonNegativeFinite = (value: number, label: string): number => {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be a non-negative finite number`);
  }
  return value;
};

const requirePositiveFinite = (value: number, label: string): number => {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be a positive finite number`);
  }
  return value;
};

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

const smoothstep01 = (value: number): number => {
  const clamped = clamp01(value);
  return clamped * clamped * (3 - 2 * clamped);
};

const validateBody = (body: OrbitBody3D): void => {
  if (body.id.trim().length === 0) {
    throw new Error("Orbit body id cannot be empty");
  }
  requirePositiveFinite(body.mass, `mass for body "${body.id}"`);
  if (!isFiniteVector3(body.position) || !isFiniteVector3(body.velocity)) {
    throw new Error(`Body "${body.id}" has a non-finite vector`);
  }
};

const bodyById = (
  bodies: readonly OrbitBody3D[],
  id: string,
): OrbitBody3D => {
  const body = bodies.find((candidate) => candidate.id === id);
  if (body === undefined) {
    throw new Error(`Orbit body "${id}" does not exist`);
  }
  return body;
};

const orbitBasisFor = (
  orbitNormal: Vector3,
  radialDirection: Vector3 | undefined,
): { readonly normal: Vector3; readonly radial: Vector3; readonly tangent: Vector3 } => {
  if (!isFiniteVector3(orbitNormal)) {
    throw new Error("orbitNormal must be finite");
  }
  const normal = normalizeVector3(orbitNormal);
  const preferredRadial =
    radialDirection ??
    (Math.abs(dotVector3(normal, UNIT_X_VECTOR_3)) < 0.9
      ? UNIT_X_VECTOR_3
      : UNIT_Y_VECTOR_3);

  if (!isFiniteVector3(preferredRadial)) {
    throw new Error("radialDirection must be finite");
  }

  const projectedRadial = projectVector3OntoPlane(preferredRadial, normal);
  if (magnitudeVector3(projectedRadial) < MIN_DISTANCE) {
    throw new Error("radialDirection cannot be parallel to orbitNormal");
  }

  const radial = normalizeVector3(projectedRadial);
  return {
    normal,
    radial,
    tangent: normalizeVector3(crossVector3(normal, radial)),
  };
};

export const createOrbitSimulation = (
  bodies: readonly OrbitBody3D[],
  elapsedSeconds = 0,
): OrbitSimulationState => {
  requireNonNegativeFinite(elapsedSeconds, "elapsedSeconds");
  const seenIds = new Set<string>();

  for (const body of bodies) {
    validateBody(body);
    if (seenIds.has(body.id)) {
      throw new Error(`Duplicate orbit body id "${body.id}"`);
    }
    seenIds.add(body.id);
  }

  return {
    bodies: bodies.map((body) => ({
      ...body,
      position: { ...body.position },
      velocity: { ...body.velocity },
    })),
    hook: null,
    elapsedSeconds,
  };
};

export const circularOrbitSpeed = (
  radius: number,
  config: OrbitHookPhysicsConfig = DEFAULT_ORBIT_HOOK_CONFIG,
): number => {
  requirePositiveFinite(radius, "radius");
  return Math.sqrt(config.gravityMu / radius);
};

export const createCircularOrbitBody = (
  options: CircularOrbitBodyOptions,
  config: OrbitHookPhysicsConfig = DEFAULT_ORBIT_HOOK_CONFIG,
): OrbitBody3D => {
  const radius = requirePositiveFinite(
    options.radius ?? config.orbitRadius,
    "radius",
  );
  const angleRadians = options.angleRadians ?? 0;
  if (!Number.isFinite(angleRadians)) {
    throw new Error("angleRadians must be finite");
  }
  requirePositiveFinite(options.mass, "mass");
  if (options.id.trim().length === 0) {
    throw new Error("Orbit body id cannot be empty");
  }

  const directionSign =
    (options.direction ?? "counterclockwise") === "counterclockwise" ? 1 : -1;
  const basis = orbitBasisFor(
    options.orbitNormal ?? UNIT_Y_VECTOR_3,
    options.radialDirection,
  );
  const radialAtAngle = addVector3(
    scaleVector3(basis.radial, Math.cos(angleRadians)),
    scaleVector3(basis.tangent, Math.sin(angleRadians)),
  );
  const tangentAtAngle = scaleVector3(
    crossVector3(basis.normal, radialAtAngle),
    directionSign,
  );
  const speed = circularOrbitSpeed(radius, config);

  return {
    id: options.id,
    mass: options.mass,
    position: scaleVector3(radialAtAngle, radius),
    velocity: scaleVector3(tangentAtAngle, speed),
  };
};

export const centralGravityAcceleration = (
  position: Vector3,
  config: OrbitHookPhysicsConfig = DEFAULT_ORBIT_HOOK_CONFIG,
): Vector3 => {
  if (!isFiniteVector3(position)) {
    throw new Error("Gravity position must be finite");
  }

  const radius = magnitudeVector3(position);
  if (radius < MIN_DISTANCE) {
    return ZERO_VECTOR_3;
  }

  const effectiveRadius = Math.max(radius, config.gravitySofteningRadius);
  const accelerationScale =
    -config.gravityMu / (effectiveRadius * effectiveRadius * effectiveRadius);
  return scaleVector3(position, accelerationScale);
};

export const attachHook = (
  state: OrbitSimulationState,
  options: AttachHookOptions,
): OrbitSimulationState => {
  if (options.bodyAId === options.bodyBId) {
    throw new Error("A hook must connect two different bodies");
  }

  const bodyA = bodyById(state.bodies, options.bodyAId);
  const bodyB = bodyById(state.bodies, options.bodyBId);
  const distance = magnitudeVector3(
    subtractVector3(bodyB.position, bodyA.position),
  );
  const length = requireNonNegativeFinite(
    options.length ?? distance,
    "hook length",
  );
  const minLength = requireNonNegativeFinite(
    options.minLength ?? Math.min(12, length),
    "hook minLength",
  );

  if (minLength > length) {
    throw new Error("hook minLength cannot exceed hook length");
  }

  const tangentialCapture = options.tangentialCapture
    ? {
        timeConstantSeconds: requirePositiveFinite(
          options.tangentialCapture.timeConstantSeconds,
          "hook tangential capture timeConstantSeconds",
        ),
        range: requirePositiveFinite(
          options.tangentialCapture.range,
          "hook tangential capture range",
        ),
      }
    : undefined;

  return {
    ...state,
    hook: {
      bodyAId: options.bodyAId,
      bodyBId: options.bodyBId,
      length,
      minLength,
      reelSpeed: requireNonNegativeFinite(
        options.reelSpeed ?? 35,
        "hook reelSpeed",
      ),
      stiffness: requirePositiveFinite(
        options.stiffness ?? 80,
        "hook stiffness",
      ),
      damping: requireNonNegativeFinite(
        options.damping ?? 18,
        "hook damping",
      ),
      ...(tangentialCapture ? { tangentialCapture } : {}),
    },
  };
};

/**
 * Removes the constraint without applying an impulse. Both bodies retain their
 * exact current positions and velocities.
 */
export const releaseHook = (
  state: OrbitSimulationState,
): OrbitSimulationState =>
  state.hook === null
    ? state
    : {
        ...state,
        hook: null,
      };

/**
 * Computes a tension-only radial spring plus an optional motorized tangential
 * capture force in 3D. The returned forces always sum exactly to zero.
 */
export const computeHookForcePair = (
  bodyA: OrbitBody3D,
  bodyB: OrbitBody3D,
  hook: HookConstraint,
): HookForcePair => {
  const offset = subtractVector3(bodyB.position, bodyA.position);
  const distance = magnitudeVector3(offset);
  const extension = Math.max(0, distance - hook.length);

  if (distance < MIN_DISTANCE || extension <= 0) {
    return {
      forceOnA: ZERO_VECTOR_3,
      forceOnB: ZERO_VECTOR_3,
      distance,
      extension,
      separationSpeed: 0,
      tension: 0,
      tangentialSpeed: 0,
      captureBlend: 0,
      captureForceMagnitude: 0,
    };
  }

  const directionAtoB = scaleVector3(offset, 1 / distance);
  const relativeVelocity = subtractVector3(bodyB.velocity, bodyA.velocity);
  const separationSpeed = dotVector3(relativeVelocity, directionAtoB);
  const tangentialVelocity = subtractVector3(
    relativeVelocity,
    scaleVector3(directionAtoB, separationSpeed),
  );
  const tangentialSpeed = magnitudeVector3(tangentialVelocity);
  const tension = Math.max(
    0,
    hook.stiffness * extension + hook.damping * separationSpeed,
  );
  const radialForceOnA = scaleVector3(directionAtoB, tension);
  const capture = hook.tangentialCapture;
  const captureProgress =
    capture === undefined
      ? 0
      : 1 - (hook.length - hook.minLength) / capture.range;
  const captureBlend =
    capture === undefined ? 0 : smoothstep01(captureProgress);
  const reducedMass = (bodyA.mass * bodyB.mass) / (bodyA.mass + bodyB.mass);
  const captureForceOnA =
    capture === undefined || captureBlend <= 0
      ? ZERO_VECTOR_3
      : scaleVector3(
          tangentialVelocity,
          (reducedMass * captureBlend) / capture.timeConstantSeconds,
        );
  const captureForceMagnitude = magnitudeVector3(captureForceOnA);
  const forceOnA = addVector3(radialForceOnA, captureForceOnA);

  return {
    forceOnA,
    forceOnB: scaleVector3(forceOnA, -1),
    distance,
    extension,
    separationSpeed,
    tension,
    tangentialSpeed,
    captureBlend,
    captureForceMagnitude,
  };
};

const accelerationsFor = (
  bodies: readonly OrbitBody3D[],
  hook: HookConstraint | null,
  config: OrbitHookPhysicsConfig,
  hookForceMultiplier = 1,
): Vector3[] => {
  const accelerations = bodies.map((body) =>
    centralGravityAcceleration(body.position, config),
  );

  if (hook === null) {
    return accelerations;
  }

  const indexA = bodies.findIndex((body) => body.id === hook.bodyAId);
  const indexB = bodies.findIndex((body) => body.id === hook.bodyBId);
  const bodyA = bodies[indexA];
  const bodyB = bodies[indexB];
  const accelerationA = accelerations[indexA];
  const accelerationB = accelerations[indexB];

  if (
    indexA < 0 ||
    indexB < 0 ||
    bodyA === undefined ||
    bodyB === undefined ||
    accelerationA === undefined ||
    accelerationB === undefined
  ) {
    throw new Error("Hook references a body that is not in the simulation");
  }

  const hookForces = computeHookForcePair(bodyA, bodyB, hook);
  accelerations[indexA] = addVector3(
    accelerationA,
    scaleVector3(
      hookForces.forceOnA,
      hookForceMultiplier / bodyA.mass,
    ),
  );
  accelerations[indexB] = addVector3(
    accelerationB,
    scaleVector3(
      hookForces.forceOnB,
      hookForceMultiplier / bodyB.mass,
    ),
  );
  return accelerations;
};

const applyVelocityOpposingDelta = (
  body: OrbitBody3D,
  acceleration: VelocityOpposingAcceleration | undefined,
  deltaSeconds: number,
): OrbitBody3D => {
  if (acceleration === undefined || acceleration.bodyId !== body.id) {
    return body;
  }
  const accelerationMagnitude = requireNonNegativeFinite(
    acceleration.accelerationMagnitude,
    "velocity-opposing accelerationMagnitude",
  );
  const lowSpeedCutoff = requireNonNegativeFinite(
    acceleration.lowSpeedCutoff ?? 0,
    "velocity-opposing lowSpeedCutoff",
  );
  const speed = magnitudeVector3(body.velocity);
  if (speed <= Math.max(MIN_DISTANCE, lowSpeedCutoff)) {
    return body;
  }
  const deltaSpeed = Math.min(
    accelerationMagnitude * deltaSeconds,
    Math.max(0, speed - lowSpeedCutoff),
  );
  if (deltaSpeed <= 0) return body;
  return {
    ...body,
    velocity: scaleVector3(
      body.velocity,
      (speed - deltaSpeed) / speed,
    ),
  };
};

const integrateSubstep = (
  state: OrbitSimulationState,
  deltaSeconds: number,
  controls: OrbitStepControls,
  config: OrbitHookPhysicsConfig,
): OrbitSimulationState => {
  const hookAtStart = state.hook;
  const hookForceMultiplier = requireNonNegativeFinite(
    controls.hookForceMultiplier ?? 1,
    "hookForceMultiplier",
  );
  let hookAtEnd = hookAtStart;
  let hookForForces = hookAtStart;

  if (hookAtStart !== null && controls.reelIn === true) {
    const nextLength = Math.max(
      hookAtStart.minLength,
      hookAtStart.length - hookAtStart.reelSpeed * deltaSeconds,
    );
    hookAtEnd = {
      ...hookAtStart,
      length: nextLength,
    };
    hookForForces = {
      ...hookAtStart,
      length: (hookAtStart.length + nextLength) * 0.5,
    };
  }

  const accelerationNow = accelerationsFor(
    state.bodies,
    hookForForces,
    config,
    hookForceMultiplier,
  );
  const bodiesAtNextPosition = state.bodies.map((body, index) => {
    const acceleration = accelerationNow[index];
    if (acceleration === undefined) {
      throw new Error("Integrator acceleration/body count mismatch");
    }
    const gravityAndHookHalfStep: OrbitBody3D = {
      ...body,
      velocity: addVector3(
        body.velocity,
        scaleVector3(acceleration, deltaSeconds * 0.5),
      ),
    };
    const halfStepBody = applyVelocityOpposingDelta(
      gravityAndHookHalfStep,
      controls.velocityOpposingAcceleration,
      deltaSeconds * 0.5,
    );
    return {
      ...halfStepBody,
      position: addVector3(
        halfStepBody.position,
        scaleVector3(halfStepBody.velocity, deltaSeconds),
      ),
    };
  });
  const accelerationNext = accelerationsFor(
    bodiesAtNextPosition,
    hookForForces,
    config,
    hookForceMultiplier,
  );
  const bodiesAtNextState = bodiesAtNextPosition.map((body, index) => {
    const acceleration = accelerationNext[index];
    if (acceleration === undefined) {
      throw new Error("Integrator acceleration/body count mismatch");
    }
    const gravityAndHookNext: OrbitBody3D = {
      ...body,
      velocity: addVector3(
        body.velocity,
        scaleVector3(acceleration, deltaSeconds * 0.5),
      ),
    };
    const nextBody = applyVelocityOpposingDelta(
      gravityAndHookNext,
      controls.velocityOpposingAcceleration,
      deltaSeconds * 0.5,
    );
    if (
      !isFiniteVector3(nextBody.position) ||
      !isFiniteVector3(nextBody.velocity)
    ) {
      throw new Error("Orbit integrator produced a non-finite state");
    }
    return nextBody;
  });

  return {
    bodies: bodiesAtNextState,
    hook: hookAtEnd,
    elapsedSeconds: state.elapsedSeconds + deltaSeconds,
  };
};

/**
 * Advances all bodies with kick-drift-kick (velocity-Verlet style) integration.
 * Long frame deltas are split into maxStepSeconds-sized stable substeps.
 */
export const stepOrbitSimulation = (
  state: OrbitSimulationState,
  deltaSeconds: number,
  controls: OrbitStepControls = {},
  config: OrbitHookPhysicsConfig = DEFAULT_ORBIT_HOOK_CONFIG,
): OrbitSimulationState => {
  requireNonNegativeFinite(deltaSeconds, "deltaSeconds");
  if (deltaSeconds === 0) {
    return state;
  }

  const substepCount = Math.ceil(deltaSeconds / config.maxStepSeconds);
  const substepSeconds = deltaSeconds / substepCount;
  let nextState = state;

  for (let step = 0; step < substepCount; step += 1) {
    nextState = integrateSubstep(
      nextState,
      substepSeconds,
      controls,
      config,
    );
  }
  return nextState;
};

export const predictTrajectory = (
  state: OrbitSimulationState,
  bodyId: string,
  options: TrajectoryPredictionOptions = {},
  config: OrbitHookPhysicsConfig = DEFAULT_ORBIT_HOOK_CONFIG,
): readonly TrajectorySample[] => {
  const seconds = requirePositiveFinite(
    options.seconds ?? config.predictionSeconds,
    "prediction seconds",
  );
  const sampleSeconds = requirePositiveFinite(
    options.sampleSeconds ?? config.predictionSampleSeconds,
    "prediction sampleSeconds",
  );
  const initialBody = bodyById(state.bodies, bodyId);
  const samples: TrajectorySample[] = [
    {
      timeSeconds: 0,
      position: { ...initialBody.position },
      velocity: { ...initialBody.velocity },
    },
  ];

  let predictedState = state;
  let predictedSeconds = 0;
  while (predictedSeconds < seconds) {
    const stepSeconds = Math.min(
      sampleSeconds,
      seconds - predictedSeconds,
    );
    predictedState = stepOrbitSimulation(
      predictedState,
      stepSeconds,
      options.controls,
      config,
    );
    predictedSeconds = Math.min(seconds, predictedSeconds + stepSeconds);
    const body = bodyById(predictedState.bodies, bodyId);
    samples.push({
      timeSeconds: predictedSeconds,
      position: { ...body.position },
      velocity: { ...body.velocity },
    });
  }

  return samples;
};
