import { describe, expect, it } from "vitest";
import {
  thenNowFeaturedPresets,
  thenNowPresetById,
} from "../lib/thenNowPresets";
import { renderThenNowBanner, renderThenNowPicker } from "./thenNowMarkup";

describe("Then vs Now UI rendering", () => {
  it("lists This spot and the four featured chips with Close", () => {
    const html = renderThenNowPicker(thenNowFeaturedPresets(), "lake-mead");
    expect(html).toContain("Then vs now");
    expect(html).toContain("Tap a place to see what changed.");
    expect(html).toContain("data-close-picker");
    expect(html).toContain("data-this-spot");
    expect(html).toContain("This spot");
    expect(html).toContain("Close");
    for (const preset of thenNowFeaturedPresets()) {
      expect(html).toContain(preset.chip ?? preset.title);
      expect(html).toContain(`data-preset-id="${preset.id}"`);
    }
    expect(html).toContain("then-now-picker__chip is-current");
    expect(html).toContain('data-preset-id="lake-mead"');
    expect(html).toContain("Swipe sideways for more places");
    expect(html).not.toContain("Dubai coastal islands");
  });

  it("renders the one-sentence banner with Close", () => {
    const preset = thenNowPresetById("lake-mead");
    expect(preset).toBeDefined();
    const html = renderThenNowBanner(preset!);
    expect(html).toContain(preset!.story);
    expect(html).toContain("Close");
    expect(html).toContain("data-close-banner");
    expect(html).not.toContain("\u2014");
    expect(html).not.toContain("Next story");
  });

  it("escapes markup in a story sentence", () => {
    const html = renderThenNowBanner({
      ...thenNowFeaturedPresets()[0],
      story: 'See <Lake Mead> shrink & "pull back".',
    });
    expect(html).toContain(
      "See &lt;Lake Mead&gt; shrink &amp; &quot;pull back&quot;."
    );
    expect(html).not.toContain("<Lake Mead>");
  });
});
