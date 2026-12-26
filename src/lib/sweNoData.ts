import type { Rgb } from "./probe";

/**
 * No-data colours from the live GIBS AMSR_Snow_Water_Equivalent colormap
 * (v1.3, checked 2026-12-26). The data ramp runs from 0 mm to 240 mm.
 * These classification entries are flags, not millimetres:
 *
 *   Fill 0, Land 252, Ice 253, Water 254, No data 255, and Flags 241-251.
 *
 * Live WMS pictures currently serve those pixels as transparent black. If a
 * flag colour ever arrives opaque, treating it as a ramp position would
 * invent a snow-water reading, and the pale greys sit close to the 120 mm
 * white. A flag is no value, not 0 mm.
 */
export const SWE_NO_DATA_COLORS: readonly Rgb[] = [
  { r: 0, g: 0, b: 0 }, // Fill
  { r: 17, g: 17, b: 17 }, // 0 mm, drawn transparent
  { r: 219, g: 219, b: 219 }, // Flags
  { r: 146, g: 146, b: 146 }, // Land
  { r: 240, g: 240, b: 240 }, // Ice
  { r: 73, g: 73, b: 73 }, // Water
  { r: 220, g: 220, b: 220 }, // No data
];

/** True when a sampled colour is a snow-water flag, not a millimetre value. */
export function isSweNoDataColor(rgb: Rgb): boolean {
  return SWE_NO_DATA_COLORS.some(
    (flag) => flag.r === rgb.r && flag.g === rgb.g && flag.b === rgb.b
  );
}
