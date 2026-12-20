import { describe, expect, it } from "vitest";
import {
  emptyDrawerMessage,
  fireHeadline,
  quakeHeadline,
  quakePill,
  quietMessage,
  relativeAgo,
  spokenQuakePlace,
  stationHeadline,
  stormHeadline,
  unavailableMessage,
  updatedAgo,
} from "./copy";

const NOW = Date.parse("2026-12-20T12:00:00Z");

describe("happening now copy", () => {
  it("writes relative times in plain words", () => {
    expect(relativeAgo(NOW, NOW - 20_000)).toBe("just now");
    expect(relativeAgo(NOW, NOW - 60_000)).toBe("1 minute ago");
    expect(relativeAgo(NOW, NOW - 12 * 60_000)).toBe("12 minutes ago");
    expect(relativeAgo(NOW, NOW - 60 * 60_000)).toBe("1 hour ago");
    expect(relativeAgo(NOW, NOW - 2 * 60 * 60_000)).toBe("2 hours ago");
    expect(relativeAgo(NOW, NOW - 26 * 60 * 60_000)).toBe("1 day ago");
  });

  it("writes the updated stamp in plain words", () => {
    expect(updatedAgo(NOW, 0)).toBe("Not updated yet");
    expect(updatedAgo(NOW, NOW - 10_000)).toBe("Updated just now");
    expect(updatedAgo(NOW, NOW - 4 * 60_000)).toBe("Updated 4 min ago");
    expect(updatedAgo(NOW, NOW - 60 * 60_000)).toBe("Updated 1 hour ago");
  });

  it("turns a USGS place into a near phrase", () => {
    expect(spokenQuakePlace("Tonga", "Pacific Ocean")).toBe("Tonga");
    expect(
      spokenQuakePlace("63 km SW of Kokopo, Papua New Guinea", "Pacific Ocean")
    ).toBe("Kokopo, Papua New Guinea");
    expect(spokenQuakePlace(null, "Tonga")).toBe("Tonga");
  });

  it("builds everyday headlines for each live kind", () => {
    expect(
      quakeHeadline({
        magnitude: 5.4,
        place: "Tonga",
        fallbackPlace: "Pacific Ocean",
        time: NOW - 2 * 60 * 60_000,
        now: NOW,
      })
    ).toBe("Magnitude 5.4 quake near Tonga, 2 hours ago");
    expect(quakePill(6.2)).toBe("Strong quake");
    expect(quakePill(5.1)).toBe("Moderate quake");
    expect(
      stormHeadline({
        name: "",
        kind: "",
        place: "Madagascar",
        onLand: true,
      })
    ).toBe("Active storm near Madagascar");
    expect(
      stormHeadline({
        name: "Kristine",
        kind: "Hurricane",
        place: "Philippines",
        onLand: true,
      })
    ).toBe("Hurricane Kristine near the Philippines");
    expect(fireHeadline({ name: null, place: "Australia" })).toBe(
      "Fires burning in Australia"
    );
    expect(stationHeadline("Atlantic Ocean")).toBe(
      "Space Station passing over the Atlantic Ocean right now"
    );
    expect(stationHeadline("Pacific Ocean")).toBe(
      "Space Station passing over the Pacific Ocean right now"
    );
  });

  it("keeps quiet and unavailable messages honest", () => {
    expect(quietMessage("quake")).toBe(
      "No strong earthquakes in the last week."
    );
    expect(quietMessage("storm")).toBe("No active storms right now.");
    expect(unavailableMessage("fire")).toBe(
      "The fire map is unavailable right now."
    );
    expect(unavailableMessage("station")).toBe(
      "The space station location is unavailable right now."
    );
    expect(emptyDrawerMessage("all")).toBe(
      "Nothing live is showing right now."
    );
  });
});
