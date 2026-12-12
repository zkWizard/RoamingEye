import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");

/** WCAG relative luminance for a #rrggbb colour. */
function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * channel((n >> 16) & 255) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * channel(n & 255)
  );
}

function contrast(a: string, b: string): number {
  const lighter = Math.max(luminance(a), luminance(b));
  const darker = Math.min(luminance(a), luminance(b));
  return (lighter + 0.05) / (darker + 0.05);
}

describe("dock play button mark", () => {
  it("paints the mark from the opposite ink of the button face", () => {
    expect(css).toMatch(/\.timeline__play \{[^}]*appearance: none;/);
    expect(css).toMatch(
      /\.timeline__play\.is-playing \{[^}]*background-color: var\(--fg\);/
    );
    expect(css).toMatch(
      /\.timeline__play svg :is\(path, rect\) \{\s*fill: var\(--fg\);\s*stroke: none;/
    );
    expect(css).toMatch(
      /\.timeline__play\.is-playing svg :is\(path, rect\) \{\s*fill: var\(--bg\);/
    );
  });

  it("keeps the playing mark readable on both themes", () => {
    // Dark theme: light face (--fg) and dark mark (--bg).
    expect(contrast("#05070d", "#e8eef7")).toBeGreaterThan(7);
    // Light theme: dark face (--fg) and light mark (--bg).
    expect(contrast("#eaf0f8", "#0e1626")).toBeGreaterThan(7);
  });
});
