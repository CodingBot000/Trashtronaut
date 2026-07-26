import {
  DEFAULT_ORBIT_HOOK_CONFIG,
  type OrbitHookPhysicsConfig,
} from "./OrbitHookConfig";
import {
  ZERO_VECTOR_2,
  addVector2,
  dotVector2,
  isFiniteVector2,
  magnitudeVector2,
  scaleVector2,
  subtractVector2,
  type Vector2,
} from "./Vector2";

const MIN_DISTANCE = 1e-9;

export interface OrbitBody2D {
  readonly id: string;
  readonly mass: number;
  readonly position: Vector2;
  readonly velocity: Vector2;
}

export type OrbitDirection = "clockwise" | "counterclockwise";

export interface CircularOrbitBodyOptions {
  readonly id: string;
  readonly mass: number;
  readonly radius?: number;
  readonly angleRadians?: number;
  readonly direction?: OrbitDirection;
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
}

export interface AttachHookOptions {
  readonly bodyAId: string;
  readonly bodyBId: string;
  readonly length?: number;
  readonly minLength?: number;
  readonly reelSpeed?: number;
  readonly stiffness?: number;
  readonly damping?: number;
}

export interface OrbitSimulationState {
  readonly bodies: readonly OrbitBody2D[];
  readonly hook: HookConstraint | null;
  readonly elapsedSeconds: number;
}

export interface OrbitStepControls {
  readonly reelIn?: boolean;
}

export interface HookForcePair {
  readonly forceOnA: Vector2;
  readonly forceOnB: Vector2;
  readonly distance: number;
  readonly extension: number;
  readonly separationSpeed: number;
  readonly tension: number;
}

export interface TrajectoryPredictionOptions {
  readonly seconds?: number;
  readonly sampleSeconds?: number;
  readonly controls?: OrbitStepControls;
}

export interface TrajectorySample {
  readonly timeSeconds: number;
  readonly position: Vector2;
  readonly velocity: Vector2;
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

const validateBody = (body: OrbitBody2D): void => {
  if (body.id.trim().length === 0) {
    throw new Error("Orbit body id cannot be empty");
  }
  requirePositiveFinite(body.mass, `mass for body "${body.id}"`);
  if (!isFiniteVector2(body.position) || !isFiniteVector2(body.velocity)) {
    throw new Error(`Body "${body.id}" has a non-finite vector`);
  }
};

const bodyById = (
  bodies: readonly OrbitBody2D[],
  id: string,
): OrbitBody2D => {
  const body = bodies.find((candidate) => candidate.id === id);
  if (body === undefined) {
    throw new Error(`Orbit body "${id}" does not exist`);
  }
  return body;
};

export const createOrbitSimulation = (
  bodies: readonly OrbitBody2D[],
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
): OrbitBody2D => {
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
  const radialX = Math.cos(angleRadians);
  const radialY = Math.sin(angleRadians);
  const speed = circularOrbitSpeed(radius, config);

  return {
    id: options.id,
    mass: options.mass,
    position: {
      x: radialX * radius,
      y: radialY * radius,
    },
    velocity: {
      x: -radialY * speed * directionSign,
      y: radialX * speed * directionSign,
    },
  };
};

export const centralGravityAcceleration = (
  position: Vector2,
  config: OrbitHookPhysicsConfig = DEFAULT_ORBIT_HOOK_CONFIG,
): Vector2 => {
  if (!isFiniteVector2(position)) {
    throw new Error("Gravity position must be finite");
  }

  const radius = magnitudeVector2(position);
  if (radius < MIN_DISTANCE) {
    return ZERO_VECTOR_2;
  }

  const effectiveRadius = Math.max(radius, config.gravitySofteningRadius);
  const accelerationScale =
    -config.gravityMu / (effectiveRadius * effectiveRadius * effectiveRadius);
  return scaleVector2(position, accelerationScale);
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
  const distance = magnitudeVector2(
    subtractVector2(bodyB.position, bodyA.position),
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
    },
  };
};

/**
 * Removes the constraint without applying an impulse. Both bodies retain their
 * exact current velocities, so their post-release movement is purely inertial
 * plus gravity.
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
 * Computes a tension-only damped spring. The returned pair always sums to zero.
 */
export const computeHookForcePair = (
  bodyA: OrbitBody2D,
  bodyB: OrbitBody2D,
  hook: HookConstraint,
): HookForcePair => {
  const offset = subtractVector2(bodyB.position, bodyA.position);
  const distance = magnitudeVector2(offset);
  const extension = Math.max(0, distance - hook.length);

  if (distance < MIN_DISTANCE || extension <= 0) {
    return {
      forceOnA: ZERO_VECTOR_2,
      forceOnB: ZERO_VECTOR_2,
      distance,
      extension,
      separationSpeed: 0,
      tension: 0,
    };
  }

  const directionAtoB = scaleVector2(offset, 1 / distance);
  const relativeVelocity = subtractVector2(bodyB.velocity, bodyA.velocity);
  const separationSpeed = dotVector2(relativeVelocity, directionAtoB);
  const tension = Math.max(
    0,
    hook.stiffness * extension + hook.damping * separationSpeed,
  );
  const forceOnA = scaleVector2(directionAtoB, tension);

  return {
    forceOnA,
    forceOnB: scaleVector2(forceOnA, -1),
    distance,
    extension,
    separationSpeed,
    tension,
  };
};

const accelerationsFor = (
  bodies: readonly OrbitBody2D[],
  hook: HookConstraint | null,
  config: OrbitHookPhysicsConfig,
): Vector2[] => {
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
  accelerations[indexA] = addVector2(
    accelerationA,
    scaleVector2(hookForces.forceOnA, 1 / bodyA.mass),
  );
  accelerations[indexB] = addVector2(
    accelerationB,
    scaleVector2(hookForces.forceOnB, 1 / bodyB.mass),
  );
  return accelerations;
};

const integrateSubstep = (
  state: OrbitSimulationState,
  deltaSeconds: number,
  controls: OrbitStepControls,
  config: OrbitHookPhysicsConfig,
): OrbitSimulationState => {
  const hookAtStart = state.hook;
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
  );
  const bodiesAtNextPosition = state.bodies.map((body, index) => {
    const acceleration = accelerationNow[index];
    if (acceleration === undefined) {
      throw new Error("Integrator acceleration/body count mismatch");
    }
    const halfStepVelocity = addVector2(
      body.velocity,
      scaleVector2(acceleration, deltaSeconds * 0.5),
    );
    return {
      ...body,
      position: addVector2(
        body.position,
        scaleVector2(halfStepVelocity, deltaSeconds),
      ),
      velocity: halfStepVelocity,
    };
  });
  const accelerationNext = accelerationsFor(
    bodiesAtNextPosition,
    hookForForces,
    config,
  );
  const bodiesAtNextState = bodiesAtNextPosition.map((body, index) => {
    const acceleration = accelerationNext[index];
    if (acceleration === undefined) {
      throw new Error("Integrator acceleration/body count mismatch");
    }
    const velocity = addVector2(
      body.velocity,
      scaleVector2(acceleration, deltaSeconds * 0.5),
    );
    if (!isFiniteVector2(body.position) || !isFiniteVector2(velocity)) {
      throw new Error("Orbit integrator produced a non-finite state");
    }
    return {
      ...body,
      velocity,
    };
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

