import { describe, expect, it, vi } from "vitest";
import {
  LAST_GOOD_FEEDS,
  lastGoodStatus,
  resetLastGoodForTests,
} from "../../lib/lastGood";
import {
  candidateDays,
  recallToday,
  rememberToday,
  resolveLatestCompleteDay,
  satelliteViewLabel,
  timelineDayLabel,
  previousUtcDay,
  todayProbeAddress,
  todayTileIsImage,
  todayTileUrl,
  utcDay,
} from "./day";
import { TODAY_PRODUCTS } from "./sources";

function hostIs(url: string, host: string): boolean {
  try {
    return new URL(url).hostname === host;
  } catch {
    return false;
  }
}

const NOON = Date.parse("2026-12-02T15:00:00Z");

describe("utc day for Today's Earth", () => {
  it("uses yesterday in UTC, not the local calendar", () => {
    // 03:00 UTC on 2 Dec is still 1 Dec in the Americas. The GIBS day
    // is the UTC day, and the finished one is the day before.
    const early = Date.parse("2026-12-02T03:00:00Z");
    expect(utcDay(0, early)).toBe("2026-12-02");
    expect(utcDay(-1, early)).toBe("2026-12-01");
  });

  it("steps back one UTC day for the gap fill", () => {
    expect(previousUtcDay("2026-12-08")).toBe("2026-12-07");
    expect(previousUtcDay("2026-01-01")).toBe("2025-12-31");
    expect(previousUtcDay("not-a-day")).toBe("not-a-day");
  });

  it("lists yesterday first and stops after four days", () => {
    expect(candidateDays(NOON)).toEqual([
      "2026-12-01",
      "2026-11-30",
      "2026-11-29",
      "2026-11-28",
    ]);
  });
});

describe("timeline day label", () => {
  it("names the day the timeline should show", () => {
    expect(timelineDayLabel("2026-12-01", NOON)).toBe("Dec 1");
    expect(
      timelineDayLabel("2025-12-31", Date.parse("2026-01-02T00:00:00Z"))
    ).toBe("Dec 31, 2025");
  });
});

describe("satellite view label", () => {
  it("speaks the day in plain words without the year", () => {
    expect(satelliteViewLabel("2026-11-30", NOON)).toBe(
      "Satellite view from Nov 30"
    );
    expect(satelliteViewLabel("2026-12-01", NOON)).toBe(
      "Satellite view from Dec 1"
    );
  });

  it("keeps the year when the photo is from the previous year", () => {
    const january = Date.parse("2026-01-02T00:00:00Z");
    expect(satelliteViewLabel("2025-12-31", january)).toBe(
      "Satellite view from Dec 31, 2025"
    );
  });
});

describe("latest complete day", () => {
  it("prefers yesterday's NOAA-20 mosaic", async () => {
    const probe = vi.fn(async () => true);
    const found = await resolveLatestCompleteDay(probe, NOON);
    expect(found).toEqual({
      iso: "2026-12-01",
      product: TODAY_PRODUCTS[0],
    });
    expect(probe).toHaveBeenCalledTimes(1);
  });

  it("falls through to MODIS Terra on the same day", async () => {
    const probe = vi.fn(async (product: { id: string }) =>
      product.id.startsWith("MODIS")
    );
    const found = await resolveLatestCompleteDay(probe, NOON);
    expect(found?.iso).toBe("2026-12-01");
    expect(found?.product.id).toBe(
      "MODIS_Terra_CorrectedReflectance_TrueColor"
    );
  });

  it("steps back a day when yesterday is missing", async () => {
    const probe = vi.fn(
      async (_product: unknown, iso: string) => iso === "2026-11-30"
    );
    const found = await resolveLatestCompleteDay(probe, NOON);
    expect(found?.iso).toBe("2026-11-30");
    expect(found?.product).toBe(TODAY_PRODUCTS[0]);
  });

  it("returns null when every candidate misses", async () => {
    const found = await resolveLatestCompleteDay(async () => false, NOON);
    expect(found).toBeNull();
  });
});

describe("GIBS tile address", () => {
  it("builds the keyless WMTS url for the probe tile", () => {
    expect(todayProbeAddress()).toEqual({ level: 0, row: 0, col: 0 });
    expect(
      todayTileUrl(TODAY_PRODUCTS[0], "2026-12-01", todayProbeAddress())
    ).toBe(
      "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/2026-12-01/250m/0/0/0.jpg"
    );
  });

  it("treats an image response as published and a failure as a miss", async () => {
    const ok = vi.fn(async () => {
      return new Response(new Uint8Array([1]), {
        status: 200,
        headers: { "content-type": "image/jpeg" },
      });
    });
    await expect(
      todayTileIsImage(ok as unknown as typeof fetch, "https://example.test/t")
    ).resolves.toBe(true);

    const missing = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(
      todayTileIsImage(
        missing as unknown as typeof fetch,
        "https://example.test/missing"
      )
    ).resolves.toBe(false);
  });

  it("tries gibs-a only when the first fetch throws", async () => {
    const probe = todayTileUrl(
      TODAY_PRODUCTS[0],
      "2026-12-01",
      todayProbeAddress()
    );
    const missing = vi.fn(async () => new Response(null, { status: 404 }));
    await expect(
      todayTileIsImage(missing as unknown as typeof fetch, probe)
    ).resolves.toBe(false);
    expect(missing).toHaveBeenCalledTimes(1);

    const thrown = vi.fn(async (url: string) => {
      if (hostIs(url, "gibs-a.earthdata.nasa.gov")) {
        return new Response(new Uint8Array([1]), {
          status: 200,
          headers: { "content-type": "image/jpeg" },
        });
      }
      throw new TypeError("Failed to fetch");
    });
    await expect(
      todayTileIsImage(thrown as unknown as typeof fetch, probe)
    ).resolves.toBe(true);
    expect(thrown).toHaveBeenCalledTimes(2);
  });
});

describe("stored true-colour day", () => {
  it("recalls the day that resolved and marks the feed delayed", async () => {
    resetLastGoodForTests();
    const found = { iso: "2026-12-01", product: TODAY_PRODUCTS[0] };
    await rememberToday(found);
    expect(lastGoodStatus(LAST_GOOD_FEEDS.trueColor)?.delayed).toBe(false);
    await expect(recallToday()).resolves.toEqual(found);
    expect(lastGoodStatus(LAST_GOOD_FEEDS.trueColor)).toMatchObject({
      delayed: true,
    });
  });
});
