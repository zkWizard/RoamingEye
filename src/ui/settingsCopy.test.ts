import { describe, expect, it } from "vitest";
import { SETTINGS_COPY, settingsRank } from "./settingsCopy";

describe("settings copy", () => {
  it("names each control in plain words", () => {
    expect(SETTINGS_COPY.appearance.light).toBe("Light");
    expect(SETTINGS_COPY.appearance.dark).toBe("Dark");
    expect(SETTINGS_COPY.sunlight.label).toBe("Day and night sunlight");
    expect(SETTINGS_COPY.maps.label).toBe("Sunlight on the maps");
    expect(SETTINGS_COPY.sky.label).toBe("Sky glow");
    expect(SETTINGS_COPY.sharp.label).toBe("Clearer close-up");
    expect(SETTINGS_COPY.picture.label).toBe("How the picture looks");
    expect(SETTINGS_COPY.film.label).toBe("Film look");
  });

  it("stays free of jargon and em dashes", () => {
    const blob = JSON.stringify(SETTINGS_COPY);
    expect(blob).not.toMatch(/[—–]/);
    expect(blob.toLowerCase()).not.toMatch(
      /crt|limb|cinematic|thermal|noir|real light|light the data/
    );
  });
});

describe("settingsRank", () => {
  it("puts appearance and sunlight above picture styles and the globe switches", () => {
    expect(settingsRank("appearance")).toBeLessThan(settingsRank("real-light"));
    expect(settingsRank("real-light")).toBeLessThan(
      settingsRank("science-light")
    );
    expect(settingsRank("science-light")).toBeLessThan(settingsRank("looks"));
    expect(settingsRank("looks")).toBeLessThan(settingsRank("hd"));
    expect(settingsRank("hd")).toBeLessThan(settingsRank("atmosphere"));
    expect(settingsRank("stories")).toBeGreaterThan(settingsRank("atmosphere"));
  });
});
