/**
 * When coastlines and borders are drawn, and how strongly.
 *
 * A science layer is a flat wash of colour. The lines have to be on for that
 * view or a reader cannot tell which country they are over. The plain
 * true-colour photo already has shores, so the lines stay off there unless
 * the reader turns them on. Zoom fades the weight: country lines from orbit,
 * states and provinces once a country fills the view.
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

/**
 * States and provinces. The Canada smoke shots sit near distance 2.5
 * (altitude 1.5 above a unit globe), so the fade is open there and shut
 * on the wider opening shot near 3.15.
 */
export function stateLineOpacity(distance: number): number {
  const start = 2.95;
  const full = 2.4;
  if (distance >= start) return 0;
  if (distance <= full) return 0.62;
  return ((start - distance) / (start - full)) * 0.62;
}

/**
 * Camera distance where the coarser state lines hand off to the closer set.
 * At `far` and beyond only the coarse mesh is drawn. At `near` and closer
 * only the detail mesh is drawn. Between them the two fade through each other.
 */
export const STATE_DETAIL_FADE = { far: 1.66, near: 1.5 } as const;

/**
 * How strongly each state mesh draws. The weights add up to
 * {@link stateLineOpacity}, and they are never both at that full strength
 * at the same distance.
 */
export function stateMeshOpacity(distance: number): {
  coarse: number;
  detail: number;
} {
  const strength = stateLineOpacity(distance);
  const { far, near } = STATE_DETAIL_FADE;
  let detailShare = 0;
  if (distance <= near) detailShare = 1;
  else if (distance < far) detailShare = (far - distance) / (far - near);
  return {
    coarse: strength * (1 - detailShare),
    detail: strength * detailShare,
  };
}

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
