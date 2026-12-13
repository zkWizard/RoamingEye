/**
 * Country-border stroke and the words under it.
 * The legend and the overlay share these so the key and the line match.
 */

/** Warm off-white core. Reads on dark ocean without blowing out on snow. */
export const BORDER_CORE = "#f4f1ea";

/** Dark casing so the line still shows on bright land and a satellite photo. */
export const BORDER_HALO = "#10141c";

/**
 * Country coasts. A little wider than a hair, still quieter than the
 * gold plate edges (2.6px).
 */
export const BORDER_WIDTH_PX = 2.4;

/**
 * Dark-edge strength. The shared halo defaults to 0.5, which fades out
 * on bright land. Borders sit higher so the casing stays visible.
 */
export const BORDER_CASING = 0.78;

/**
 * State and province lines. Thinner than a country coast, with a lighter
 * edge, so they read as inner borders once you are close enough.
 */
export const STATE_BORDER_WIDTH_PX = 1.7;
export const STATE_BORDER_DETAIL_WIDTH_PX = 1.45;
export const STATE_BORDER_CASING = 0.64;

/**
 * County lines. The finest political stroke, and the lightest edge.
 */
export const COUNTY_BORDER_WIDTH_PX = 1.0;
export const COUNTY_BORDER_CASING = 0.46;

/** One plain sentence. No catalogue name. */
export const BORDER_LINE_WORDS = "Country borders and coasts";
