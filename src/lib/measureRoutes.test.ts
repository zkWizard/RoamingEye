import { describe, expect, it } from "vitest";
import { pathDistanceMeters } from "./measure";
import { MEASURE_ROUTES, measureRouteById } from "./measureRoutes";

describe("MEASURE_ROUTES", () => {
  it("offers three named globe-spanning pairs", () => {
    expect(MEASURE_ROUTES).toHaveLength(3);
    expect(MEASURE_ROUTES.map((route) => route.title)).toEqual([
      "New York to London",
      "Tokyo to Los Angeles",
      "Cape Town to Cairo",
    ]);
  });

  it("keeps each sample long enough to read as a flight", () => {
    for (const route of MEASURE_ROUTES) {
      const km = pathDistanceMeters([route.from, route.to]) / 1000;
      expect(km).toBeGreaterThan(5000);
      expect(measureRouteById(route.id)?.title).toBe(route.title);
    }
  });
});
