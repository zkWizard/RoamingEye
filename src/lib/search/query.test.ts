import { describe, expect, it } from "vitest";
import type { SearchHit, SearchProvider } from "./provider";
import {
  enterTarget,
  groupHits,
  omitCityStateTwins,
  partitionHits,
} from "./query";

function hit(group: string, title: string, score: number): SearchHit {
  return {
    id: `${group}:${title}`,
    group,
    title,
    score,
    data: { type: "story", storyId: title },
  };
}

const explicit: SearchProvider = {
  id: "nominatim",
  when: "explicit",
  label: () => "Search all places",
  search: () => [],
};

describe("groupHits", () => {
  it("keeps first-seen group order and sorts a group by score", () => {
    const groups = groupHits([
      hit("Cities", "Quito", 800),
      hit("Stories", "Sahel", 400),
      hit("Cities", "Iquitos", 1000),
    ]);
    expect(groups.map((group) => group.group)).toEqual(["Cities", "Stories"]);
    expect(groups[0].hits.map((item) => item.title)).toEqual([
      "Iquitos",
      "Quito",
    ]);
  });
});

function place(
  group: string,
  title: string,
  lat: number,
  lon: number
): SearchHit {
  return {
    id: `${group}:${title}`,
    group,
    title,
    score: 1000,
    data: {
      type: "place",
      name: title,
      subtitle: group,
      lat,
      lon,
      boundingBox: null,
      geometry: null,
    },
  };
}

describe("omitCityStateTwins", () => {
  it("drops a state that is the same place as the city", () => {
    const kept = omitCityStateTwins([
      place("Cities", "Paris", 48.858, 2.353),
      place("States", "Paris", 48.86, 2.35),
      place("States", "Île-de-France", 48.5, 2.5),
    ]);
    expect(kept.map((hit) => `${hit.group}:${hit.title}`)).toEqual([
      "Cities:Paris",
      "States:Île-de-France",
    ]);
  });

  it("keeps a state that only shares the city's name", () => {
    const kept = omitCityStateTwins([
      place("Cities", "New York", 40.71, -74.0),
      place("States", "New York", 42.9, -75.5),
    ]);
    expect(kept.map((hit) => hit.group)).toEqual(["Cities", "States"]);
  });
});

describe("enterTarget", () => {
  const rows = [
    { kind: "hit" as const, hit: hit("Cities", "Quito", 1000) },
    { kind: "explicit" as const, provider: explicit },
  ];

  it("takes the highlighted row, and the top instant hit when nothing is highlighted", () => {
    expect(enterTarget(rows, 0)).toBe(0);
    expect(enterTarget(rows, 1)).toBe("explicit");
    expect(enterTarget(rows, -1)).toBe(0);
  });

  it("runs the explicit provider only when the query has no instant hit", () => {
    const world = [{ kind: "explicit" as const, provider: explicit }];
    expect(enterTarget(world, -1)).toBe("explicit");
    expect(enterTarget([], -1)).toBeNull();
  });

  it("sends Austin to the world list instead of a same-named fire", () => {
    const rows = [
      {
        kind: "hit" as const,
        hit: {
          ...hit("Events", "Wildfire AUSTIN, Clackamas, Oregon (2026)", 600),
          data: { type: "event" as const, eventId: "austin-fire" },
        },
      },
      { kind: "explicit" as const, provider: explicit },
    ];
    expect(enterTarget(rows, -1, "Austin")).toBe("explicit");
    const split = partitionHits(
      [rows[0].hit!, place("Cities", "Austin", 30.27, -97.74)],
      "Austin"
    );
    expect(split.primary.map((item) => item.title)).toEqual(["Austin"]);
    expect(split.secondary.map((item) => item.group)).toEqual(["Events"]);
  });

  it("turns volcanoes on even when a park is listed first", () => {
    const park = place(
      "All places",
      "Hawaiʻi Volcanoes National Park",
      19.4,
      -155.3
    );
    const command = {
      ...hit("Show on the map", "Volcanoes", 1200),
      data: { type: "overlay" as const, overlayId: "volcanoes" },
    };
    const rows = [
      { kind: "hit" as const, hit: park },
      { kind: "hit" as const, hit: command },
    ];
    expect(enterTarget(rows, -1, "volcanoes")).toBe(1);
  });

  it("keeps France ahead of Hurricane Frances", () => {
    const rows = [
      {
        kind: "hit" as const,
        hit: place("Countries", "France", 46.2, 2.2),
      },
      {
        kind: "hit" as const,
        hit: {
          ...hit("Events", "Hurricane Frances (2004)", 500),
          data: { type: "event" as const, eventId: "frances" },
        },
      },
      { kind: "explicit" as const, provider: explicit },
    ];
    expect(enterTarget(rows, -1, "France")).toBe(0);
  });
});
