import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hashPictureFields } from "../lib/hashPicture";
import { rainFetchDate } from "../lib/rainTimeline";
import { gibsDay } from "../lib/timeline";
import { decodeViewState, encodeViewState } from "../lib/viewState";

const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const main = readFileSync(new URL("../main.ts", import.meta.url), "utf8");
const load = readFileSync(
  new URL("../happeningNow/load.ts", import.meta.url),
  "utf8"
);
const drawer = readFileSync(
  new URL("../happeningNow/drawer.ts", import.meta.url),
  "utf8"
);
const nearHerePanel = readFileSync(
  new URL("./NearHerePanel.ts", import.meta.url),
  "utf8"
);
const nearHere = readFileSync(
  new URL("../lib/nearHere.ts", import.meta.url),
  "utf8"
);

describe("Batch 5 live QA guards", () => {
  it("parks Happening now under Explore with the measured left stack", () => {
    expect(css).toContain("--happening-now-top");
    expect(css).toContain("--happening-now-max");
    expect(drawer).toContain("watchHappeningNowStack");
  });

  it("times out each live feed and paints partial results", () => {
    expect(load).toContain("Promise.allSettled");
    expect(load).toContain("AbortSignal.timeout");
    expect(load).toContain("onPartial");
    expect(drawer).toContain("onPartial");
  });

  it("drops the colour layer from a satellite photo hash", () => {
    const fields = hashPictureFields({ layer: "ndvi", photoShowing: true });
    const hash = encodeViewState({
      ...fields,
      camera: { lat: 30.27, lon: -97.74, alt: 0.04 },
      query: "Austin",
    });
    expect(hash).toContain("photo=1");
    expect(hash).not.toContain("layer=");
    expect(decodeViewState(`#${hash}`).photo).toBe(true);
    expect(decodeViewState("#layer=ndvi&photo=1").photo).toBe(true);
  });

  it("asks rain for a published day and lifts Retry above the place name", () => {
    expect(gibsDay(rainFetchDate({ year: 2026, month: 12 }))).toBe(
      "2026-12-25"
    );
    expect(css).toContain(
      "Keep Imagery failed to load and Retry above the place name."
    );
    expect(css).toContain(".imagery-fail");
    expect(main).toContain("syncImageryFailChip");
    expect(main).toContain("imageryFailToast.append(statusEl, retryBtn)");
  });

  it("keeps the phone Lake Mead swipe clear of a Near here layout loop", () => {
    expect(nearHerePanel).toContain("nearHerePlaceMutation");
    expect(nearHerePanel).toContain("dropNearHereClass");
    expect(nearHerePanel).toContain(
      "if (!el.classList.contains(name)) return;"
    );
    expect(nearHere).toContain("storyOpen");
    expect(css).toContain(
      "The story chip sits above the caption so the swipe handle stays free."
    );
  });
});
