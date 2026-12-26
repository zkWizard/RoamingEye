/**
 * Copy the live globe before the browser clears the WebGL drawing buffer.
 * A blank copy is retried once, then the caller can fail cleanly.
 */

/** How many sampled pixels must be lit before a capture counts as a picture. */
const LIT_MIN = 8;

/**
 * True when a sampled pixel is brighter than the empty space around Earth.
 * The postcard crop uses the same floor.
 */
export function pixelIsLit(r: number, g: number, b: number): boolean {
  return r + g + b > 36;
}

/** Count lit samples in a packed RGBA buffer. */
export function litSampleCount(pixels: ArrayLike<number>, step = 16): number {
  let lit = 0;
  const stride = Math.max(1, Math.floor(step));
  for (let i = 0; i + 2 < pixels.length; i += 4 * stride) {
    if (pixelIsLit(pixels[i] ?? 0, pixels[i + 1] ?? 0, pixels[i + 2] ?? 0)) {
      lit += 1;
    }
  }
  return lit;
}

/** True when the copy has almost no globe in it. */
export function captureLooksBlank(pixels: ArrayLike<number>): boolean {
  return litSampleCount(pixels, 1) < LIT_MIN;
}

/**
 * Draw the source into a 2D canvas and keep those pixels. Reading a WebGL
 * canvas later can return an empty buffer.
 */
export function snapshotCanvas(
  source: HTMLCanvasElement
): HTMLCanvasElement | null {
  if (source.width < 1 || source.height < 1) return null;
  const copy = document.createElement("canvas");
  copy.width = source.width;
  copy.height = source.height;
  const ctx = copy.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  try {
    ctx.drawImage(source, 0, 0);
    return copy;
  } catch {
    return null;
  }
}

/** True when a 2D snapshot has no globe to put on the postcard. */
export function snapshotLooksBlank(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return true;
  try {
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const step = Math.max(
      1,
      Math.floor(Math.min(canvas.width, canvas.height) / 180)
    );
    return litSampleCount(pixels, step) < LIT_MIN;
  } catch {
    return true;
  }
}

/**
 * Capture the globe, and try once more if the first copy is blank.
 * `read` must draw a fresh frame before it returns the canvas.
 */
export function captureGlobeSnapshot(
  read: () => HTMLCanvasElement | null
): HTMLCanvasElement | null {
  const first = read();
  if (!first) return null;
  const copy = snapshotCanvas(first);
  if (copy && !snapshotLooksBlank(copy)) return copy;
  const second = read();
  if (!second) return null;
  const retry = snapshotCanvas(second);
  if (retry && !snapshotLooksBlank(retry)) return retry;
  // A missing 2D copy can still use the live canvas if the frame just drew.
  if (!copy && !retry) return second;
  return null;
}
