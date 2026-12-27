import type { LayerId } from "./timeline";

/**
 * Hash fields for the picture the dock is showing. A close city search
 * puts Satellite photo on the picker while the science layer stays in
 * memory. The link names that photo and drops the colour layer, so a
 * copied city view does not say Greenery beside photo=1. Reload still
 * opens the satellite photo from photo=1 alone.
 */
export function hashPictureFields(input: {
  layer: LayerId;
  photoShowing: boolean;
}): { layer?: LayerId; photo?: true } {
  if (input.photoShowing) return { photo: true };
  return { layer: input.layer };
}

/** True when the globe is showing a satellite photo instead of a colour layer. */
export function photoShowingOnDock(input: {
  photoBase: boolean;
  closePhoto: boolean;
  satelliteDock: boolean;
  linkedPhoto: boolean;
}): boolean {
  return (
    input.photoBase ||
    input.closePhoto ||
    input.satelliteDock ||
    input.linkedPhoto
  );
}
