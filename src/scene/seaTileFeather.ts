import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  SRGBColorSpace,
  Texture,
  type MagnificationTextureFilter,
  type MinificationTextureFilter,
  type ColorSpace,
} from "three";

/**
 * Open-sea pixels eased across one slippy-tile edge.
 * Sixteen pixels is wider than one JPEG block. The shift is capped so a
 * tile that is simply a different brightness cannot repaint the join.
 */
export const SEA_FEATHER_PX = 16;

/** Largest change applied to one channel. Keeps the photograph's colour. */
const MAX_SHIFT = 4;

/** Box width along the join. One JPEG block is eight pixels. */
const BLUR_ALONG = 8;

type Rgb = [number, number, number];

/**
 * Esri ocean is a dark teal. Land, cloud, ice, and a shoreline fail this,
 * so the blend never smears a coast into the water.
 */
export function isOpenSeaPixel(
  r: number,
  g: number,
  b: number,
  a = 255
): boolean {
  if (a < 250) return false;
  return b > r + 8 && b + 12 >= g && g > r && r < 140 && g < 175 && b < 210;
}

export interface SeaTileEdge {
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
  /** Index of the column or row that touches the other tile. */
  edge: number;
  /** +1 or -1, walking inland from `edge`. */
  step: number;
  axis: "x" | "y";
}

/**
 * Per-pixel colour delta from every edge of one tile. A corner adds
 * both neighbours' corrections instead of letting the second edge win.
 */
export interface SeaFeatherAccum {
  shift: Float32Array;
}

/**
 * Move each open-sea pixel halfway toward the neighbour's low-frequency
 * colour at the same distance from the join, fading that out over `span`.
 * The edge colour is left alone when the two edges already agree, so a
 * brighter pixel just inland is not painted back onto the join. Reads
 * `home`. Writes `out`, or adds the delta into `accum` when another edge
 * still has to run.
 */
export function featherSeaEdge(
  home: Uint8ClampedArray,
  out: Uint8ClampedArray,
  neighbor: SeaTileEdge,
  homeEdge: number,
  homeStep: number,
  axis: "x" | "y",
  width: number,
  height: number,
  span = SEA_FEATHER_PX,
  accum?: SeaFeatherAccum
): void {
  if (span < 1 || neighbor.width < 1 || neighbor.height < 1) return;
  const along = axis === "x" ? height : width;
  const homeAcross = axis === "x" ? width : height;
  const neighborAcross = axis === "x" ? neighbor.width : neighbor.height;
  const used = Math.min(
    span,
    Math.floor((homeAcross - 1) / 2),
    Math.floor((neighborAcross - 1) / 2)
  );
  if (used < 2) return;

  const homeBlur = blurAlong(
    home,
    width,
    axis,
    homeEdge,
    homeStep,
    along,
    used
  );
  const neighborBlur = blurAlong(
    neighbor.pixels,
    neighbor.width,
    neighbor.axis,
    neighbor.edge,
    neighbor.step,
    along,
    used
  );

  for (let t = 0; t < along; t += 1) {
    for (let k = 0; k < used; k += 1) {
      const slot = k * along + t;
      if (homeBlur.sea[slot] !== 1 || neighborBlur.sea[slot] !== 1) continue;
      const fade = 1 - smooth(k / used);
      if (fade <= 0) continue;
      const at = homeEdge + homeStep * k;
      const current = sample(home, width, axis, at, t);
      const base = slot * 3;
      const delta: Rgb = [
        clampShift(
          (((neighborBlur.rgb[base] ?? 0) - (homeBlur.rgb[base] ?? 0)) / 2) *
            fade
        ),
        clampShift(
          (((neighborBlur.rgb[base + 1] ?? 0) - (homeBlur.rgb[base + 1] ?? 0)) /
            2) *
            fade
        ),
        clampShift(
          (((neighborBlur.rgb[base + 2] ?? 0) - (homeBlur.rgb[base + 2] ?? 0)) /
            2) *
            fade
        ),
      ];
      if (accum) {
        const colorAt = pixelIndex(width, axis, at, t) * 3;
        accum.shift[colorAt] = (accum.shift[colorAt] ?? 0) + delta[0];
        accum.shift[colorAt + 1] = (accum.shift[colorAt + 1] ?? 0) + delta[1];
        accum.shift[colorAt + 2] = (accum.shift[colorAt + 2] ?? 0) + delta[2];
      } else {
        write(out, width, axis, at, t, addShift(current, delta));
      }
    }
  }
}

