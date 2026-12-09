import { describe, expect, it, vi } from "vitest";
import type { LayerId } from "../lib/timeline";
import type { PlanetQuestion } from "../lib/search/questions";
import { showAnswerCard } from "../ui/AnswerCard";
import {
  answerClosesChart,
  answerFoldsPhoneSheet,
  answerShowsPlainEarth,
  answerSubject,
  cancelPlanetAnswer,
  runPlanetAnswer,
  type PlanetAnswerHost,
} from "./runAnswer";

vi.mock("../ui/AnswerCard", () => ({
  showAnswerCard: vi.fn(),
}));

vi.mock("../lib/countryIndex", () => ({
  loadCountryIndex: async () => ({
    lookup: () => null,
  }),
}));

const NOW = Date.UTC(2026, 11, 8, 18);

function host(
  calls: string[],
  layer: LayerId,
  patch: Partial<PlanetAnswerHost> = {}
): PlanetAnswerHost {
  return {
    now: () => NOW,
    announce: () => calls.push("say"),
    layer: () => layer,
    closeChart: () => calls.push("close-chart"),
    pressOverlay: (id) => calls.push(`overlay:${id}`),
    quakes: async () => ({ events: [], generatedAt: NOW }),
    fires: async () => null,
    followIss: async () => null,
    goTo: () => calls.push("goto"),
    focusQuakes: (events) => calls.push(`quakes:${events.length}`),
    restoreQuakes: () => calls.push("restore-quakes"),
    holdPlainEarth: () => calls.push("plain-earth"),
    releasePlainEarth: () => calls.push("release-earth"),
    holdAnswerSheet: () => calls.push("answer-open"),
    releaseAnswerSheet: () => calls.push("release-sheet"),
    months: () => [],
    openThenNow: () => calls.push("then-now"),
    ...patch,
  };
}

describe("answerSubject", () => {
  it("turns on the feed a question is about and never a base picture", () => {
    expect(answerSubject({ kind: "quake-count", window: "day" })).toEqual({
      overlay: "quakes",
      layer: null,
    });
    expect(answerSubject({ kind: "quake-biggest", window: "week" })).toEqual({
      overlay: "quakes",
      layer: null,
    });
    expect(answerSubject({ kind: "fire-count", place: "australia" })).toEqual({
      overlay: "fires",
      layer: null,
    });
    expect(answerSubject({ kind: "rain", place: "london" })).toEqual({
      overlay: "weather",
      layer: null,
    });
    expect(answerSubject({ kind: "wind", place: "chicago" })).toEqual({
      overlay: "weather",
      layer: null,
    });
    expect(
      answerSubject({
        kind: "greenness",
        place: "amazon",
        earlierYear: 2005,
        laterYear: 2020,
      })
    ).toEqual({ overlay: null, layer: "ndvi" });
    expect(answerSubject({ kind: "iss" })).toEqual({
      overlay: null,
      layer: null,
    });
    expect(answerSubject({ kind: "sunset", place: "tokyo" })).toEqual({
      overlay: null,
      layer: null,
    });
    expect(answerSubject({ kind: "unknown" })).toEqual({
      overlay: null,
      layer: null,
    });
  });
});

describe("answerShowsPlainEarth", () => {
  it("borrows the plain photo for live events only", () => {
    expect(answerShowsPlainEarth({ kind: "quake-count", window: "day" })).toBe(
      true
    );
    expect(
      answerShowsPlainEarth({ kind: "quake-biggest", window: "week" })
    ).toBe(true);
    expect(
      answerShowsPlainEarth({ kind: "fire-count", place: "australia" })
    ).toBe(true);
    expect(answerShowsPlainEarth({ kind: "rain", place: "london" })).toBe(true);
    expect(answerShowsPlainEarth({ kind: "wind", place: "chicago" })).toBe(
      true
    );
    expect(answerShowsPlainEarth({ kind: "iss" })).toBe(true);
    expect(answerShowsPlainEarth({ kind: "sunset", place: "tokyo" })).toBe(
      false
    );
    expect(
      answerShowsPlainEarth({
        kind: "greenness",
        place: "amazon",
        earlierYear: 2005,
        laterYear: 2020,
      })
    ).toBe(false);
    expect(answerShowsPlainEarth({ kind: "unknown" })).toBe(false);
  });
});

