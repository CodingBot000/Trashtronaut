export type OrbitTargetRole = "food" | "anchor";

export type OrbitTargetDistanceBand = "in-range" | "near-out" | "far";

export interface OrbitTargetScreenPoint {
  readonly x: number;
  readonly y: number;
}

/**
 * Render-engine-independent facts used to decide which orbit targets deserve
 * labels, markers, and a forgiving pointer/touch hit area.
 *
 * Screen measurements are CSS pixels, not device pixels.
 */
export interface OrbitTargetReadabilityCandidate {
  readonly id: string;
  readonly role: OrbitTargetRole;
  readonly worldDistance: number;
  readonly screen: OrbitTargetScreenPoint;
  readonly apparentRadiusPx: number;
  readonly resourceYield: number;
  readonly active: boolean;
  readonly visible: boolean;
  readonly occluded: boolean;
  readonly focused?: boolean;
  readonly selected?: boolean;
  readonly grappled?: boolean;
}

export interface OrbitTargetReadabilityConfig {
  readonly hookRange: number;
  readonly nearOutMargin: number;
  readonly markerBudget: number;
  readonly labelBudget: number;
  /**
   * Minimum full hit-box diameter in CSS pixels. The default 48px diameter is
   * evaluated as a 24px center-to-pointer radius.
   */
  readonly minimumTouchDiameterPx: number;
  readonly focusRetainMultiplier: number;
  readonly labelOverlapWidthPx: number;
  readonly labelOverlapHeightPx: number;
}

export const DEFAULT_ORBIT_TARGET_READABILITY_CONFIG: OrbitTargetReadabilityConfig =
  Object.freeze({
    hookRange: 42,
    nearOutMargin: 12,
    markerBudget: 8,
    labelBudget: 1,
    minimumTouchDiameterPx: 48,
    focusRetainMultiplier: 1.2,
    labelOverlapWidthPx: 88,
    labelOverlapHeightPx: 54,
  });

export interface OrbitTargetReadabilityEntry
  extends OrbitTargetReadabilityCandidate {
  readonly distanceBand: OrbitTargetDistanceBand;
  readonly actionable: boolean;
}

export interface OrbitTargetIndicatorDiagnostics {
  readonly candidateCount: number;
  readonly eligibleCount: number;
  readonly indicatorCandidateCount: number;
  readonly excludedCount: number;
  readonly labelRejectedForOverlap: number;
  readonly labelRejectedForBudget: number;
  readonly markerRejectedForBudget: number;
}

export interface OrbitTargetIndicatorSelection {
  readonly labels: readonly OrbitTargetReadabilityEntry[];
  readonly markers: readonly OrbitTargetReadabilityEntry[];
  readonly diagnostics: OrbitTargetIndicatorDiagnostics;
}

export interface OrbitTouchTargetOptions
  extends Partial<OrbitTargetReadabilityConfig> {
  readonly focusedTargetId?: string | null;
}

export interface OrbitTouchTargetSelection {
  readonly id: string;
  readonly role: OrbitTargetRole;
  readonly distanceBand: OrbitTargetDistanceBand;
  readonly worldDistance: number;
  readonly hitRadiusPx: number;
  readonly screenDistancePx: number;
  readonly normalizedMiss: number;
  readonly actionable: boolean;
  readonly retainedFocus: boolean;
}

const ROLE_ORDER: readonly OrbitTargetRole[] = Object.freeze([
  "food",
  "anchor",
]);

const assertFiniteNumber = (
  value: number,
  name: string,
  minimum: number,
  inclusive = true,
): void => {
  if (
    !Number.isFinite(value) ||
    (inclusive ? value < minimum : value <= minimum)
  ) {
    const comparison = inclusive ? "at least" : "greater than";
    throw new Error(`${name} must be finite and ${comparison} ${minimum}`);
  }
};

