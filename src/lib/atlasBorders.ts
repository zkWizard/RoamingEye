/**
 * When coastlines and borders are drawn, and how strongly.
 *
 * A science layer is a flat wash of colour. The lines have to be on for that
 * view or a reader cannot tell which country they are over. The plain
 * true-colour photo already has shores, so the lines stay off there unless
 * the reader turns them on. Zoom fades the weight: country lines from orbit,
 * states and provinces once a state is large enough to read. A narrow
 * screen waits longer, because the same stroke fills more of it.
 *
 * Pure. The overlay and the small hook in main.ts both call this.
 */

export type AtlasChoice = "auto" | "on" | "off";

/** Explicit on or off wins. Auto follows the picture: data on, photo off. */
export function atlasBordersWanted(
  choice: AtlasChoice,
  photo: boolean
): boolean {
  if (choice === "on") return true;
  if (choice === "off") return false;
  return !photo;
}

/**
 * True when the frame is the satellite photo rather than a data colour.
 *
 * Today's Earth is that photo. A close zoom fades the data off the terrain
 * and the same photo shows through. The two thresholds keep a camera on the
 * boundary from toggling the lines every frame.
 */
/**
 * True when the data colour has faded and the satellite photo is the picture.
 *
 * Today's Earth is a separate flag. This one is only the close zoom, so a
 * whole-Earth Greenery view (cover 1) stays a data layer. The two gates keep
 * a camera on the boundary from toggling every frame.
 */
export function photoCoversView(dataCover: number, wasPhoto: boolean): boolean {
  if (!Number.isFinite(dataCover)) return wasPhoto;
  const gate = wasPhoto ? 0.5 : 0.2;
  return dataCover < gate;
}

export function atlasPhotoView(input: {
  todayEarth: boolean;
  /** 1 while the data colour covers the view, 0 when the photo does. */
  dataCover: number;
  wasPhoto: boolean;
}): boolean {
  if (input.todayEarth) return true;
  return photoCoversView(input.dataCover, input.wasPhoto);
}

/** Country coasts and borders. Full once a continent is in frame. */
export function countryLineOpacity(distance: number): number {
  if (distance <= 3.3) return 1;
  if (distance >= 5.4) return 0.42;
  const t = (5.4 - distance) / (5.4 - 3.3);
  return 0.42 + 0.58 * t;
}

/** Laptop frame the border previews use. */
export const BORDER_DESKTOP_WIDTH = 1440;
/** Phone frame the border previews use. */
export const BORDER_PHONE_WIDTH = 390;

/** At this width and wider, sub-national lines use the laptop fade. */
const BORDER_WIDE_PX = 1100;
/** At this width and narrower, they use the phone fade. */
const BORDER_NARROW_PX = 540;

/**
 * 0 on a laptop, 1 on a narrow phone. Widths in between blend, so a
 * tablet is not stuck on either rule. A missing width stays on the laptop
 * fade rather than hiding lines.
 */
export function borderViewportNarrowness(viewportWidthPx: number): number {
  if (!Number.isFinite(viewportWidthPx) || viewportWidthPx >= BORDER_WIDE_PX) {
    return 0;
  }
  if (viewportWidthPx <= BORDER_NARROW_PX) return 1;
  return (
    (BORDER_WIDE_PX - viewportWidthPx) / (BORDER_WIDE_PX - BORDER_NARROW_PX)
  );
}

function blend(wide: number, narrow: number, viewportWidthPx: number): number {
  return wide + (narrow - wide) * borderViewportNarrowness(viewportWidthPx);
}

/**
 * Ease in. The first hint of a line is much fainter than a straight ramp,
 * so a mesh does not pop on all at once.
 */
function easedFade(
  distance: number,
  start: number,
  full: number,
  peak: number
): number {
  if (!(distance < start)) return 0;
  if (distance <= full) return peak;
  const t = (start - distance) / (start - full);
  return t * t * peak;
}

/**
 * States and provinces.
 *
 * The Mediterranean shot sits at altitude 1.1 (camera distance 2.1) and
 * still holds Europe and North Africa. State lines there are a mesh, on
 * a laptop and worse on a phone, so they stay off. They fade in once a
 * state is a shape you can follow, and a phone waits longer because the
 * stroke is a larger share of a narrow screen.
 */
export const STATE_LINE_PEAK = 0.9;

