import { describe, expect, it } from "vitest";
import {
  fetchHistoryImage,
  HISTORY_RATE_LIMIT_WAIT_MS,
  HISTORY_REGION_MAX_EDGE,
  HISTORY_REGION_MIN_EDGE,
  HISTORY_RETRY_WAIT_MS,
  historyRegionImageSize,
  historySampleOrder,
  historyTakeawayOrder,
  nextHistoryAttempt,
} from "./historyPace";

function record(
  fromYear: number,
  toYear: number,
  skip: { year: number; month: number }
) {
  const months: { year: number; month: number }[] = [];
  for (let year = fromYear; year <= toYear; year++) {
    for (let month = 1; month <= 12; month++) {
      if (skip.year === year && skip.month === month) continue;
      if (year === fromYear && month < 3) continue;
      if (year === toYear && month > 7) continue;
      months.push({ year, month });
    }
  }
  return months;
}

describe("history chart order", () => {
  const months = record(2000, 2026, { year: 2025, month: 4 });

  it("covers every month from the first year through the latest", () => {
    const order = historySampleOrder(months);
    expect(order).toHaveLength(months.length);
    expect(new Set(order).size).toBe(months.length);
    expect(months[order[0]].year).toBe(2026);
    expect(months[order[order.length - 1]].year).toBe(2000);
    const firstYear = order.slice(0, 7).map((index) => months[index].month);
    expect(firstYear).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(months.some((month) => month.year === 2014)).toBe(true);
    expect(
      months.some((month) => month.year === 2025 && month.month === 5)
    ).toBe(true);
  });

  it("keeps later and earlier years when one year fails", () => {
    const order = historySampleOrder(months);
    const failed = new Set(
      order.filter((index) => months[index].year === 2014)
    );
    expect(failed.size).toBe(12);
    const rest = order.filter((index) => !failed.has(index));
    const years = new Set(rest.map((index) => months[index].year));
    expect(years.has(2026)).toBe(true);
    expect(years.has(2025)).toBe(true);
    expect(years.has(2015)).toBe(true);
    expect(years.has(2013)).toBe(true);
    expect(years.has(2000)).toBe(true);
    expect(years.has(2014)).toBe(false);
    expect(rest).toHaveLength(months.length - 12);
  });
});

describe("drawn region takeaway order", () => {
  const months = record(2000, 2026, { year: 2025, month: 4 });

  it("asks for the latest month, then the change years, then the rest", () => {
    const order = historyTakeawayOrder(months);
    expect(order).toHaveLength(months.length);
    expect(new Set(order).size).toBe(months.length);
    expect(months[order[0]]).toEqual({ year: 2026, month: 7 });
    const focus = new Set([2001, 2002, 2003, 2022, 2023, 2024]);
    const focusCount = months.filter((month) => focus.has(month.year)).length;
    const focusSlice = order.slice(1, 1 + focusCount);
    expect(focusSlice.every((index) => focus.has(months[index].year))).toBe(
      true
    );
    expect(months[order[order.length - 1]].year).toBe(2000);
  });

  it("still covers a year that failed", () => {
    const order = historyTakeawayOrder(months);
    const failed = new Set(
      order.filter((index) => months[index].year === 2014)
    );
    expect(failed.size).toBe(12);
    const rest = order.filter((index) => !failed.has(index));
    const years = new Set(rest.map((index) => months[index].year));
    expect(years.has(2026)).toBe(true);
    expect(years.has(2001)).toBe(true);
    expect(years.has(2014)).toBe(false);
  });
});

describe("history chart image size", () => {
  it("stays a small picture of the box", () => {
    expect(historyRegionImageSize(8, 8)).toEqual({ width: 48, height: 48 });
    expect(historyRegionImageSize(28, 28)).toEqual({ width: 56, height: 56 });
    const wide = historyRegionImageSize(8, 80);
    expect(wide.width).toBe(HISTORY_REGION_MAX_EDGE);
    expect(wide.height).toBe(HISTORY_REGION_MIN_EDGE);
    expect(wide.width).toBeLessThanOrEqual(64);
  });
});

describe("history chart retries", () => {
  it("retries a transport failure once, and not a declined month or a closed chart", () => {
    expect(
      nextHistoryAttempt({ attempt: 0, aborted: false, definitive: false })
    ).toBe("retry");
    expect(
      nextHistoryAttempt({ attempt: 1, aborted: false, definitive: false })
    ).toBe("gap");
    expect(
      nextHistoryAttempt({ attempt: 0, aborted: false, definitive: true })
    ).toBe("gap");
    expect(
      nextHistoryAttempt({ attempt: 0, aborted: true, definitive: false })
    ).toBe("stop");
  });

  it("loads after one retry and does not retry a definitive failure", async () => {
    const waits: number[] = [];
    let calls = 0;
    const blob = new Blob(["ok"]);
    const loaded = await fetchHistoryImage(
      "https://example.test/month",
      undefined,
      async () => {
        calls += 1;
        if (calls === 1) throw new Error("timed out");
        return blob;
      },
      {
        wait: async (ms) => {
          waits.push(ms);
        },
        retryDelay: () => HISTORY_RETRY_WAIT_MS,
      }
    );
    expect(loaded).toBe(blob);
    expect(calls).toBe(2);
    expect(waits).toEqual([HISTORY_RETRY_WAIT_MS]);

    let declined = 0;
    await expect(
      fetchHistoryImage(
        "https://example.test/missing",
        undefined,
        async () => {
          declined += 1;
          throw new Error("404");
        },
        {
          wait: async () => {
            throw new Error("should not wait");
          },
          isDefinitive: () => true,
        }
      )
    ).rejects.toThrow("404");
    expect(declined).toBe(1);
  });

  it("gives a rate limit one short pause, then leaves that month as a gap", async () => {
    const waits: number[] = [];
    let calls = 0;
    await expect(
      fetchHistoryImage(
        "https://example.test/limited",
        undefined,
        async () => {
          calls += 1;
          throw new Error("429");
        },
        {
          wait: async (ms) => {
            waits.push(ms);
          },
          retryDelay: (err) =>
            err instanceof Error && err.message === "429"
              ? HISTORY_RATE_LIMIT_WAIT_MS
              : HISTORY_RETRY_WAIT_MS,
        }
      )
    ).rejects.toThrow("429");
    expect(calls).toBe(2);
    expect(waits).toEqual([HISTORY_RATE_LIMIT_WAIT_MS]);
    expect(HISTORY_RATE_LIMIT_WAIT_MS).toBeLessThan(5_000);
  });

  it("does not retry after the chart is closed", async () => {
    const controller = new AbortController();
    controller.abort();
    let calls = 0;
    await expect(
      fetchHistoryImage(
        "https://example.test/closed",
        controller.signal,
        async () => {
          calls += 1;
          throw new DOMException("aborted", "AbortError");
        },
        { isAborted: () => true }
      )
    ).rejects.toThrow();
    expect(calls).toBe(1);
  });
});
