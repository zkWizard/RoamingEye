import { describe, it, expect } from "vitest";
import {
  candidateDates,
  compositeScene,
  coverageScore,
  stretchTrueColor,
  formatSceneSelectionStatus,
  cropOpaqueScene,
  frameFromMask,
  mapWithConcurrency,
  maskFromPixels,
  monthProbeOrder,
  closeUpCloudNote,
  cloudDonorDay,
  leadWithClearDay,
  plainMosaicStatus,
  plainSceneStatus,
  preferClearDay,
  SCENE_LAYERS,
  scenePartialFill,
  sceneGapFraction,
  sceneNeedsLandsat,
  sceneCloudSettled,
  sceneProbeFilled,
  sceneUnclearFraction,
  selectMosaic,
  withCloudDonor,
  type DayCoverage,
} from "./sceneSelection";

describe("scenePartialFill", () => {
  const day = (cover: number, clear: number): DayCoverage => ({
    layer: SCENE_LAYERS[0],
    date: "2026-11-05",
    mask: new Uint8Array([1]),
    cover,
    clear,
  });

  it("hands the first close-up day to the partial callback only when it is mostly clear", () => {
    const reported: string[] = [];
    const onPartial = (fill: { passes: { date: string }[] }): void => {
      reported.push(fill.passes[0]?.date ?? "");
    };
    const cloudy = scenePartialFill(day(0.8, 0.2));
    const thin = scenePartialFill(day(0.4, 0.4));
    const clear = scenePartialFill(day(0.8, 0.6));
    if (cloudy) onPartial(cloudy);
    if (thin) onPartial(thin);
    if (clear) onPartial(clear);
    expect(cloudy).toBeNull();
    expect(thin).toBeNull();
    expect(reported).toEqual(["2026-11-05"]);
    expect(clear?.frame).toBeNull();
  });
});

describe("candidateDates", () => {
  it("samples ~every third day, zero-padded", () => {
    const dates = candidateDates({ year: 2024, month: 3 });
    expect(dates).toHaveLength(10);
    expect(dates[0]).toBe("2024-03-02");
    expect(dates.at(-1)).toBe("2024-03-29");
    expect(dates).toContain("2024-03-14");
  });

  it("never probes an impossible February date", () => {
    expect(candidateDates({ year: 2023, month: 2 })).toEqual([
      "2023-02-02",
      "2023-02-05",
      "2023-02-08",
      "2023-02-11",
      "2023-02-14",
      "2023-02-17",
      "2023-02-20",
      "2023-02-23",
      "2023-02-26",
    ]);
  });

  it("includes February 29 when the acquisition month is a leap year", () => {
    expect(candidateDates({ year: 2024, month: 2 }).at(-1)).toBe("2024-02-29");
  });
});

describe("coverageScore", () => {
  const buffer = (rgb: [number, number, number], count: number) => {
    const px = new Uint8ClampedArray(count * 4);
    for (let i = 0; i < count; i++) {
      px[i * 4] = rgb[0];
      px[i * 4 + 1] = rgb[1];
      px[i * 4 + 2] = rgb[2];
      px[i * 4 + 3] = 255;
    }
    return px;
  };

  it("scores all-black (no-data) near zero", () => {
    expect(coverageScore(buffer([0, 0, 0], 100))).toBeCloseTo(0);
  });

  it("scores blown-out cloud near zero", () => {
    expect(coverageScore(buffer([255, 255, 255], 100))).toBeCloseTo(0);
  });

  it("scores normal terrain high", () => {
    expect(coverageScore(buffer([90, 110, 70], 100))).toBeCloseTo(1);
  });

  it("scores a half-covered scene around 0.5", () => {
    const half = new Uint8ClampedArray([
      ...buffer([90, 110, 70], 50),
      ...buffer([0, 0, 0], 50),
    ]);
    expect(coverageScore(half)).toBeCloseTo(0.5);
  });
});

describe("mapWithConcurrency", () => {
  it("preserves input order while bounding simultaneously active work", async () => {
    let active = 0;
    let peakActive = 0;
    const values = await mapWithConcurrency([3, 1, 4, 1, 5], 2, async (n) => {
      active++;
      peakActive = Math.max(peakActive, active);
      await Promise.resolve();
      active--;
      return n * 10;
    });

    expect(values).toEqual([30, 10, 40, 10, 50]);
    expect(peakActive).toBe(2);
  });

  it("uses one worker for an invalid concurrency limit", async () => {
    let active = 0;
    let peakActive = 0;
    await mapWithConcurrency([1, 2], 0, async (n) => {
      active++;
      peakActive = Math.max(peakActive, active);
      await Promise.resolve();
      active--;
      return n;
    });
    expect(peakActive).toBe(1);
  });
});

