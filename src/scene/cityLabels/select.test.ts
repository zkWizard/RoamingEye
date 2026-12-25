import { describe, expect, it } from "vitest";
import {
  dedupeLabels,
  kindOpacity,
  labelBoxSize,
  labelLiftPx,
  labelLimit,
  labelName,
  labelScale,
  labelTileZoom,
  labelsFromFeatures,
  orderForCollision,
  presentName,
  type TileFeature,
} from "./select";

function feature(
  partial: Partial<TileFeature> & Pick<TileFeature, "layer">
): TileFeature {
  return {
    type: 1,
    properties: {},
    geometry: [[{ x: 2048, y: 2048 }]],
    ...partial,
  };
}

describe("presentName", () => {
  it("turns shouted capitals into mixed case", () => {
    expect(presentName("SENTIER")).toBe("Sentier");
    expect(presentName("9TH ARRONDISSEMENT")).toBe("9th Arrondissement");
    expect(presentName("LA SEINE - BRAS DE LA MONNAIE")).toBe(
      "La Seine - Bras de la Monnaie"
    );
    expect(presentName("RÉPUBLIQUE")).toBe("République");
    expect(presentName("SAINT-GERMAIN")).toBe("Saint-Germain");
  });

  it("leaves a name that already has lowercase letters", () => {
    expect(presentName("SoHo")).toBe("SoHo");
    expect(presentName("Le Marais")).toBe("Le Marais");
    expect(presentName("Hongō")).toBe("Hongō");
  });
});

describe("labelName", () => {
  it("prefers an English name and trims it", () => {
    expect(labelName({ name: "  SoHo  ", name_en: "SoHo" })).toBe("SoHo");
    expect(labelName({ "name:en": "The Thames", name: "Tamise" })).toBe(
      "The Thames"
    );
  });

  it("drops empty, numeric, and very long names", () => {
    expect(labelName({ rank: 1 })).toBeNull();
    expect(labelName({ name: "  " })).toBeNull();
    expect(labelName({ name: "495" })).toBeNull();
    expect(labelName({ name: "A".repeat(43) })).toBeNull();
  });

  it("stores a shouted source name in mixed case", () => {
    expect(labelName({ name: "KAGURAZAKA" })).toBe("Kagurazaka");
  });
});

