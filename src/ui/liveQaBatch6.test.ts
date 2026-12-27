import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const thenNow = readFileSync(
  new URL("./thenNowMarkup.ts", import.meta.url),
  "utf8"
);
const boot = readFileSync(
  new URL("../explore/boot.ts", import.meta.url),
  "utf8"
);
const search = readFileSync(new URL("./SearchBox.ts", import.meta.url), "utf8");
const share = readFileSync(
  new URL("../share/shareSheet.ts", import.meta.url),
  "utf8"
);
const terrain = readFileSync(
  new URL("../scene/TerrainGlobe.ts", import.meta.url),
  "utf8"
);

describe("Batch 6 live QA guards", () => {
  it("holds the idle turn while Then vs Now is open", () => {
    expect(boot).toContain("thenNowOpen()");
    expect(boot).toContain(".then-now-banner");
    const main = readFileSync(new URL("../main.ts", import.meta.url), "utf8");
    expect(main).toContain("thenNowStoryPan()");
    const close = readFileSync(
      new URL("../lib/compareClose.ts", import.meta.url),
      "utf8"
    );
    expect(close).toContain("compareCloseWanted");
    expect(main).toContain("compare.setLiveMonth");
  });

  it("keeps Remove readable and rain dates on one line", () => {
    expect(css).toContain(".my-places__tiny--danger");
    expect(css).toContain("color: var(--down)");
    expect(css).toContain("white-space: nowrap");
    expect(thenNow).toContain("Swipe sideways for more places");
  });

  it("falls back to known places and waits before a share picture", () => {
    expect(search).toContain("matchKnownPlaces");
    expect(search).toContain("hasStrongPlaceMatch");
    expect(share).toContain("SHARE_SETTLE_MS");
    expect(share).toContain("PREVIEW_WAIT_LABEL");
    expect(share).toContain("cropCloseViewFromSnapshot");
    expect(terrain).toContain("scienceHoldForLayer(this.desired?.layerId");
  });

  it("keeps the satellite date off Draw region at laptop width", () => {
    expect(css).toContain("max-width: 12.5rem");
  });
});
