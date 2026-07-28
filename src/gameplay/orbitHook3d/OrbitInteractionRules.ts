import {
  addVector3,
  dotVector3,
  isFiniteVector3,
  magnitudeVector3,
  scaleVector3,
  subtractVector3,
  type Vector3,
} from "./Vector3";
import type {
  HookConstraint,
  OrbitBody3D,
  OrbitSimulationState,
} from "./OrbitHookPhysics";

const COLLISION_EPSILON = 1e-9;

export interface BodyContactResult {
  readonly bodyAId: string;
  readonly bodyBId: string;
  readonly distance: number;
  readonly combinedRadius: number;
  /**
   * Distance between the two collision surfaces. Negative values mean the
   * collision spheres overlap.
   */
  readonly surfaceGap: number;
  readonly penetrationDepth: number;
  readonly contactTolerance: number;
  readonly isContact: boolean;
}

export type OrbitContactCollectionMode =
  | "pass-through"
  | "grapple-only";

export interface CollisionApproachResult extends BodyContactResult {
  /** Velocity of B relative to A. */
  readonly relativeVelocity: Vector3;
  /** Positive while the bodies move apart and negative while they approach. */
  readonly radialSeparationSpeed: number;
  /** Non-negative closing speed along the current line between the bodies. */
  readonly approachSpeed: number;
  /**
   * Constant-relative-velocity time until the collision spheres touch.
   * Already touching returns 0; a missed or receding trajectory returns null.
   */
  readonly timeToContactSeconds: number | null;
}

export type DurabilityStatus = "intact" | "critical" | "destroyed";

export interface DurabilityState {
  readonly current: number;
  readonly maximum: number;
  readonly criticalThreshold: number;
  readonly status: DurabilityStatus;
}

export interface DurabilityDamageTransition {
  readonly previous: DurabilityState;
  readonly next: DurabilityState;
  readonly requestedDamage: number;
  readonly appliedDamage: number;
  readonly enteredCritical: boolean;
  readonly becameDestroyed: boolean;
}

export interface CreateDurabilityOptions {
  readonly current?: number;
  /**
   * Absolute durability at or below which the state becomes critical.
   * Defaults to 30% of maximum durability.
   */
  readonly criticalThreshold?: number;
}

export type CollectionVelocityMode =
  | "conserve-linear-momentum"
  | "preserve-collector-velocity"
  | "damped-relative-impact";

export interface CollectOrbitBodyOptions {
  /**
   * Physical merges conserve total linear momentum. Arcade consumption can
   * instead preserve the collector's exact pre-consumption velocity, or damp
   * its incoming velocity relative to the collected item's orbital motion so
   * the intake reads as an impact without breaking the next movement beat.
   */
  readonly velocityMode?: CollectionVelocityMode;
  /**
   * Portion of the collector's pre-impact velocity relative to the item that
   * survives a damped impact. Zero matches the item's velocity; one preserves
   * the collector's incoming velocity.
   */
  readonly impactRelativeVelocityRetention?: number;
}

const requireBodyId = (id: string, label: string): string => {
  if (id.trim().length === 0) {
    throw new Error(`${label} cannot be empty`);
  }
  return id;
};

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

const requireUnitInterval = (value: number, label: string): number => {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`${label} must be a finite number between 0 and 1`);
  }
  return value;
};

const requireValidBody = (body: OrbitBody3D, label: string): void => {
  requireBodyId(body.id, `${label} id`);
  requirePositiveFinite(body.mass, `${label} mass`);
  if (!isFiniteVector3(body.position) || !isFiniteVector3(body.velocity)) {
    throw new Error(`${label} position and velocity must be finite`);
  }
};

const bodyById = (
  state: OrbitSimulationState,
  id: string,
  label: string,
): OrbitBody3D => {
  requireBodyId(id, label);
  const body = state.bodies.find((candidate) => candidate.id === id);
  if (body === undefined) {
    throw new Error(`Orbit body "${id}" does not exist`);
  }
  requireValidBody(body, `Orbit body "${id}"`);
  return body;
};

