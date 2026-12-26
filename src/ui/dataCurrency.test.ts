import { describe, expect, it } from "vitest";
import { LAYERS } from "../lib/timeline";
import { dataCurrencyNote } from "./dataCurrency";

const AUG_2026 = { year: 2026, month: 8 };
const DEC_2026 = { year: 2026, month: 12 };

describe("dataCurrencyNote freshness (the status dot)", () => {
  const monthly = (month: number) =>
    dataCurrencyNote(LAYERS.ndvi, { year: 2026, month }, AUG_2026).fresh;

  it("counts one month behind as fresh: last month is the newest a composite can be", () => {
    expect(monthly(7)).toBe(true);
    expect(monthly(8)).toBe(true);
  });

  it("counts two or more months behind as a publication delay", () => {
    expect(monthly(6)).toBe(false);
    expect(monthly(3)).toBe(false);
  });

  it("treats an annual layer as fresh only when no closed year is missing", () => {
    const annual = (year: number) =>
      dataCurrencyNote(LAYERS.landcover, { year, month: 1 }, AUG_2026).fresh;
    expect(annual(2025)).toBe(true);
    expect(annual(2024)).toBe(false);
  });
});

describe("dataCurrencyNote", () => {
  it("names the record end and how far behind the calendar it sits", () => {
    const note = dataCurrencyNote(
      LAYERS.ndvi,
      { year: 2026, month: 6 },
      AUG_2026
    );
    expect(note.text).toBe("Latest: Jun 2026. 2 months behind.");
    expect(note.detail).not.toMatch(/MOD13A3|MODIS/);
    expect(note.detail).toContain("not published yet");
  });

  it("singularises a one-month lag", () => {
    const note = dataCurrencyNote(
      LAYERS.ndvi,
      { year: 2026, month: 7 },
      AUG_2026
    );
    expect(note.text).toBe("Latest: Jul 2026. 1 month behind.");
  });

  it("reports the long reanalysis and land-model lags honestly", () => {
    // GLDAS trails furthest of the monthly products; the line must say so
    // rather than round it away.
    const precip = dataCurrencyNote(
      LAYERS.precip,
      { year: 2026, month: 3 },
      AUG_2026
    );
    expect(precip.text).toContain("5 months behind");
  });

  it("counts an annual product in years, never in months", () => {
    const note = dataCurrencyNote(
      LAYERS.landcover,
      { year: 2024, month: 1 },
      AUG_2026
    );
    // A month count over an annual product measures the cadence, not the lag.
    expect(note.text).not.toContain("month");
    expect(note.detail).toContain("once a year");
  });

  it("names a closed year the annual product has not released", () => {
    // Land cover's real state: MCD12Q1 ends at 2024 while 2025 closed in
    // December. The cadence explains the absence of 2026, not of 2025, so
    // "annual product" alone reassures where it should disclose.
    const note = dataCurrencyNote(
      LAYERS.landcover,
      { year: 2024, month: 1 },
      AUG_2026
    );
    expect(note.text).toBe("Latest year: 2024. 2025 not out yet.");
    expect(note.detail).toContain("once a year");
    expect(note.detail).toContain("2025");
    expect(note.detail).not.toMatch(/MCD12Q1|MODIS|IGBP/);
    // The current year is withheld from the gap: it cannot be published yet.
    expect(note.text).not.toContain("2026");
  });

  it("spans a range when several closed years are unreleased", () => {
    const note = dataCurrencyNote(
      LAYERS.landcover,
      { year: 2022, month: 1 },
      AUG_2026
    );
    expect(note.text).toBe("Latest year: 2022. 2023 to 2025 not out yet.");
  });

  it("stays on cadence alone while only the open year is missing", () => {
    // 2025 released, 2026 still running: nothing has closed without a
    // release, so there is no lag to name.
    const note = dataCurrencyNote(
      LAYERS.landcover,
      { year: 2025, month: 1 },
      AUG_2026
    );
    expect(note.text).toBe("Latest year: 2025. One picture a year.");
    expect(note.text).not.toContain("not published");
  });

  it("says a closed night lights record ends at its two published years", () => {
    const note = dataCurrencyNote(
      LAYERS.nightlights,
      { year: 2016, month: 1 },
      AUG_2026
    );
    expect(note.fresh).toBe(true);
    expect(note.text).toBe("Years on file: 2012 and 2016.");
    expect(note.text).not.toContain("not out yet");
    expect(note.detail).toContain("2012");
    expect(note.detail).toContain("2016");
    expect(note.detail).not.toMatch(/VNP46A4|VIIRS|Black Marble/);
    expect(note.text.length).toBeLessThanOrEqual(48);
  });

  it("never renders a gap for an annual record ahead of the clock", () => {
    const note = dataCurrencyNote(
      LAYERS.landcover,
      { year: 2027, month: 1 },
      AUG_2026
    );
    expect(note.text).toBe("Latest year: 2027. One picture a year.");
  });

  it("keeps every resting line on one row at 390px", () => {
    // The status row's reserved height is what stops the bottom HUD from
    // growing upward over the globe, so no branch may run longer than 48
    // characters. The monthly lag form is the long one. The land-cover
    // lines stay under that, so naming the gap never wraps this row.
    const cases = [
      dataCurrencyNote(LAYERS.ndvi, { year: 2026, month: 3 }, AUG_2026),
      dataCurrencyNote(LAYERS.landcover, { year: 2024, month: 1 }, AUG_2026),
      dataCurrencyNote(LAYERS.landcover, { year: 2022, month: 1 }, AUG_2026),
      dataCurrencyNote(LAYERS.landcover, { year: 2025, month: 1 }, AUG_2026),
    ];
    for (const note of cases) expect(note.text.length).toBeLessThanOrEqual(48);
  });

  it("drops the lag clause when the record reaches the current month", () => {
    const note = dataCurrencyNote(LAYERS.ndvi, AUG_2026, AUG_2026);
    expect(note.text).toBe("Latest: Aug 2026");
    expect(note.text).not.toContain("·");
  });

  it("never renders a negative lag if a record runs ahead of the clock", () => {
    const note = dataCurrencyNote(
      LAYERS.ndvi,
      { year: 2026, month: 9 },
      AUG_2026
    );
    expect(note.text).toBe("Latest: Sep 2026");
  });

  it("hides the lag clause while capabilities are still loading", () => {
    // A stale compiled pin used to flash "5 months behind" for several
    // seconds, then jump once GIBS answered. Pending names the month only.
    const pending = dataCurrencyNote(
      LAYERS.ndvi,
      { year: 2026, month: 7 },
      DEC_2026,
      { capabilitiesPending: true }
    );
    expect(pending.text).toBe("Latest: Jul 2026");
    expect(pending.text).not.toContain("behind");
    expect(pending.fresh).toBe(true);
  });

  it("shows the lag once capabilities have resolved", () => {
    const resolved = dataCurrencyNote(
      LAYERS.ndvi,
      { year: 2026, month: 11 },
      DEC_2026,
      { capabilitiesPending: false }
    );
    expect(resolved.text).toBe("Latest: Nov 2026. 1 month behind.");
    expect(resolved.fresh).toBe(true);
  });

  it("still reports a real publication delay after capabilities resolve", () => {
    const delayed = dataCurrencyNote(
      LAYERS.ndvi,
      { year: 2026, month: 7 },
      DEC_2026
    );
    expect(delayed.text).toBe("Latest: Jul 2026. 5 months behind.");
    expect(delayed.fresh).toBe(false);
  });

  it("stays short enough to hold one line in the 390px status row", () => {
    // The row's reserved height is what keeps the bottom HUD from growing
    // upward over the globe; a wrapped line would defeat it.
    for (const layer of Object.values(LAYERS)) {
      const note = dataCurrencyNote(layer, { year: 2025, month: 12 }, AUG_2026);
      expect(note.text.length).toBeLessThanOrEqual(52);
    }
  });
});