describe("formatSceneSelectionStatus", () => {
  it("labels thumbnail screening without presenting it as spatial coverage", () => {
    expect(
      formatSceneSelectionStatus({
        layer: SCENE_LAYERS[0],
        date: "2024-08-05",
        score: 0.276,
      })
    ).toBe(
      "Sentinel-2 · HLS S30 · 30 m · 2024-08-05 · 28% usable thumbnail signal (screening only)"
    );
  });

  it("names the satellite and the day for the close-up chip", () => {
    expect(
      plainSceneStatus({
        layer: SCENE_LAYERS[0],
        date: "2024-08-05",
        score: 0.276,
      })
    ).toBe("Sentinel-2 photo, 5 Aug 2024");
    expect(
      plainSceneStatus({
        layer: SCENE_LAYERS[1],
        date: "2024-02-29",
        score: Number.NaN,
      })
    ).toBe("Landsat photo, 29 Feb 2024");
  });

  it("names the day the close-up shows", () => {
    expect(
      plainMosaicStatus([
        { layer: SCENE_LAYERS[0], date: "2026-11-14", clear: 0.4 },
      ])
    ).toBe("Sentinel-2 photo, 14 Nov 2026");
    expect(
      plainMosaicStatus([
        { layer: SCENE_LAYERS[0], date: "2026-11-14", clear: 0.4 },
        { layer: SCENE_LAYERS[0], date: "2026-11-05", clear: 0.5 },
      ])
    ).toBe("Sentinel-2 photo, 14 Nov 2026");
    expect(
      plainMosaicStatus([
        { layer: SCENE_LAYERS[1], date: "2026-11-08", clear: 0.3 },
        { layer: SCENE_LAYERS[0], date: "2026-11-05", clear: 0.4 },
      ])
    ).toBe("Landsat photo, 8 Nov 2026");
  });

  it("does not invent a percent for an invalid score", () => {
    expect(
      formatSceneSelectionStatus({
        layer: SCENE_LAYERS[1],
        date: "2024-08-05",
        score: Number.NaN,
      })
    ).toContain("usable thumbnail signal unavailable (screening only)");
  });
});

function day(
  mask: Uint8Array,
  clear: number,
  date = "2026-11-05"
): DayCoverage {
  let photo = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i]) photo++;
  return {
    layer: SCENE_LAYERS[0],
    date,
    mask,
    cover: photo / mask.length,
    clear,
  };
}

describe("scene probe stop", () => {
  it("keeps asking while the photographed ground is still cloudy", () => {
    expect(
      sceneProbeFilled({
        finished: 10,
        gridSize: 10,
        photo: 80,
        clear: 20,
        total: 100,
      })
    ).toBe(false);
  });

  it("stops after the sample once the land that was seen is clear", () => {
    expect(
      sceneProbeFilled({
        finished: 10,
        gridSize: 10,
        photo: 70,
        clear: 65,
        total: 100,
      })
    ).toBe(true);
    expect(
      sceneProbeFilled({
        finished: 3,
        gridSize: 10,
        photo: 70,
        clear: 65,
        total: 100,
      })
    ).toBe(false);
  });

  it("asks Landsat for a hole or for cloud, and skips it when Sentinel is clear", () => {
    expect(sceneNeedsLandsat(0.4, 0.95)).toBe(true);
    expect(sceneNeedsLandsat(0.99, 0.4)).toBe(true);
    expect(sceneNeedsLandsat(0.99, 0.95)).toBe(false);
  });

  it("keeps asking after the sample while cloud rectangles remain", () => {
    expect(
      sceneCloudSettled({
        finished: 10,
        gridSize: 10,
        photo: 100,
        clear: 91,
        total: 100,
      })
    ).toBe(false);
    expect(
      sceneCloudSettled({
        finished: 10,
        gridSize: 10,
        photo: 100,
        clear: 98,
        total: 100,
      })
    ).toBe(false);
    expect(
      sceneCloudSettled({
        finished: 10,
        gridSize: 10,
        photo: 100,
        clear: 99,
        total: 100,
      })
    ).toBe(false);
    expect(
      sceneCloudSettled({
        finished: 10,
        gridSize: 10,
        photo: 100,
        clear: 100,
        total: 100,
      })
    ).toBe(true);
    expect(
      sceneCloudSettled({
        finished: 3,
        gridSize: 10,
        photo: 50,
        clear: 49,
        total: 100,
      })
    ).toBe(false);
  });
});

describe("monthProbeOrder", () => {
  it("asks the sampled days first, then the days between them", () => {
    const order = monthProbeOrder({ year: 2026, month: 11 });
    expect(order).toHaveLength(30);
    expect(order.slice(0, 10)).toEqual(
      candidateDates({ year: 2026, month: 11 })
    );
    expect(new Set(order).size).toBe(30);
    expect(order).toContain("2026-11-01");
    expect(order).toContain("2026-11-30");
    const tail = order.slice(10);
    expect(tail[0]).toBe("2026-11-30");
    expect(tail.indexOf("2026-11-30")).toBeLessThan(tail.indexOf("2026-11-01"));
  });

  it("skips a February 29 that is not a real day", () => {
    expect(monthProbeOrder({ year: 2023, month: 2 })).not.toContain(
      "2023-02-29"
    );
    expect(monthProbeOrder({ year: 2024, month: 2 })).toContain("2024-02-29");
  });
});

