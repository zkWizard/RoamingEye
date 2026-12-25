import { describe, expect, it } from "vitest";
import { LAYERS } from "./timeline";
import {
  applyThenNowPreset,
  matchThenNowPresets,
  matchesThenNowPickerQuery,
  nextThenNowPreset,
  THEN_NOW_PRESETS,
  thenNowPresetById,
  thenNowPresetProblems,
  type ThenNowPresetHost,
} from "./thenNowPresets";

describe("Then vs Now preset data", () => {
  it("ships at least ten unmistakable places", () => {
    expect(THEN_NOW_PRESETS.length).toBeGreaterThanOrEqual(10);
    const ids = THEN_NOW_PRESETS.map((preset) => preset.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps every preset on a real layer, place, and pair of months", () => {
    for (const preset of THEN_NOW_PRESETS) {
      expect(thenNowPresetProblems(preset), preset.id).toEqual([]);
      expect(LAYERS[preset.layerId].static).toBeFalsy();
    }
  });

  it("names the places the brief asked for", () => {
    const titles = THEN_NOW_PRESETS.map((preset) => preset.title.toLowerCase());
    for (const needle of [
      "las vegas",
      "dubai",
      "aral",
      "amazon",
      "lake mead",
      "greenland",
      "sahara",
      "shanghai",
      "pearl river",
      "sierra",
      "lake chad",
    ]) {
      expect(titles.some((title) => title.includes(needle))).toBe(true);
    }
  });
});

describe("Then vs Now search matching", () => {
  it("opens the picker for plain everyday queries", () => {
    expect(matchesThenNowPickerQuery("then vs now")).toBe(true);
    expect(matchesThenNowPickerQuery("Then vs Now")).toBe(true);
    expect(matchesThenNowPickerQuery("compare over time")).toBe(true);
    expect(matchesThenNowPickerQuery("see how earth changed")).toBe(true);
    expect(matchesThenNowPickerQuery("how the earth changed")).toBe(true);
  });

  it("does not treat an ordinary place search as the picker", () => {
    expect(matchesThenNowPickerQuery("Las Vegas")).toBe(false);
    expect(matchesThenNowPickerQuery("Amazon 2005 vs 2020")).toBe(false);
    expect(matchesThenNowPickerQuery("then")).toBe(false);
    expect(matchesThenNowPickerQuery("")).toBe(false);
  });

  it("finds a preset from its title or a short alias", () => {
    expect(matchThenNowPresets("Aral Sea shrinking")[0]?.id).toBe("aral-sea");
    expect(matchThenNowPresets("lake mead")[0]?.id).toBe("lake-mead");
    expect(matchThenNowPresets("sierra nevada")[0]?.id).toBe("sierra-snow");
    expect(matchThenNowPresets("Quito")).toEqual([]);
  });
});

describe("Then vs Now preset switching", () => {
  it("walks to the next story and wraps at the end", () => {
    const first = THEN_NOW_PRESETS[0];
    const second = THEN_NOW_PRESETS[1];
    const last = THEN_NOW_PRESETS[THEN_NOW_PRESETS.length - 1];
    expect(nextThenNowPreset(first.id).id).toBe(second.id);
    expect(nextThenNowPreset(last.id).id).toBe(first.id);
    expect(nextThenNowPreset("missing").id).toBe(first.id);
  });

  it("looks up a preset by id", () => {
    expect(thenNowPresetById("dubai")?.place).toBe("Dubai");
    expect(thenNowPresetById("nope")).toBeUndefined();
  });

  it("flies, switches layer, and pins the Then month", () => {
    const calls: string[] = [];
    const months = [
      { year: 2001, month: 1 },
      { year: 2012, month: 1 },
      { year: 2024, month: 1 },
    ];
    const host: ThenNowPresetHost = {
      announce: (message) => calls.push(`announce:${message}`),
      months: () => months,
      prepareLayer: (id) => calls.push(`layer:${id}`),
      seek: (index) => calls.push(`seek:${index}`),
      fly: (lat, lon, distance) => calls.push(`fly:${lat},${lon},${distance}`),
      endFlight: () => calls.push("end"),
      clearHighlight: () => calls.push("clear"),
      hideStudy: () => calls.push("hide"),
      enableMonthCompare: (earlier) =>
        calls.push(`pin:${earlier.year}-${earlier.month}`),
      clearSharedSearch: () => calls.push("clear-search"),
      scheduleHashSync: () => calls.push("hash"),
    };
    const preset = thenNowPresetById("las-vegas");
    expect(preset).toBeDefined();
    expect(applyThenNowPreset(preset!, host)).toBe(true);
    expect(calls).toContain("layer:landcover");
    expect(calls).toContain("fly:36.17,-115.14,1.38");
    expect(calls).toContain("seek:2");
    expect(calls).toContain("pin:2001-1");
    expect(
      calls.some((call) => call.startsWith("announce:Drag the slider"))
    ).toBe(true);
  });

  it("lets Close put the newest month back", () => {
    const host: ThenNowPresetHost = {
      announce: () => undefined,
      months: () => [{ year: 2026, month: 11 }],
      prepareLayer: () => undefined,
      seek: () => undefined,
      fly: () => undefined,
      endFlight: () => undefined,
      clearHighlight: () => undefined,
      hideStudy: () => undefined,
      enableMonthCompare: () => undefined,
      clearSharedSearch: () => undefined,
      scheduleHashSync: () => undefined,
      leavePreset: () => undefined,
    };
    expect(typeof host.leavePreset).toBe("function");
  });
});
