import { describe, expect, it } from "vitest";
import {
  HISTORY_STEADY,
  historyCheckingLine,
  historyTakeaway,
  type HistoryTakeawayReading,
} from "./historyTakeaway";

function ready(
  id: HistoryTakeawayReading["id"],
  delta: number,
  percent: number | null,
  direction: HistoryTakeawayReading["direction"]
): HistoryTakeawayReading {
  return { id, status: "ready", delta, percent, direction };
}

function missing(id: HistoryTakeawayReading["id"]): HistoryTakeawayReading {
  return { id, status: "missing" };
}

const steadyFour: HistoryTakeawayReading[] = [
  ready("ndvi", 0.01, 2.1, "up"),
  ready("precip", 0.2, 1.4, "up"),
  ready("soil", -0.1, -1.2, "down"),
  ready("airtemp", 0.1, null, "up"),
];

describe("historyCheckingLine", () => {
  it("names the wait in everyday words", () => {
    expect(historyCheckingLine(20)).toBe(
      "Checking 20 years of satellite data..."
    );
    expect(historyCheckingLine(5)).toBe(
      "Checking 5 years of satellite data..."
    );
    expect(historyCheckingLine(0)).toBe("Checking the satellite record...");
  });
});

describe("historyTakeaway", () => {
  it("writes the mixed 20 year sentence from the four readings", () => {
    expect(
      historyTakeaway(
        [
          ready("ndvi", 0.12, 24, "up"),
          ready("precip", 1.1, 12, "up"),
          ready("soil", 0.2, 1, "up"),
          ready("airtemp", 0.6, null, "up"),
        ],
        20
      )
    ).toBe(
      "Over 20 years: noticeably greener, a bit wetter, and 0.6\u00b0C warmer."
    );
  });

  it("calls a lone small warming mostly steady", () => {
    expect(
      historyTakeaway(
        [
          ready("ndvi", 0.01, 2, "up"),
          ready("precip", 0.1, 1, "up"),
          ready("soil", 0.1, 1.5, "up"),
          ready("airtemp", 0.5, null, "up"),
        ],
        20
      )
    ).toBe(
      "Mostly steady over 20 years, with slightly warmer air (+0.5\u00b0C)."
    );
  });

  it("treats near-zero moves as steady and does not invent a trend", () => {
    expect(historyTakeaway(steadyFour, 20)).toBe(
      "Mostly steady over 20 years."
    );
    expect(HISTORY_STEADY.airCelsius).toBe(0.3);
    expect(
      historyTakeaway(
        [
          ready("ndvi", 0.01, 4.9, "up"),
          ready("precip", 0.4, 7.9, "up"),
          ready("soil", -0.2, -4.9, "down"),
          ready("airtemp", 0.29, null, "up"),
        ],
        20
      )
    ).toBe("Mostly steady over 20 years.");
  });

  it("does not call a 0.2 C rise warmer", () => {
    const sentence = historyTakeaway(
      [
        ready("ndvi", 0, 0, "flat"),
        ready("precip", 0, 0, "flat"),
        ready("soil", 0, 0, "flat"),
        ready("airtemp", 0.2, null, "up"),
      ],
      20
    );
    expect(sentence).toBe("Mostly steady over 20 years.");
    expect(sentence).not.toMatch(/warmer|cooler/);
  });

  it("leaves a missing reading out of the sentence", () => {
    expect(
      historyTakeaway(
        [
          missing("ndvi"),
          ready("precip", 2, 22, "up"),
          missing("soil"),
          ready("airtemp", 0.8, null, "up"),
        ],
        20
      )
    ).toBe("Over 20 years: wetter and 0.8\u00b0C warmer.");
  });

  it("says so when none of the four readings arrived", () => {
    expect(
      historyTakeaway(
        [
          missing("ndvi"),
          missing("precip"),
          missing("soil"),
          missing("airtemp"),
        ],
        20
      )
    ).toBe("No 20 year reading for this spot.");
  });

  it("summarizes only the readings that arrived", () => {
    expect(historyTakeaway([ready("airtemp", -0.7, null, "down")], 20)).toBe(
      "Over 20 years: 0.7\u00b0C cooler."
    );
  });

  it("names a shorter window with its own year count", () => {
    expect(
      historyTakeaway(
        [
          ready("ndvi", -0.08, -16, "down"),
          ready("precip", -1, -9, "down"),
          ready("soil", -1, -3, "down"),
          ready("airtemp", 0.1, null, "flat"),
        ],
        10
      )
    ).toBe("Over 10 years: less green and a bit drier.");
  });

  it("keeps rain and soil apart when both moved", () => {
    expect(
      historyTakeaway(
        [
          ready("ndvi", 0.01, 1, "up"),
          ready("precip", 2, 25, "up"),
          ready("soil", -3, -18, "down"),
          ready("airtemp", 0.1, null, "flat"),
        ],
        20
      )
    ).toBe("Over 20 years: wetter and drier soil.");
  });

  it("uses a cooler mild clause when air is the only small change", () => {
    expect(
      historyTakeaway(
        [
          ready("ndvi", 0, 1, "flat"),
          ready("precip", 0, 2, "flat"),
          ready("soil", 0, 1, "flat"),
          ready("airtemp", -0.4, null, "down"),
        ],
        20
      )
    ).toBe(
      "Mostly steady over 20 years, with slightly cooler air (\u22120.4\u00b0C)."
    );
  });

  it("is deterministic and never uses an em dash", () => {
    const readings = [
      ready("ndvi", 0.05, 11, "up"),
      ready("precip", 0.1, 0.5, "up"),
      ready("soil", -0.2, -0.7, "down"),
      ready("airtemp", 0.6, null, "up"),
    ];
    const first = historyTakeaway(readings, 20);
    const second = historyTakeaway(readings, 20);
    expect(first).toBe(second);
    expect(first).toBe("Over 20 years: greener and 0.6\u00b0C warmer.");
    expect(first).not.toContain("\u2014");
    expect(historyCheckingLine(20)).not.toContain("\u2014");
  });

  it("ignores a pending reading rather than guessing it", () => {
    expect(
      historyTakeaway(
        [
          { id: "ndvi", status: "pending" },
          ready("precip", 0, 1, "flat"),
          ready("soil", 0, 1, "flat"),
          ready("airtemp", 1.4, null, "up"),
        ],
        20
      )
    ).toBe("Over 20 years: noticeably warmer, 1.4\u00b0C.");
  });
});
