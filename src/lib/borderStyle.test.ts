import { describe, expect, it } from "vitest";
import { haloCasingStrength, DEFAULT_HALO_CASING } from "../overlays/haloLines";
import {
  BORDER_CASING,
  BORDER_CORE,
  BORDER_LINE_WORDS,
  BORDER_WIDTH_PX,
} from "./borderStyle";

describe("border style", () => {
  it("uses a plain sentence and a casing stronger than the shared default", () => {
    expect(BORDER_LINE_WORDS).toBe("Country borders and coasts");
    expect(BORDER_LINE_WORDS).not.toMatch(/\u2014|on the data/);
    expect(BORDER_CORE).toMatch(/^#[0-9a-f]{6}$/i);
    expect(BORDER_CASING).toBeGreaterThan(DEFAULT_HALO_CASING);
    expect(BORDER_WIDTH_PX).toBeLessThan(2.6);
    expect(haloCasingStrength(undefined)).toBe(DEFAULT_HALO_CASING);
    expect(haloCasingStrength(BORDER_CASING)).toBe(BORDER_CASING);
    expect(haloCasingStrength(2)).toBe(0.92);
    expect(haloCasingStrength(Number.NaN)).toBe(DEFAULT_HALO_CASING);
  });
});
