import { describe, expect, it } from "vitest";
import {
  SAVED_SPOTS_KEY,
  deleteSpot,
  loadSavedSpots,
  makeSavedSpot,
  memorySpotStorage,
  parseSavedSpots,
  renameSpot,
  safeSpotStorage,
  saveSpot,
  serializeSavedSpots,
  shareLinkForSpot,
  writeSavedSpots,
  defaultSpotLabel,
  formatSpotWhen,
  spotIsWholeGlobe,
  STARTER_SUGGESTIONS,
  type SavedSpot,
} from "./savedSpots";

const tokyo: SavedSpot = {
  id: "spot-tokyo",
  label: "Tokyo, Japan",
  savedAt: new Date(2026, 11, 20).getTime(),
  lat: 35.68,
  lon: 139.76,
  alt: 1.15,
  pitch: 24,
  layer: "ndvi",
};

describe("saved spots persistence", () => {
  it("round-trips a saved list through storage", () => {
    const storage = memorySpotStorage();
    writeSavedSpots(storage, [tokyo]);
    expect(loadSavedSpots(storage)).toEqual([tokyo]);
    expect(storage.getItem(SAVED_SPOTS_KEY)).toContain("Tokyo, Japan");
  });

  it("returns an empty list when storage is empty", () => {
    expect(loadSavedSpots(memorySpotStorage())).toEqual([]);
  });

  it("recovers from corrupt JSON and keeps going", () => {
    const storage = memorySpotStorage({
      [SAVED_SPOTS_KEY]: "{not json",
    });
    expect(loadSavedSpots(storage)).toEqual([]);
  });

  it("drops broken rows and keeps a valid spot", () => {
    const raw = JSON.stringify({
      v: 1,
      spots: [
        { id: "bad" },
        tokyo,
        { ...tokyo, id: "spot-tokyo", label: "dup" },
        { ...tokyo, id: "no-coords", lat: 200 },
        "nope",
      ],
    });
    expect(parseSavedSpots(raw)).toEqual([tokyo]);
  });

  it("treats a non-list payload as empty", () => {
    expect(parseSavedSpots(JSON.stringify({ v: 1 }))).toEqual([]);
    expect(parseSavedSpots(JSON.stringify("spots"))).toEqual([]);
  });

  it("falls back to memory when the browser store throws", () => {
    const throwing = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    };
    const storage = safeSpotStorage(throwing);
    writeSavedSpots(storage, [tokyo]);
    expect(loadSavedSpots(storage)).toEqual([tokyo]);
  });
});

describe("saving, renaming, and deleting spots", () => {
  it("saves a new spot at the front of the list", () => {
    const next = saveSpot([], {
      label: "Current view",
      lat: 10,
      lon: 20,
      alt: 2,
      todayEarth: true,
    });
    expect(next).toHaveLength(1);
    expect(next[0]?.label).toBe("Current view");
    expect(next[0]?.todayEarth).toBe(true);
  });

  it("rejects a blank label", () => {
    expect(
      makeSavedSpot({ label: "   ", lat: 0, lon: 0, alt: 1.5 })
    ).toBeNull();
    expect(saveSpot([tokyo], { label: "", lat: 1, lon: 2, alt: 1 })).toEqual([
      tokyo,
    ]);
  });

  it("renames a spot and ignores a blank rename", () => {
    expect(renameSpot([tokyo], tokyo.id, "Home")[0]?.label).toBe("Home");
    expect(renameSpot([tokyo], tokyo.id, "  ")[0]?.label).toBe("Tokyo, Japan");
  });

  it("deletes a spot by id", () => {
    expect(deleteSpot([tokyo], tokyo.id)).toEqual([]);
    expect(deleteSpot([tokyo], "missing")).toEqual([tokyo]);
  });

  it("serializes only the stored fields", () => {
    expect(serializeSavedSpots([tokyo])).toContain('"v":1');
  });
});

