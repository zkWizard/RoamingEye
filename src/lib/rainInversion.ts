import type { LegendStop } from "./legend";

/**
 * The rain-rate colours NASA paints on the tiles, kept for the probe.
 *
 * The globe and the legend bar use a different ramp (blue, then purple,
 * then white) so light rain is not read as forest. The probe still samples
 * the original tiles, so it has to invert these colours, not the ones on
 * screen. Replacing this list with the display ramp makes every rain sample
 * look empty.
 *
 * Stops match the legend that was measured on 2026-12-08. The last red is
 * #5e0000, short of black, so a blank pixel is not the heaviest rain.
 */
export const RAIN_GIBS_STOPS: LegendStop[] = [
  { color: "#00764e", at: 0 },
  { color: "#009f0f", at: 0.1421 },
  { color: "#68cb00", at: 0.289 },
  { color: "#f5e000", at: 0.4266 },
  { color: "#ff6522", at: 0.5734 },
  { color: "#fa0000", at: 0.711 },
  { color: "#960000", at: 0.8578 },
  { color: "#5e0000", at: 0.94 },
  { color: "#5e0000", at: 1 },
];

/** Stops the probe inverts. Rain keeps the NASA ramp. Every other layer uses its bar. */
export function inversionStops(
  id: string,
  display: readonly LegendStop[]
): LegendStop[] {
  return id === "precip" ? RAIN_GIBS_STOPS : [...display];
}