describe("answerFoldsPhoneSheet", () => {
  it("folds a phone and leaves a laptop open", () => {
    expect(answerFoldsPhoneSheet(360)).toBe(true);
    expect(answerFoldsPhoneSheet(390)).toBe(true);
    expect(answerFoldsPhoneSheet(540)).toBe(true);
    expect(answerFoldsPhoneSheet(541)).toBe(false);
    expect(answerFoldsPhoneSheet(1440)).toBe(false);
  });
});

describe("answerClosesChart", () => {
  const questions: PlanetQuestion[] = [
    { kind: "quake-count", window: "day" },
    { kind: "quake-biggest", window: "week" },
    { kind: "iss" },
    { kind: "fire-count", place: "australia" },
    { kind: "rain", place: "london" },
    { kind: "wind", place: "chicago" },
    { kind: "sunset", place: "tokyo" },
    { kind: "unknown" },
  ];

  it("closes a chart that is about a different layer", () => {
    for (const question of questions) {
      expect(answerClosesChart("ndvi", question)).toBe(true);
    }
    expect(
      answerClosesChart("lst", {
        kind: "greenness",
        place: "amazon",
        earlierYear: 2005,
        laterYear: 2020,
      })
    ).toBe(true);
  });

  it("keeps a greenery chart for a greenness question", () => {
    expect(
      answerClosesChart("ndvi", {
        kind: "greenness",
        place: "amazon",
        earlierYear: 2005,
        laterYear: 2020,
      })
    ).toBe(false);
  });
});

