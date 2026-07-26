import type { EarthCityCoordinate } from "./EarthTypes";

type FetchLike = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

const isCity = (value: unknown): value is EarthCityCoordinate => {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<EarthCityCoordinate>;
  return (
    typeof candidate.id === "string" &&
    candidate.id.length > 0 &&
    typeof candidate.lat === "number" &&
    Number.isFinite(candidate.lat) &&
    candidate.lat >= -90 &&
    candidate.lat <= 90 &&
    typeof candidate.lon === "number" &&
    Number.isFinite(candidate.lon) &&
    candidate.lon >= -180 &&
    candidate.lon <= 180
  );
};

export class EarthCityRepository {
  private cities: EarthCityCoordinate[] = [];
  private readonly byId = new Map<string, EarthCityCoordinate>();

  async load(
    url: string,
    fetchLike: FetchLike = globalThis.fetch.bind(globalThis),
  ): Promise<void> {
    const response = await fetchLike(url);
    if (!response.ok) {
      throw new Error(`City data request failed: ${response.status}`);
    }
    this.loadData(await response.json());
  }

  loadData(data: unknown): void {
    if (!Array.isArray(data)) {
      throw new Error("City data must be an array");
    }
    const next = data.filter(isCity);
    this.cities = next;
    this.byId.clear();
    next.forEach((city) => this.byId.set(city.id, city));
  }

  getAll(): readonly EarthCityCoordinate[] {
    return this.cities;
  }

  getById(id: string): EarthCityCoordinate | undefined {
    return this.byId.get(id);
  }

  findNearest(
    latitude: number,
    longitude: number,
  ): EarthCityCoordinate | undefined {
    let closest: EarthCityCoordinate | undefined;
    let closestDistance = Number.POSITIVE_INFINITY;
    for (const city of this.cities) {
      const latitudeDelta = city.lat - latitude;
      const longitudeDelta =
        Math.min(
          Math.abs(city.lon - longitude),
          360 - Math.abs(city.lon - longitude),
        ) * Math.cos((latitude * Math.PI) / 180);
      const distance =
        latitudeDelta * latitudeDelta + longitudeDelta * longitudeDelta;
      if (distance < closestDistance) {
        closestDistance = distance;
        closest = city;
      }
    }
    return closest;
  }
}
