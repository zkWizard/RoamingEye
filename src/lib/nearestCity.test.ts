import { describe, expect, it } from "vitest";
import { distanceFromCityPhrase, nearestCity } from "./nearestCity";

const cities = [
  { name: "Tokyo", lat: 35.687, lon: 139.7495, country: "Japan" },
  { name: "Osaka", lat: 34.693, lon: 135.502, country: "Japan" },
];

describe("nearest city", () => {
  it("picks the closer city and says the distance in kilometres", () => {
    const nearest = nearestCity(35.7, 139.7, cities);
    expect(nearest?.city.name).toBe("Tokyo");
    expect(nearest && nearest.distanceKm).toBeLessThan(10);
    expect(distanceFromCityPhrase(nearest!)).toMatch(/km from Tokyo, Japan$/);
  });

  it("says at the city when the point is the city", () => {
    const nearest = nearestCity(35.687, 139.7495, cities);
    expect(nearest).not.toBeNull();
    expect(distanceFromCityPhrase(nearest!)).toBe("At Tokyo, Japan");
  });

  it("returns null for an empty list", () => {
    expect(nearestCity(0, 0, [])).toBeNull();
  });
});