describe("runPlanetAnswer", () => {
  it("shows quakes on the plain photo and closes another layer's chart", async () => {
    const calls: string[] = [];
    await runPlanetAnswer(
      { kind: "quake-count", window: "day" },
      host(calls, "ndvi", {
        quakes: async () => ({
          events: [
            {
              lat: 10,
              lon: -90,
              magnitude: 5.1,
              time: NOW,
              place: "Test",
            },
          ],
          generatedAt: NOW,
        }),
      })
    );
    expect(calls.filter((call) => call !== "say")).toEqual([
      "close-chart",
      "overlay:quakes",
      "plain-earth",
      "answer-open",
      "answer-open",
      "quakes:1",
    ]);
  });

  it("does not draw quakes after a story has started", async () => {
    const calls: string[] = [];
    let release: (value: {
      events: {
        lat: number;
        lon: number;
        magnitude: number;
        time: number;
        place: string;
      }[];
      generatedAt: number;
    }) => void = () => undefined;
    const pending = runPlanetAnswer(
      { kind: "quake-count", window: "day" },
      host(calls, "ndvi", {
        quakes: () =>
          new Promise((resolve) => {
            release = resolve;
          }),
      })
    );
    await Promise.resolve();
    cancelPlanetAnswer();
    release({
      events: [{ lat: 10, lon: -90, magnitude: 5.1, time: NOW, place: "Test" }],
      generatedAt: NOW,
    });
    await pending;
    expect(calls).not.toContain("quakes:1");
  });

  it("frames only the quakes inside the answer window", async () => {
    const calls: string[] = [];
    const seen: number[] = [];
    await runPlanetAnswer(
      { kind: "quake-count", window: "day" },
      host(calls, "ndvi", {
        focusQuakes: (events) => {
          calls.push(`quakes:${events.length}`);
          seen.push(...events.map((event) => event.time));
        },
        quakes: async () => ({
          events: [
            {
              lat: 1,
              lon: 2,
              magnitude: 5,
              time: NOW,
              place: "Today",
            },
            {
              lat: 3,
              lon: 4,
              magnitude: 6,
              time: NOW - 3 * 24 * 60 * 60 * 1000,
              place: "Older",
            },
          ],
          generatedAt: NOW,
        }),
      })
    );
    expect(seen).toEqual([NOW]);
  });

  it("names the group on screen instead of telling you to turn the globe", async () => {
    const texts: string[] = [];
    vi.mocked(showAnswerCard).mockImplementation((card) => {
      texts.push(card.text);
    });
    try {
      await runPlanetAnswer(
        { kind: "quake-count", window: "day" },
        host([], "ndvi", {
          quakes: async () => ({
            generatedAt: NOW,
            events: [
              {
                lat: -6,
                lon: 120,
                magnitude: 5.2,
                time: NOW,
                place: "10 km S of Padang, Indonesia",
              },
              {
                lat: -5,
                lon: 122,
                magnitude: 4.8,
                time: NOW,
                place: "20 km N of Palu, Indonesia",
              },
              {
                lat: -7,
                lon: 118,
                magnitude: 5,
                time: NOW,
                place: "30 km E of Jakarta, Indonesia",
              },
              {
                lat: 38,
                lon: -122,
                magnitude: 4.9,
                time: NOW,
                place: "5 km N of Napa, CA",
              },
              {
                lat: -33,
                lon: -72,
                magnitude: 5.4,
                time: NOW,
                place: "40 km W of Valparaiso, Chile",
              },
            ],
          }),
        })
      );
      const text = texts.at(-1) ?? "";
      expect(text).not.toContain("Turn the globe");
      expect(text).toContain("Most of them are around Indonesia.");
    } finally {
      vi.mocked(showAnswerCard).mockReset();
    }
  });

  it("renames the station when the followed position changes place", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const texts: string[] = [];
    vi.mocked(showAnswerCard).mockImplementation((card) => {
      texts.push(card.text);
    });
    let fix = { lat: -2.08, lon: -90.02, at: NOW };
    try {
      await runPlanetAnswer(
        { kind: "iss" },
        host([], "ndvi", {
          followIss: async () => ({
            now: () => fix,
          }),
        })
      );
      expect(texts.at(-1)).toBe("The space station is over the Pacific Ocean.");
      const spoken = texts.length;
      fix = { lat: -2.3, lon: -90.5, at: NOW + 20_000 };
      await vi.advanceTimersByTimeAsync(1000);
      expect(texts.length).toBe(spoken);
      expect(texts.at(-1)).toBe("The space station is over the Pacific Ocean.");
      fix = { lat: -20, lon: 80, at: NOW + 60_000 };
      await vi.advanceTimersByTimeAsync(1000);
      expect(texts.at(-1)).toBe("The space station is over the Indian Ocean.");
    } finally {
      await runPlanetAnswer({ kind: "unknown" }, host([], "ndvi"));
      vi.mocked(showAnswerCard).mockReset();
      vi.useRealTimers();
    }
  });

  it("closes a chart for the station and does not turn a feed on", async () => {
    const calls: string[] = [];
    await runPlanetAnswer({ kind: "iss" }, host(calls, "ndvi"));
    expect(calls.filter((call) => call !== "say")).toEqual([
      "close-chart",
      "restore-quakes",
      "plain-earth",
      "answer-open",
      "answer-open",
    ]);
  });

  it("leaves a greenery chart up when the question is about greenness", async () => {
    const calls: string[] = [];
    await runPlanetAnswer(
      {
        kind: "greenness",
        place: "amazon",
        earlierYear: 2005,
        laterYear: 2020,
      },
      host(calls, "ndvi")
    );
    expect(calls).not.toContain("close-chart");
    expect(calls.some((call) => call.startsWith("overlay:"))).toBe(false);
  });

  it("closes a temperature chart before answering about greenness", async () => {
    const calls: string[] = [];
    await runPlanetAnswer(
      {
        kind: "greenness",
        place: "amazon",
        earlierYear: 2005,
        laterYear: 2020,
      },
      host(calls, "lst")
    );
    expect(calls[0]).toBe("close-chart");
  });

  it("puts the picture and the phone sheet back when the card closes", async () => {
    const calls: string[] = [];
    let dismiss: (() => void) | undefined;
    vi.mocked(showAnswerCard).mockImplementation(
      (_card, _onExample, onDismiss) => {
        dismiss = onDismiss;
      }
    );
    try {
      await runPlanetAnswer(
        { kind: "quake-count", window: "day" },
        host(calls, "ndvi", {
          quakes: async () => ({ events: [], generatedAt: NOW }),
        })
      );
      dismiss?.();
      expect(calls).toContain("restore-quakes");
      expect(calls).toContain("release-earth");
      expect(calls).toContain("release-sheet");
    } finally {
      vi.mocked(showAnswerCard).mockReset();
    }
  });
});
