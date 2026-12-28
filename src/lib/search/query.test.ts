import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import {
  EVENT_LAYER,
  eventDetail,
  eventTitle,
  parseEventIndex,
  primeEventCache,
  resetEventIndexCache,
  searchEvents,
  type EarthEvent,
} from "../events";
import type { SearchHit, SearchProvider } from "./provider";
import {
  enterTarget,
  groupHits,
  omitBorrowedPlaceEvents,
  omitCityStateTwins,
  partitionHits,
  rankSearchHits,
  shouldFetchWorldPlaces,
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

  it("drops Tokyo the prefecture when the city is already listed", () => {
    const kept = omitCityStateTwins([
      place("Cities", "Tokyo", 35.687, 139.7495),
      place("States", "Tokyo", 35.7, 139.4),
    ]);
    expect(kept.map((hit) => `${hit.group}:${hit.title}`)).toEqual([
      "Cities:Tokyo",
    ]);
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

  it("does not rank Austin wildfires above Austin, Texas", () => {
    const fires = [
      {
        ...hit(
          "Events",
          "Wildfire Austin Non-Stat, Clackamas, Oregon (2026)",
          600
        ),
        data: { type: "event" as const, eventId: "austin-fire-a" },
      },
      {
        ...hit("Events", "Wildfire AUSTIN, Clackamas, Oregon (2026)", 599),
        data: { type: "event" as const, eventId: "austin-fire-b" },
      },
    ];
    const texas = {
      ...place("All places", "Austin", 30.27, -97.74),
      subtitle: "Austin, Travis County, Texas, United States",
    };
    const ranked = rankSearchHits([...fires, texas], "Austin");
    expect(ranked[0]?.title).toBe("Austin");
    expect(ranked[0]?.subtitle).toContain("Texas");
    expect(ranked.slice(1).every((item) => item.group === "Events")).toBe(true);
    expect(shouldFetchWorldPlaces("Austin", fires)).toBe(true);
    expect(shouldFetchWorldPlaces("Austin", [texas, ...fires])).toBe(false);
    expect(shouldFetchWorldPlaces("Austin", [])).toBe(false);
    expect(shouldFetchWorldPlaces("Zzzq", [])).toBe(false);
    expect(
      shouldFetchWorldPlaces("Quito", [place("Cities", "Quito", 0, 0)])
    ).toBe(false);
  });

  it("does not fetch world places when a Then vs Now row already matches", () => {
    const preset = {
      ...hit("Then vs Now", "Sahara dust and greening", 860),
      data: { type: "then-now-preset" as const, presetId: "sahara" },
    };
    expect(shouldFetchWorldPlaces("Sahel", [preset])).toBe(false);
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

  it("opens Surface water for Lake Mead water ahead of the Then vs Now story", () => {
    const story = {
      ...hit("Then vs Now", "Lake Mead water drop", 860),
      data: { type: "then-now-preset" as const, presetId: "lake-mead" },
    };
    const water = {
      ...hit("Show on the map", "Surface water", 1200),
      data: {
        type: "layer" as const,
        layerId: "water" as const,
        view: { lat: 36.14, lon: -114.46, distance: 1.2 },
      },
    };
    const ranked = rankSearchHits([story, water], "Lake Mead water");
    expect(ranked[0]?.title).toBe("Surface water");
    expect(ranked[1]?.title).toBe("Lake Mead water drop");
    const rows = ranked.map((item) => ({ kind: "hit" as const, hit: item }));
    expect(enterTarget(rows, -1, "Lake Mead water")).toBe(0);
  });

  it("still opens the Lake Mead story when the query names the drop", () => {
    const story = {
      ...hit("Then vs Now", "Lake Mead water drop", 1000),
      data: { type: "then-now-preset" as const, presetId: "lake-mead" },
    };
    const water = {
      ...hit("Show on the map", "Surface water", 868),
      data: { type: "layer" as const, layerId: "water" as const },
    };
    const ranked = rankSearchHits([story, water], "Lake Mead water drop");
    expect(ranked[0]?.title).toBe("Lake Mead water drop");
    const rows = ranked.map((item) => ({ kind: "hit" as const, hit: item }));
    expect(enterTarget(rows, -1, "Lake Mead water drop")).toBe(0);
  });
});

function fireEvent(
  id: string,
  name: string,
  aliases: readonly string[]
): EarthEvent {
  return {
    id,
    name,
    aliases,
    category: "wildfire",
    lat: 45.1,
    lon: -122.2,
    from: { year: 2026, month: 8 },
    to: { year: 2026, month: 8 },
    month: { year: 2026, month: 8 },
    layer: EVENT_LAYER.wildfire,
  };
}

describe("city search and borrowed incident names", () => {
  afterEach(() => {
    resetEventIndexCache();
  });

  it("hides a fire that only borrowed the city name", () => {
    const austin = fireEvent(
      "austin-fire",
      "Wildfire AUSTIN, Clackamas, Oregon (2026)",
      ["wildfire austin"]
    );
    const camp = fireEvent("camp", "Camp Fire, California (2018)", [
      "camp fire",
    ]);
    primeEventCache([austin, camp]);
    const fireHit: SearchHit = {
      id: austin.id,
      group: "Events",
      title: "Austin wildfire, Clackamas County, Oregon",
      score: 600,
      data: { type: "event", eventId: austin.id },
    };
    const texas = {
      ...place("All places", "Austin", 30.27, -97.74),
      subtitle: "Austin, Travis County, Texas, United States",
    };
    expect(shouldFetchWorldPlaces("Austin", [fireHit])).toBe(true);
    expect(omitBorrowedPlaceEvents([fireHit, texas], "Austin")).toEqual([
      texas,
    ]);
    expect(
      rankSearchHits([fireHit, texas], "Austin").map((hit) => hit.title)
    ).toEqual(["Austin"]);
    expect(
      omitBorrowedPlaceEvents([fireHit], "Austin wildfire").map((hit) => hit.id)
    ).toEqual([austin.id]);
    const campHit: SearchHit = {
      id: camp.id,
      group: "Events",
      title: "Camp Fire, California",
      score: 600,
      data: { type: "event", eventId: camp.id },
    };
    expect(omitBorrowedPlaceEvents([campHit], "Camp")).toEqual([campHit]);
  });

  it("keeps event rows when the query names a kind of event", () => {
    const file = JSON.parse(
      readFileSync(
        new URL("../../../public/data/events.json", import.meta.url),
        "utf8"
      )
    ) as { events: unknown[] };
    const events = parseEventIndex(file);
    primeEventCache(events);

    const rankedEvents = (query: string): SearchHit[] => {
      const hits = searchEvents(events, query).map((event, index) => ({
        id: event.id,
        group: "Events",
        title: eventTitle(event),
        subtitle: eventDetail(event),
        score: 600 - index,
        data: { type: "event" as const, eventId: event.id },
      }));
      return rankSearchHits(hits, query).filter(
        (hit) => hit.data.type === "event"
      );
    };

    for (const query of [
      "fires",
      "Oregon fires",
      "Japan earthquakes",
      "quakes",
    ]) {
      const ranked = rankedEvents(query);
      expect(ranked.length, query).toBeGreaterThan(0);
    }
    expect(
      rankedEvents("fires").every((hit) =>
        /wildfire|fire/i.test(`${hit.title} ${hit.subtitle ?? ""}`)
      )
    ).toBe(true);
    expect(
      rankedEvents("Japan earthquakes").every((hit) =>
        /earthquake/i.test(hit.title + (hit.subtitle ?? ""))
      )
    ).toBe(true);
    expect(
      rankedEvents("Tohoku").some((hit) => /Tohoku/i.test(hit.title))
    ).toBe(true);
    expect(rankedEvents("Austin")).toEqual([]);
    expect(
      rankedEvents("Japan").some((hit) => /volcano|earthquake/i.test(hit.title))
    ).toBe(true);
  });
});