interface BlurredEdge {
  rgb: Float32Array;
  sea: Uint8Array;
}

/**
 * Sea colour averaged along the join. Inland pixels are not mixed in,
 * so a matched edge stays matched.
 */
function blurAlong(
  pixels: Uint8ClampedArray,
  width: number,
  axis: "x" | "y",
  edge: number,
  step: number,
  along: number,
  used: number
): BlurredEdge {
  const rgb = new Float32Array(used * along * 3);
  const sea = new Uint8Array(used * along);
  const sumR = new Float64Array(along + 1);
  const sumG = new Float64Array(along + 1);
  const sumB = new Float64Array(along + 1);
  const sumN = new Float64Array(along + 1);
  for (let k = 0; k < used; k += 1) {
    const at = edge + step * k;
    for (let t = 0; t < along; t += 1) {
      const o = offset(width, axis, at, t);
      const r = pixels[o] ?? 0;
      const g = pixels[o + 1] ?? 0;
      const b = pixels[o + 2] ?? 0;
      const ok = isOpenSeaPixel(r, g, b, pixels[o + 3] ?? 0);
      sumR[t + 1] = (sumR[t] ?? 0) + (ok ? r : 0);
      sumG[t + 1] = (sumG[t] ?? 0) + (ok ? g : 0);
      sumB[t + 1] = (sumB[t] ?? 0) + (ok ? b : 0);
      sumN[t + 1] = (sumN[t] ?? 0) + (ok ? 1 : 0);
    }
    for (let t = 0; t < along; t += 1) {
      const o = offset(width, axis, at, t);
      if (
        !isOpenSeaPixel(
          pixels[o] ?? 0,
          pixels[o + 1] ?? 0,
          pixels[o + 2] ?? 0,
          pixels[o + 3] ?? 0
        )
      ) {
        continue;
      }
      const start = Math.max(0, t - BLUR_ALONG);
      const end = Math.min(along - 1, t + BLUR_ALONG);
      const count = (sumN[end + 1] ?? 0) - (sumN[start] ?? 0);
      const slot = k * along + t;
      sea[slot] = 1;
      const base = slot * 3;
      if (count < 1) {
        rgb[base] = pixels[o] ?? 0;
        rgb[base + 1] = pixels[o + 1] ?? 0;
        rgb[base + 2] = pixels[o + 2] ?? 0;
      } else {
        rgb[base] = ((sumR[end + 1] ?? 0) - (sumR[start] ?? 0)) / count;
        rgb[base + 1] = ((sumG[end + 1] ?? 0) - (sumG[start] ?? 0)) / count;
        rgb[base + 2] = ((sumB[end + 1] ?? 0) - (sumB[start] ?? 0)) / count;
      }
    }
  }
  return { rgb, sea };
}

/** Add every edge delta onto `out`, which starts as a copy of `home`. */
export function resolveSeaFeather(
  home: Uint8ClampedArray,
  out: Uint8ClampedArray,
  accum: SeaFeatherAccum
): void {
  const pixels = home.length / 4;
  for (let i = 0; i < pixels; i += 1) {
    const colorAt = i * 3;
    const dr = accum.shift[colorAt] ?? 0;
    const dg = accum.shift[colorAt + 1] ?? 0;
    const db = accum.shift[colorAt + 2] ?? 0;
    if (dr === 0 && dg === 0 && db === 0) continue;
    const byte = i * 4;
    out[byte] = clampByte((home[byte] ?? 0) + dr);
    out[byte + 1] = clampByte((home[byte + 1] ?? 0) + dg);
    out[byte + 2] = clampByte((home[byte + 2] ?? 0) + db);
  }
}

function sample(
  pixels: Uint8ClampedArray,
  width: number,
  axis: "x" | "y",
  across: number,
  along: number
): Rgb {
  const o = offset(width, axis, across, along);
  return [pixels[o] ?? 0, pixels[o + 1] ?? 0, pixels[o + 2] ?? 0];
}

function write(
  pixels: Uint8ClampedArray,
  width: number,
  axis: "x" | "y",
  across: number,
  along: number,
  rgb: Rgb
): void {
  const o = offset(width, axis, across, along);
  pixels[o] = rgb[0];
  pixels[o + 1] = rgb[1];
  pixels[o + 2] = rgb[2];
}

function offset(
  width: number,
  axis: "x" | "y",
  across: number,
  along: number
): number {
  return axis === "x"
    ? (along * width + across) * 4
    : (across * width + along) * 4;
}