describe("selectMosaic", () => {
  it("keeps passes that fill different halves and stops when the box is full", () => {
    const left = new Uint8Array(100);
    const right = new Uint8Array(100);
    for (let i = 0; i < 100; i++) {
      if (i % 10 < 5) left[i] = 1;
      else right[i] = 1;
    }
    const picked = selectMosaic([
      day(left, 0.4, "2026-11-05"),
      day(right, 0.4, "2026-11-08"),
    ]);
    expect(picked.map((pass) => pass.date)).toEqual([
      "2026-11-05",
      "2026-11-08",
    ]);
  });

  it("prefers the clearer day when two passes cover the same swath", () => {
    const swath = new Uint8Array(100).fill(1);
    const picked = selectMosaic([
      day(swath, 0.2, "2026-11-05"),
      day(swath.slice(), 0.8, "2026-11-06"),
    ]);
    expect(picked).toHaveLength(1);
    expect(picked[0].date).toBe("2026-11-06");
  });

  it("prefers the clearer pixels when the days carry a shade grid", () => {
    const cloudy = new Uint8Array(100).fill(220);
    const ground = new Uint8Array(100);
    for (let i = 0; i < 100; i++) ground[i] = i < 60 ? 70 : 0;
    const hazy = day(new Uint8Array(100).fill(1), 0.9, "2026-11-08");
    hazy.shade = cloudy;
    const clearDay = day(
      ground.map((value) => (value > 0 ? 1 : 0)),
      0.4
    );
    clearDay.shade = ground;
    const picked = selectMosaic([hazy, clearDay]);
    expect(picked[0]?.date).toBe("2026-11-05");
    expect(picked.map((pass) => pass.date)).toContain("2026-11-08");
  });

  it("names the most recent day that is at least half clear", () => {
    const full = new Uint8Array(10).fill(1);
    const named = preferClearDay([
      day(full, 0.2, "2026-11-23"),
      day(full.slice(), 0.7, "2026-11-17"),
      day(full.slice(), 0.85, "2026-11-11"),
    ]);
    expect(named?.date).toBe("2026-11-17");
  });

  it("names the clearest day when every day is mostly cloud", () => {
    const full = new Uint8Array(10).fill(1);
    const named = preferClearDay([
      day(full, 0.2, "2026-11-23"),
      day(full.slice(), 0.15, "2026-11-17"),
      day(full.slice(), 0.4, "2026-11-11"),
    ]);
    expect(named?.date).toBe("2026-11-11");
  });

  it("adds an already probed day that clears the lead cloud", () => {
    const leadShade = new Uint8Array(100).fill(80);
    for (let i = 0; i < 40; i++) leadShade[i] = 240;
    const lead = day(new Uint8Array(100).fill(1), 0.6, "2026-11-29");
    lead.shade = leadShade;
    const donor = day(new Uint8Array(100).fill(1), 0.9, "2026-11-23");
    donor.shade = new Uint8Array(100).fill(80);
    const cloudy = day(new Uint8Array(100).fill(1), 0.1, "2026-11-20");
    cloudy.shade = new Uint8Array(100).fill(240);
    expect(cloudDonorDay([lead, cloudy, donor], lead)?.date).toBe("2026-11-23");
    expect(cloudDonorDay([lead, cloudy], lead)).toBeNull();
    const added = withCloudDonor([lead, donor, cloudy], [lead]);
    expect(added.map((pass) => pass.date)).toEqual([
      "2026-11-29",
      "2026-11-23",
    ]);
    const kept = withCloudDonor([lead, donor], [lead, donor]);
    expect(kept.map((pass) => pass.date)).toEqual(["2026-11-29", "2026-11-23"]);
  });

  it("leads the mosaic with that day and keeps the other passes", () => {
    const swath = new Uint8Array(100).fill(1);
    const older = day(swath, 0.9, "2026-11-05");
    const recent = day(swath.slice(), 0.6, "2026-11-20");
    const picked = selectMosaic([older, recent]);
    const led = leadWithClearDay([older, recent], picked);
    expect(led[0]?.date).toBe("2026-11-20");
    expect(led.map((pass) => pass.date)).toContain("2026-11-05");
    expect(led.length).toBeLessThanOrEqual(8);
  });

  it("ignores a pass that adds only a sliver", () => {
    const almost = new Uint8Array(100).fill(1);
    almost[0] = 0;
    const sliver = new Uint8Array(100);
    sliver[0] = 1;
    const picked = selectMosaic([
      day(almost, 0.9, "2026-11-05"),
      day(sliver, 0.9, "2026-11-06"),
    ]);
    expect(picked.map((pass) => pass.date)).toEqual(["2026-11-05"]);
  });
});

describe("frameFromMask", () => {
  const bounds = { south: -10, north: 10, west: -80, east: -60 };

  it("crops an empty edge and reports no hole inside the crop", () => {
    const mask = new Uint8Array(16);
    for (let r = 0; r < 4; r++) {
      mask[r * 4] = 1;
      mask[r * 4 + 1] = 1;
    }
    const fit = frameFromMask(mask, 4, 4, bounds);
    expect(fit.gap).toBe(false);
    expect(fit.frame?.west).toBeCloseTo(-80);
    expect(fit.frame?.east).toBeLessThan(-65);
    expect(fit.frame?.north).toBeCloseTo(10);
    expect(fit.frame?.south).toBeCloseTo(-10);
  });

  it("drops an empty southern band from the draped photo", () => {
    const width = 40;
    const height = 40;
    const pixels = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < 30; y++) {
      for (let x = 0; x < width; x++) {
        const o = (y * width + x) * 4;
        pixels[o] = 20;
        pixels[o + 1] = 80;
        pixels[o + 2] = 30;
        pixels[o + 3] = 255;
      }
    }
    const bounds = { south: -10, north: 10, west: -80, east: -60 };
    const crop = cropOpaqueScene(pixels, width, height, bounds);
    expect(crop?.width).toBe(40);
    expect(crop?.height).toBe(30);
    expect(crop?.frame.north).toBeCloseTo(10);
    expect(crop?.frame.south).toBeCloseTo(-5);
    expect(crop?.pixels[1]).toBe(80);
    const full = new Uint8ClampedArray(pixels);
    for (let i = 0; i < full.length; i += 4) full[i + 3] = 255;
    expect(cropOpaqueScene(full, width, height, bounds)).toBeNull();
  });

  it("keeps a diagonal swath's box and names the empty corners as a gap", () => {
    const mask = new Uint8Array(16);
    mask[0] = 1;
    mask[5] = 1;
    mask[10] = 1;
    mask[15] = 1;
    const fit = frameFromMask(mask, 4, 4, bounds);
    expect(fit.frame).toBeNull();
    expect(fit.gap).toBe(true);
  });
});

