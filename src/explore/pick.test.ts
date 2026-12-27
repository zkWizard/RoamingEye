import { describe, expect, it } from "vitest";
import { hottestCluster, landFireAim, leadStorm, pickFire } from "./pick";

describe("lead storm", () => {
  it("keeps the strongest storm that has a position", () => {
    const lead = leadStorm([
      {
        name: "ONE",
        lat: 10,
        lon: 120,
        classification: "TS",
        intensityKnots: 40,
      },
      {
        name: "TWO",
        lat: 15,
        lon: 130,
        classification: "HU",
        intensityKnots: 90,
      },
      {
        name: "LOST",
        lat: Number.NaN,
        lon: 1,
        classification: "HU",
        intensityKnots: 140,
      },
    ]);
    expect(lead?.name).toBe("TWO");
  });

  it("returns null when nothing has a position", () => {
    expect(leadStorm([])).toBeNull();
  });
});

describe("fire pick", () => {
  it("uses the busiest cell once it is a real cluster", () => {
    const points = [
      ...Array.from({ length: 50 }, () => ({ lat: -25, lon: 135 })),
      ...Array.from({ length: 5 }, () => ({ lat: 40, lon: -120 })),
    ];
    const cluster = hottestCluster(points);
    expect(cluster?.count).toBe(50);
    expect(cluster && cluster.lat).toBeLessThan(0);
    expect(cluster && cluster.lon).toBeGreaterThan(100);
  });

  it("ignores a handful of hot spots", () => {
    const points = Array.from({ length: 8 }, () => ({ lat: 10, lon: 10 }));
    expect(hottestCluster(points)).toBeNull();
  });

  it("prefers a large named fire over a modest cluster", () => {
    const points = Array.from({ length: 50 }, () => ({ lat: -25, lon: 135 }));
    const pick = pickFire(points, [
      { name: "PARK", lat: 40, lon: -122, acres: 50_000 },
    ]);
    expect(pick?.name).toBe("PARK");
    expect(pick?.lat).toBe(40);
  });

  it("keeps a regional outbreak ahead of one named fire", () => {
    const points = Array.from({ length: 220 }, () => ({ lat: -25, lon: 135 }));
    const pick = pickFire(points, [
      { name: "PARK", lat: 40, lon: -122, acres: 50_000 },
    ]);
    expect(pick?.name).toBeNull();
    expect(pick?.count).toBe(220);
  });

  it("skips an unnamed perimeter", () => {
    expect(
      pickFire([], [{ name: "UNKNOWN", lat: 1, lon: 2, acres: 80_000 }])
    ).toBeNull();
  });

  it("moves a water cell aim onto the land fires in that cell", () => {
    const pick = { lat: 12, lon: 102, count: 80, name: null };
    const points = [
      { lat: 13.4, lon: 104.9 },
      { lat: 13.6, lon: 105.1 },
      { lat: 11.2, lon: 102.1 },
    ];
    const aimed = landFireAim(
      pick,
      points,
      (lat, lon) => lat > 12.5 && lon > 104
    );
    expect(aimed?.lat).toBeCloseTo(13.5);
    expect(aimed?.lon).toBeCloseTo(105);
    expect(aimed?.count).toBe(80);
  });

  it("drops a fire when every hot spot is on water", () => {
    expect(
      landFireAim(
        { lat: 12, lon: 102, count: 80, name: null },
        [{ lat: 11.2, lon: 102.1 }],
        () => false
      )
    ).toBeNull();
  });

  it("does not move a water cell aim onto a land fire in another cell", () => {
    expect(
      landFireAim(
        { lat: 12, lon: 102, count: 80, name: null },
        [
          { lat: 11.2, lon: 102.1 },
          { lat: 13.5, lon: 120 },
        ],
        (lat, lon) => lat > 12.5 && lon > 110
      )
    ).toBeNull();
  });

  it("leaves a named fire on land where it was picked", () => {
    const pick = { lat: 40, lon: -122, count: 0, name: "PARK" };
    expect(landFireAim(pick, [{ lat: 13.5, lon: 105 }], () => true)).toEqual(
      pick
    );
  });

  it("drops a named fire that sits off land", () => {
    expect(
      landFireAim(
        { lat: 12, lon: 102, count: 0, name: "PARK" },
        [{ lat: 13.5, lon: 105 }],
        (lat, lon) => lat > 12.5 && lon > 104
      )
    ).toBeNull();
  });
});