export function stateFadeWindow(viewportWidthPx = BORDER_DESKTOP_WIDTH): {
  start: number;
  full: number;
} {
  return {
    // Laptop: a hint near altitude 0.56, solid by altitude 0.32.
    // Phone: still quiet at that hint, solid by altitude 0.18.
    start: blend(1.56, 1.36, viewportWidthPx),
    full: blend(1.32, 1.18, viewportWidthPx),
  };
}

export function stateLineOpacity(
  distance: number,
  viewportWidthPx = BORDER_DESKTOP_WIDTH
): number {
  const { start, full } = stateFadeWindow(viewportWidthPx);
  return easedFade(distance, start, full, STATE_LINE_PEAK);
}

/**
 * Camera distance where the coarser state lines hand off to the closer set.
 * The dense set waits until the coarse lines are already easy to see, and
 * a phone waits longer still. At `far` and beyond only the coarse mesh is
 * drawn. At `near` and closer only the detail mesh is drawn.
 */
export function stateDetailWindow(viewportWidthPx = BORDER_DESKTOP_WIDTH): {
  far: number;
  near: number;
} {
  return {
    far: blend(1.4, 1.24, viewportWidthPx),
    near: blend(1.26, 1.14, viewportWidthPx),
  };
}

/** Laptop handoff. The closer fetch starts from this. */
export const STATE_DETAIL_FADE = { far: 1.4, near: 1.26 } as const;

/**
 * Fetch state lines just before a laptop would show them. The regional
 * shot (distance about 2.1) stays outside this, so it does not download
 * the mesh it will not draw.
 */
export const STATE_ARM_DISTANCE = 1.7;

/** Fetch the closer state set just before the laptop crossfade. */
export const DETAIL_ARM_DISTANCE = STATE_DETAIL_FADE.far + 0.14;

/**
 * How strongly each state mesh draws. The weights add up to
 * {@link stateLineOpacity}, and they are never both at that full strength
 * at the same distance.
 */
export function stateMeshOpacity(
  distance: number,
  viewportWidthPx = BORDER_DESKTOP_WIDTH
): {
  coarse: number;
  detail: number;
} {
  const strength = stateLineOpacity(distance, viewportWidthPx);
  const { far, near } = stateDetailWindow(viewportWidthPx);
  let detailShare = 0;
  if (distance <= near) detailShare = 1;
  else if (distance < far) detailShare = (far - distance) / (far - near);
  return {
    coarse: strength * (1 - detailShare),
    detail: strength * detailShare,
  };
}

/**
 * US county lines. They stay off while a state is still the subject, and
 * a phone holds them until the view is inside one state.
 */
export const COUNTY_LINE_PEAK = 0.55;

export function countyFadeWindow(viewportWidthPx = BORDER_DESKTOP_WIDTH): {
  start: number;
  full: number;
} {
  return {
    start: blend(1.14, 1.08, viewportWidthPx),
    full: blend(1.06, 1.02, viewportWidthPx),
  };
}

export function countyLineOpacity(
  distance: number,
  viewportWidthPx = BORDER_DESKTOP_WIDTH
): number {
  const { start, full } = countyFadeWindow(viewportWidthPx);
  return easedFade(distance, start, full, COUNTY_LINE_PEAK);
}

/** Start the county fetch just before a laptop could show a line. */
export const COUNTY_ARM_DISTANCE = 1.22;

/** Large country names. Gone up close, where the lines are enough. */
export function countryLabelOpacity(distance: number): number {
  if (distance >= 4.8 || distance <= 1.85) return 0;
  if (distance >= 2.3 && distance <= 3.8) return 1;
  if (distance > 3.8) return (4.8 - distance) / 1;
  return (distance - 1.85) / (2.3 - 1.85);
}

/**
 * A name fainter than this is a smudge on the coast. The sprite stays off
 * until the fade is strong enough to read, so a resting view is either
 * clear or has no name.
 */
export const READABLE_LABEL_OPACITY = 0.6;

/**
 * Ocean names, only while a hemisphere is in view.
 *
 * A search for a country stops near distance 2.8, and the tour frames top
 * out at 3.15. Both sit below this fade, so a resting country view has no
 * ocean name. The fade up to the boot view (distance 3.2) is short.
 */
export function oceanLabelOpacity(distance: number): number {
  const nearOff = 3.15;
  const nearFull = 3.2;
  const farFull = 4.6;
  const farOff = 5.2;
  if (distance <= nearOff || distance >= farOff) return 0;
  if (distance >= nearFull && distance <= farFull) return 0.9;
  if (distance < nearFull) {
    return ((distance - nearOff) / (nearFull - nearOff)) * 0.9;
  }
  return ((farOff - distance) / (farOff - farFull)) * 0.9;
}
