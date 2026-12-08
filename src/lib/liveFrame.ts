import { frameBox, type PairFrame } from "./placeFrame";
import { measureFrameOcclusion } from "./shotFrame";

/** Same vertical field as the globe camera in main.ts. */
const FOV_DEG = 45;

/**
 * Aim a live command's place into the part of the window the panels leave
 * open. Loaded only after someone asks for fires, wind, or another live feed.
 *
 * The measured panel is the box of the control. Fire dots and the panel
 * shadow sit a little past that box, so a place with a panel on that edge
 * gets a small extra inset.
 */
export function poseForLiveBox(
  box: readonly [number, number, number, number]
): PairFrame {
  const width = Math.max(1, window.innerWidth);
  const height = Math.max(1, window.innerHeight);
  const occlude = measureFrameOcclusion(width, height);
  if (occlude.right > 0.05) occlude.right = Math.min(0.7, occlude.right + 0.05);
  if (occlude.bottom > 0.05) {
    occlude.bottom = Math.min(0.7, occlude.bottom + 0.04);
  }
  return frameBox(box, {
    fovDeg: FOV_DEG,
    aspect: width / height,
    occlude,
    padding: 0.06,
  });
}
