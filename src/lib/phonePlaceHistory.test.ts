import { describe, expect, it } from "vitest";
import {
  phonePlaceHistoryLayout,
  phoneSearchOpensHistory,
} from "./phonePlaceHistory";

describe("phonePlaceHistoryLayout", () => {
  it("compacts the phone place card while history is open", () => {
    expect(
      phonePlaceHistoryLayout({ viewportWidth: 390, historyOpen: true })
    ).toEqual({
      compactPlace: true,
      hidePlaceActions: true,
      hidePlaceDetails: true,
      showDayWeather: false,
    });
  });

  it("restores the full place card when history closes", () => {
    expect(
      phonePlaceHistoryLayout({ viewportWidth: 390, historyOpen: false })
    ).toEqual({
      compactPlace: false,
      hidePlaceActions: false,
      hidePlaceDetails: false,
      showDayWeather: true,
    });
  });

  it("leaves the laptop stack alone", () => {
    expect(
      phonePlaceHistoryLayout({ viewportWidth: 1440, historyOpen: true })
    ).toEqual({
      compactPlace: false,
      hidePlaceActions: false,
      hidePlaceDetails: false,
      showDayWeather: true,
    });
  });

  it("keeps a phone city search on the full place card until history is asked for", () => {
    expect(phoneSearchOpensHistory(390)).toBe(false);
    expect(phoneSearchOpensHistory(1280)).toBe(true);
  });
});
