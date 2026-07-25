import type { Vec3d } from "../../core/math/Vec3d";

export interface AttachedMass {
  readonly massKg: number;
  readonly localPosition: Vec3d;
}

export interface AggregateMass {
  readonly totalMassKg: number;
  readonly centerOfMass: Vec3d;
  readonly scalarInertia: number;
}

export const calculateAggregateMass = (
  bodyMassKg: number,
  items: readonly AttachedMass[],
): AggregateMass => {
  const totalMassKg = items.reduce(
    (sum, item) => sum + item.massKg,
    bodyMassKg,
  );
  const weighted = items.reduce(
    (sum, item) => ({
      x: sum.x + item.localPosition.x * item.massKg,
      y: sum.y + item.localPosition.y * item.massKg,
      z: sum.z + item.localPosition.z * item.massKg,
    }),
    { x: 0, y: 0, z: 0 },
  );
  const centerOfMass = {
    x: weighted.x / totalMassKg,
    y: weighted.y / totalMassKg,
    z: weighted.z / totalMassKg,
  };
  const bodyInertia = bodyMassKg * 0.28;
  const scalarInertia =
    bodyInertia +
    items.reduce((sum, item) => {
      const dx = item.localPosition.x - centerOfMass.x;
      const dy = item.localPosition.y - centerOfMass.y;
      const dz = item.localPosition.z - centerOfMass.z;
      return sum + item.massKg * (dx * dx + dy * dy + dz * dz);
    }, 0);

  return { totalMassKg, centerOfMass, scalarInertia };
};
