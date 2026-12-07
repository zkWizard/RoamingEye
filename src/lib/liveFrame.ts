import { frameBox, type FrameOcclusion, type PairFrame } from "./placeFrame";

/** Same vertical field as the globe camera in main.ts. */
const FOV_DEG = 45;

/**
 * Aim a live command's place into the part of the window the panels leave
 * open. Loaded only after someone asks for fires, wind, or another live feed.
 */
export function poseForLiveBox(
  box: readonly [number, number, number, number]
): PairFrame {
  const width = Math.max(1, window.innerWidth);
  const height = Math.max(1, window.innerHeight);
  return frameBox(box, {
    fovDeg: FOV_DEG,
    aspect: width / height,
    occlude: measureChrome(width, height),
    padding: 0.04,
  });
}

function measureChrome(width: number, height: number): FrameOcclusion {
  const occlude: FrameOcclusion = { top: 0, right: 0, bottom: 0, left: 0 };
  const take = (selector: string): void => {
    const el = document.querySelector(selector);
    if (!(el instanceof HTMLElement)) return;
    if (el.hidden || getComputedStyle(el).display === "none") return;
    absorb(occlude, el.getBoundingClientRect(), width, height);
  };
  take(".overlay--top");
  take(".overlay--bottom");
  take(".toolbar");
  return occlude;
}

function absorb(
  occlude: FrameOcclusion,
  rect: DOMRect,
  width: number,
  height: number
): void {
  if (rect.width < 8 || rect.height < 8) return;
  const widthFrac = rect.width / width;
  const heightFrac = rect.height / height;
  const touchesLeft = rect.left < width * 0.08;
  const touchesRight = rect.right > width * 0.92;
  if (touchesLeft && !touchesRight && widthFrac < 0.55) {
    occlude.left = Math.max(occlude.left, rect.right / width);
  }
  if (touchesRight && !touchesLeft && widthFrac < 0.55) {
    occlude.right = Math.max(occlude.right, (width - rect.left) / width);
  }
  if (rect.top < height * 0.12 && widthFrac > 0.5 && heightFrac < 0.4) {
    occlude.top = Math.max(occlude.top, rect.bottom / height);
  }
  if (widthFrac > 0.55 && rect.top > height * 0.45) {
    occlude.bottom = Math.max(occlude.bottom, (height - rect.top) / height);
  }
}
