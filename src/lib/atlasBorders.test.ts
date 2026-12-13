import { describe, expect, it } from "vitest";
import {
  atlasBordersWanted,
  atlasPhotoView,
  BORDER_DESKTOP_WIDTH,
  BORDER_PHONE_WIDTH,
  borderViewportNarrowness,
  COUNTY_ARM_DISTANCE,
  COUNTY_LINE_PEAK,
  countyFadeWindow,
  countyLineOpacity,
  DETAIL_ARM_DISTANCE,
  photoCoversView,
  countryLabelOpacity,
  countryLineOpacity,
  oceanLabelOpacity,
  READABLE_LABEL_OPACITY,
  STATE_ARM_DISTANCE,
  STATE_DETAIL_FADE,
  STATE_LINE_PEAK,
  stateDetailWindow,
  stateFadeWindow,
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
    // Camera distance is 1 + altitude. The tour flies from 2.15 down to 1.85.
    expect(countryLineOpacity(3.15)).toBe(1);
    expect(countryLineOpacity(2.85)).toBe(1);
    // The regional Mediterranean shot is altitude 1.1.
    expect(countryLineOpacity(2.1)).toBe(1);
  });

  it("keeps state lines off on a regional view, on a laptop and a phone", () => {
    // Europe and North Africa together. State lines here are a mesh.
    const region = 2.1;
    expect(stateLineOpacity(region, BORDER_DESKTOP_WIDTH)).toBe(0);
    expect(stateLineOpacity(region, BORDER_PHONE_WIDTH)).toBe(0);
    expect(stateLineOpacity(region, 820)).toBe(0);
    // The Canada tour is wider than that shot, so it stays on country lines.
    expect(stateLineOpacity(3.15, BORDER_DESKTOP_WIDTH)).toBe(0);
    expect(stateLineOpacity(2.85, BORDER_PHONE_WIDTH)).toBe(0);
  });

  it("shows state lines once a state is large enough to read", () => {
    // Close-up altitude 0.16. Past both peaks.
    const close = 1.16;
    expect(stateLineOpacity(close, BORDER_DESKTOP_WIDTH)).toBe(STATE_LINE_PEAK);
    expect(stateLineOpacity(close, BORDER_PHONE_WIDTH)).toBe(STATE_LINE_PEAK);
    expect(stateLineOpacity(close)).toBe(STATE_LINE_PEAK);
  });

  it("holds state lines longer on a narrow phone than on a laptop", () => {
    const desk = stateFadeWindow(BORDER_DESKTOP_WIDTH);
    const phone = stateFadeWindow(BORDER_PHONE_WIDTH);
    expect(phone.start).toBeLessThan(desk.start);
    expect(phone.full).toBeLessThan(desk.full);
    expect(stateLineOpacity(desk.full, BORDER_DESKTOP_WIDTH)).toBe(
      STATE_LINE_PEAK
    );
    expect(stateLineOpacity(desk.full, BORDER_PHONE_WIDTH)).toBeLessThan(0.15);
    expect(stateDetailWindow(BORDER_DESKTOP_WIDTH)).toEqual(STATE_DETAIL_FADE);
    expect(stateDetailWindow(BORDER_PHONE_WIDTH).far).toBeLessThan(
      STATE_DETAIL_FADE.far
    );
  });

  it("eases state lines in, so the first hint is fainter than a straight ramp", () => {
    const { start, full } = stateFadeWindow(BORDER_DESKTOP_WIDTH);
    const mid = (start + full) / 2;
    expect(stateLineOpacity(mid, BORDER_DESKTOP_WIDTH)).toBeLessThan(
      STATE_LINE_PEAK / 2
    );
    expect(stateLineOpacity(mid, BORDER_DESKTOP_WIDTH)).toBeGreaterThan(0);
  });

  it("blends a tablet between the laptop and the phone", () => {
    expect(borderViewportNarrowness(BORDER_DESKTOP_WIDTH)).toBe(0);
    expect(borderViewportNarrowness(BORDER_PHONE_WIDTH)).toBe(1);
    expect(borderViewportNarrowness(Number.NaN)).toBe(0);
    const mid = borderViewportNarrowness(820);
    expect(mid).toBeGreaterThan(0.4);
    expect(mid).toBeLessThan(0.6);
    const tablet = stateFadeWindow(820).start;
    expect(tablet).toBeLessThan(stateFadeWindow(BORDER_DESKTOP_WIDTH).start);
    expect(tablet).toBeGreaterThan(stateFadeWindow(BORDER_PHONE_WIDTH).start);
  });

  it("fetches state lines after the regional view and before they fade in", () => {
    const desk = stateFadeWindow(BORDER_DESKTOP_WIDTH);
    expect(STATE_ARM_DISTANCE).toBeLessThan(2.1);
    expect(STATE_ARM_DISTANCE).toBeGreaterThan(desk.start);
    expect(DETAIL_ARM_DISTANCE).toBeGreaterThan(STATE_DETAIL_FADE.far);
    expect(DETAIL_ARM_DISTANCE).toBeLessThan(STATE_ARM_DISTANCE);
  });

  it("crossfades the two state meshes so they are never both fully on", () => {
    const wide = stateMeshOpacity(1.5, BORDER_DESKTOP_WIDTH);
    expect(wide.detail).toBe(0);
    expect(wide.coarse).toBeCloseTo(
      stateLineOpacity(1.5, BORDER_DESKTOP_WIDTH)
    );
    expect(wide.coarse).toBeGreaterThan(0);

    const close = stateMeshOpacity(1.16, BORDER_DESKTOP_WIDTH);
    expect(close.coarse).toBe(0);
    expect(close.detail).toBeCloseTo(STATE_LINE_PEAK);

    const mid = (STATE_DETAIL_FADE.far + STATE_DETAIL_FADE.near) / 2;
    const handoff = stateMeshOpacity(mid, BORDER_DESKTOP_WIDTH);
    const strength = stateLineOpacity(mid, BORDER_DESKTOP_WIDTH);
    expect(handoff.coarse).toBeGreaterThan(0);
    expect(handoff.detail).toBeGreaterThan(0);
    expect(handoff.coarse).toBeLessThan(strength);
    expect(handoff.detail).toBeLessThan(strength);
    expect(handoff.coarse + handoff.detail).toBeCloseTo(strength);
  });

  it("keeps county lines off at a state close-up and on once a state fills the frame", () => {
    expect(countyLineOpacity(1.16, BORDER_DESKTOP_WIDTH)).toBe(0);
    expect(countyLineOpacity(1.16, BORDER_PHONE_WIDTH)).toBe(0);
    expect(countyLineOpacity(1.01, BORDER_DESKTOP_WIDTH)).toBe(
      COUNTY_LINE_PEAK
    );
    expect(countyLineOpacity(1.01, BORDER_PHONE_WIDTH)).toBe(COUNTY_LINE_PEAK);
    const desk = countyFadeWindow(BORDER_DESKTOP_WIDTH);
    const phone = countyFadeWindow(BORDER_PHONE_WIDTH);
    expect(phone.full).toBeLessThan(desk.full);
    expect(countyLineOpacity(desk.full, BORDER_PHONE_WIDTH)).toBeLessThan(
      COUNTY_LINE_PEAK
    );
    // The fetch leads the fade, and the state close-up is already inside it
    // while the lines themselves are still off.
    expect(COUNTY_ARM_DISTANCE).toBeGreaterThan(desk.start);
    expect(COUNTY_ARM_DISTANCE).toBeGreaterThan(1.16);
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
