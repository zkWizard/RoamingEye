import type { LayerId } from "./timeline";

/**
 * Hash fields for the picture the dock is showing. A close city search
 * puts Satellite photo on the picker while the science layer stays in
 * memory, so the link has to name that photo or a reload opens Greenery.
 */
export function hashPictureFields(input: {
  layer: LayerId;
  photoShowing: boolean;
}): { layer: LayerId; photo?: true } {
  if (input.photoShowing) return { layer: input.layer, photo: true };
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