describe("compositeScene", () => {
  const px = (rgb: [number, number, number], count: number) => {
    const data = new Uint8ClampedArray(count * 4);
    for (let i = 0; i < count; i++) {
      data[i * 4] = rgb[0];
      data[i * 4 + 1] = rgb[1];
      data[i * 4 + 2] = rgb[2];
      data[i * 4 + 3] = 255;
    }
    return data;
  };

  it("fills black from the next pass and leaves a true hole transparent", () => {
    const first = new Uint8ClampedArray([
      ...px([40, 80, 30], 1),
      ...px([0, 0, 0], 1),
    ]);
    const second = new Uint8ClampedArray([
      ...px([0, 0, 0], 1),
      ...px([90, 90, 90], 1),
    ]);
    const out = compositeScene([
      { pixels: first, clear: 0.5 },
      { pixels: second, clear: 0.4 },
    ]);
    expect(Array.from(out.slice(0, 4))).toEqual([40, 80, 30, 255]);
    expect(Array.from(out.slice(4, 8))).toEqual([90, 90, 90, 255]);
    expect(sceneGapFraction(out)).toBe(0);
  });

  it("lets a clear pixel replace cloud, and keeps leftover black empty", () => {
    const cloudy = px([250, 250, 250], 2);
    const clear = new Uint8ClampedArray([
      ...px([30, 60, 20], 1),
      ...px([0, 0, 0], 1),
    ]);
    const out = compositeScene([
      { pixels: cloudy, clear: 0.1 },
      { pixels: clear, clear: 0.8 },
    ]);
    expect(Array.from(out.slice(0, 4))).toEqual([30, 60, 20, 255]);
    expect(out[7]).toBe(255);
    expect(sceneGapFraction(out)).toBe(0);
  });

  it("keeps a sharp photo when two clear days trade neighbouring pixels", () => {
    const width = 32;
    const first = new Uint8ClampedArray(width * width * 4);
    const second = new Uint8ClampedArray(width * width * 4);
    for (let y = 0; y < width; y++) {
      for (let x = 0; x < width; x++) {
        const o = (y * width + x) * 4;
        const stripe = x % 2 === 0;
        const base = stripe ? 48 : 168;
        first[o] = base;
        first[o + 1] = base + 8;
        first[o + 2] = base - 6;
        first[o + 3] = 255;
        // The other day is a little darker on every other pixel, so the
        // winning pass changes from neighbour to neighbour.
        const shift = (x + y) % 2 === 0 ? -18 : 6;
        second[o] = base + shift;
        second[o + 1] = base + 8 + shift;
        second[o + 2] = base - 6 + shift;
        second[o + 3] = 255;
      }
    }
    const out = compositeScene(
      [
        { pixels: first, clear: 0.8 },
        { pixels: second, clear: 0.82 },
      ],
      width
    );
    const left = (16 * width + 10) * 4;
    const right = left + 4;
    const gap = Math.abs(out[left] - out[right]);
    expect(gap).toBeGreaterThan(70);
  });

  it("lets darker ground replace haze even when the hazy day scores higher", () => {
    const haze = px([210, 214, 208], 1);
    const ground = px([40, 80, 36], 1);
    const out = compositeScene([
      { pixels: haze, clear: 0.95 },
      { pixels: ground, clear: 0.1 },
    ]);
    expect(Array.from(out.slice(0, 4))).toEqual([40, 80, 36, 255]);
  });

  it("drops a black cut and borrows across a one pixel seam", () => {
    const width = 8;
    const ground = px([40, 90, 50], width * width);
    const cut = new Uint8ClampedArray(ground);
    for (let y = 0; y < width; y++) {
      const o = (y * width + 3) * 4;
      cut[o] = 18;
      cut[o + 1] = 18;
      cut[o + 2] = 18;
      cut[o + 3] = 255;
    }
    const out = compositeScene([{ pixels: cut, clear: 0.8 }], width);
    const seam = 3 * 4;
    expect(out[seam + 3]).toBe(255);
    expect(out[seam]).toBeGreaterThan(30);
    expect(out[seam + 1]).toBeGreaterThan(60);
  });

  it("leaves a wide black cut empty and names flat cloud as unclear", () => {
    const width = 8;
    const pixels = new Uint8ClampedArray(width * width * 4);
    for (let i = 0; i < width * width; i++) {
      const x = i % width;
      const o = i * 4;
      const rgb = x < 4 ? [16, 16, 16] : [40, 90, 50];
      pixels[o] = rgb[0];
      pixels[o + 1] = rgb[1];
      pixels[o + 2] = rgb[2];
      pixels[o + 3] = 255;
    }
    const out = compositeScene([{ pixels, clear: 0.5 }], width);
    expect(out[3]).toBe(0);
    expect(out[(width * width - 1) * 4 + 3]).toBe(255);
    const cloudy = px([248, 248, 248], 4);
    expect(sceneUnclearFraction(cloudy)).toBe(1);
  });

  it("treats a near-black mask as empty and normal ground as a photo", () => {
    const pixels = new Uint8ClampedArray([
      ...px([0, 4, 8], 1),
      ...px([15, 19, 36], 1),
    ]);
    expect(Array.from(maskFromPixels(pixels))).toEqual([0, 1]);
  });

  it("drops a grey notch and keeps the ground and the water", () => {
    const width = 32;
    const pixels = px([30, 110, 40], width * width);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const o = (y * width + x) * 4;
        pixels[o] = 46;
        pixels[o + 1] = 46;
        pixels[o + 2] = 46;
      }
    }
    const water = (2 * width + 20) * 4;
    pixels[water] = 20;
    pixels[water + 1] = 40;
    pixels[water + 2] = 80;
    const out = compositeScene([{ pixels, clear: 0.8 }], width);
    expect(out[3]).toBe(0);
    const far = ((width - 1) * width + (width - 1)) * 4;
    expect(out[far + 3]).toBe(255);
    expect(out[far + 1]).toBeGreaterThan(out[far]);
    expect(out[water + 3]).toBe(255);
    expect(out[water + 2]).toBeGreaterThan(out[water]);
  });

  it("keeps dark lake water that is not blue enough for the old water test", () => {
    const width = 16;
    const pixels = px([30, 110, 40], width * width);
    const lake = (8 * width + 8) * 4;
    pixels[lake] = 0;
    pixels[lake + 1] = 15;
    pixels[lake + 2] = 0;
    const out = compositeScene([{ pixels, clear: 0.8 }], width);
    expect(out[lake + 3]).toBe(255);
    expect(out[lake + 1]).toBe(15);
  });

  it("does not blur pale desert around a few flat bright patches", () => {
    const width = 128;
    const pixels = px([188, 172, 150], width * width);
    for (let y = 20; y < 108; y++) {
      const o = (y * width + 64) * 4;
      pixels[o] = 72;
      pixels[o + 1] = 64;
      pixels[o + 2] = 52;
    }
    for (const [x, y] of [
      [12, 12],
      [30, 40],
      [90, 18],
      [100, 80],
      [20, 100],
    ]) {
      const o = (y * width + x) * 4;
      pixels[o] = 230;
      pixels[o + 1] = 228;
      pixels[o + 2] = 224;
    }
    const out = compositeScene([{ pixels, clear: 0.8 }], width);
    const line = (64 * width + 64) * 4;
    const beside = (64 * width + 60) * 4;
    expect(out[line]).toBeLessThan(100);
    expect(out[beside]).toBeGreaterThan(150);
  });

  it("keeps near-black lake water inside the land and still drops the black edge", () => {
    const width = 16;
    const pixels = px([120, 110, 90], width * width);
    for (let y = 0; y < width; y++) {
      const o = (y * width + 0) * 4;
      pixels[o] = 0;
      pixels[o + 1] = 0;
      pixels[o + 2] = 0;
    }
    for (let y = 6; y < 10; y++) {
      for (let x = 6; x < 10; x++) {
        const o = (y * width + x) * 4;
        pixels[o] = 0;
        pixels[o + 1] = 4;
        pixels[o + 2] = 0;
      }
    }
    const out = compositeScene([{ pixels, clear: 0.8 }], width);
    expect(out[3]).toBe(0);
    const lake = (8 * width + 8) * 4;
    expect(out[lake + 3]).toBe(255);
    expect(out[lake + 1]).toBe(4);
  });

  it("keeps a diagonal pass solid and leaves the empty corner clear", () => {
    const width = 128;
    const pixels = px([30, 110, 40], width * width);
    for (let y = 0; y < width; y++) {
      for (let x = 0; x < width; x++) {
        if (x + y >= width) continue;
        const o = (y * width + x) * 4;
        pixels[o] = 0;
        pixels[o + 1] = 0;
        pixels[o + 2] = 0;
      }
    }
    const out = compositeScene([{ pixels, clear: 0.7 }], width);
    expect(out[3]).toBe(0);
    const ground = (100 * width + 100) * 4;
    expect(out[ground + 3]).toBe(255);
    expect(out[ground + 1]).toBeGreaterThan(out[ground]);
  });

  it("clips a corner notch out of an otherwise solid photo", () => {
    const width = 64;
    const pixels = px([30, 110, 40], width * width);
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < y; x++) {
        const o = (y * width + x) * 4;
        pixels[o] = 8;
        pixels[o + 1] = 8;
        pixels[o + 2] = 8;
      }
    }
    const out = compositeScene([{ pixels, clear: 0.9 }], width);
    expect(out[3]).toBe(0);
    const inside = (40 * width + 40) * 4;
    expect(out[inside + 3]).toBe(255);
    expect(out[inside + 1]).toBeGreaterThan(80);
  });

  it("counts cloud a later pass replaced and fades only the outer rim", () => {
    const cloudy = px([250, 250, 250], 2);
    const clear = new Uint8ClampedArray([
      ...px([30, 60, 20], 1),
      ...px([0, 0, 0], 1),
    ]);
    const report = { pass: -1, pixels: 0 };
    compositeScene(
      [
        { pixels: cloudy, clear: 0.1 },
        { pixels: clear, clear: 0.8 },
      ],
      0,
      report
    );
    expect(report.pass).toBe(1);
    expect(report.pixels).toBe(1);
    const width = 128;
    const solid = px([40, 110, 40], width * width);
    const faded = compositeScene([{ pixels: solid, clear: 0.8 }], width);
    expect(faded[3]).toBeLessThan(80);
    const mid = (64 * width + 64) * 4;
    expect(faded[mid + 3]).toBe(255);
  });

  it("blends a cloud tile seam and leaves the forest", () => {
    const width = 32;
    const tiles = px([40, 120, 50], width * width);
    for (let y = 0; y < width; y++) {
      for (let x = 0; x < width; x++) {
        const o = (y * width + x) * 4;
        const v = x < 16 ? 250 : 210;
        tiles[o] = v;
        tiles[o + 1] = v;
        tiles[o + 2] = v;
      }
    }
    const blended = compositeScene([{ pixels: tiles, clear: 0.2 }], width);
    const left = (8 * width + 15) * 4;
    const right = (8 * width + 16) * 4;
    expect(Math.abs(blended[left] - blended[right])).toBeLessThan(20);
    expect(blended[(8 * width + 2) * 4]).toBeGreaterThan(240);
    const forest = px([40, 120, 50], width * width);
    for (let y = 0; y < width; y++) {
      const o = (y * width + 4) * 4;
      forest[o] = 250;
      forest[o + 1] = 250;
      forest[o + 2] = 250;
    }
    const kept = compositeScene([{ pixels: forest, clear: 0.8 }], width);
    const tree = (10 * width + 20) * 4;
    expect(kept[tree]).toBe(40);
    expect(kept[tree + 1]).toBe(120);
  });

  it("lets a cloud mask drop a dark pixel that colour would have kept", () => {
    const shadow = px([40, 42, 38], 1);
    const ground = px([70, 120, 60], 1);
    const plain = compositeScene([
      { pixels: shadow, clear: 0.2 },
      { pixels: ground, clear: 0.8 },
    ]);
    expect(plain[1]).toBe(42);
    const masked = compositeScene([
      { pixels: shadow, clear: 0.2, cloud: new Uint8Array([1]) },
      { pixels: ground, clear: 0.8 },
    ]);
    expect(Array.from(masked.slice(0, 4))).toEqual([70, 120, 60, 255]);
  });

  it("pulls a tilted swath together and leaves the far corner", () => {
    const width = 160;
    const pixels = px([36, 78, 34], width * width);
    for (let y = 0; y < width; y++) {
      const cut = 30 + y * 0.35;
      for (let x = Math.ceil(cut); x < width; x++) {
        const o = (y * width + x) * 4;
        pixels[o] = 58;
        pixels[o + 1] = 112;
        pixels[o + 2] = 48;
      }
    }
    const out = compositeScene([{ pixels, clear: 0.9 }], width);
    const y = 80;
    const cut = 30 + y * 0.35;
    const left = (y * width + Math.floor(cut - 2)) * 4;
    const right = (y * width + Math.ceil(cut + 2)) * 4;
    const raw = 112 - 78;
    expect(Math.abs(out[right + 1] - out[left + 1])).toBeLessThan(raw / 2);
    // The cut sits near x 58 at this row. A pixel past the blend radius
    // stays on the bright side.
    const far = (y * width + 150) * 4;
    expect(out[far + 1]).toBeGreaterThan(100);
    expect(out[far + 1]).toBeGreaterThan(out[far]);
  });

  it("does not blend a lake shore as a swath cut", () => {
    const width = 160;
    const pixels = px([150, 132, 108], width * width);
    for (let y = 16; y < 144; y++) {
      for (let x = 70; x < 88; x++) {
        const o = (y * width + x) * 4;
        pixels[o] = 2;
        pixels[o + 1] = 10;
        pixels[o + 2] = 4;
      }
    }
    const out = compositeScene([{ pixels, clear: 0.9 }], width);
    const lake = (80 * width + 78) * 4;
    expect(out[lake + 1]).toBeLessThan(24);
    let streak = 0;
    for (let y = 28; y < 132; y++) {
      const a = (y * width + 78) * 4;
      const b = ((y + 1) * width + 78) * 4;
      streak = Math.max(streak, Math.abs(out[a + 1] - out[b + 1]));
    }
    expect(streak).toBeLessThan(8);
  });

  it("does not streak a gradual desert change as a swath cut", () => {
    const width = 160;
    const pixels = new Uint8ClampedArray(width * width * 4);
    for (let y = 0; y < width; y++) {
      for (let x = 0; x < width; x++) {
        const o = (y * width + x) * 4;
        const v = 96 + Math.round(x * 0.35) + ((x * 13 + y * 7) % 7);
        pixels[o] = v + 28;
        pixels[o + 1] = v + 10;
        pixels[o + 2] = v;
        pixels[o + 3] = 255;
      }
    }
    const out = compositeScene([{ pixels, clear: 0.9 }], width);
    let streak = 0;
    for (let y = 24; y < width - 24; y++) {
      const a = (y * width + 80) * 4;
      const b = ((y + 1) * width + 80) * 4;
      streak = Math.max(streak, Math.abs(out[a] - out[b]));
    }
    expect(streak).toBeLessThan(10);
  });

  it("paints a pale corner scrap with the forest beside it", () => {
    const width = 96;
    const pixels = px([40, 110, 42], width * width);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 14; x++) {
        const o = (y * width + x) * 4;
        pixels[o] = 206;
        pixels[o + 1] = 224;
        pixels[o + 2] = 196;
      }
      const fringe = (y * width + 14) * 4;
      pixels[fringe] = 186;
      pixels[fringe + 1] = 176;
      pixels[fringe + 2] = 140;
    }
    for (let y = 40; y < 52; y++) {
      for (let x = 40; x < 52; x++) {
        const o = (y * width + x) * 4;
        pixels[o] = 248;
        pixels[o + 1] = 248;
        pixels[o + 2] = 248;
      }
    }
    const out = compositeScene([{ pixels, clear: 0.8 }], width);
    const scrap = (6 * width + 6) * 4;
    expect(out[scrap + 1]).toBeGreaterThan(out[scrap]);
    expect(out[scrap + 1]).toBeGreaterThan(80);
    expect(out[scrap]).toBeLessThan(160);
    const tan = (8 * width + 14) * 4;
    expect(out[tan + 1]).toBeGreaterThan(out[tan]);
    expect(out[tan]).toBeLessThan(160);
    const bank = (46 * width + 46) * 4;
    expect(out[bank]).toBeGreaterThan(220);
    expect(out[bank + 1]).toBeGreaterThan(220);
  });

  it("gives a flat filled band some of the sharper forest's detail", () => {
    const width = 96;
    const pixels = px([48, 118, 46], width * width);
    for (let y = 0; y < width; y++) {
      for (let x = 0; x < width; x++) {
        const o = (y * width + x) * 4;
        const n = ((x * 5 + y * 3) % 11) - 5;
        if (x < 60) {
          pixels[o] = 48 + n * 3;
          pixels[o + 1] = 118 + n * 4;
          pixels[o + 2] = 46 + n * 2;
        } else {
          pixels[o] = 24 + (n > 0 ? 1 : 0);
          pixels[o + 1] = 70 + (n > 0 ? 1 : 0);
          pixels[o + 2] = 26;
        }
      }
    }
    const out = compositeScene([{ pixels, clear: 0.9 }], width);
    let forest = 0;
    let band = 0;
    const samples = 20;
    for (let i = 0; i < samples; i++) {
      const y = 20 + i;
      forest += out[(y * width + 20) * 4 + 1];
      band += out[(y * width + 80) * 4 + 1];
    }
    expect(Math.abs(forest / samples - band / samples)).toBeLessThan(20);
    const varied = Math.abs(
      out[(30 * width + 80) * 4 + 1] - out[(31 * width + 80) * 4 + 1]
    );
    expect(varied).toBeGreaterThan(0);
    expect(out[(40 * width + 20) * 4 + 3]).toBe(255);
  });

  it("does not cut the forest into horizontal stripes", () => {
    const width = 96;
    const height = 220;
    const pixels = px([48, 118, 46], width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const o = (y * width + x) * 4;
        const n = ((x * 5 + y * 3) % 11) - 5;
        pixels[o] = 48 + n * 2;
        pixels[o + 1] = 118 + n * 3;
        pixels[o + 2] = 46 + n;
        if (x >= 70 && y >= 40 && y < 100) {
          pixels[o] = 22;
          pixels[o + 1] = 64;
          pixels[o + 2] = 24;
        }
      }
    }
    const out = compositeScene([{ pixels, clear: 0.9 }], width);
    const mean = (y0: number, y1: number): number => {
      let sum = 0;
      let n = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = 8; x < 40; x++) {
          sum += out[(y * width + x) * 4 + 1];
          n++;
        }
      }
      return sum / n;
    };
    // Two bands of the same forest. A short horizontal strip would
    // level each one on its own and leave a step between them.
    expect(Math.abs(mean(120, 150) - mean(170, 200))).toBeLessThan(8);
    expect(out[(40 * width + 20) * 4 + 3]).toBe(255);
  });

  it("fades a rectangular grey cloud into the forest", () => {
    const width = 160;
    const pixels = px([40, 110, 42], width * width);
    for (let y = 36; y < 124; y++) {
      for (let x = 36; x < 124; x++) {
        const o = (y * width + x) * 4;
        pixels[o] = 176;
        pixels[o + 1] = 176;
        pixels[o + 2] = 174;
      }
    }
    const out = compositeScene([{ pixels, clear: 0.9 }], width);
    const at = (x: number, y: number): number => (y * width + x) * 4;
    const inside = at(80, 80);
    const far = at(80, 150);
    expect(out[inside + 1]).toBeGreaterThan(150);
    expect(Math.abs(out[inside] - out[inside + 1])).toBeLessThan(24);
    // The grey block used to end in one hard step. The ramp may be
    // long, but no single row may jump by most of the whole change.
    let maxJump = 0;
    for (let y = 90; y < 150; y++) {
      const a = out[at(80, y) + 1];
      const b = out[at(80, y + 1) + 1];
      maxJump = Math.max(maxJump, Math.abs(a - b));
    }
    const span = Math.abs(out[inside + 1] - out[far + 1]);
    expect(span).toBeGreaterThan(40);
    expect(maxJump).toBeLessThan(span * 0.5);
    expect(out[far + 1]).toBeGreaterThan(out[far]);
    expect(out[far + 3]).toBe(255);
  });

  it("lifts a dark flat band to the sharper forest and keeps a river", () => {
    const width = 96;
    const pixels = px([40, 110, 42], width * width);
    for (let y = 0; y < width; y++) {
      for (let x = 70; x < width; x++) {
        const o = (y * width + x) * 4;
        pixels[o] = 22;
        pixels[o + 1] = 64;
        pixels[o + 2] = 24;
      }
    }
    const river = (40 * width + 80) * 4;
    pixels[river] = 78;
    pixels[river + 1] = 96;
    pixels[river + 2] = 70;
    const out = compositeScene([{ pixels, clear: 0.9 }], width);
    const forest = (40 * width + 20) * 4;
    const band = (48 * width + 84) * 4;
    expect(Math.abs(out[band + 1] - out[forest + 1])).toBeLessThan(18);
    expect(out[river + 1]).toBeGreaterThan(out[band + 1] + 12);
    expect(out[forest + 1]).toBeGreaterThan(out[forest]);
    expect(out[forest + 3]).toBe(255);
  });

  it("feathers a straight swath so the two sides meet", () => {
    const width = 128;
    const pixels = px([40, 90, 40], width * width);
    for (let y = 0; y < width; y++) {
      for (let x = 64; x < width; x++) {
        const o = (y * width + x) * 4;
        pixels[o] = 90;
        pixels[o + 1] = 150;
        pixels[o + 2] = 70;
      }
    }
    const out = compositeScene([{ pixels, clear: 0.9 }], width);
    const y = 40;
    const far = (y * width + 8) * 4;
    const farRight = (y * width + (width - 8)) * 4;
    const seamL = (y * width + 63) * 4;
    const seamR = (y * width + 64) * 4;
    const rawJump = 150 - 90;
    const seamJump = Math.abs(out[seamL + 1] - out[seamR + 1]);
    // A wide step is leveled across the picture, not only beside the line.
    expect(seamJump).toBeLessThan(rawJump / 2);
    expect(Math.abs(out[far + 1] - out[farRight + 1])).toBeLessThan(
      rawJump / 3
    );
    expect(out[far + 1]).toBeGreaterThan(80);
    expect(out[far + 3]).toBe(255);
  });

  it("says when another day filled the cloud", () => {
    expect(closeUpCloudNote(null, false)).toBeNull();
    expect(closeUpCloudNote(null, true)).toBe(
      "Cloud or no photo for part of this area on this day"
    );
    expect(closeUpCloudNote("2026-11-23", false)).toBe(
      "Cloud filled from 23 Nov 2026."
    );
    expect(closeUpCloudNote("2026-11-23", true)).toBe(
      "Cloud filled from 23 Nov 2026. Some cloud is still in the picture."
    );
  });
});

