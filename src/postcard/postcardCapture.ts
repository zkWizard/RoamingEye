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
 * WebGL reads start at the bottom row. Canvas 2D starts at the top, so the
 * postcard copy has to turn the rows over.
 */
export function flipRgbaRows(
  pixels: ArrayLike<number>,
  width: number,
  height: number
): Uint8ClampedArray {
  const w = Math.max(0, Math.floor(width));
  const h = Math.max(0, Math.floor(height));
  const out = new Uint8ClampedArray(w * h * 4);
  if (w < 1 || h < 1) return out;
  const stride = w * 4;
  for (let y = 0; y < h; y += 1) {
    const src = (h - 1 - y) * stride;
    const dst = y * stride;
    for (let i = 0; i < stride; i += 1) {
      out[dst + i] = pixels[src + i] ?? 0;
    }
  }
  return out;
}

function blankCanvas(width: number, height: number): HTMLCanvasElement | null {
  const copy = document.createElement("canvas");
  copy.width = width;
  copy.height = height;
  return copy;
}

function copyByDrawImage(source: HTMLCanvasElement): HTMLCanvasElement | null {
  const copy = blankCanvas(source.width, source.height);
  if (!copy) return null;
  const ctx = copy.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  try {
    ctx.drawImage(source, 0, 0);
    return copy;
  } catch {
    return null;
  }
}

/**
 * Read the WebGL colour buffer directly. drawImage can still see an empty
 * canvas after the browser presents, and this path keeps the last drawn frame.
 */
export function copyByReadPixels(
  source: HTMLCanvasElement
): HTMLCanvasElement | null {
  const gl =
    source.getContext("webgl2") ??
    source.getContext("webgl") ??
    source.getContext("experimental-webgl");
  if (!gl || !("readPixels" in gl)) return null;
  const width = source.width;
  const height = source.height;
  if (width < 1 || height < 1) return null;
  const pixels = new Uint8Array(width * height * 4);
  try {
    gl.finish();
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  } catch {
    return null;
  }
  const copy = blankCanvas(width, height);
  if (!copy) return null;
  const ctx = copy.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  try {
    const image = ctx.createImageData(width, height);
    image.data.set(flipRgbaRows(pixels, width, height));
    ctx.putImageData(image, 0, 0);
    return copy;
  } catch {
    return null;
  }
}

/**
 * Draw the source into a 2D canvas and keep those pixels. Reading a WebGL
 * canvas later can return an empty buffer.
 */
export function snapshotCanvas(
  source: HTMLCanvasElement
): HTMLCanvasElement | null {
  if (source.width < 1 || source.height < 1) return null;
  const drawn = copyByDrawImage(source);
  if (drawn && !snapshotLooksBlank(drawn)) return drawn;
  const read = copyByReadPixels(source);
  if (read && !snapshotLooksBlank(read)) return read;
  return drawn ?? read;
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

/** Wait for the next painted frame, then capture again. */
export async function captureGlobeSnapshotAfterFrame(
  read: () => HTMLCanvasElement | null
): Promise<HTMLCanvasElement | null> {
  const first = captureGlobeSnapshot(read);
  if (first) return first;
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
  return captureGlobeSnapshot(read);
}