const validateCollisionInputs = (
  bodyA: OrbitBody3D,
  radiusA: number,
  bodyB: OrbitBody3D,
  radiusB: number,
  contactTolerance: number,
): void => {
  requireValidBody(bodyA, "bodyA");
  requireValidBody(bodyB, "bodyB");
  if (bodyA.id === bodyB.id) {
    throw new Error("Collision checks require two different bodies");
  }
  requireNonNegativeFinite(radiusA, "bodyA collision radius");
  requireNonNegativeFinite(radiusB, "bodyB collision radius");
  requireNonNegativeFinite(contactTolerance, "contact tolerance");
};

const createContactResult = (
  bodyA: OrbitBody3D,
  radiusA: number,
  bodyB: OrbitBody3D,
  radiusB: number,
  contactTolerance: number,
): BodyContactResult => {
  const distance = magnitudeVector3(
    subtractVector3(bodyB.position, bodyA.position),
  );
  const combinedRadius = radiusA + radiusB;
  const surfaceGap = distance - combinedRadius;

  return {
    bodyAId: bodyA.id,
    bodyBId: bodyB.id,
    distance,
    combinedRadius,
    surfaceGap,
    penetrationDepth: Math.max(0, -surfaceGap),
    contactTolerance,
    isContact: surfaceGap <= contactTolerance,
  };
};

/**
 * Tests two spherical collision volumes without reading or mutating Babylon
 * meshes. `contactTolerance` can be used as a small gameplay-friendly skin.
 */
export const detectBodyContact = (
  bodyA: OrbitBody3D,
  radiusA: number,
  bodyB: OrbitBody3D,
  radiusB: number,
  contactTolerance = 0,
): BodyContactResult => {
  validateCollisionInputs(
    bodyA,
    radiusA,
    bodyB,
    radiusB,
    contactTolerance,
  );
  return createContactResult(
    bodyA,
    radiusA,
    bodyB,
    radiusB,
    contactTolerance,
  );
};

/**
 * Keeps collision geometry separate from collection policy. Ordinary food can
 * be swept up by passing through its intake volume, while progression-critical
 * pickups may still require a fully reeled grapple.
 */
export const shouldCollectOrbitContact = (
  contact: Pick<BodyContactResult, "isContact">,
  mode: OrbitContactCollectionMode,
  grappleIntakeArmed: boolean,
): boolean =>
  contact.isContact &&
  (mode === "pass-through" || grappleIntakeArmed);

/**
 * Computes current closing speed and the exact sphere-contact ETA for straight,
 * constant relative motion. Gravity and hook acceleration are intentionally
 * excluded so the result is a short-horizon gameplay hint, not an orbit solver.
 */
export const computeCollisionApproach = (
  bodyA: OrbitBody3D,
  radiusA: number,
  bodyB: OrbitBody3D,
  radiusB: number,
  contactTolerance = 0,
): CollisionApproachResult => {
  validateCollisionInputs(
    bodyA,
    radiusA,
    bodyB,
    radiusB,
    contactTolerance,
  );
  const contact = createContactResult(
    bodyA,
    radiusA,
    bodyB,
    radiusB,
    contactTolerance,
  );
  const relativePosition = subtractVector3(bodyB.position, bodyA.position);
  const relativeVelocity = subtractVector3(bodyB.velocity, bodyA.velocity);
  const radialSeparationSpeed =
    contact.distance <= COLLISION_EPSILON
      ? 0
      : dotVector3(relativeVelocity, relativePosition) / contact.distance;
  const approachSpeed = Math.max(0, -radialSeparationSpeed);

  let timeToContactSeconds: number | null = null;
  if (contact.isContact) {
    timeToContactSeconds = 0;
  } else {
    const contactDistance =
      contact.combinedRadius + contact.contactTolerance;
    const quadraticA = dotVector3(relativeVelocity, relativeVelocity);
    const quadraticB = 2 * dotVector3(relativePosition, relativeVelocity);
    const quadraticC =
      dotVector3(relativePosition, relativePosition) -
      contactDistance * contactDistance;
    const discriminant =
      quadraticB * quadraticB - 4 * quadraticA * quadraticC;

    if (quadraticA > COLLISION_EPSILON && discriminant >= 0) {
      const firstContactTime =
        (-quadraticB - Math.sqrt(discriminant)) / (2 * quadraticA);
      if (firstContactTime >= 0 && Number.isFinite(firstContactTime)) {
        timeToContactSeconds = firstContactTime;
      }
    }
  }

  return {
    ...contact,
    relativeVelocity,
    radialSeparationSpeed,
    approachSpeed,
    timeToContactSeconds,
  };
};

