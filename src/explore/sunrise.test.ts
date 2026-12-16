import { describe, expect, it } from "vitest";
import { subsolarPoint } from "../lib/solar";
import { sunriseAim, sunriseLongitude } from "./sunrise";

function wrap(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

describe("sunrise line", () => {
  it("sits about a quarter turn west of noon", () => {
    const date = new Date("2024-03-20T12:00:00Z");
    const lon = sunriseLongitude(0, date);
    expect(lon).not.toBeNull();
    const west = wrap(subsolarPoint(date).lon - (lon ?? 0));
    expect(west).toBeGreaterThan(89);
    expect(west).toBeLessThan(92);
  });

  it("is missing in the polar day and the polar night", () => {
    expect(sunriseLongitude(80, new Date("2024-06-21T12:00:00Z"))).toBeNull();
    expect(sunriseLongitude(80, new Date("2024-12-21T12:00:00Z"))).toBeNull();
    expect(sunriseLongitude(120, new Date("2024-06-21T12:00:00Z"))).toBeNull();
  });

  it("names the Americas when noon is on the prime meridian in June", () => {
    const aim = sunriseAim(new Date("2024-06-21T12:00:00Z"));
    expect(aim?.place).toBe("the Americas");
  });

  it("names Europe when the morning line is over Europe", () => {
    const aim = sunriseAim(new Date("2024-06-21T04:30:00Z"));
    expect(aim?.place).toBe("Europe");
    expect(aim && aim.lon).toBeGreaterThan(-10);
    expect(aim && aim.lon).toBeLessThan(40);
  });
});
