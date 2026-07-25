import type { CollectibleDefinition } from "../../data/objects";

export interface AttachmentEligibility {
  readonly eligible: boolean;
  readonly reason:
    | "ok"
    | "hazard"
    | "too-fast"
    | "too-large"
    | "cluster-full";
}

const SIZE_TIER: Record<CollectibleDefinition["category"], number> = {
  micro: 0,
  small: 1,
  medium: 2,
  large: 3,
  hazard: 99,
};

export const checkAttachmentEligibility = (
  definition: CollectibleDefinition,
  relativeSpeedMps: number,
  growthTier: number,
  attachedCount: number,
  maximumAttached: number,
): AttachmentEligibility => {
  if (definition.category === "hazard") {
    return { eligible: false, reason: "hazard" };
  }
  if (attachedCount >= maximumAttached) {
    return { eligible: false, reason: "cluster-full" };
  }
  if (SIZE_TIER[definition.category] > growthTier + 1) {
    return { eligible: false, reason: "too-large" };
  }
  if (relativeSpeedMps > definition.maxAttachRelativeSpeed) {
    return { eligible: false, reason: "too-fast" };
  }
  return { eligible: true, reason: "ok" };
};

export const growthTierForScore = (massScore: number): number => {
  if (massScore >= 140) return 4;
  if (massScore >= 80) return 3;
  if (massScore >= 35) return 2;
  if (massScore >= 10) return 1;
  return 0;
};

export interface CapsuleAttachmentBoundary {
  readonly pointX: number;
  readonly pointY: number;
  readonly pointZ: number;
  readonly itemRadiusM: number;
  readonly capsuleRadiusM: number;
  readonly capsuleHalfSegmentM: number;
}

export const capsuleSurfaceGapM = (
  boundary: CapsuleAttachmentBoundary,
): number => {
  const closestY = Math.max(
    -boundary.capsuleHalfSegmentM,
    Math.min(boundary.capsuleHalfSegmentM, boundary.pointY),
  );
  const axisDistance = Math.hypot(
    boundary.pointX,
    boundary.pointY - closestY,
    boundary.pointZ,
  );
  return axisDistance - boundary.capsuleRadiusM - boundary.itemRadiusM;
};

export const isWithinAttachmentBoundary = (
  boundary: CapsuleAttachmentBoundary,
  contactMarginM: number,
): boolean => capsuleSurfaceGapM(boundary) <= contactMarginM;