const hookReferencesBody = (
  hook: HookConstraint | null,
  bodyId: string,
): boolean =>
  hook !== null && (hook.bodyAId === bodyId || hook.bodyBId === bodyId);

/**
 * Adds an arcade grapple-drive velocity change to one body, aimed directly
 * at a target. The acceleration is capped by their relative closing speed,
 * which keeps long pulls forceful without allowing runaway contact speeds.
 */
export const accelerateOrbitBodyTowardTarget = (
  state: OrbitSimulationState,
  movingBodyId: string,
  targetBodyId: string,
  deltaSeconds: number,
  accelerationMagnitude: number,
  maximumClosingSpeed: number,
): OrbitSimulationState => {
  if (movingBodyId === targetBodyId) {
    throw new Error("A body cannot accelerate toward itself");
  }
  requireNonNegativeFinite(deltaSeconds, "grapple drive deltaSeconds");
  requireNonNegativeFinite(
    accelerationMagnitude,
    "grapple drive accelerationMagnitude",
  );
  requireNonNegativeFinite(
    maximumClosingSpeed,
    "grapple drive maximumClosingSpeed",
  );
  const movingBody = bodyById(state, movingBodyId, "movingBodyId");
  const targetBody = bodyById(state, targetBodyId, "targetBodyId");
  const offset = subtractVector3(
    targetBody.position,
    movingBody.position,
  );
  const distance = magnitudeVector3(offset);
  if (
    deltaSeconds === 0 ||
    accelerationMagnitude === 0 ||
    maximumClosingSpeed === 0 ||
    distance <= COLLISION_EPSILON
  ) {
    return state;
  }

  const direction = scaleVector3(offset, 1 / distance);
  const closingSpeed = dotVector3(
    subtractVector3(movingBody.velocity, targetBody.velocity),
    direction,
  );
  const deltaSpeed = Math.min(
    accelerationMagnitude * deltaSeconds,
    Math.max(0, maximumClosingSpeed - closingSpeed),
  );
  if (deltaSpeed <= 0) return state;

  return {
    ...state,
    bodies: state.bodies.map((body) =>
      body.id === movingBodyId
        ? {
            ...body,
            velocity: addVector3(
              body.velocity,
              scaleVector3(direction, deltaSpeed),
            ),
          }
        : body,
    ),
  };
};

/**
 * Absorbs one orbit body into another.
 *
 * By default the collector keeps its position, gains the item's mass, and
 * receives `(m1*v1 + m2*v2) / (m1+m2)`. Arcade consumption can preserve the
 * collector's velocity exactly. The item is removed in both modes. A hook
 * that referenced the removed item is released so the returned simulation
 * never contains a dangling constraint.
 */
