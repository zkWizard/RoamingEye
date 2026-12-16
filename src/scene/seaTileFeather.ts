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
 * Open-sea columns blended across one slippy-tile edge.
 * Eight pixels covers one JPEG block, which is where a tile join rings.
 */
export const SEA_FEATHER_PX = 8;

/**
 * A step smaller than this is already invisible on the water, so the
 * original pixels stay.
 */
const SEA_JUMP = 4;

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
 * Ease one open-sea edge toward the colour just inland of the join.
 * The outermost pixels of both tiles become that shared colour, and the
 * original picture returns `SEA_FEATHER_PX` inland. Reads `home` and writes
 * `out`, so a later edge still sees the unblended tile.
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
  span = SEA_FEATHER_PX
): void {
  if (span < 1 || neighbor.width < 1 || neighbor.height < 1) return;
  const along = axis === "x" ? height : width;
  const homeAcross = axis === "x" ? width : height;
  const neighborAcross = axis === "x" ? neighbor.width : neighbor.height;
  if (homeAcross <= span || neighborAcross <= span) return;
  const homeInland = homeEdge + homeStep * span;
  const neighborInland = neighbor.edge + neighbor.step * span;
  if (
    homeInland < 0 ||
    homeInland >= homeAcross ||
    neighborInland < 0 ||
    neighborInland >= neighborAcross
  ) {
    return;
  }

  for (let t = 0; t < along; t += 1) {
    if (
      !bandIsSea(home, width, height, axis, t, homeEdge, homeStep, span) ||
      !bandIsSea(
        neighbor.pixels,
        neighbor.width,
        neighbor.height,
        neighbor.axis,
        t,
        neighbor.edge,
        neighbor.step,
        span
      )
    ) {
      continue;
    }
    const homeSide = sample(home, width, axis, homeEdge, t);
    const otherSide = sample(
      neighbor.pixels,
      neighbor.width,
      neighbor.axis,
      neighbor.edge,
      t
    );
    const homeFar = sample(home, width, axis, homeInland, t);
    const otherFar = sample(
      neighbor.pixels,
      neighbor.width,
      neighbor.axis,
      neighborInland,
      t
    );
    if (
      channelJump(homeSide, otherSide) < SEA_JUMP &&
      channelJump(homeFar, otherFar) < SEA_JUMP
    ) {
      continue;
    }
    const shared: Rgb = [
      Math.round((homeFar[0] + otherFar[0]) / 2),
      Math.round((homeFar[1] + otherFar[1]) / 2),
      Math.round((homeFar[2] + otherFar[2]) / 2),
    ];
    for (let k = 0; k < span; k += 1) {
      const at = homeEdge + homeStep * k;
      const keep = smooth(k / span);
      const current = sample(home, width, axis, at, t);
      const mixed = mixRgb(shared, current, keep);
      write(out, width, axis, at, t, mixed);
    }
  }
}

function bandIsSea(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  axis: "x" | "y",
  along: number,
  edge: number,
  step: number,
  span: number
): boolean {
  const across = axis === "x" ? width : height;
  const inland = edge + step * span;
  if (inland < 0 || inland >= across) return false;
  if (!seaAt(pixels, width, axis, inland, along)) return false;
  for (let k = 0; k < span; k += 1) {
    const at = edge + step * k;
    if (at < 0 || at >= across) return false;
    if (!seaAt(pixels, width, axis, at, along)) return false;
  }
  return true;
}

function seaAt(
  pixels: Uint8ClampedArray,
  width: number,
  axis: "x" | "y",
  across: number,
  along: number
): boolean {
  const o = offset(width, axis, across, along);
  return isOpenSeaPixel(
    pixels[o] ?? 0,
    pixels[o + 1] ?? 0,
    pixels[o + 2] ?? 0,
    pixels[o + 3] ?? 0
  );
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

function channelJump(a: Rgb, b: Rgb): number {
  return Math.max(
    Math.abs(a[0] - b[0]),
    Math.abs(a[1] - b[1]),
    Math.abs(a[2] - b[2])
  );
}

function mixRgb(shared: Rgb, original: Rgb, keep: number): Rgb {
  const t = keep;
  return [
    Math.round(shared[0] * (1 - t) + original[0] * t),
    Math.round(shared[1] * (1 - t) + original[1] * t),
    Math.round(shared[2] * (1 - t) + original[2] * t),
  ];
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
      if (signal?.aborted) return texture;
      locked.push([x, y, level]);
      if (loaded?.image) images.set(name, loaded);
    }
    const home = await readPixels(image);
    if (!home) return texture;
    const width = home.width;
    const height = home.height;
    const horizontal = new Uint8ClampedArray(home.pixels);
    const west = images.get("west");
    const east = images.get("east");
    const north = images.get("north");
    const south = images.get("south");
    if (west) {
      const pixels = await readPixels(west.image);
      if (pixels && pixels.width === width && pixels.height === height) {
        featherSeaEdge(
          home.pixels,
          horizontal,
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
          height
        );
      }
    }
    if (east) {
      const pixels = await readPixels(east.image);
      if (pixels && pixels.width === width && pixels.height === height) {
        featherSeaEdge(
          home.pixels,
          horizontal,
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
          height
        );
      }
    }
    // Vertical passes read the original tile and then put the side columns
    // back, so a corner keeps the colour that matches the tile beside it.
    let out = horizontal;
    if (north) {
      const pixels = await readPixels(north.image);
      if (pixels && pixels.width === width && pixels.height === height) {
        const band = new Uint8ClampedArray(out);
        featherSeaEdge(
          home.pixels,
          band,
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
          height
        );
        restoreSideColumns(band, horizontal, width, height, SEA_FEATHER_PX);
        out = band;
      }
    }
    if (south) {
      const pixels = await readPixels(south.image);
      if (pixels && pixels.width === width && pixels.height === height) {
        const band = new Uint8ClampedArray(out);
        featherSeaEdge(
          home.pixels,
          band,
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
          height
        );
        restoreSideColumns(band, horizontal, width, height, SEA_FEATHER_PX);
        out = band;
      }
    }
    if (sameBytes(home.pixels, out)) return texture;
    return canvasTexture(out, width, height, texture);
  } finally {
    for (const key of locked) source.release(...key);
  }
}

function restoreSideColumns(
  target: Uint8ClampedArray,
  sides: Uint8ClampedArray,
  width: number,
  height: number,
  margin: number
): void {
  for (let y = 0; y < height; y += 1) {
    const row = y * width * 4;
    target.set(sides.subarray(row, row + margin * 4), row);
    const end = row + width * 4;
    target.set(sides.subarray(end - margin * 4, end), end - margin * 4);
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
