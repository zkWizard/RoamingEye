import { describe, expect, it } from "vitest";
import { cityById, findCityByName, WORLD_CITIES } from "./catalog";
import {
  addCity,
  addCityByName,
  localClockCity,
  removeCity,
  restoreCities,
  serializeCityIds,
  starterCities,
} from "./state";

describe("world clocks city list", () => {
  it("starts with your time plus New York, London, and Tokyo", () => {
    const local = localClockCity("America/Chicago");
    const list = starterCities(local);
    expect(list.map((city) => city.name)).toEqual([
      "Your time",
      "New York",
      "London",
      "Tokyo",
    ]);
  });

  it("skips a starter city that is already your zone", () => {
    const local = localClockCity("America/New_York");
    expect(starterCities(local).map((city) => city.name)).toEqual([
      "Your time",
      "London",
      "Tokyo",
    ]);
  });

  it("adds and removes cities without dropping your time", () => {
    const local = localClockCity("UTC");
    let list = starterCities(local);
    const paris = cityById("paris");
    expect(paris).toBeDefined();
    list = addCity(list, paris!);
    expect(list.some((city) => city.id === "paris")).toBe(true);
    list = addCity(list, paris!);
    expect(list.filter((city) => city.id === "paris")).toHaveLength(1);
    list = removeCity(list, "london");
    expect(list.some((city) => city.id === "london")).toBe(false);
    list = removeCity(list, "local");
    expect(list[0]?.id).toBe("local");
  });

  it("adds a city from a typed name", () => {
    const local = localClockCity("UTC");
    const list = addCityByName(starterCities(local), "Tokyo");
    expect(list.filter((city) => city.id === "tokyo")).toHaveLength(1);
    expect(findCityByName("nyc")?.id).toBe("new-york");
  });

  it("restores saved city ids and keeps at least 40 catalog cities", () => {
    expect(WORLD_CITIES.length).toBeGreaterThanOrEqual(40);
    const local = localClockCity("Europe/Paris");
    const saved = serializeCityIds([
      local,
      cityById("sydney")!,
      cityById("cairo")!,
    ]);
    expect(restoreCities(saved, local).map((city) => city.id)).toEqual([
      "local",
      "sydney",
      "cairo",
    ]);
    expect(restoreCities("not-json", local)[0]?.id).toBe("local");
  });
});
