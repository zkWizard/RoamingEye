import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cancelCityWarm,
  cityLikePlace,
  cityWarmCap,
  cityWarmPlan,
  cityWarmUrls,
  esriTileUrl,
  flightTilePlan,
  flightTileUrls,
  imageryZoom,
  slippyTileAt,
  warmCityPhoto,
} from "./flightTiles";

describe("imageryZoom", () => {
  it("asks for a finer zoom as the ground gets closer", () => {
    const orbit = imageryZoom(8000, 48);
    const city = imageryZoom(30, 48);
    expect(city).toBeGreaterThan(orbit);
    expect(city).toBeLessThanOrEqual(18);
    expect(orbit).toBeGreaterThanOrEqual(2);
  });

  it("stays finite for a bad pixel size", () => {
    expect(imageryZoom(0, 10)).toBe(2);
    expect(imageryZoom(Number.NaN, 10)).toBe(2);
  });
});

describe("flightTilePlan", () => {
  it("covers Paris with a short Esri list and wraps the date line", () => {
    const paris = flightTilePlan(48.86, 2.35, 40);
    expect(paris.length).toBeGreaterThan(4);
    expect(paris.length).toBeLessThanOrEqual(18);
    const urls = flightTileUrls(48.86, 2.35, 40);
    expect(urls[0]).toMatch(
      /^https:\/\/server\.arcgisonline\.com\/ArcGIS\/rest\/services\/World_Imagery\/MapServer\/tile\/\d+\/\d+\/\d+$/
    );
    const edge = slippyTileAt(0, 179.9, 3);
    expect(edge.x).toBeGreaterThanOrEqual(0);
    expect(edge.x).toBeLessThan(8);
    expect(esriTileUrl(edge)).toContain(`/${edge.z}/${edge.y}/${edge.x}`);
  });

  it("includes a coarser zoom than the one the landing draws", () => {
    const tiles = flightTilePlan(35.68, 139.69, 25);
    const zooms = new Set(tiles.map((tile) => tile.z));
    expect(zooms.size).toBeGreaterThan(1);
  });

  it("asks for the centre tile before the ring around it", () => {
    const tiles = flightTilePlan(35.68, 139.69, 25);
    const first = tiles[0];
    const centre = slippyTileAt(35.68, 139.69, first.z);
    expect(first).toEqual(centre);
  });
});

describe("cityWarmPlan", () => {
  it("loads a middle zoom before the street tiles", () => {
    const tiles = cityWarmPlan(35.687, 139.7495);
    expect(tiles.length).toBeGreaterThan(4);
    expect(tiles.length).toBeLessThanOrEqual(cityWarmCap());
    const middle = tiles[0]?.z ?? 0;
    const fine = Math.max(...tiles.map((tile) => tile.z));
    expect(fine).toBeGreaterThan(middle);
    expect(tiles[0]).toEqual(slippyTileAt(35.687, 139.7495, middle));
    const firstFine = tiles.findIndex((tile) => tile.z === fine);
    expect(firstFine).toBeGreaterThan(0);
  });

  it("keeps a phone warm list smaller than a laptop list", () => {
    const phone = cityWarmPlan(30.2672, -97.7431, { phone: true });
    const desk = cityWarmPlan(30.2672, -97.7431, { phone: false });
    expect(phone.length).toBeLessThanOrEqual(cityWarmCap({ phone: true }));
    expect(phone.length).toBeLessThanOrEqual(desk.length);
    expect(cityWarmCap({ phone: true })).toBeLessThan(cityWarmCap());
  });

  it("warms only a few tiles while a city row is highlighted", () => {
    const hover = cityWarmPlan(35.687, 139.7495, { highlight: true });
    const picked = cityWarmPlan(35.687, 139.7495);
    expect(hover.length).toBeLessThanOrEqual(cityWarmCap({ highlight: true }));
    expect(hover.length).toBeLessThan(picked.length);
    expect(cityWarmUrls(35.687, 139.7495, { highlight: true })[0]).toMatch(
      /\/tile\/\d+\/\d+\/\d+$/
    );
  });

  it("warms the zoom a close flight will actually use", () => {
    const city = cityWarmPlan(35.687, 139.7495);
    const higher = cityWarmPlan(35.687, 139.7495, { metresPerPixel: 40 });
    const cityFine = Math.max(...city.map((tile) => tile.z));
    const higherFine = Math.max(...higher.map((tile) => tile.z));
    expect(higherFine).toBe(imageryZoom(40, 35.687));
    expect(higherFine).toBeLessThan(cityFine);
    const higherMiddle = higher[0];
    expect(higherMiddle?.z).toBe(Math.max(2, higherFine - 2));
    expect(higherMiddle).toEqual(
      slippyTileAt(35.687, 139.7495, higherMiddle?.z ?? 0)
    );
  });
});

describe("cityLikePlace", () => {
  it("treats a city box as a close-up and a state as a wide view", () => {
    expect(cityLikePlace([35.677, 35.697, 139.7395, 139.7595])).toBe(true);
    expect(cityLikePlace(null)).toBe(true);
    expect(cityLikePlace([25.8, 36.5, -106.6, -93.5])).toBe(false);
  });
});

describe("warmCityPhoto", () => {
  afterEach(async () => {
    cancelCityWarm();
    await Promise.resolve();
    vi.unstubAllGlobals();
  });

  it("fetches the bounded city list and ignores a failed tile", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (String(url).includes("/tile/")) {
        return new Response(null, { status: 200 });
      }
      throw new Error("offline");
    });
    vi.stubGlobal("fetch", fetchMock);
    warmCityPhoto(35.687, 139.7495, { phone: true });
    await vi.waitFor(() => {
      expect(fetchMock.mock.calls.length).toBeGreaterThan(0);
    });
    expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(
      cityWarmCap({ phone: true })
    );
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "World_Imagery/MapServer/tile/"
    );
  });

  it("keeps the highlight warm when that same city is chosen", async () => {
    const signals: AbortSignal[] = [];
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.signal) signals.push(init.signal);
      await gate;
      return new Response(null, { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    warmCityPhoto(35.687, 139.7495, { highlight: true });
    await vi.waitFor(() => {
      expect(signals.length).toBeGreaterThan(0);
    });
    const held = signals[0];
    // Closing the list asks to cancel, then the pick keeps this city.
    cancelCityWarm();
    warmCityPhoto(35.687, 139.7495);
    await Promise.resolve();
    expect(held?.aborted).toBe(false);
    release?.();
    await vi.waitFor(() => {
      expect(fetchMock.mock.calls.length).toBeGreaterThan(
        cityWarmCap({ highlight: true })
      );
    });
    expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(cityWarmCap());
  });

  it("stops a highlight warm when the list closes without a pick", async () => {
    const signals: AbortSignal[] = [];
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      if (init?.signal) signals.push(init.signal);
      return new Promise<Response>(() => {
        // Hold the request open so the close can abort it.
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    warmCityPhoto(35.687, 139.7495, { highlight: true });
    await vi.waitFor(() => {
      expect(signals.length).toBeGreaterThan(0);
    });
    cancelCityWarm();
    await Promise.resolve();
    expect(signals.every((signal) => signal.aborted)).toBe(true);
  });
});
