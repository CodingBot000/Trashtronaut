import { describe, expect, it } from "vitest";
import { EarthCityRepository } from "../../src/earth/EarthCityRepository";

const sampleCities = [
  { id: "seoul", lat: 37.5665, lon: 126.978, name: "Seoul" },
  { id: "tokyo", lat: 35.6762, lon: 139.6503, name: "Tokyo" },
];

describe("EarthCityRepository", () => {
  it("loads local JSON through the repository boundary", async () => {
    const repository = new EarthCityRepository();
    await repository.load(
      "/assets/earth/cities.min.json",
      async () =>
        new Response(JSON.stringify(sampleCities), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );

    expect(repository.getAll()).toHaveLength(2);
    expect(repository.getById("seoul")?.lat).toBe(37.5665);
    expect(repository.getById("missing")).toBeUndefined();
  });

  it("filters invalid coordinates and supports empty data", () => {
    const repository = new EarthCityRepository();
    repository.loadData([
      ...sampleCities,
      { id: "invalid", lat: 120, lon: 0 },
    ]);
    expect(repository.getAll()).toHaveLength(2);
    repository.loadData([]);
    expect(repository.getAll()).toHaveLength(0);
  });

  it("finds the nearest loaded city", () => {
    const repository = new EarthCityRepository();
    repository.loadData(sampleCities);
    expect(repository.findNearest(37.5, 127)?.id).toBe("seoul");
  });
});