function addShift(original: Rgb, delta: Rgb): Rgb {
  return [
    clampByte(original[0] + delta[0]),
    clampByte(original[1] + delta[1]),
    clampByte(original[2] + delta[2]),
  ];
}

function pixelIndex(
  width: number,
  axis: "x" | "y",
  across: number,
  along: number
): number {
  return axis === "x" ? along * width + across : across * width + along;
}

function clampByte(value: number): number {
  return Math.min(255, Math.max(0, Math.round(value)));
}

function clampShift(value: number): number {
  return Math.min(MAX_SHIFT, Math.max(-MAX_SHIFT, value));
}

function smooth(u: number): number {
  const t = Math.min(1, Math.max(0, u));
  return t * t * (3 - 2 * t);
}

/**
 * Bitmap row that touches the tile to the north.
 * Esri's JPEG is north-up, and the tile decoder flips it, so north lands
 * on the last row.
 */
export function northBitmapRow(height: number): number {
  return height - 1;
}

interface TilingLevel {
  tileCountX: number;
  tileCountY: number;
}

interface Tiling {
  flipY: boolean;
  getLevel(level: number): TilingLevel | null;
  getTileBounds(
    x: number,
    y: number,
    level: number,
    normalized?: boolean,
    clamp?: boolean
  ): number[];
}

interface RawTile {
  image?: CanvasImageSource & { width: number; height: number };
  colorSpace?: Texture["colorSpace"];
  minFilter?: Texture["minFilter"];
  magFilter?: Texture["magFilter"];
}

interface RawSource {
  tiling: Tiling;
  lock(...args: number[]): Promise<RawTile>;
  release(...args: number[]): void;
  get(...args: number[]): RawTile | Promise<RawTile> | null;
}

interface RegionSource {
  tiledImageSource: RawSource;
  fetchItem(tokens: number[], signal?: AbortSignal): Promise<Texture>;
}

interface FeatherOverlay {
  init(): Promise<unknown>;
  regionImageSource: RegionSource | null;
}

/**
 * Blend the satellite photo's open-sea tile edges. Science overlays are
 * separate instances and stay sharp.
 */
export function installSeaSeamFeather(overlay: object): void {
  const target = overlay as FeatherOverlay;
  const original = target.init.bind(target);
  target.init = () =>
    original().then(() => {
      const region = target.regionImageSource;
      if (!region || feathered.has(region)) return;
      feathered.add(region);
      const fetchItem = region.fetchItem.bind(region);
      region.fetchItem = (tokens, signal) =>
        fetchItem(tokens, signal).then((texture) =>
          softenSeaTile(region, tokens, texture, signal).catch(() => texture)
        );
    });
}

const feathered = new WeakSet<object>();

