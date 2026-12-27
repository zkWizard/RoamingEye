/**
 * Chrome Cinema mode tucks away so the globe can fill the window.
 * The caption pill and the small control pill stay up.
 */

export const CINEMA_CHROME_SELECTORS = [
  ".overlay--top",
  ".search",
  ".surprise-me",
  ".happening-now",
  ".happening-now-drawer",
  ".happening-now-detail",
  ".actions",
  ".measure-ui",
  ".guess-where-button",
  ".guess-where",
  "#explore",
  ".toolbar",
  ".controls",
  ".overlay--bottom",
  ".attribution",
  ".intro",
  ".stories",
  ".tilt-dock",
  ".legend-stack",
  ".place-insights",
  ".near-here",
  ".probe",
  ".answer-card",
  ".searched-place",
  ".entity-card",
  ".place-compare",
  ".compare-places",
  ".look-picker",
  ".study-chip",
  ".weather-readout",
  ".data-delay-stack",
  ".today-earth-label",
  ".time-hint",
  "#compare-divider",
  ".wonder-card",
  "#my-places",
  ".postcard",
  ".share-sheet",
  ".then-now-picker",
  ".then-now-banner",
  ".tours-open",
  ".guided-tours",
  ".tour-bar",
  ".where-to-go",
  ".where-to-go-pins",
  ".wonders-toggle",
  ".wonders-pins",
  ".wonders-panel",
  ".wonders-visit",
  ".world-clocks",
  ".extremes",
  ".extremes-pill",
  ".northern-lights-open",
  ".aurora-panel",
  ".discover-open",
  ".discover-panel",
  ".hover-tooltip",
  ".close-place",
  ".globe-reticle",
] as const;

/** True while Cinema mode is on and the usual panels should stay hidden. */
export function cinemaChromeHidden(active: boolean): boolean {
  return active;
}

/** Dataset flag the stylesheet reads. */
export function cinemaChromeFlag(active: boolean): "1" | undefined {
  return cinemaChromeHidden(active) ? "1" : undefined;
}
