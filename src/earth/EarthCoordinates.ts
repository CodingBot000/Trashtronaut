import {
  Matrix,
  Tools,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import type { EarthGeoCoordinate } from "./EarthTypes";

const normalizeLongitude = (degrees: number): number => {
  const wrapped = ((degrees + 180) % 360 + 360) % 360 - 180;
  return Object.is(wrapped, -0) ? 0 : wrapped;
};

export const geoToLocalPosition = (
  latDegrees: number,
  lonDegrees: number,
  radius: number,
  altitude = 0,
  longitudeOffsetDegrees = 0,
  invertLongitude = false,
): Vector3 => {
  const latitude = Tools.ToRadians(Math.max(-90, Math.min(90, latDegrees)));
  const adjustedLongitude = invertLongitude
    ? -(lonDegrees + longitudeOffsetDegrees)
    : lonDegrees + longitudeOffsetDegrees;
  const longitude = Tools.ToRadians(adjustedLongitude);
  const distance = radius + altitude;
  const cosLatitude = Math.cos(latitude);

  return new Vector3(
    distance * cosLatitude * Math.sin(longitude),
    distance * Math.sin(latitude),
    distance * cosLatitude * Math.cos(longitude),
  );
};

export const geoToWorldPosition = (
  root: TransformNode,
  latDegrees: number,
  lonDegrees: number,
  radius: number,
  altitude = 0,
  longitudeOffsetDegrees = 0,
  invertLongitude = false,
): Vector3 => {
  const local = geoToLocalPosition(
    latDegrees,
    lonDegrees,
    radius,
    altitude,
    longitudeOffsetDegrees,
    invertLongitude,
  );
  return Vector3.TransformCoordinates(
    local,
    root.computeWorldMatrix(true),
  );
};

export const worldToGeoCoordinate = (
  root: TransformNode,
  worldPosition: Vector3,
  radius: number,
  longitudeOffsetDegrees = 0,
  invertLongitude = false,
): EarthGeoCoordinate => {
  const inverseWorld = Matrix.Invert(root.computeWorldMatrix(true));
  const local = Vector3.TransformCoordinates(worldPosition, inverseWorld);
  const distance = local.length();
  if (distance <= 1e-8) {
    return { lat: 0, lon: 0, altitude: -radius };
  }

  const lat = Tools.ToDegrees(Math.asin(local.y / distance));
  const adjustedLongitude = Tools.ToDegrees(Math.atan2(local.x, local.z));
  const lon = invertLongitude
    ? -adjustedLongitude - longitudeOffsetDegrees
    : adjustedLongitude - longitudeOffsetDegrees;
  return {
    lat,
    lon: normalizeLongitude(lon),
    altitude: distance - radius,
  };
};
