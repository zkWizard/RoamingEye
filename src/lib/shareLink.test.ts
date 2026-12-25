import { describe, expect, it } from "vitest";
import { pageShareUrl, tourShareUrl, wonderShareUrl } from "./shareLink";

describe("share links", () => {
  it("builds a clean tour link and a clean wonder link", () => {
    expect(tourShareUrl("ring-of-fire")).toContain("#tour=ring-of-fire");
    expect(wonderShareUrl("grand-canyon")).toContain("#wonder=grand-canyon");
    expect(pageShareUrl("tour=great-rivers")).toContain("#tour=great-rivers");
  });
});
