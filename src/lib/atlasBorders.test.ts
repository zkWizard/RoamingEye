import { describe, expect, it } from "vitest";
import {
  atlasBordersWanted,
  atlasPhotoView,
  photoCoversView,
  countryLabelOpacity,
  countryLineOpacity,
  oceanLabelOpacity,
  READABLE_LABEL_OPACITY,
  STATE_DETAIL_FADE,
  stateLineOpacity,
  stateMeshOpacity,
} from "./atlasBorders";

describe("atlas border policy", () => {
  it("draws lines on a data layer and leaves the true-colour photo clear", () => {
    expect(atlasBordersWanted("auto", false)).toBe(true);
    expect(atlasBordersWanted("auto", true)).toBe(false);
  });

  it("lets an explicit choice win on either picture", () => {
    expect(atlasBordersWanted("on", true)).toBe(true);
    expect(atlasBordersWanted("off", false)).toBe(false);
  });

  it("treats Today's Earth and a faded close zoom as the photo", () => {
    expect(
      atlasPhotoView({ todayEarth: true, dataCover: 1, wasPhoto: false })
    ).toBe(true);
    expect(
      atlasPhotoView({ todayEarth: false, dataCover: 0.1, wasPhoto: false })
    ).toBe(true);
    expect(
      atlasPhotoView({ todayEarth: false, dataCover: 1, wasPhoto: false })
    ).toBe(false);
  });

  it("keeps a whole-Earth month as data, not a satellite photo", () => {
    expect(photoCoversView(1, false)).toBe(false);
    expect(photoCoversView(0, false)).toBe(true);
  });

  it("does not flicker when the fade sits between the two gates", () => {
    expect(
      atlasPhotoView({ todayEarth: false, dataCover: 0.35, wasPhoto: true })
    ).toBe(true);
    expect(
      atlasPhotoView({ todayEarth: false, dataCover: 0.35, wasPhoto: false })
    ).toBe(false);
  });
});

describe("atlas line fade", () => {
  it("keeps country lines strong on the Canada smoke shots", () => {
    // Camera distance is 1 + altitude. The tour flies from 2.15 down to 1.5.
    expect(countryLineOpacity(3.15)).toBe(1);
    expect(countryLineOpacity(2.5)).toBe(1);
  });

  it("brings states in on the closer Canada shot and not the wide one", () => {
    expect(stateLineOpacity(3.15)).toBe(0);
    expect(stateLineOpacity(2.5)).toBeGreaterThan(0.35);
    expect(stateLineOpacity(2.3)).toBeCloseTo(0.62);
  });

  it("crossfades the two state meshes so they are never both fully on", () => {
    const wide = stateMeshOpacity(2.5);
    expect(wide.detail).toBe(0);
    expect(wide.coarse).toBeCloseTo(stateLineOpacity(2.5));

    const close = stateMeshOpacity(1.31);
    expect(close.coarse).toBe(0);
    expect(close.detail).toBeCloseTo(stateLineOpacity(1.31));

    const mid = (STATE_DETAIL_FADE.far + STATE_DETAIL_FADE.near) / 2;
    const handoff = stateMeshOpacity(mid);
    const strength = stateLineOpacity(mid);
    expect(handoff.coarse).toBeGreaterThan(0);
    expect(handoff.detail).toBeGreaterThan(0);
    expect(handoff.coarse).toBeLessThan(strength);
    expect(handoff.detail).toBeLessThan(strength);
    expect(handoff.coarse + handoff.detail).toBeCloseTo(strength);
  });

  it("names countries on those shots and oceans only on a hemisphere", () => {
    expect(countryLabelOpacity(2.5)).toBe(1);
    expect(countryLabelOpacity(3.15)).toBe(1);
    // A country search stops near 2.8. Tour frames top out at 3.15.
    expect(oceanLabelOpacity(2.5)).toBe(0);
    expect(oceanLabelOpacity(2.8)).toBe(0);
    expect(oceanLabelOpacity(3.15)).toBe(0);
    // Boot view and the wide Atlantic shot are fully named.
    expect(oceanLabelOpacity(3.2)).toBe(0.9);
    expect(oceanLabelOpacity(3.4)).toBe(0.9);
    expect(oceanLabelOpacity(3.5)).toBe(0.9);
    const wide = oceanLabelOpacity(3.5) * countryLineOpacity(3.5);
    expect(wide).toBeGreaterThanOrEqual(READABLE_LABEL_OPACITY);
  });

  it("fades ocean names across a short band, not a long ramp", () => {
    const mid = oceanLabelOpacity(3.17);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(READABLE_LABEL_OPACITY);
    expect(oceanLabelOpacity(3.2) - mid).toBeGreaterThan(0.4);
  });
});
