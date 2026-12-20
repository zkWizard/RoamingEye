import { describe, expect, it } from "vitest";
import {
  defaultPostcardTitle,
  frameLabel,
  friendlyPostcardDate,
  isPostcardFrame,
  postcardFilename,
  postcardSubtitle,
  sanitizePostcardSlug,
  sanitizePostcardStamp,
} from "./postcardMeta";

describe("sanitizePostcardSlug", () => {
  it("lowercases a city and keeps letters", () => {
    expect(sanitizePostcardSlug("Tokyo")).toBe("tokyo");
  });

  it("folds accents and turns punctuation into hyphens", () => {
    expect(sanitizePostcardSlug("São Paulo")).toBe("sao-paulo");
    expect(sanitizePostcardSlug("New York, NY")).toBe("new-york-ny");
  });

  it("falls back to earth when nothing usable remains", () => {
    expect(sanitizePostcardSlug("   ")).toBe("earth");
    expect(sanitizePostcardSlug("!!!")).toBe("earth");
  });

  it("trims a long name without leaving a trailing hyphen", () => {
    const slug = sanitizePostcardSlug(
      "The extraordinarily long name of a place that should be cut"
    );
    expect(slug.length).toBeLessThanOrEqual(48);
    expect(slug.endsWith("-")).toBe(false);
  });
});

describe("postcardFilename", () => {
  it("matches the shareable Tokyo example", () => {
    expect(postcardFilename("Tokyo", "2026-12-20")).toBe(
      "roamingeye-tokyo-2026-12-20.png"
    );
  });

  it("sanitizes both the place and the date stamp", () => {
    expect(postcardFilename("Gulf of Mexico", "Nov 2026")).toBe(
      "roamingeye-gulf-of-mexico-2026.png"
    );
  });

  it("uses earth and view when the inputs are empty", () => {
    expect(postcardFilename("", "")).toBe("roamingeye-earth-view.png");
  });
});

describe("sanitizePostcardStamp", () => {
  it("keeps an ISO day", () => {
    expect(sanitizePostcardStamp("2026-12-20")).toBe("2026-12-20");
  });

  it("drops words and keeps the year", () => {
    expect(sanitizePostcardStamp("Nov 2026")).toBe("2026");
  });
});

describe("postcardSubtitle", () => {
  it("writes the friendly Today line from the brief", () => {
    expect(postcardSubtitle("Today's Earth", "2026-12-20")).toBe(
      "Today's Earth, Dec 20, 2026"
    );
  });

  it("leaves a month label alone", () => {
    expect(postcardSubtitle("Greenery", "Nov 2026")).toBe("Greenery, Nov 2026");
  });

  it("falls back to Earth when the layer name is blank", () => {
    expect(postcardSubtitle("  ", "2026")).toBe("Earth, 2026");
  });
});

describe("friendlyPostcardDate", () => {
  it("formats an ISO day", () => {
    expect(friendlyPostcardDate("2026-12-20")).toBe("Dec 20, 2026");
  });

  it("rejects an impossible month", () => {
    expect(friendlyPostcardDate("2026-13-01")).toBe("2026-13-01");
  });
});

describe("defaultPostcardTitle", () => {
  it("prefers the searched place", () => {
    expect(
      defaultPostcardTitle({
        searchedPlace: "Tokyo",
        regionName: "Japan",
        oceanName: "Pacific Ocean",
      })
    ).toBe("Tokyo");
  });

  it("uses a named region when nothing was searched", () => {
    expect(
      defaultPostcardTitle({
        searchedPlace: "",
        regionName: "Paris, France",
        oceanName: "Atlantic Ocean",
      })
    ).toBe("Paris, France");
  });

  it("names the ocean when the region is only Open ocean", () => {
    expect(
      defaultPostcardTitle({
        regionName: "Open ocean",
        oceanName: "Pacific Ocean",
      })
    ).toBe("Pacific Ocean");
  });

  it("falls back to Earth", () => {
    expect(defaultPostcardTitle({})).toBe("Earth");
  });
});

describe("frame helpers", () => {
  it("accepts the three frame ids", () => {
    expect(isPostcardFrame("dark")).toBe(true);
    expect(isPostcardFrame("sepia")).toBe(false);
  });

  it("labels each frame in plain words", () => {
    expect(frameLabel("dark")).toBe("Dark frame");
    expect(frameLabel("light")).toBe("Light frame");
    expect(frameLabel("bleed")).toBe("Full bleed");
  });
});
