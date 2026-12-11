import { describe, expect, it } from "vitest";
import {
  archiveDayForLatitude,
  litLimitDeg,
  polarArchivePlan,
} from "./polarArchive";

describe("polar archive days", () => {
  it("reaches only the mid latitudes on a December day", () => {
    expect(litLimitDeg("2026-12-10", "north")).toBeGreaterThan(50);
    expect(litLimitDeg("2026-12-10", "north")).toBeLessThan(64);
    expect(litLimitDeg("2026-12-10", "south")).toBeGreaterThan(80);
  });

  it("fills the winter pole from a sunlit month and leaves a lit pole alone", () => {
    const pole = archiveDayForLatitude(90, "2026-12-10", "north");
    expect(pole < "2026-10-01").toBe(true);
    expect(pole > "2026-06-01").toBe(true);
    const plan = polarArchivePlan(90, 54, "2026-12-10");
    expect(plan.dates).toContain(pole);
    expect(plan.dates.every((day) => day < "2026-12-10")).toBe(true);
    expect(polarArchivePlan(40, 10, "2026-12-10").dates).toEqual([]);
    expect(polarArchivePlan(80, 60, "2026-06-21").dates).toEqual([]);
  });

  it("asks for an older day only as far as the tile reaches", () => {
    const high = archiveDayForLatitude(90, "2026-12-10", "north");
    const mid = archiveDayForLatitude(65, "2026-12-10", "north");
    expect(mid > high, `${mid} should be newer than ${high}`).toBe(true);
    const juneSouth = polarArchivePlan(-54, -90, "2026-06-21");
    expect(juneSouth.dates.length).toBeGreaterThan(0);
    expect((juneSouth.dates[0] ?? "") < "2026-04-01").toBe(true);
  });
});