describe("share links", () => {
  it("opens the saved camera, layer, and month", () => {
    const url = shareLinkForSpot(
      {
        ...tokyo,
        month: { year: 2026, month: 11 },
      },
      "https://roamingeye.org/"
    );
    expect(url.startsWith("https://roamingeye.org/#")).toBe(true);
    expect(url).toContain("lat=35.68");
    expect(url).toContain("lon=139.76");
    expect(url).toContain("alt=1.15");
    expect(url).toContain("pitch=24.0");
    expect(url).toContain("layer=ndvi");
    expect(url).toContain("t=2026-11");
  });

  it("leaves the science layer off a Today's Earth link", () => {
    const url = shareLinkForSpot(
      { ...tokyo, todayEarth: true },
      "https://roamingeye.org/app"
    );
    expect(url).not.toContain("layer=");
    expect(url).toContain("lat=35.68");
  });
});

describe("saved spot titles", () => {
  it("uses a place name and the plain layer when both are known", () => {
    expect(
      defaultSpotLabel({
        placeName: "Tokyo",
        layerName: "Satellite photo",
      })
    ).toBe("Tokyo · Satellite photo");
    expect(
      defaultSpotLabel({
        regionName: "Lake Mead",
        layerName: "Surface water",
      })
    ).toBe("Lake Mead · Surface water");
    expect(
      defaultSpotLabel({
        placeName: "Tokyo",
        closePlace: "Saitama, Japan",
        layerName: "Satellite photo",
      })
    ).toBe("Tokyo · Satellite photo");
    expect(
      defaultSpotLabel({
        regionName: "Arizona, United States of America",
        layerName: "Satellite photo",
      })
    ).toBe("Arizona, United States · Satellite photo");
  });

  it("skips open ocean and falls back to a plain current view", () => {
    expect(
      defaultSpotLabel({
        regionName: "Open ocean",
        layerName: "Greenery",
      })
    ).toBe("Current view · Greenery");
    expect(defaultSpotLabel({})).toBe("Current view");
  });

  it("names a whole-globe spot Earth and dates the view", () => {
    expect(spotIsWholeGlobe(2.19)).toBe(true);
    expect(spotIsWholeGlobe(0.28)).toBe(false);
    expect(
      defaultSpotLabel({
        wholeGlobe: true,
        layerName: "Greenery",
      })
    ).toBe("Earth · Greenery");
    expect(
      formatSpotWhen({
        lat: 0,
        lon: 0,
        alt: 2.2,
        month: { year: 2026, month: 11 },
        savedAt: new Date(2026, 11, 27).getTime(),
      })
    ).toBe("Nov 2026");
  });

  it("keeps the saved day for a satellite photo and Today's Earth", () => {
    const savedAt = new Date(2026, 11, 20).getTime();
    expect(
      formatSpotWhen({
        lat: 36.1,
        lon: -112.1,
        alt: 0.38,
        photoBase: true,
        month: { year: 2026, month: 11 },
        savedAt,
      })
    ).toBe("Dec 20, 2026");
    expect(
      formatSpotWhen({
        lat: 0,
        lon: 0,
        alt: 2.2,
        todayEarth: true,
        month: { year: 2026, month: 11 },
        savedAt,
      })
    ).toBe("Dec 20, 2026");
  });

  it("shows only the year for a yearly layer", () => {
    expect(
      formatSpotWhen({
        lat: 36.17,
        lon: -115.14,
        alt: 0.4,
        layer: "landcover",
        month: { year: 2024, month: 1 },
        savedAt: new Date(2026, 11, 27).getTime(),
      })
    ).toBe("2024");
    expect(
      formatSpotWhen({
        lat: 36.17,
        lon: -115.14,
        alt: 0.4,
        layer: "nightlights",
        month: { year: 2016, month: 1 },
        savedAt: new Date(2026, 11, 27).getTime(),
      })
    ).toBe("2016");
  });
});

describe("starter spots", () => {
  it("offers Grand Canyon, Nile Delta at night, and Lake Mead", () => {
    expect(STARTER_SUGGESTIONS.map((item) => item.id)).toEqual([
      "grand-canyon",
      "nile-delta-night",
      "lake-mead",
    ]);
    expect(STARTER_SUGGESTIONS[0]?.view.photoBase).toBe(true);
    expect(STARTER_SUGGESTIONS[1]?.view.layer).toBe("nightlights");
    expect(STARTER_SUGGESTIONS[2]?.view.layer).toBe("water");
  });
});
