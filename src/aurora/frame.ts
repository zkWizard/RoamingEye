/**
 * Opening camera for the Northern Lights view. The shot sits south of
 * the oval, pulled back and tilted so the green ring is the picture.
 * Desktop leaves the left card clear. A phone leaves the lower card clear.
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

/** South of the oval, shifted so the ring sits right of the card. */
export const AURORA_OPEN_VIEW: AuroraOpenView = {
  lat: 58,
  lon: -6,
  distance: 2.92,
  pitch: 46,
  heading: -8,
};

/** Phone: sit south of Greenland so the ring stays above the card. */
export const AURORA_PHONE_VIEW: AuroraOpenView = {
  lat: 56,
  lon: -30,
  distance: 3.15,
  pitch: 36,
  heading: 0,
};

export function auroraOpenView(phone = false): AuroraOpenView {
  return phone ? AURORA_PHONE_VIEW : AURORA_OPEN_VIEW;
}

export function auroraOpenGaze(
  view: AuroraOpenView = AURORA_OPEN_VIEW
): AuroraGaze {
  return { pitch: view.pitch, heading: view.heading };
}

/** Keep a tilt so the place stays framed, and a phone tilt stays above the card. */
export function auroraSpotGaze(phone = false): AuroraGaze {
  const shot = auroraOpenView(phone);
  return { pitch: phone ? 24 : shot.pitch, heading: shot.heading };
}