describe("labelsFromFeatures", () => {
  const tile = { x: 4824, y: 6157, z: 14 };

  it("keeps neighbourhoods, major roads, parks, rivers, and bays", () => {
    const labels = labelsFromFeatures(
      [
        feature({
          layer: "place",
          properties: { class: "neighbourhood", name: "Chelsea", rank: 8 },
        }),
        feature({
          layer: "place",
          properties: { class: "city", name: "New York", rank: 1 },
        }),
        feature({
          layer: "place",
          properties: { class: "city", name: "City of Westminster", rank: 12 },
        }),
        feature({
          layer: "transportation_name",
          type: 2,
          properties: { class: "primary", name: "Broadway" },
          geometry: [
            [
              { x: 100, y: 100 },
              { x: 4000, y: 4000 },
            ],
          ],
        }),
        feature({
          layer: "transportation_name",
          type: 2,
          properties: { class: "service", name: "Alley" },
        }),
        feature({
          layer: "transportation_name",
          type: 2,
          properties: { class: "primary", name: "West Ramp" },
        }),
        feature({
          layer: "transportation_name",
          type: 2,
          properties: { class: "primary", name: "Strand Underpass" },
        }),
        feature({
          layer: "transportation_name",
          type: 2,
          properties: { class: "secondary", name: "Pier 70" },
        }),
        feature({
          layer: "poi",
          properties: { class: "park", name: "Central Park", rank: 5 },
        }),
        feature({
          layer: "poi",
          properties: { class: "park", name: "Penn South Playground", rank: 4 },
        }),
        feature({
          layer: "waterway",
          type: 2,
          properties: { class: "river", name: "Hudson River" },
          geometry: [
            [
              { x: 10, y: 10 },
              { x: 20, y: 4000 },
            ],
          ],
        }),
        feature({
          layer: "waterway",
          type: 2,
          properties: { class: "stream", name: "Tyburn" },
        }),
        feature({
          layer: "water_name",
          type: 2,
          properties: { class: "bay", name: "San Francisco Bay" },
          geometry: [
            [
              { x: 0, y: 2000 },
              { x: 4096, y: 2000 },
            ],
          ],
        }),
        feature({
          layer: "water_name",
          properties: { class: "lake", name: "Bethesda Fountain" },
        }),
        feature({
          layer: "water_name",
          properties: { class: "bay", name: "Weehawken Cove" },
        }),
        feature({
          layer: "water_name",
          properties: { class: "bay", name: "Bank Rock Bay" },
        }),
        feature({
          layer: "water_name",
          properties: { class: "lake", name: "Azalea Pond" },
        }),
      ],
      tile.x,
      tile.y,
      tile.z
    );
    const names = labels.map((label) => label.name).sort();
    expect(names).toEqual([
      "Broadway",
      "Central Park",
      "Chelsea",
      "City of Westminster",
      "Hudson River",
      "San Francisco Bay",
    ]);
    const bay = labels.find((label) => label.name === "San Francisco Bay");
    expect(bay?.kind).toBe("water");
    expect(bay?.priority).toBe(1);
    const road = labels.find((label) => label.name === "Broadway");
    expect(road?.samples.length).toBeGreaterThan(1);
  });

  it("skips fountains and basins in local languages", () => {
    const labels = labelsFromFeatures(
      [
        feature({
          layer: "water_name",
          properties: { class: "lake", name: "Fontaine des Innocents" },
        }),
        feature({
          layer: "water_name",
          properties: { class: "lake", name: "Fontaine du Bassin Soufflot" },
        }),
        feature({
          layer: "water_name",
          properties: { class: "lake", name: "Fuente de Cibeles" },
        }),
        feature({
          layer: "water_name",
          properties: { class: "lake", name: "Fontana di Trevi" },
        }),
        feature({
          layer: "water_name",
          properties: { class: "lake", name: "Bassin de l'Orme du Ramoneur" },
        }),
        feature({
          layer: "waterway",
          type: 2,
          properties: { class: "river", name: "La Seine" },
          geometry: [
            [
              { x: 0, y: 0 },
              { x: 4096, y: 4096 },
            ],
          ],
        }),
      ],
      8299,
      5636,
      14
    );
    expect(labels.map((label) => label.name)).toEqual(["La Seine"]);
  });

  it("keeps a long river ahead of a short stream", () => {
    const labels = labelsFromFeatures(
      [
        feature({
          layer: "waterway",
          type: 2,
          properties: { class: "river", name: "Le Petit-Rosne" },
          geometry: [
            [
              { x: 2000, y: 2000 },
              { x: 2100, y: 2050 },
            ],
          ],
        }),
        feature({
          layer: "waterway",
          type: 2,
          properties: { class: "river", name: "La Seine" },
          geometry: [
            [
              { x: 0, y: 200 },
              { x: 4096, y: 3800 },
            ],
          ],
        }),
      ],
      8299,
      5636,
      14
    );
    const seine = labels.find((label) => label.name === "La Seine");
    const stream = labels.find((label) => label.name === "Le Petit-Rosne");
    expect(seine?.priority).toBeLessThan(stream?.priority ?? 0);
    expect(seine?.maxMpp).toBe(Number.POSITIVE_INFINITY);
    expect(stream?.maxMpp).toBe(40);
  });

  it("draws a district larger than a quarter, and a quarter larger than a block", () => {
    const labels = labelsFromFeatures(
      [
        feature({
          layer: "place",
          properties: { class: "suburb", name: "Bunkyo", rank: 11 },
        }),
        feature({
          layer: "place",
          properties: { class: "quarter", name: "Le Marais", rank: 11 },
        }),
        feature({
          layer: "place",
          properties: { class: "neighbourhood", name: "Hongō", rank: 11 },
        }),
      ],
      1,
      2,
      14
    );
    const byName = new Map(labels.map((label) => [label.name, label]));
    const bunkyo = byName.get("Bunkyo");
    const marais = byName.get("Le Marais");
    const hongo = byName.get("Hongō");
    expect(bunkyo && labelScale(bunkyo.kind, bunkyo.priority)).toBe("major");
    expect(marais && labelScale(marais.kind, marais.priority)).toBe("local");
    expect(hongo && labelScale(hongo.kind, hongo.priority)).toBe("small");
    expect(bunkyo && marais && bunkyo.priority).toBeLessThan(
      marais?.priority ?? 0
    );
    const major = labelBoxSize("Marais", "neighbourhood", false, "major");
    const small = labelBoxSize("Marais", "neighbourhood", false, "small");
    expect(major.w).toBeGreaterThan(small.w);
    expect(major.h).toBeGreaterThan(small.h);
  });

  it("hides secondary roads until the view is close", () => {
    const [road] = labelsFromFeatures(
      [
        feature({
          layer: "transportation_name",
          type: 2,
          properties: { class: "secondary", name: "Pine Street" },
        }),
      ],
      1,
      2,
      14
    );
    expect(road.maxMpp).toBe(18);
  });
});

describe("dedupeLabels", () => {
  it("keeps the copy closest to the view", () => {
    const kept = dedupeLabels(
      [
        {
          id: "water:hudson river",
          name: "Hudson River",
          kind: "water",
          priority: 2,
          maxMpp: 100,
          samples: [{ lat: 40.9, lon: -74 }],
        },
        {
          id: "water:hudson river",
          name: "Hudson River",
          kind: "water",
          priority: 2,
          maxMpp: 100,
          samples: [{ lat: 40.71, lon: -74.01 }],
        },
      ],
      { lat: 40.7, lon: -74 }
    );
    expect(kept).toHaveLength(1);
    expect(kept[0].samples[0].lat).toBeCloseTo(40.71);
  });
});

