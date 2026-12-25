/**
 * Opening camera for the Northern Lights view. The shot sits south of
 * the oval, pulled back and tilted so the green ring is the picture.
 */

export interface AuroraGaze {
  pitch: number;
  heading: number;
}

export interface AuroraOpenView {
  lat: number;
  lon: number;
  distance: number;
  pitch: number;
  heading: number;
}

/** South of Scandinavia, looking north across the oval. */
export const AURORA_OPEN_VIEW: AuroraOpenView = {
  lat: 60,
  lon: 18,
  distance: 2.88,
  pitch: 44,
  heading: 0,
};

export function auroraOpenGaze(
  view: AuroraOpenView = AURORA_OPEN_VIEW
): AuroraGaze {
  return { pitch: view.pitch, heading: view.heading };
}