export const collectOrbitBody = (
  state: OrbitSimulationState,
  collectorBodyId: string,
  itemBodyId: string,
  options: CollectOrbitBodyOptions = {},
): OrbitSimulationState => {
  if (collectorBodyId === itemBodyId) {
    throw new Error("A body cannot collect itself");
  }
  const collector = bodyById(state, collectorBodyId, "collectorBodyId");
  const item = bodyById(state, itemBodyId, "itemBodyId");
  const combinedMass = collector.mass + item.mass;
  if (!Number.isFinite(combinedMass)) {
    throw new Error("Collected body mass exceeds the finite number range");
  }

  const velocityMode =
    options.velocityMode ?? "conserve-linear-momentum";
  const momentumVelocity = scaleVector3(
    addVector3(
      scaleVector3(collector.velocity, collector.mass),
      scaleVector3(item.velocity, item.mass),
    ),
    1 / combinedMass,
  );
  const combinedVelocity =
    velocityMode === "preserve-collector-velocity"
      ? { ...collector.velocity }
      : velocityMode === "damped-relative-impact"
        ? addVector3(
            item.velocity,
            scaleVector3(
              subtractVector3(collector.velocity, item.velocity),
              requireUnitInterval(
                options.impactRelativeVelocityRetention ?? 0.75,
                "impactRelativeVelocityRetention",
              ),
            ),
          )
        : momentumVelocity;
  if (!isFiniteVector3(combinedVelocity)) {
    throw new Error("Collection produced a non-finite velocity");
  }

  const bodies = state.bodies
    .filter((body) => body.id !== itemBodyId)
    .map((body) =>
      body.id === collectorBodyId
        ? {
            ...body,
            mass: combinedMass,
            position: { ...collector.position },
            velocity: combinedVelocity,
          }
        : body,
    );

  return {
    ...state,
    bodies,
    hook: hookReferencesBody(state.hook, itemBodyId) ? null : state.hook,
  };
};

const durabilityStatusFor = (
  current: number,
  criticalThreshold: number,
): DurabilityStatus => {
  if (current <= 0) {
    return "destroyed";
  }
  return current <= criticalThreshold ? "critical" : "intact";
};

export const createDurabilityState = (
  maximum: number,
  options: CreateDurabilityOptions = {},
): DurabilityState => {
  requirePositiveFinite(maximum, "maximum durability");
  const current = requireNonNegativeFinite(
    options.current ?? maximum,
    "current durability",
  );
  const criticalThreshold = requireNonNegativeFinite(
    options.criticalThreshold ?? maximum * 0.3,
    "critical durability threshold",
  );
  if (current > maximum) {
    throw new Error("current durability cannot exceed maximum durability");
  }
  if (criticalThreshold > maximum) {
    throw new Error(
      "critical durability threshold cannot exceed maximum durability",
    );
  }

  return {
    current,
    maximum,
    criticalThreshold,
    status: durabilityStatusFor(current, criticalThreshold),
  };
};

const validateDurabilityState = (state: DurabilityState): void => {
  requirePositiveFinite(state.maximum, "maximum durability");
  requireNonNegativeFinite(state.current, "current durability");
  requireNonNegativeFinite(
    state.criticalThreshold,
    "critical durability threshold",
  );
  if (
    state.current > state.maximum ||
    state.criticalThreshold > state.maximum
  ) {
    throw new Error("Durability state is outside its configured bounds");
  }
  const expectedStatus = durabilityStatusFor(
    state.current,
    state.criticalThreshold,
  );
  if (state.status !== expectedStatus) {
    throw new Error(
      `Durability status must be "${expectedStatus}" for the current value`,
    );
  }
};

/**
 * Applies clamped, non-negative damage and reports important one-shot state
 * transitions for HUD/audio/game-over consumers.
 */
export const applyDurabilityDamage = (
  state: DurabilityState,
  requestedDamage: number,
): DurabilityDamageTransition => {
  validateDurabilityState(state);
  requireNonNegativeFinite(requestedDamage, "damage");

  const appliedDamage = Math.min(state.current, requestedDamage);
  const nextCurrent = state.current - appliedDamage;
  const next: DurabilityState =
    appliedDamage === 0
      ? state
      : {
          ...state,
          current: nextCurrent,
          status: durabilityStatusFor(
            nextCurrent,
            state.criticalThreshold,
          ),
        };

  return {
    previous: state,
    next,
    requestedDamage,
    appliedDamage,
    enteredCritical:
      state.status === "intact" && next.status === "critical",
    becameDestroyed:
      state.status !== "destroyed" && next.status === "destroyed",
  };
};