describe("orderForCollision", () => {
  it("interleaves kinds so the first road is not buried under neighbourhoods", () => {
    const ordered = orderForCollision(
      [
        label("neighbourhood", "Chelsea", 1),
        label("neighbourhood", "SoHo", 2),
        label("road", "Broadway", 4),
        label("water", "Hudson River", 2),
      ],
      false
    );
    expect(ordered.map((item) => item.kind)).toEqual([
      "water",
      "neighbourhood",
      "road",
      "neighbourhood",
    ]);
  });

  it("keeps only a handful of roads when downtown is dense", () => {
    const roads = Array.from({ length: 8 }, (_, i) =>
      label("road", `Street ${i}`, 7)
    );
    expect(
      orderForCollision(roads, false).filter((item) => item.kind === "road")
    ).toHaveLength(2);
    expect(
      orderForCollision(roads, true).filter((item) => item.kind === "road")
    ).toHaveLength(1);
  });

  it("keeps a few major districts and fewer small names", () => {
    const majors = Array.from({ length: 8 }, (_, i) =>
      label("neighbourhood", `District ${i}`, 4)
    );
    const small = Array.from({ length: 8 }, (_, i) =>
      label("neighbourhood", `Block ${i}`, 48)
    );
    const desktop = orderForCollision([...majors, ...small], false).map(
      (item) => item.name
    );
    expect(desktop.filter((name) => name.startsWith("District"))).toHaveLength(
      3
    );
    expect(desktop.filter((name) => name.startsWith("Block"))).toHaveLength(2);
    const phone = orderForCollision([...majors, ...small], true);
    expect(phone).toHaveLength(3);
    expect(
      phone.filter((item) => item.name.startsWith("District"))
    ).toHaveLength(2);
  });

  it("fills spare slots when a city has only districts", () => {
    const majors = Array.from({ length: 8 }, (_, i) =>
      label("neighbourhood", `District ${i}`, 4)
    );
    expect(orderForCollision(majors, false)).toHaveLength(5);
    expect(orderForCollision(majors, true)).toHaveLength(3);
  });

  it("uses the score to keep a road in view over a higher priority one far away", () => {
    const far = Array.from({ length: 10 }, (_, i) =>
      label("road", `Far ${i}`, 1)
    );
    const ordered = orderForCollision(
      [...far, label("road", "Broadway", 7)],
      false,
      (item) => (item.name === "Broadway" ? 0 : 100)
    );
    const names = ordered.map((item) => item.name);
    expect(names).toContain("Broadway");
    expect(names).not.toContain("Far 9");
  });
});

describe("kindOpacity", () => {
  it("is full at city zoom and gone from orbit and at street level", () => {
    expect(kindOpacity("neighbourhood", 20)).toBe(1);
    expect(kindOpacity("water", 40)).toBe(1);
    expect(kindOpacity("road", 8)).toBe(1);
    expect(kindOpacity("neighbourhood", 400)).toBe(0);
    expect(kindOpacity("road", 80)).toBe(0);
    expect(kindOpacity("water", 0.05)).toBe(0);
  });

  it("fades between the thresholds", () => {
    const mid = kindOpacity("neighbourhood", (170 + 70) / 2);
    expect(mid).toBeGreaterThan(0.4);
    expect(mid).toBeLessThan(0.6);
  });
});

describe("label metrics", () => {
  it("grows the box with the name and lifts more when tilted", () => {
    const short = labelBoxSize("SoHo", "neighbourhood", false);
    const long = labelBoxSize("San Francisco Bay", "water", false);
    expect(long.w).toBeGreaterThan(short.w);
    expect(labelBoxSize("SoHo", "neighbourhood", true).w).toBeLessThan(short.w);
    expect(labelLiftPx("neighbourhood", 58)).toBeGreaterThan(
      labelLiftPx("water", 58)
    );
    expect(labelLiftPx("road", 0)).toBeGreaterThan(0);
  });

  it("caps the count well under a dozen, and lower on a phone", () => {
    expect(labelLimit(false)).toBe(7);
    expect(labelLimit(true)).toBe(4);
    expect(labelLimit(true)).toBeLessThan(labelLimit(false));
  });

  it("picks a coarser tile when the view is wider", () => {
    expect(labelTileZoom(120)).toBe(12);
    expect(labelTileZoom(40)).toBe(13);
    expect(labelTileZoom(6)).toBe(14);
  });
});

function label(
  kind: "neighbourhood" | "road" | "park" | "water",
  name: string,
  priority: number
) {
  return {
    id: `${kind}:${name}`,
    name,
    kind,
    priority,
    maxMpp: 100,
    samples: [{ lat: 0, lon: 0 }],
  };
}
