import { describe, expect, it } from "vitest";
import {
  pageShareUrl,
  spotShareUrl,
  tourShareUrl,
  wonderShareUrl,
} from "./shareLink";

describe("share links", () => {
  it("builds a clean tour link and a clean wonder link", () => {
    expect(tourShareUrl("ring-of-fire")).toContain("#tour=ring-of-fire");
    expect(wonderShareUrl("grand-canyon")).toContain("#wonder=grand-canyon");
    expect(pageShareUrl("tour=great-rivers")).toContain("#tour=great-rivers");
  });

  it("puts the tapped spot in the What's here link, not the camera at 0,0", () => {
    const url = spotShareUrl(
      -18.29,
      5.59,
      "#layer=ndvi&t=2026-11&lat=0.00&lon=0.00&alt=4.78"
    );
    expect(url).toContain("lat=-18.2900");
    expect(url).toContain("lon=5.5900");
    expect(url).not.toContain("lat=0.00");
    expect(url).not.toContain("lon=0.00");
    expect(url).toContain("alt=4.78");
    expect(url).toContain("layer=ndvi");
  });
});
