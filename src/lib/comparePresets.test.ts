import { describe, expect, it } from "vitest";
import { LAYERS } from "./timeline";
import {
  COMPARE_PRESETS,
  comparePresetById,
  comparePresetProblems,
} from "./comparePresets";

describe("Compare city-pair presets", () => {
  it("ships the four everyday pairs from the brief", () => {
    expect(COMPARE_PRESETS).toHaveLength(4);
    expect(COMPARE_PRESETS.map((preset) => preset.title)).toEqual([
      "Houston vs Austin",
      "Phoenix vs Seattle",
      "London vs Tokyo",
      "Miami vs Reykjavik",
    ]);
    expect(COMPARE_PRESETS.map((preset) => preset.hint)).toEqual([
      "Rainfall",
      "Rain and greenery",
      "Temperature and rain",
      "Temperature contrast",
    ]);
  });

  it("keeps every preset on two real places and a comparable layer", () => {
    const ids = COMPARE_PRESETS.map((preset) => preset.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const preset of COMPARE_PRESETS) {
      expect(comparePresetProblems(preset), preset.id).toEqual([]);
      expect(LAYERS[preset.layerId].static).toBeFalsy();
      expect(LAYERS[preset.layerId].categorical).toBeFalsy();
      expect(comparePresetById(preset.id)).toEqual(preset);
    }
  });

  it("opens Houston and Austin on rain, and Miami on temperature", () => {
    expect(comparePresetById("houston-austin")?.layerId).toBe("precip");
    expect(comparePresetById("phoenix-seattle")?.layerId).toBe("ndvi");
    expect(comparePresetById("london-tokyo")?.layerId).toBe("lst");
    expect(comparePresetById("miami-reykjavik")?.query).toContain(
      "temperature"
    );
    expect(comparePresetById("missing")).toBeUndefined();
  });
});
