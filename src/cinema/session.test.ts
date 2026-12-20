import { describe, expect, it } from "vitest";
import { cinemaChromeFlag, cinemaChromeHidden } from "./chrome";
import { CINEMA_HOLD_MS, CinemaSession } from "./session";
import { CINEMA_VISTA_COUNT, CINEMA_VISTAS, cinemaCaptionLine } from "./vistas";

describe("CinemaSession", () => {
  it("enters on the first view and hides the usual chrome", () => {
    const session = new CinemaSession(CINEMA_VISTA_COUNT);
    expect(session.snapshot()).toEqual({
      active: false,
      paused: false,
      index: 0,
      chromeHidden: false,
    });
    expect(session.enter()).toEqual({
      active: true,
      paused: false,
      index: 0,
      chromeHidden: true,
    });
  });

  it("exits and puts the chrome back", () => {
    const session = new CinemaSession(4);
    session.enter();
    session.next();
    expect(session.exit()).toEqual({
      active: false,
      paused: false,
      index: 1,
      chromeHidden: false,
    });
  });

  it("leaves on Escape only while Cinema mode is on", () => {
    const session = new CinemaSession(4);
    expect(session.escape()).toBe(false);
    session.enter();
    expect(session.escape()).toBe(true);
    expect(session.snapshot().active).toBe(false);
    expect(session.snapshot().chromeHidden).toBe(false);
  });

  it("cycles next and previous, wrapping the playlist", () => {
    const session = new CinemaSession(3);
    session.enter();
    expect(session.next().index).toBe(1);
    expect(session.next().index).toBe(2);
    expect(session.next().index).toBe(0);
    expect(session.prev().index).toBe(2);
    expect(session.prev().index).toBe(1);
  });

  it("auto-advances after the hold, and pause stops the clock", () => {
    const session = new CinemaSession(3);
    session.enter();
    expect(session.tick(CINEMA_HOLD_MS - 1)).toBe(false);
    expect(session.snapshot().index).toBe(0);
    expect(session.tick(1)).toBe(true);
    expect(session.snapshot().index).toBe(1);

    session.pause();
    expect(session.snapshot().paused).toBe(true);
    expect(session.tick(CINEMA_HOLD_MS * 2)).toBe(false);
    expect(session.snapshot().index).toBe(1);

    session.resume();
    expect(session.snapshot().paused).toBe(false);
    expect(session.tick(CINEMA_HOLD_MS)).toBe(true);
    expect(session.snapshot().index).toBe(2);
  });

  it("toggles pause and resume without leaving Cinema mode", () => {
    const session = new CinemaSession(3);
    session.enter();
    expect(session.togglePause().paused).toBe(true);
    expect(session.togglePause().paused).toBe(false);
    expect(session.snapshot().active).toBe(true);
  });
});

describe("cinema chrome", () => {
  it("hides chrome only while Cinema mode is active", () => {
    expect(cinemaChromeHidden(false)).toBe(false);
    expect(cinemaChromeHidden(true)).toBe(true);
    expect(cinemaChromeFlag(true)).toBe("1");
    expect(cinemaChromeFlag(false)).toBeUndefined();
  });
});

describe("cinema vistas", () => {
  it("holds at least 15 iconic views with plain captions", () => {
    expect(CINEMA_VISTA_COUNT).toBeGreaterThanOrEqual(15);
    const ids = new Set<string>();
    for (const vista of CINEMA_VISTAS) {
      expect(ids.has(vista.id), vista.id).toBe(false);
      ids.add(vista.id);
      expect(vista.lat).toBeGreaterThanOrEqual(-90);
      expect(vista.lat).toBeLessThanOrEqual(90);
      expect(vista.lon).toBeGreaterThanOrEqual(-180);
      expect(vista.lon).toBeLessThanOrEqual(180);
      expect(vista.distance).toBeGreaterThan(1.4);
      expect(vista.caption.includes("\u2014"), vista.id).toBe(false);
      expect(cinemaCaptionLine(vista)).toContain(vista.name);
      expect(cinemaCaptionLine(vista)).toContain(vista.region);
    }
    const names = CINEMA_VISTAS.map((vista) => vista.name);
    for (const needed of [
      "Himalayas",
      "Sahara Eye",
      "Great Barrier Reef",
      "Amazon Basin",
      "Iceland glaciers",
      "Nile Delta",
      "Patagonia",
      "Grand Canyon",
      "Tokyo Bay",
      "Maldives",
      "The Alps",
      "Northern Norway",
    ]) {
      expect(names).toContain(needed);
    }
  });
});
