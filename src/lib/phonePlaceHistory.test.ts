import { describe, expect, it } from "vitest";
import { phonePlaceHistoryLayout } from "./phonePlaceHistory";

describe("phonePlaceHistoryLayout", () => {
  it("compacts the phone place card while history is open", () => {
    expect(
      phonePlaceHistoryLayout({ viewportWidth: 390, historyOpen: true })
    ).toEqual({
      compactPlace: true,
      hidePlaceActions: true,
      hidePlaceDetails: true,
    });
  });

  it("restores the full place card when history closes", () => {
    expect(
      phonePlaceHistoryLayout({ viewportWidth: 390, historyOpen: false })
    ).toEqual({
      compactPlace: false,
      hidePlaceActions: false,
      hidePlaceDetails: false,
    });
  });

  it("leaves the laptop stack alone", () => {
    expect(
      phonePlaceHistoryLayout({ viewportWidth: 1440, historyOpen: true })
    ).toEqual({
      compactPlace: false,
      hidePlaceActions: false,
      hidePlaceDetails: false,
    });
  });
});
