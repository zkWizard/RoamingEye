import { describe, expect, it } from "vitest";
import { THEN_NOW_PRESETS, thenNowPresetById } from "../lib/thenNowPresets";
import { renderThenNowBanner, renderThenNowPicker } from "./thenNowMarkup";

describe("Then vs Now UI rendering", () => {
  it("lists every preset with a year pair and a Close control", () => {
    const html = renderThenNowPicker(THEN_NOW_PRESETS, "dubai");
    expect(html).toContain("Then vs Now");
    expect(html).toContain("Pick a place and drag the slider");
    expect(html).toContain("data-close-picker");
    expect(html).toContain("Close");
    for (const preset of THEN_NOW_PRESETS) {
      expect(html).toContain(preset.title);
      expect(html).toContain(`data-preset-id="${preset.id}"`);
    }
    expect(html).toContain("then-now-picker__item is-current");
    expect(html).toContain('data-preset-id="dubai"');
  });

  it("renders the one-sentence banner with Next story and Close", () => {
    const preset = thenNowPresetById("las-vegas");
    expect(preset).toBeDefined();
    const html = renderThenNowBanner(preset!);
    expect(html).toContain(preset!.story);
    expect(html).toContain("Next story");
    expect(html).toContain("Close");
    expect(html).toContain("data-next-story");
    expect(html).toContain("data-close-banner");
    expect(html).not.toContain("\u2014");
  });

  it("escapes markup in a story sentence", () => {
    const html = renderThenNowBanner({
      ...THEN_NOW_PRESETS[0],
      story: 'See <Las Vegas> grow & "spread".',
    });
    expect(html).toContain(
      "See &lt;Las Vegas&gt; grow &amp; &quot;spread&quot;."
    );
    expect(html).not.toContain("<Las Vegas>");
  });
});