describe("stretchTrueColor", () => {
  const fill = (rgb: [number, number, number], count: number) => {
    const data = new Uint8ClampedArray(count * 4);
    for (let i = 0; i < count; i++) {
      data[i * 4] = rgb[0];
      data[i * 4 + 1] = rgb[1];
      data[i * 4 + 2] = rgb[2];
      data[i * 4 + 3] = 255;
    }
    return data;
  };

  it("spreads a flat grey-green haze and leaves a colourful photo alone", () => {
    const hazy = fill([120, 132, 114], 64);
    stretchTrueColor(hazy);
    const satBefore = 132 - 114;
    const satAfter = hazy[1] - Math.min(hazy[0], hazy[2]);
    expect(satAfter).toBeGreaterThan(satBefore);
    expect(hazy[1]).toBeGreaterThan(hazy[0]);
    expect(hazy[3]).toBe(255);

    const leafy = fill([30, 100, 36], 64);
    const before = Array.from(leafy.slice(0, 4));
    stretchTrueColor(leafy);
    expect(Array.from(leafy.slice(0, 4))).toEqual(before);

    const sand = fill([220, 196, 168], 64);
    const sandBefore = Array.from(sand.slice(0, 4));
    stretchTrueColor(sand);
    expect(Array.from(sand.slice(0, 4))).toEqual(sandBefore);

    // A hazy green pass sits near saturation 50 and still needs the lift.
    const veiled = fill([90, 140, 90], 64);
    stretchTrueColor(veiled);
    expect(veiled[1] - Math.min(veiled[0], veiled[2])).toBeGreaterThan(50);

    const punchy = fill([30, 160, 40], 64);
    const punchyBefore = Array.from(punchy.slice(0, 4));
    stretchTrueColor(punchy);
    expect(Array.from(punchy.slice(0, 4))).toEqual(punchyBefore);
  });

  it("opens a narrow hazy band and keeps a cloud and a bright river", () => {
    const count = 80;
    const pixels = new Uint8ClampedArray(count * 4);
    for (let i = 0; i < count; i++) {
      const lum = 68 + (i / (count - 1)) * 36;
      const o = i * 4;
      pixels[o] = Math.round(lum - 6);
      pixels[o + 1] = Math.round(lum + 8);
      pixels[o + 2] = Math.round(lum - 10);
      pixels[o + 3] = 255;
    }
    const cloud = 2 * 4;
    pixels[cloud] = 236;
    pixels[cloud + 1] = 238;
    pixels[cloud + 2] = 234;
    const river = 70 * 4;
    pixels[river] = 198;
    pixels[river + 1] = 186;
    pixels[river + 2] = 160;
    const before = [pixels[0], pixels[1], pixels[2]];
    stretchTrueColor(pixels);
    const spanBefore = 36;
    const dark = pixels[8 * 4 + 1];
    const light = pixels[60 * 4 + 1];
    expect(light - dark).toBeGreaterThan(spanBefore);
    expect(pixels[1]).toBeGreaterThan(before[1] - 5);
    expect(pixels[cloud]).toBe(236);
    expect(pixels[cloud + 1]).toBe(238);
    expect(pixels[river]).toBeLessThan(242);
    expect(pixels[river + 1]).toBeLessThan(242);
    expect(pixels[river + 2]).toBeLessThan(242);
  });

  it("does not paint a hole", () => {
    const pixels = fill([120, 132, 114], 64);
    pixels[3] = 0;
    stretchTrueColor(pixels);
    expect(Array.from(pixels.slice(0, 4))).toEqual([120, 132, 114, 0]);
  });
});
