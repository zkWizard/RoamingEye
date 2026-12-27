import { describe, expect, it } from "vitest";
import { phoneGlobeClearAim, phoneGlobePixelRadius } from "./phoneGlobePlace";
import {
  DESKTOP_WHOLE_EARTH_DISTANCE,
  phoneWholeEarthBand,
  phoneWholeEarthClearDistance,
  phoneWholeEarthDistance,
  wholeEarthDistance,
} from "./phoneWholeEarth";

describe("phoneWholeEarthBand", () => {
  const chrome = { top: 106, bottom: 670 };

  it("keeps the chrome band when no place card is open", () => {
    expect(phoneWholeEarthBand(chrome, null)).toEqual(chrome);
  });

  it("uses the gap under an open place card", () => {
    expect(phoneWholeEarthBand(chrome, { top: 260, bottom: 505 })).toEqual({
      top: 505,
      bottom: 670,
    });
  });

  it("uses the gap above the card when that gap is larger", () => {
    expect(phoneWholeEarthBand(chrome, { top: 520, bottom: 640 })).toEqual({
      top: 106,
      bottom: 520,
    });
  });
});

describe("phoneWholeEarthDistance", () => {
  it("pulls a phone farther out than the desktop Whole Earth stop", () => {
    const band = { top: 106, bottom: 670 };
    const distance = phoneWholeEarthDistance(45, 390, 844, band);
    expect(distance).toBeGreaterThan(DESKTOP_WHOLE_EARTH_DISTANCE);
    const radius = phoneGlobePixelRadius(45, 844, distance);
    expect(radius * 2).toBeLessThanOrEqual(390 - 32 + 1);
  });

  it("fits the globe inside the gap under the place card", () => {
    const band = phoneWholeEarthBand(
      { top: 106, bottom: 670 },
      { top: 260, bottom: 505 }
    );
    const distance = phoneWholeEarthDistance(45, 390, 844, band);
    const diameter = phoneGlobePixelRadius(45, 844, distance) * 2;
    expect(diameter).toBeLessThanOrEqual(band.bottom - band.top - 32 + 1);
  });
});

describe("phoneWholeEarthClearDistance", () => {
  it("pulls farther out when clearing the corner buttons would lift the globe into the chips", () => {
    const band = { top: 250, bottom: 670 };
    const buttons = [
      { left: 7, top: 468, right: 51, bottom: 512 },
      { left: 7, top: 518, right: 51, bottom: 562 },
      { left: 7, top: 617, right: 98, bottom: 661 },
    ];
    const plain = phoneWholeEarthDistance(45, 390, 844, band);
    const clear = phoneWholeEarthClearDistance(45, 390, 844, band, buttons);
    expect(clear).toBeGreaterThan(plain);
    const radius = phoneGlobePixelRadius(45, 844, clear);
    const top =
      phoneGlobeClearAim(band.top, band.bottom, 195, radius, buttons) - radius;
    expect(radius * 2).toBeLessThan(390);
    expect(top).toBeGreaterThanOrEqual(band.top - 0.5);
  });

  it("keeps the plain fit when no corner buttons are on screen", () => {
    const band = { top: 106, bottom: 670 };
    expect(phoneWholeEarthClearDistance(45, 390, 844, band, [])).toBe(
      phoneWholeEarthDistance(45, 390, 844, band)
    );
  });
});

describe("wholeEarthDistance", () => {
  it("keeps desktop on the fixed pullback", () => {
    expect(wholeEarthDistance(false, 5.78)).toBe(DESKTOP_WHOLE_EARTH_DISTANCE);
  });

  it("uses the phone fit when the layout measured one", () => {
    expect(wholeEarthDistance(true, 5.78)).toBe(5.78);
  });
});
