import { describe, expect, it } from "vitest";
import { WONDERS } from "./deck";
import { WonderDeck } from "./shuffle";
import {
  closedWonderUi,
  hideWonderUi,
  showWonderUi,
  wonderAnnounce,
  WONDER_CARD_COPY,
} from "./uiState";

describe("wonder card UI state", () => {
  const first = WONDERS[0];
  const second = WONDERS[1];

  it("starts closed with no wonder", () => {
    expect(closedWonderUi()).toEqual({ open: false, wonder: null });
  });

  it("opens on the landed wonder with the everyday card actions", () => {
    const state = showWonderUi(first);
    expect(state.open).toBe(true);
    expect(state.wonder?.name).toBe(first.name);
    expect(state.wonder?.region).toBe(first.region);
    expect(state.wonder?.blurb).toBe(first.blurb);
    expect(WONDER_CARD_COPY.another).toBe("Another surprise");
    expect(WONDER_CARD_COPY.share).toBe("Share this spot");
    expect(WONDER_CARD_COPY.overTime).toBe("See it over time");
    expect(WONDER_CARD_COPY.close).toBe("Close");
  });

  it("jumps to another wonder without closing the card", () => {
    const open = showWonderUi(first);
    const next = showWonderUi(second);
    expect(open.open).toBe(true);
    expect(next.open).toBe(true);
    expect(next.wonder?.id).toBe(second.id);
    expect(next.wonder?.id).not.toBe(open.wonder?.id);
  });

  it("closes cleanly and can announce the place", () => {
    const closed = hideWonderUi(showWonderUi(first));
    expect(closed.open).toBe(false);
    expect(closed.wonder?.id).toBe(first.id);
    expect(wonderAnnounce(first)).toBe(`${first.name}, ${first.region}`);
  });

  it("pairs Another surprise with the no-repeat deck", () => {
    const deck = new WonderDeck(WONDERS, () => 0.42);
    let state = closedWonderUi();
    const seen = new Set<string>();
    for (let i = 0; i < 4; i++) {
      const wonder = deck.next();
      state = showWonderUi(wonder);
      expect(state.open).toBe(true);
      expect(seen.has(wonder.id)).toBe(false);
      seen.add(wonder.id);
    }
    state = hideWonderUi(state);
    expect(state.open).toBe(false);
    expect(seen.size).toBe(4);
  });
});
