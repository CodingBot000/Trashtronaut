export interface OrbitSessionClockInput {
  readonly elapsedSeconds: number;
  readonly durationSeconds: number;
  readonly timeLimitEnabled: boolean;
}

const requireNonNegativeFinite = (
  value: number,
  label: string,
): number => {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be a non-negative finite number`);
  }
  return value;
};

export const remainingOrbitSessionSeconds = ({
  elapsedSeconds,
  durationSeconds,
  timeLimitEnabled,
}: OrbitSessionClockInput): number | null => {
  const elapsed = requireNonNegativeFinite(
    elapsedSeconds,
    "elapsedSeconds",
  );
  const duration = requireNonNegativeFinite(
    durationSeconds,
    "durationSeconds",
  );
  return timeLimitEnabled ? Math.max(0, duration - elapsed) : null;
};

export const orbitSessionStepSeconds = (
  deltaSeconds: number,
  input: OrbitSessionClockInput,
): number => {
  const delta = requireNonNegativeFinite(deltaSeconds, "deltaSeconds");
  const remaining = remainingOrbitSessionSeconds(input);
  return remaining === null ? delta : Math.min(delta, remaining);
};

export const isOrbitSessionTimeExpired = (
  input: OrbitSessionClockInput,
): boolean => {
  const remaining = remainingOrbitSessionSeconds(input);
  return remaining !== null && remaining <= 1e-6;
};
