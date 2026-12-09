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

/**
 * The haze colours the probe was measured against.
 *
 * The globe and the legend bar use a steeper ramp so a plume is not a pale
 * wash, and so the open top (0.9 and above) is not a darker brown than the
 * bar. The probe still samples NASA's tiles, so it inverts this ramp, the
 * one published in MEASURED_INVERSION, not the colours on screen.
 */
export const AEROSOL_PROBE_STOPS: LegendStop[] = [
  { color: "#f5f2e9", at: 0 },
  { color: "#e8c977", at: 0.35 },
  { color: "#d88a3f", at: 0.7 },
  { color: "#8f3a1f", at: 1 },
];

/** Stops the probe inverts. Rain and haze keep their measured ramps. */
export function inversionStops(
  id: string,
  display: readonly LegendStop[]
): LegendStop[] {
  if (id === "precip") return RAIN_GIBS_STOPS;
  if (id === "aerosol") return AEROSOL_PROBE_STOPS;
  return [...display];
}