const assertBudget = (value: number, name: string): void => {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${name} must be a non-negative integer`);
  }
};

export const resolveOrbitTargetReadabilityConfig = (
  overrides: Partial<OrbitTargetReadabilityConfig> = {},
): OrbitTargetReadabilityConfig => {
  const config: OrbitTargetReadabilityConfig = {
    hookRange:
      overrides.hookRange ??
      DEFAULT_ORBIT_TARGET_READABILITY_CONFIG.hookRange,
    nearOutMargin:
      overrides.nearOutMargin ??
      DEFAULT_ORBIT_TARGET_READABILITY_CONFIG.nearOutMargin,
    markerBudget:
      overrides.markerBudget ??
      DEFAULT_ORBIT_TARGET_READABILITY_CONFIG.markerBudget,
    labelBudget:
      overrides.labelBudget ??
      DEFAULT_ORBIT_TARGET_READABILITY_CONFIG.labelBudget,
    minimumTouchDiameterPx:
      overrides.minimumTouchDiameterPx ??
      DEFAULT_ORBIT_TARGET_READABILITY_CONFIG.minimumTouchDiameterPx,
    focusRetainMultiplier:
      overrides.focusRetainMultiplier ??
      DEFAULT_ORBIT_TARGET_READABILITY_CONFIG.focusRetainMultiplier,
    labelOverlapWidthPx:
      overrides.labelOverlapWidthPx ??
      DEFAULT_ORBIT_TARGET_READABILITY_CONFIG.labelOverlapWidthPx,
    labelOverlapHeightPx:
      overrides.labelOverlapHeightPx ??
      DEFAULT_ORBIT_TARGET_READABILITY_CONFIG.labelOverlapHeightPx,
  };

  assertFiniteNumber(config.hookRange, "hookRange", 0, false);
  assertFiniteNumber(config.nearOutMargin, "nearOutMargin", 0);
  assertBudget(config.markerBudget, "markerBudget");
  assertBudget(config.labelBudget, "labelBudget");
  assertFiniteNumber(
    config.minimumTouchDiameterPx,
    "minimumTouchDiameterPx",
    0,
    false,
  );
  assertFiniteNumber(
    config.focusRetainMultiplier,
    "focusRetainMultiplier",
    1,
  );
  assertFiniteNumber(config.labelOverlapWidthPx, "labelOverlapWidthPx", 0);
  assertFiniteNumber(config.labelOverlapHeightPx, "labelOverlapHeightPx", 0);

  return Object.freeze(config);
};

export const classifyOrbitTargetDistance = (
  worldDistance: number,
  hookRange = DEFAULT_ORBIT_TARGET_READABILITY_CONFIG.hookRange,
  nearOutMargin = DEFAULT_ORBIT_TARGET_READABILITY_CONFIG.nearOutMargin,
): OrbitTargetDistanceBand => {
  assertFiniteNumber(worldDistance, "worldDistance", 0);
  assertFiniteNumber(hookRange, "hookRange", 0, false);
  assertFiniteNumber(nearOutMargin, "nearOutMargin", 0);

  if (worldDistance <= hookRange) return "in-range";
  if (worldDistance <= hookRange + nearOutMargin) return "near-out";
  return "far";
};

const validateCandidate = (
  candidate: OrbitTargetReadabilityCandidate,
): void => {
  if (candidate.id.trim().length === 0) {
    throw new Error("target id must not be empty");
  }
  if (candidate.role !== "food" && candidate.role !== "anchor") {
    throw new Error(`target ${candidate.id} has an invalid role`);
  }
  assertFiniteNumber(
    candidate.worldDistance,
    `target ${candidate.id} worldDistance`,
    0,
  );
  assertFiniteNumber(
    candidate.screen.x,
    `target ${candidate.id} screen.x`,
    Number.NEGATIVE_INFINITY,
  );
  assertFiniteNumber(
    candidate.screen.y,
    `target ${candidate.id} screen.y`,
    Number.NEGATIVE_INFINITY,
  );
  assertFiniteNumber(
    candidate.apparentRadiusPx,
    `target ${candidate.id} apparentRadiusPx`,
    0,
  );
  assertFiniteNumber(
    candidate.resourceYield,
    `target ${candidate.id} resourceYield`,
    0,
  );
};

const compareIds = (left: string, right: string): number =>
  left < right ? -1 : left > right ? 1 : 0;

const protectionRank = (
  candidate: OrbitTargetReadabilityCandidate,
): number =>
  candidate.grappled
    ? 3
    : candidate.selected
      ? 2
      : candidate.focused
        ? 1
        : 0;

const distanceBandRank = (band: OrbitTargetDistanceBand): number =>
  band === "in-range" ? 2 : band === "near-out" ? 1 : 0;

const roleRank = (role: OrbitTargetRole): number =>
  role === "food" ? 1 : 0;

const isIndicatorProtected = (
  candidate: OrbitTargetReadabilityCandidate,
): boolean =>
  candidate.grappled === true ||
  candidate.selected === true ||
  candidate.focused === true;

const compareReadabilityEntries = (
  left: OrbitTargetReadabilityEntry,
  right: OrbitTargetReadabilityEntry,
): number =>
  protectionRank(right) - protectionRank(left) ||
  distanceBandRank(right.distanceBand) -
    distanceBandRank(left.distanceBand) ||
  roleRank(right.role) - roleRank(left.role) ||
  right.resourceYield - left.resourceYield ||
  left.worldDistance - right.worldDistance ||
  compareIds(left.id, right.id);

const analyzeCandidates = (
  candidates: readonly OrbitTargetReadabilityCandidate[],
  config: OrbitTargetReadabilityConfig,
): readonly OrbitTargetReadabilityEntry[] => {
  const ids = new Set<string>();
  const entries: OrbitTargetReadabilityEntry[] = [];

  for (const candidate of candidates) {
    validateCandidate(candidate);
    if (ids.has(candidate.id)) {
      throw new Error(`duplicate target id: ${candidate.id}`);
    }
    ids.add(candidate.id);

    if (!candidate.active || !candidate.visible || candidate.occluded) {
      continue;
    }

    const distanceBand = classifyOrbitTargetDistance(
      candidate.worldDistance,
      config.hookRange,
      config.nearOutMargin,
    );
    entries.push(
      Object.freeze({
        ...candidate,
        screen: Object.freeze({ ...candidate.screen }),
        distanceBand,
        actionable: distanceBand === "in-range",
      }),
    );
  }

  entries.sort(compareReadabilityEntries);
  return Object.freeze(entries);
};

/**
 * Filters non-renderable targets and returns a stable priority order.
 * Ordering never depends on the source array order.
 */
export const rankOrbitTargetReadabilityCandidates = (
  candidates: readonly OrbitTargetReadabilityCandidate[],
  overrides: Partial<OrbitTargetReadabilityConfig> = {},
): readonly OrbitTargetReadabilityEntry[] =>
  analyzeCandidates(
    candidates,
    resolveOrbitTargetReadabilityConfig(overrides),
  );

const buildRoleBalancedOrder = (
  ranked: readonly OrbitTargetReadabilityEntry[],
  budget: number,
): readonly OrbitTargetReadabilityEntry[] => {
  if (budget === 0) return Object.freeze([]);

  const protectedEntries = ranked.filter(isIndicatorProtected);
  const ordered: OrbitTargetReadabilityEntry[] = [...protectedEntries];
  const includedIds = new Set(ordered.map(({ id }) => id));
  const representedInRangeRoles = new Set(
    ordered
      .filter(({ distanceBand }) => distanceBand === "in-range")
      .map(({ role }) => role),
  );
  const roleReservations = ROLE_ORDER.flatMap((role) => {
    if (representedInRangeRoles.has(role)) return [];
    const representative = ranked.find(
      (entry) =>
        entry.distanceBand === "in-range" &&
        entry.role === role &&
        !includedIds.has(entry.id),
    );
    return representative ? [representative] : [];
  });

  if (budget - ordered.length >= roleReservations.length) {
    for (const entry of roleReservations) {
      ordered.push(entry);
      includedIds.add(entry.id);
    }
  }

  for (const entry of ranked) {
    if (includedIds.has(entry.id)) continue;
    ordered.push(entry);
    includedIds.add(entry.id);
  }

  return Object.freeze(ordered);
};

const labelsOverlap = (
  left: OrbitTargetReadabilityEntry,
  right: OrbitTargetReadabilityEntry,
  config: OrbitTargetReadabilityConfig,
): boolean =>
  Math.abs(left.screen.x - right.screen.x) <
    config.labelOverlapWidthPx &&
  Math.abs(left.screen.y - right.screen.y) <
    config.labelOverlapHeightPx;

/**
 * Applies separate hard budgets to labels and markers. Labels additionally use
 * greedy overlap suppression, while a protected target may overlap another
 * protected/accepted label but still cannot exceed the label budget.
 */
export const selectOrbitTargetIndicators = (
  candidates: readonly OrbitTargetReadabilityCandidate[],
  overrides: Partial<OrbitTargetReadabilityConfig> = {},
): OrbitTargetIndicatorSelection => {
  const config = resolveOrbitTargetReadabilityConfig(overrides);
  const ranked = analyzeCandidates(candidates, config);
  const indicatorCandidates = ranked.filter(
    (entry) =>
      entry.distanceBand !== "far" || isIndicatorProtected(entry),
  );

  const markerOrder = buildRoleBalancedOrder(
    indicatorCandidates,
    config.markerBudget,
  );
  const markers = markerOrder.slice(0, config.markerBudget);
  const labelOrder = buildRoleBalancedOrder(
    indicatorCandidates,
    config.labelBudget,
  );
  const labels: OrbitTargetReadabilityEntry[] = [];
  let labelRejectedForOverlap = 0;
  let labelRejectedForBudget = 0;

  for (const entry of labelOrder) {
    if (labels.length >= config.labelBudget) {
      labelRejectedForBudget += 1;
      continue;
    }
    if (
      !isIndicatorProtected(entry) &&
      labels.some((accepted) => labelsOverlap(accepted, entry, config))
    ) {
      labelRejectedForOverlap += 1;
      continue;
    }
    labels.push(entry);
  }

  const diagnostics = Object.freeze({
    candidateCount: candidates.length,
    eligibleCount: ranked.length,
    indicatorCandidateCount: indicatorCandidates.length,
    excludedCount: candidates.length - ranked.length,
    labelRejectedForOverlap,
    labelRejectedForBudget,
    markerRejectedForBudget: Math.max(
      0,
      indicatorCandidates.length - markers.length,
    ),
  });

  return Object.freeze({
    labels: Object.freeze(labels),
    markers: Object.freeze(markers),
    diagnostics,
  });
};

const screenDistance = (
  candidate: OrbitTargetReadabilityEntry,
  pointer: OrbitTargetScreenPoint,
): number =>
  Math.hypot(
    candidate.screen.x - pointer.x,
    candidate.screen.y - pointer.y,
  );

const touchHitRadius = (
  candidate: OrbitTargetReadabilityEntry,
  config: OrbitTargetReadabilityConfig,
): number =>
  Math.max(
    config.minimumTouchDiameterPx / 2,
    candidate.apparentRadiusPx,
  );

const toTouchSelection = (
  candidate: OrbitTargetReadabilityEntry,
  pointer: OrbitTargetScreenPoint,
  config: OrbitTargetReadabilityConfig,
  retainedFocus: boolean,
): OrbitTouchTargetSelection => {
  const hitRadiusPx = touchHitRadius(candidate, config);
  const screenDistancePx = screenDistance(candidate, pointer);
  return Object.freeze({
    id: candidate.id,
    role: candidate.role,
    distanceBand: candidate.distanceBand,
    worldDistance: candidate.worldDistance,
    hitRadiusPx,
    screenDistancePx,
    normalizedMiss: screenDistancePx / hitRadiusPx,
    actionable: candidate.actionable,
    retainedFocus,
  });
};

/**
 * Selects a pointer/touch target in CSS pixels.
 *
 * A previous focus receives a wider retention radius to avoid flicker. New far
 * targets are ignored, but an already-focused target may be retained after it
 * drifts into the far band so the UI can explain that it is no longer
 * actionable.
 */
export const selectOrbitTouchTarget = (
  candidates: readonly OrbitTargetReadabilityCandidate[],
  pointer: OrbitTargetScreenPoint,
  options: OrbitTouchTargetOptions = {},
): OrbitTouchTargetSelection | null => {
  assertFiniteNumber(pointer.x, "pointer.x", Number.NEGATIVE_INFINITY);
  assertFiniteNumber(pointer.y, "pointer.y", Number.NEGATIVE_INFINITY);
  const config = resolveOrbitTargetReadabilityConfig(options);
  const ranked = analyzeCandidates(candidates, config);
  const focusedEntry =
    (options.focusedTargetId
      ? ranked.find(({ id }) => id === options.focusedTargetId)
      : undefined) ??
    ranked.find(({ focused }) => focused === true);

  if (focusedEntry) {
    const retained = toTouchSelection(
      focusedEntry,
      pointer,
      config,
      true,
    );
    if (
      retained.screenDistancePx <=
      retained.hitRadiusPx * config.focusRetainMultiplier
    ) {
      return retained;
    }
  }

  const hits = ranked
    .filter(({ distanceBand }) => distanceBand !== "far")
    .map((entry) => toTouchSelection(entry, pointer, config, false))
    .filter(
      ({ screenDistancePx, hitRadiusPx }) =>
        screenDistancePx <= hitRadiusPx,
    );
  hits.sort(
    (left, right) =>
      left.normalizedMiss - right.normalizedMiss ||
      distanceBandRank(right.distanceBand) -
        distanceBandRank(left.distanceBand) ||
      left.worldDistance - right.worldDistance ||
      compareIds(left.id, right.id),
  );

  return hits[0] ?? null;
};
