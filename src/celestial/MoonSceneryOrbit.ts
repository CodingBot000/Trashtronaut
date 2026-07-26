const TAU = Math.PI * 2;
const DEGREES_TO_RADIANS = Math.PI / 180;

export interface MoonSceneryVector3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface MoonSceneryState {
  readonly position: MoonSceneryVector3;
  readonly orbitAngleRadians: number;
  readonly rotationAngleRadians: number;
}

/**
 * The Moon is deliberately staged at a compressed gameplay scale. It is a
 * visual landmark only, so these values never enter the player simulation.
 */
export const MOON_SCENERY_TUNING = Object.freeze({
  visualRadius: 22,
  orbitRadius: 440,
  orbitPeriodSeconds: 480,
  rotationPeriodSeconds: 480,
  inclinationRadians: 6 * DEGREES_TO_RADIANS,
  initialPhaseRadians: 90 * DEGREES_TO_RADIANS,
  initialRotationRadians: 18 * DEGREES_TO_RADIANS,
});

export const MOON_SCENERY_ORBIT_NORMAL: MoonSceneryVector3 =
  Object.freeze({
    x: 0,
    y: Math.cos(MOON_SCENERY_TUNING.inclinationRadians),
    z: Math.sin(MOON_SCENERY_TUNING.inclinationRadians),
  });

const wrapRadians = (value: number): number => {
  const wrapped = value % TAU;
  return wrapped < 0 ? wrapped + TAU : wrapped;
};

/**
 * Produces the deterministic visual-only orbit used by the 3D scene.
 * The radius is invariant and no gravity or collision state is created.
 */
export const computeMoonSceneryState = (
  elapsedSeconds: number,
): MoonSceneryState => {
  if (!Number.isFinite(elapsedSeconds)) {
    throw new Error("Moon scenery elapsedSeconds must be finite");
  }

  const orbitAngleRadians = wrapRadians(
    MOON_SCENERY_TUNING.initialPhaseRadians +
      (elapsedSeconds / MOON_SCENERY_TUNING.orbitPeriodSeconds) * TAU,
  );
  const rotationAngleRadians = wrapRadians(
    MOON_SCENERY_TUNING.initialRotationRadians +
      (elapsedSeconds / MOON_SCENERY_TUNING.rotationPeriodSeconds) * TAU,
  );
  const alongInclinedTangent =
    MOON_SCENERY_TUNING.orbitRadius * Math.sin(orbitAngleRadians);

  return {
    position: {
      x:
        MOON_SCENERY_TUNING.orbitRadius *
        Math.cos(orbitAngleRadians),
      y:
        alongInclinedTangent *
        Math.sin(MOON_SCENERY_TUNING.inclinationRadians),
      z:
        -alongInclinedTangent *
        Math.cos(MOON_SCENERY_TUNING.inclinationRadians),
    },
    orbitAngleRadians,
    rotationAngleRadians,
  };
};
