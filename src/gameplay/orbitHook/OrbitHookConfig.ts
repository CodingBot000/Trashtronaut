const TAU = Math.PI * 2;

export interface OrbitHookPhysicsConfig {
  /** Visual/gameplay radius of Earth in world units. */
  readonly earthRadius: number;
  /** Radius whose circular orbit has orbitPeriodSeconds as its period. */
  readonly orbitRadius: number;
  /** Desired period at orbitRadius, in seconds. */
  readonly orbitPeriodSeconds: number;
  /** Standard gravitational parameter (G * central mass), in world units³/s². */
  readonly gravityMu: number;
  /** Largest fixed substep used by the integrator. */
  readonly maxStepSeconds: number;
  /** Radius below which gravity is softened to avoid a singularity. */
  readonly gravitySofteningRadius: number;
  /** Default look-ahead duration used by trajectory prediction. */
  readonly predictionSeconds: number;
  /** Default spacing between returned trajectory samples. */
  readonly predictionSampleSeconds: number;
}

export interface OrbitHookPhysicsConfigInput {
  readonly earthRadius?: number;
  readonly orbitRadius?: number;
  readonly orbitPeriodSeconds?: number;
  readonly gravityMu?: number;
  readonly maxStepSeconds?: number;
  readonly gravitySofteningRadius?: number;
  readonly predictionSeconds?: number;
  readonly predictionSampleSeconds?: number;
}

const requirePositiveFinite = (value: number, label: string): number => {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be a positive finite number`);
  }
  return value;
};

export const deriveGravityMu = (
  orbitRadius: number,
  orbitPeriodSeconds: number,
): number => {
  requirePositiveFinite(orbitRadius, "orbitRadius");
  requirePositiveFinite(orbitPeriodSeconds, "orbitPeriodSeconds");
  return (TAU * TAU * orbitRadius ** 3) / orbitPeriodSeconds ** 2;
};

export const createOrbitHookPhysicsConfig = (
  input: OrbitHookPhysicsConfigInput = {},
): OrbitHookPhysicsConfig => {
  const earthRadius = requirePositiveFinite(
    input.earthRadius ?? 100,
    "earthRadius",
  );
  const orbitRadius = requirePositiveFinite(
    input.orbitRadius ?? 230,
    "orbitRadius",
  );
  const orbitPeriodSeconds = requirePositiveFinite(
    input.orbitPeriodSeconds ?? 20,
    "orbitPeriodSeconds",
  );

  if (orbitRadius <= earthRadius) {
    throw new Error("orbitRadius must be greater than earthRadius");
  }

  const gravityMu = requirePositiveFinite(
    input.gravityMu ?? deriveGravityMu(orbitRadius, orbitPeriodSeconds),
    "gravityMu",
  );
  const maxStepSeconds = requirePositiveFinite(
    input.maxStepSeconds ?? 1 / 120,
    "maxStepSeconds",
  );
  const gravitySofteningRadius = requirePositiveFinite(
    input.gravitySofteningRadius ?? earthRadius * 0.1,
    "gravitySofteningRadius",
  );
  const predictionSeconds = requirePositiveFinite(
    input.predictionSeconds ?? 3,
    "predictionSeconds",
  );
  const predictionSampleSeconds = requirePositiveFinite(
    input.predictionSampleSeconds ?? 0.1,
    "predictionSampleSeconds",
  );

  if (gravitySofteningRadius > earthRadius) {
    throw new Error("gravitySofteningRadius cannot exceed earthRadius");
  }
  if (predictionSampleSeconds > predictionSeconds) {
    throw new Error(
      "predictionSampleSeconds cannot exceed predictionSeconds",
    );
  }

  return Object.freeze({
    earthRadius,
    orbitRadius,
    orbitPeriodSeconds,
    gravityMu,
    maxStepSeconds,
    gravitySofteningRadius,
    predictionSeconds,
    predictionSampleSeconds,
  });
};

export const DEFAULT_ORBIT_HOOK_CONFIG = createOrbitHookPhysicsConfig();