async function softenSeaTile(
  region: RegionSource,
  tokens: number[],
  texture: Texture,
  signal?: AbortSignal
): Promise<Texture> {
  const level = tokens[4];
  const range = tokens.slice(0, 4);
  if (level === undefined || range.length < 4 || signal?.aborted)
    return texture;
  const source = region.tiledImageSource;
  const tile = singleTile(source.tiling, range, level);
  if (!tile) return texture;
  const image = (texture as RawTile).image;
  if (!image || image.width < SEA_FEATHER_PX * 2) return texture;

  const { tileCountX, tileCountY } = source.tiling.getLevel(level) ?? {
    tileCountX: 0,
    tileCountY: 0,
  };
  if (tileCountX < 1 || tileCountY < 1) return texture;

  const neighbors = [
    ["west", wrapX(tile.x - 1, tileCountX), tile.y],
    ["east", wrapX(tile.x + 1, tileCountX), tile.y],
    ["north", tile.x, tile.y - 1],
    ["south", tile.x, tile.y + 1],
  ] as const;
  const locked: number[][] = [];
  const images = new Map<string, RawTile>();
  try {
    for (const [name, x, y] of neighbors) {
      if (y < 0 || y >= tileCountY) continue;
      const loaded = await source.lock(x, y, level);
      locked.push([x, y, level]);
      if (signal?.aborted) return texture;
      if (loaded?.image) images.set(name, loaded);
    }
    const home = await readPixels(image);
    if (!home) return texture;
    const width = home.width;
    const height = home.height;
    const out = new Uint8ClampedArray(home.pixels);
    const accum: SeaFeatherAccum = {
      shift: new Float32Array(width * height * 3),
    };
    const west = images.get("west");
    const east = images.get("east");
    const north = images.get("north");
    const south = images.get("south");
    if (west) {
      const pixels = await readPixels(west.image);
      if (pixels && pixels.width === width && pixels.height === height) {
        featherSeaEdge(
          home.pixels,
          out,
          {
            pixels: pixels.pixels,
            width,
            height,
            edge: width - 1,
            step: -1,
            axis: "x",
          },
          0,
          1,
          "x",
          width,
          height,
          SEA_FEATHER_PX,
          accum
        );
      }
    }
    if (east) {
      const pixels = await readPixels(east.image);
      if (pixels && pixels.width === width && pixels.height === height) {
        featherSeaEdge(
          home.pixels,
          out,
          {
            pixels: pixels.pixels,
            width,
            height,
            edge: 0,
            step: 1,
            axis: "x",
          },
          width - 1,
          -1,
          "x",
          width,
          height,
          SEA_FEATHER_PX,
          accum
        );
      }
    }
    if (north) {
      const pixels = await readPixels(north.image);
      if (pixels && pixels.width === width && pixels.height === height) {
        featherSeaEdge(
          home.pixels,
          out,
          {
            pixels: pixels.pixels,
            width,
            height,
            edge: 0,
            step: 1,
            axis: "y",
          },
          northBitmapRow(height),
          -1,
          "y",
          width,
          height,
          SEA_FEATHER_PX,
          accum
        );
      }
    }
    if (south) {
      const pixels = await readPixels(south.image);
      if (pixels && pixels.width === width && pixels.height === height) {
        featherSeaEdge(
          home.pixels,
          out,
          {
            pixels: pixels.pixels,
            width,
            height,
            edge: height - 1,
            step: -1,
            axis: "y",
          },
          0,
          1,
          "y",
          width,
          height,
          SEA_FEATHER_PX,
          accum
        );
      }
    }
    resolveSeaFeather(home.pixels, out, accum);
    if (sameBytes(home.pixels, out)) return texture;
    return canvasTexture(out, width, height, texture);
  } finally {
    for (const key of locked) {
      try {
        source.release(...key);
      } catch {
        // The overlay can drop its cache while a neighbour is still
        // locked. Releasing a key that is already gone is not a failure.
      }
    }
  }
}

function sameBytes(a: Uint8ClampedArray, b: Uint8ClampedArray): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
}

function canvasTexture(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  source: Texture
): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return source;
  const image = context.createImageData(width, height);
  image.data.set(pixels);
  context.putImageData(image, 0, 0);
  const texture = new CanvasTexture(canvas);
  // The source bitmap was already flipped for WebGL. A canvas upload still
  // honours flipY, so leaving the default on would turn the photo over.
  texture.flipY = false;
  texture.colorSpace = (source.colorSpace as ColorSpace) || SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter =
    (source.minFilter as MinificationTextureFilter) || LinearMipmapLinearFilter;
  texture.magFilter =
    (source.magFilter as MagnificationTextureFilter) || LinearFilter;
  texture.needsUpdate = true;
  // The fast-path clone shares its bitmap with the tile cache. Dropping it
  // here skips a GPU upload. Closing the bitmap would blank the neighbour tiles.
  return texture;
}

async function readPixels(
  image: (CanvasImageSource & { width: number; height: number }) | undefined
): Promise<{
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
} | null> {
  if (!image || image.width < 2 || image.height < 2) return null;
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0);
  const data = context.getImageData(0, 0, image.width, image.height);
  return { pixels: data.data, width: image.width, height: image.height };
}

function singleTile(
  tiling: Tiling,
  range: number[],
  level: number
): { x: number; y: number } | null {
  const info = tiling.getLevel(level);
  if (!info) return null;
  const [minX, minY, maxX, maxY] = range;
  if (
    minX === undefined ||
    minY === undefined ||
    maxX === undefined ||
    maxY === undefined
  ) {
    return null;
  }
  const x = Math.round(minX * info.tileCountX);
  const midY = (minY + maxY) / 2;
  const y = Math.floor((tiling.flipY ? 1 - midY : midY) * info.tileCountY);
  if (x < 0 || y < 0 || x >= info.tileCountX || y >= info.tileCountY)
    return null;
  const bounds = tiling.getTileBounds(x, y, level, true, false);
  for (let i = 0; i < 4; i += 1) {
    if (Math.abs((bounds[i] ?? 0) - (range[i] ?? 0)) > 1e-6) return null;
  }
  return { x, y };
}

function wrapX(x: number, count: number): number {
  return ((x % count) + count) % count;
}
