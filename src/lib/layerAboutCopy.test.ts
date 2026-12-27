import { describe, expect, it } from "vitest";
import { LAYERS, type LayerId } from "./timeline";
import { aboutCopy } from "./layerAboutCopy";

const emDash = "\u2014";
const jargon =
  /NDVI|EVI|MODIS|MERRA|GLDAS|IMERG|IGBP|AOD|RMSE|dataset id|unitless|Kelvin/i;

describe("aboutCopy", () => {
  it("explains Greenery without the dataset name", () => {
    const copy = aboutCopy("layer", "ndvi");
    expect(copy.title).toBe("Greenery");
    expect(copy.lead).toContain("plants are thriving");
    expect(copy.body).toContain("greenest clear day");
    expect(copy.body).toContain("Blank is not low greenness");
    expect(copy.source).toContain("NASA Terra");
    expect(
      `${copy.title} ${copy.lead} ${copy.body} ${copy.source}`
    ).not.toMatch(jargon);
  });

  it("tells a first visit that surface water only covers the day's strips", () => {
    const copy = aboutCopy("layer", "water");
    expect(copy.title).toBe("Surface water");
    expect(copy.body).toContain("not every lake appears on every date");
    expect(copy.body).toContain("Dry land and cloud stay clear");
    expect(copy.body).not.toMatch(jargon);
  });

  it("explains smoke as dust in the air, not a sensor code", () => {
    const copy = aboutCopy("layer", "aerosol");
    expect(copy.title).toBe("Smoke & dust");
    expect(copy.body).toContain("not the air you breathe");
    expect(copy.body).not.toMatch(jargon);
  });

  it("talks about the photo when Today's Earth is on", () => {
    const copy = aboutCopy("today", "ndvi", "Dec 11");
    expect(copy.title).toBe("Today's Earth");
    expect(copy.lead).toContain("Dec 11");
    expect(copy.body).toContain("not a measurement");
    expect(copy.body).not.toMatch(jargon);
    expect(copy.sourcesSlug).toBe("today");
  });

  it("talks about the picture when the measurement colours are off", () => {
    const copy = aboutCopy("photo", "ndvi");
    expect(copy.title).toBe("Satellite photo");
    expect(copy.lead).toContain("marks on the map");
    expect(copy.body).toContain("turned down");
    expect(copy.body).not.toMatch(jargon);
  });

  it("has a plain page for every layer, with no em dash", () => {
    for (const id of Object.keys(LAYERS) as LayerId[]) {
      const copy = aboutCopy("layer", id);
      const text = `${copy.title} ${copy.lead} ${copy.body} ${copy.source}`;
      expect(text.length, id).toBeGreaterThan(40);
      expect(text, id).not.toContain(emDash);
      expect(text, id).not.toMatch(jargon);
      expect(copy.sourcesSlug, id).toBe(id);
    }
    for (const mode of ["today", "photo"] as const) {
      const copy = aboutCopy(mode, "ndvi");
      const text = `${copy.title} ${copy.lead} ${copy.body} ${copy.source}`;
      expect(text).not.toContain(emDash);
    }
  });
});
