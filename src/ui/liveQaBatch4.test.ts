import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isBenignGlobeError } from "../lib/net";
import { hashPictureFields } from "../lib/hashPicture";
import {
  phonePlaceHistoryLayout,
  phoneSearchOpensHistory,
} from "../lib/phonePlaceHistory";
import { decodeViewState, encodeViewState } from "../lib/viewState";

const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const toast = readFileSync(new URL("./ErrorToast.ts", import.meta.url), "utf8");
const discover = readFileSync(
  new URL("./discoverBoot.ts", import.meta.url),
  "utf8"
);
const main = readFileSync(new URL("../main.ts", import.meta.url), "utf8");

describe("Batch 4 live QA guards", () => {
  it("filters ResizeObserver loop noise before the error chip", () => {
    expect(
      isBenignGlobeError(
        "Something went wrong: ResizeObserver loop completed with undelivered notifications."
      )
    ).toBe(true);
    expect(
      isBenignGlobeError(new Error("ResizeObserver loop limit exceeded"))
    ).toBe(true);
    expect(toast).toContain("if (isBenignGlobeError(message)) return;");
    expect(main).toContain(
      "if (isBenignGlobeError(e.error) || isBenignGlobeError(e.message)) return;"
    );
  });

  it("keeps a city search hash on the satellite photo the picker shows", () => {
    const fields = hashPictureFields({ layer: "ndvi", photoShowing: true });
    const hash = encodeViewState({
      ...fields,
      camera: { lat: 35.68, lon: 139.76, alt: 0.04 },
    });
    expect(hash).toContain("photo=1");
    expect(hash).not.toContain("layer=ndvi");
    expect(decodeViewState(`#${hash}`).photo).toBe(true);
    expect(main).toContain("photoShowingOnDock");
    expect(main).toContain("scheduleHashSync()");
  });

  it("keeps phone day weather on the full place card until history opens", () => {
    expect(phoneSearchOpensHistory(390)).toBe(false);
    expect(
      phonePlaceHistoryLayout({ viewportWidth: 390, historyOpen: false })
        .showDayWeather
    ).toBe(true);
    expect(
      phonePlaceHistoryLayout({ viewportWidth: 390, historyOpen: true })
        .showDayWeather
    ).toBe(false);
    expect(main).toContain("phoneSearchOpensHistory(window.innerWidth)");
    expect(css).toMatch(
      /body:has\(\.place-insights\.is-open\)[\s\S]*searched-place__today/
    );
  });

  it("leaves Surprise me tappable on a phone and the welcome line off Draw region", () => {
    expect(discover).toContain(
      'const PARK_PHONE = ["#tours-open", "#happening-now"] as const;'
    );
    expect(css).toMatch(
      /@media \(max-width: 540px\) \{[\s\S]*\.surprise-me \{[\s\S]*opacity: 1;/
    );
    expect(css).toMatch(/#app\.is-welcome \.stories \{\s*top: 7\.7rem;/);
  });
});
