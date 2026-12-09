import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { storyById } from "./stories";
import {
  phoneDockShowsScale,
  shouldOfferWelcome,
  WELCOME_STORY_ID,
  type WelcomeSignals,
} from "./firstVisit";

const fresh: WelcomeSignals = {
  welcomed: false,
  hasSessionLayer: false,
  hash: "",
  search: "",
};

describe("shouldOfferWelcome", () => {
  it("offers the welcome on a bare first visit", () => {
    expect(shouldOfferWelcome(fresh)).toBe(true);
    expect(shouldOfferWelcome({ ...fresh, hash: "#" })).toBe(true);
    expect(shouldOfferWelcome({ ...fresh, search: "?" })).toBe(true);
  });

  it("stays quiet for a returning visitor", () => {
    expect(shouldOfferWelcome({ ...fresh, welcomed: true })).toBe(false);
    expect(shouldOfferWelcome({ ...fresh, hasSessionLayer: true })).toBe(false);
  });

  it("stays quiet when the URL already carries a view or a query", () => {
    expect(
      shouldOfferWelcome({
        ...fresh,
        hash: "#story=saharan-dust-2020",
      })
    ).toBe(false);
    expect(
      shouldOfferWelcome({
        ...fresh,
        hash: "#layer=snow&t=2024-01&lat=70&lon=-40&alt=1.6",
      })
    ).toBe(false);
    expect(shouldOfferWelcome({ ...fresh, search: "?ref=friend" })).toBe(false);
  });
});

describe("phoneDockShowsScale", () => {
  it("opens an upright phone once the welcome is gone", () => {
    expect(
      phoneDockShowsScale({ width: 390, height: 844, welcome: false })
    ).toBe(true);
    expect(
      phoneDockShowsScale({ width: 540, height: 461, welcome: false })
    ).toBe(true);
  });

  it("keeps the short bar during the welcome and on a short window", () => {
    expect(
      phoneDockShowsScale({ width: 390, height: 844, welcome: true })
    ).toBe(false);
    expect(
      phoneDockShowsScale({ width: 390, height: 460, welcome: false })
    ).toBe(false);
    expect(
      phoneDockShowsScale({ width: 844, height: 390, welcome: false })
    ).toBe(false);
    expect(
      phoneDockShowsScale({ width: 1440, height: 900, welcome: false })
    ).toBe(false);
  });
});

describe("welcome story", () => {
  it("names a story the app can play", () => {
    const story = storyById(WELCOME_STORY_ID);
    expect(story?.layer).toBe("ndvi");
    expect(story?.title.length).toBeGreaterThan(0);
  });
});

describe("welcome copy", () => {
  const html = readFileSync(
    new URL("../../index.html", import.meta.url),
    "utf8"
  );
  const start = html.indexOf('id="intro"');
  const end = html.indexOf('id="compare-divider"');
  const block = html.slice(start, end);

  it("uses the plain example lines and the slider hint", () => {
    expect(block).toContain("Houston vs Austin rainfall");
    expect(block).toContain("Watch the Arctic ice");
    expect(block).toContain("Then vs now: a fast-growing city");
    expect(block).toContain(
      "Earth from satellites. Watch the green spread north, or try a place."
    );
    expect(block).toContain("Earth from satellites. Try one of these.");
    expect(html).toContain("Slide this bar to move through the years");
  });

  it("has no em dash", () => {
    expect(block).not.toMatch(/\u2014/);
  });
});
