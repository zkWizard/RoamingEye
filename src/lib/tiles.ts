import type { Bounds } from "./imagery";

/**
 * WMTS tile math for RFC-001 (tiled imagery streaming).
 *
 * NASA GIBS serves EPSG:4326 (geographic) tiles in named tile-matrix sets
 * ("2km", "1km", "500m", … "31.25m"), all sharing one pyramid defined by
 * their GetCapabilities: **0.5625°/pixel at level 0**, halving per level, in
 * 512-px tiles — so a tile spans 288°/2^level. Matrices are the minimal
 * ceil-cover of the ±180°/±90° extent (level 0: 2×1, level 1: 3×2, level 2:
 * 5×3, level 3: 10×5, then doubling), which means **edge tiles overhang the
 * map**: the rightmost column and bottom row extend past +180°/−90° and are
 * padded in the imagery. Row 0 is the northernmost row (WMTS convention),
 * column 0 starts at −180°; the grid origin is the −180/+90 corner.
 *
 * This was originally (and wrongly) coded as a clean power-of-two quadtree
 * of 180°-rooted tiles — every draped tile carried imagery from the wrong
 * place (#141). The convention here is verified level-by-level against the
 * live capabilities by contract/gibs-catalog.contract.test.ts.
 *
 * Everything here is pure and render-free (see tiles.test.ts); the mesh /
 * texture plumbing lives in overlays/TiledImageryOverlay.ts.
 */

export const TILE_SIZE = 512;

export interface TileAddress {
  level: number;
  row: number;
  col: number;
}

/** Per-layer WMTS serving parameters (GIBS names its matrix sets by g.s.d.). */
export interface WmtsConfig {
  /** GIBS tile-matrix-set name, e.g. "1km". */
  set: string;
  /** Finest TileMatrix (zoom level) the layer is published at. */
  maxLevel: number;
  /** Tile image extension GIBS serves for this layer. */
  ext: "png" | "jpg";
  /**
   * Source grid spacing in degrees. GIBS fills every finer matrix level by
   * repeating each cell, so those tiles are flat blocks. Omit when the
   * published max level is already about one cell per texel.
   */
  cellDegrees?: number;
}

/**
 * Ground resolution at level 0 of every GIBS EPSG:4326 matrix set, from the
 * live GetCapabilities: ScaleDenominator 223 632 905.6 × 0.28 mm/px ÷
 * 111 319.49 m/° = 0.5625 °/px. Do not "simplify" to a 180°-rooted quadtree —
 * that was the #141 bug, and the contract test pins this pyramid to GIBS.
 */
export const LEVEL0_DEG_PER_PIXEL = 0.5625;

/** Ground resolution of a tile texel at a level, in degrees per pixel. */
export function degreesPerPixel(level: number): number {
  return LEVEL0_DEG_PER_PIXEL / 2 ** level;
}

/**
 * Finest level that still shows the source grid.
 *
 * A cell may cover up to 1.25 texels. Any finer level is GIBS painting the
 * same colour across a block, which is what draws the hard edges on coarse
 * science layers (MERRA-2 haze, IMERG rain). Layers without `cellDegrees`
 * keep their published max level.
 */
export function sourceTileLevel(wmts: WmtsConfig): number {
  const cell = wmts.cellDegrees;
  const top = Math.max(0, Math.floor(wmts.maxLevel));
  if (cell == null || !(cell > 0)) return top;
  const finest = cell / 1.25;
  let level = 0;
  for (let next = 0; next <= top; next++) {
    if (degreesPerPixel(next) + 1e-9 < finest) break;
    level = next;
  }
  return level;
}

/** Degrees spanned by one tile edge at a level (288° at level 0). */
export function tileSpanDegrees(level: number): number {
  return TILE_SIZE * degreesPerPixel(level);
}

/**
 * Rows/columns in the tile grid at a level: the minimal ceil-cover of the
 * ±180°/±90° extent (2×1, 3×2, 5×3, 10×5, 20×10, …). Edge tiles overhang.
 */
export function tileGridSize(level: number): { rows: number; cols: number } {
  const span = tileSpanDegrees(level);
  return { rows: Math.ceil(180 / span), cols: Math.ceil(360 / span) };
}

/**
 * Geographic bounds of a tile in grid space — the last column/row overhang
 * past +180°/−90° (that part of the imagery is padding). Use
 * {@link clampedTileBounds} for the on-globe footprint.
 */
export function tileBounds({ level, row, col }: TileAddress): Bounds {
  const span = tileSpanDegrees(level);
  const north = 90 - row * span;
  const west = -180 + col * span;
  return { north, south: north - span, west, east: west + span };
}

/** A tile's bounds intersected with the world — what actually drapes. */
export function clampedTileBounds(tile: TileAddress): Bounds {
  const b = tileBounds(tile);
  return {
    north: b.north,
    south: Math.max(-90, b.south),
    west: b.west,
    east: Math.min(180, b.east),
  };
}

/**
 * Mesh resolution for a curved patch of the given angular span: ~2° of arc
 * per segment keeps the chord sag below the drape offset (no z-fighting with
 * the globe), bounded so tiny tiles stay cheap and huge ones stay sane.
 */
export function meshSegmentsForSpan(spanDeg: number): number {
  return Math.min(48, Math.max(8, Math.ceil(spanDeg / 2)));
}

/** Wrap any longitude into [-180, 180). */
export function wrapLon(lon: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return wrapped;
}

/** The tile containing a lat/lon at a level (lat clamped, lon wrapped). */
export function tileForLatLon(
  lat: number,
  lon: number,
  level: number
): TileAddress {
  const { rows, cols } = tileGridSize(level);
  const span = tileSpanDegrees(level);
  const clampedLat = Math.min(90, Math.max(-90, lat));
  const row = Math.min(
    rows - 1,
    Math.max(0, Math.floor((90 - clampedLat) / span))
  );
  const col = Math.min(
    cols - 1,
    Math.max(0, Math.floor((wrapLon(lon) + 180) / span))
  );
  return { level, row, col };
}

/**
 * The coarsest level whose texels are at least as fine as the target
 * resolution, clamped to the layer's finest published level.
 */
export function levelForDegPerPixel(
  targetDegPerPixel: number,
  maxLevel: number
): number {
  for (let level = 0; level <= maxLevel; level++) {
    if (degreesPerPixel(level) <= targetDegPerPixel) return level;
  }
  return maxLevel;
}

/**
 * How many degrees of great-circle arc are visible vertically from a camera
 * at `distance` (in globe radii, > 1) with the given vertical field of view.
 *
 * Two limits apply: the field-of-view window (near the surface you only see
 * what fits in the frustum) and the horizon (from far away you can never see
 * more than the visible cap). For a ray at angle β from the view axis, the
 * central angle γ to its surface intersection satisfies sin(β)·d = sin(β + γ)
 * (law of sines), so γ = asin(d·sin β) − β while d·sin β ≤ 1; beyond that the
 * ray misses and the horizon cap γ = acos(1/d) rules.
 */
export function visibleArcDegrees(distance: number, fovDeg: number): number {
  const d = Math.max(1.0001, distance);
  const horizonHalf = Math.acos(1 / d);
  const beta = (fovDeg / 2) * (Math.PI / 180);
  const s = d * Math.sin(beta);
  const fovHalf = s < 1 ? Math.asin(s) - beta : Number.POSITIVE_INFINITY;
  return 2 * Math.min(horizonHalf, fovHalf) * (180 / Math.PI);
}

/**
 * All tiles at a level intersecting a lat/lon window centred on a point,
 * handling the antimeridian by wrapping columns. The window is clamped to the
 * poles. `cap` bounds the result for safety (worst case near a pole at a fine
 * level); when the cap would be exceeded the central tiles win.
 */
export function tilesInView(
  centerLat: number,
  centerLon: number,
  latSpanDeg: number,
  lonSpanDeg: number,
  level: number,
  cap = 192
): TileAddress[] {
  const { rows, cols } = tileGridSize(level);
  const span = tileSpanDegrees(level);

  const north = Math.min(90, centerLat + latSpanDeg / 2);
  const south = Math.max(-90, centerLat - latSpanDeg / 2);
  const rowStart = Math.min(
    rows - 1,
    Math.max(0, Math.floor((90 - north) / span))
  );
  const rowEnd = Math.min(
    rows - 1,
    Math.max(0, Math.ceil((90 - south) / span) - 1)
  );

  // Column range, wrapped. A window ≥ 360° means every column.
  const boundedLonSpan = Math.max(0, Math.min(360, lonSpanDeg));
  const fullRing = boundedLonSpan >= 360;
  const west = centerLon - boundedLonSpan / 2;
  const east = centerLon + boundedLonSpan / 2;
  const colStart = Math.floor((west + 180) / span);
  const colCount = fullRing
    ? cols
    : boundedLonSpan === 0
      ? 1
      : Math.min(cols, Math.max(1, Math.ceil((east + 180) / span) - colStart));

  // Emit in rings outward from the centre tile so a cap keeps the middle.
  const center = tileForLatLon(centerLat, centerLon, level);
  const out: TileAddress[] = [];
  const seen = new Set<string>();
  const candidates: { tile: TileAddress; dist: number }[] = [];
  for (let row = rowStart; row <= rowEnd; row++) {
    for (let i = 0; i < colCount; i++) {
      const col = (((colStart + i) % cols) + cols) % cols;
      const key = `${row}:${col}`;
      if (seen.has(key)) continue;
      seen.add(key);
      // Ring distance with column wraparound.
      const dCol = Math.min(
        Math.abs(col - center.col),
        cols - Math.abs(col - center.col)
      );
      const dist = Math.max(Math.abs(row - center.row), dCol);
      candidates.push({ tile: { level, row, col }, dist });
    }
  }
  candidates.sort((a, b) => a.dist - b.dist);
  for (const c of candidates) {
    if (out.length >= cap) break;
    out.push(c.tile);
  }
  return out;
}

// --- Quadtree LOD selection (RFC-001 milestone 3–4) ---------------------------

/** Everything the LOD selector needs to know about the view. */
export interface LodView {
  /** Camera sub-satellite point, degrees. */
  lat: number;
  lon: number;
  /** Camera distance from the globe centre, in globe radii (> 1). */
  distance: number;
  /** Vertical field of view, degrees. */
  fovDeg: number;
  /** Viewport width / height. */
  aspect: number;
  /** Viewport height in device-independent pixels. */
  viewportHeightPx: number;
}

/** Rotation headroom beyond the exact FOV cone (pre-fetches the near-margin). */
const FOV_CONE_MARGIN = 1.6;

const DEG2RAD = Math.PI / 180;

/** Great-circle central angle between two points, radians (haversine). */
export function centralAngleRad(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const a =
    Math.sin(((lat2 - lat1) * DEG2RAD) / 2) ** 2 +
    Math.cos(lat1 * DEG2RAD) *
      Math.cos(lat2 * DEG2RAD) *
      Math.sin(((lon2 - lon1) * DEG2RAD) / 2) ** 2;
  return 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Central angle to the nearest corner of the tile's lat/lon rectangle.
 * 0 when the point is inside the tile. Longitude wraps, so a tile just
 * east of 180 degrees is near a point just west of it.
 *
 * This is the right distance for level of detail. It is not the right
 * distance for a tile that contains a pole: the pole is one point, and the
 * far side of the cap is only as far away as that point.
 */
function rectangleAngleToTileRad(
  lat: number,
  lon: number,
  tile: TileAddress
): number {
  // Clamped: an edge tile's overhang is padding, not surface to measure to.
  const b = clampedTileBounds(tile);
  const nearLat = Math.min(b.north, Math.max(b.south, lat));
  let best = Infinity;
  for (const candidate of [lon, lon - 360, lon + 360]) {
    const nearLon = Math.min(b.east, Math.max(b.west, candidate));
    best = Math.min(best, centralAngleRad(lat, lon, nearLat, nearLon));
  }
  return best;
}

/** True when the on-globe footprint includes the north or south pole. */
function tileReachesPole(tile: TileAddress): boolean {
  const b = clampedTileBounds(tile);
  return b.north >= 90 - 1e-6 || b.south <= -90 + 1e-6;
}

/** Distance to a pole the tile contains. Infinity when it contains neither. */
function poleAngleToTileRad(
  lat: number,
  lon: number,
  tile: TileAddress
): number {
  const b = clampedTileBounds(tile);
  let best = Infinity;
  if (b.north >= 90 - 1e-6) {
    best = Math.min(best, centralAngleRad(lat, lon, 90, lon));
  }
  if (b.south <= -90 + 1e-6) {
    best = Math.min(best, centralAngleRad(lat, lon, -90, lon));
  }
  return best;
}

/**
 * Central angle from a point to the nearest point of a tile. Same as
 * {@link rectangleAngleToTileRad}, except a tile that reaches a pole is
 * measured to that pole. Otherwise a view along the date line treats the
 * far side of the cap as a distant meridian and leaves a wedge of the
 * base colour.
 */
export function angleToTileRad(
  lat: number,
  lon: number,
  tile: TileAddress
): number {
  const alongEdge = rectangleAngleToTileRad(lat, lon, tile);
  return Math.min(alongEdge, poleAngleToTileRad(lat, lon, tile));
}

/**
 * Select the leaf tiles to draw for a view, by screen-space error:
 * descend the quadtree from the root tiles, culling tiles wholly outside the
 * visible cone, and subdividing any tile whose texels would appear larger
 * than a device pixel *at that tile's distance from the camera*. Tiles near
 * the nadir end up fine; tiles toward the edge stay coarse — adaptive LOD
 * instead of one level everywhere.
 *
 * Visibility is the tighter of two cones around the sub-satellite point
 * (the camera is centre-locked, so the view axis is the nadir):
 *  - the horizon cap — nothing past the limb exists on screen;
 *  - the FOV window — the diagonal frustum footprint on the sphere, widened
 *    by a rotation-headroom margin so edge tiles are ready before they scroll
 *    into view.
 *
 * Only leaves at `minLevel` or finer are returned (coarser tiles are no
 * sharper than the base globe texture, so there is nothing to draw). The
 * result is a non-overlapping set; `cap` keeps the closest tiles if the
 * selection would exceed it.
 */
export function selectLodTiles(
  view: LodView,
  minLevel: number,
  maxLevel: number,
  cap = 160
): TileAddress[] {
  const d = Math.max(1.0001, view.distance);
  const horizonRad = Math.acos(1 / d);
  // Diagonal half-FOV: the widest ray the viewport can show.
  const betaDiag = Math.atan(
    Math.tan((view.fovDeg / 2) * DEG2RAD) *
      Math.sqrt(1 + Math.max(0.5, view.aspect) ** 2)
  );
  // Surface central angle where that ray lands (law of sines), if it hits.
  const s = d * Math.sin(betaDiag);
  const fovConeRad =
    s < 1 ? (Math.asin(s) - betaDiag) * FOV_CONE_MARGIN : Infinity;
  // Small extra margin so a tile pops in before its first pixel would.
  const visibleRad =
    Math.min(horizonRad, fovConeRad) + tileSpanDegrees(maxLevel) * DEG2RAD;
  const pixelAngleRad =
    (view.fovDeg * DEG2RAD) / Math.max(1, view.viewportHeightPx);

  const needsFiner = (tile: TileAddress, gammaRad: number): boolean => {
    if (tile.level >= maxLevel) return false;
    // Straight-line distance from the camera to the tile's nearest surface
    // point at central angle γ (law of cosines), then the apparent angular
    // size of one texel at that distance.
    const dist = Math.sqrt(
      Math.max(0.0001, d * d + 1 - 2 * d * Math.cos(gammaRad))
    );
    const texelArcRad = degreesPerPixel(tile.level) * DEG2RAD;
    return texelArcRad / dist > pixelAngleRad;
  };

  const emitted: { tile: TileAddress; gamma: number }[] = [];
  const visit = (tile: TileAddress): void => {
    const gamma = angleToTileRad(view.lat, view.lon, tile);
    if (gamma > visibleRad) return; // beyond the limb or the frustum, so cull it
    // Tiles that reach a pole all use the pole distance, so the cap is one
    // level all the way around. The nearer corner would make the date-line
    // side finer and leave a hard step through the snow.
    const pole = poleAngleToTileRad(view.lat, view.lon, tile);
    const detail = Number.isFinite(pole) ? pole : gamma;
    if (needsFiner(tile, detail)) {
      // Spans halve and grids share the −180/+90 origin, so children are the
      // 2×2 block at (2r, 2c) — but the ceil-cover child grid can be smaller
      // than 2× the parent's (3 cols → 5, not 6): children outside it would
      // be entirely off-world, so they're skipped.
      const { level, row, col } = tile;
      const child = tileGridSize(level + 1);
      for (const r of [row * 2, row * 2 + 1]) {
        for (const c of [col * 2, col * 2 + 1]) {
          if (r < child.rows && c < child.cols) {
            visit({ level: level + 1, row: r, col: c });
          }
        }
      }
      return;
    }
    // A leaf. Coarser than minLevel means the base texture already matches
    // this sharpness — draw nothing here.
    if (tile.level >= minLevel) emitted.push({ tile, gamma });
  };
  const roots = tileGridSize(0);
  for (let row = 0; row < roots.rows; row++) {
    for (let col = 0; col < roots.cols; col++) {
      visit({ level: 0, row, col });
    }
  }

  emitted.sort((a, b) => a.gamma - b.gamma);
  const kept = emitted.slice(0, cap);
  // The cap keeps whatever sits nearest the eye. A polar tile on the far
  // side of a tilted view is farther than the foreground, so the cap drops
  // it and the base colour shows through the cap. Put those tiles back.
  if (kept.length < emitted.length) {
    const seen = new Set(
      kept.map(
        (entry) => `${entry.tile.level}:${entry.tile.row}:${entry.tile.col}`
      )
    );
    for (const entry of emitted) {
      const id = `${entry.tile.level}:${entry.tile.row}:${entry.tile.col}`;
      if (seen.has(id) || !tileReachesPole(entry.tile)) continue;
      kept.push(entry);
      seen.add(id);
    }
  }
  return kept.map((entry) => entry.tile);
}

// --- Parent-tile fallback & cache budgeting (RFC-001 milestone 5) -------------

/**
 * The ancestor of a tile `levelsUp` levels coarser, or null when no such
 * ancestor exists (at or above the root). `levelsUp` must be ≥ 1 — a tile is
 * not its own ancestor.
 */
export function ancestorOf(
  tile: TileAddress,
  levelsUp: number
): TileAddress | null {
  if (levelsUp < 1 || levelsUp > tile.level) return null;
  const n = 2 ** levelsUp;
  return {
    level: tile.level - levelsUp,
    row: Math.floor(tile.row / n),
    col: Math.floor(tile.col / n),
  };
}

/** A sub-rectangle of a texture, in UV space (v = 0 at the image bottom). */
export interface UvRect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

/**
 * Where a tile's footprint sits inside its ancestor's texture, as a UV
 * rectangle. Rows count from the north (WMTS) while v counts from the south
 * (GL convention with the default flipY texture upload), hence the flip.
 */
export function ancestorUvRect(tile: TileAddress, levelsUp: number): UvRect {
  const n = 2 ** levelsUp;
  const colOffset = tile.col % n;
  const rowOffset = tile.row % n;
  return {
    u0: colOffset / n,
    u1: (colOffset + 1) / n,
    v0: 1 - (rowOffset + 1) / n,
    v1: 1 - rowOffset / n,
  };
}

/**
 * GPU bytes held by one cached tile texture: 512² RGBA texels plus the ~1/3
 * overhead of its mipmap chain.
 */
export const TILE_TEXTURE_BYTES = Math.round(
  TILE_SIZE * TILE_SIZE * 4 * (4 / 3)
);

/**
 * The tile-texture cache budget for a device, in bytes: ~24 MiB per GiB of
 * reported device memory, clamped to [48, 192] MiB. Callers pass
 * `navigator.deviceMemory` (absent on Safari/Firefox — the 4 GiB default
 * lands on a 96 MiB budget, about 70 tiles).
 */
export function textureBudgetBytes(deviceMemoryGb: number | undefined): number {
  const gb = deviceMemoryGb ?? 4;
  const mib = Math.min(192, Math.max(48, gb * 24));
  return mib * 1024 * 1024;
}

/** Initial and maximum cooldowns for retrying an unavailable imagery tile. */
export const TILE_RETRY_BASE_MS = 15_000;
export const TILE_RETRY_MAX_MS = 5 * 60_000;

interface TileRetryState {
  attempts: number;
  retryAtMs: number;
}

/**
 * Tracks per-URL imagery failures so a missing tile or provider outage cannot
 * turn the idle prefetch pump into an unbounded request loop.
 *
 * Callers supply monotonic times (performance.now()) so wall-clock changes do
 * not alter retry behavior. Successful loads remove their history.
 */
export class TileRetryLedger {
  private readonly failures = new Map<string, TileRetryState>();

  canAttempt(key: string, nowMs: number): boolean {
    return nowMs >= (this.failures.get(key)?.retryAtMs ?? 0);
  }

  recordFailure(key: string, nowMs: number): number {
    const attempts = (this.failures.get(key)?.attempts ?? 0) + 1;
    const delayMs = Math.min(
      TILE_RETRY_MAX_MS,
      TILE_RETRY_BASE_MS * 2 ** (attempts - 1)
    );
    this.failures.set(key, { attempts, retryAtMs: nowMs + delayMs });
    return delayMs;
  }

  recordSuccess(key: string): void {
    this.failures.delete(key);
  }
}

/**
 * Build a GIBS WMTS REST tile URL. Timed layers address a month by its first
 * day; static (time-less) layers omit the time path segment entirely.
 */
export function gibsWmtsTileUrl(
  gibsLayerId: string,
  time: string | null,
  wmts: WmtsConfig,
  tile: TileAddress
): string {
  const segments = [
    gibsLayerId,
    "default",
    ...(time ? [time] : []),
    wmts.set,
    String(tile.level),
    String(tile.row),
    String(tile.col),
  ];
  return `https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/${segments.join("/")}.${wmts.ext}`;
}

/** Equatorial metres per pixel of a Web Mercator zoom-0, 256px tile. */
const MERCATOR_Z0_M_PER_PX = 156543.03392804097;
/** Mean metres per degree used only to match GIBS ground resolution to a zoom. */
const M_PER_DEG = 111319.490793;

/**
 * Deepest Web Mercator zoom whose equator resolution is nearest this GIBS
 * matrix. GIBS names that slippy pyramid `GoogleMapsCompatible_Level{N}`;
 * an overlay's `levels` count is N + 1 ({@link gibsMercatorLevels}) so it
 * never requests a zoom the matrix does not publish.
 */
export function gibsMercatorZoom(wmts: WmtsConfig): number {
  const metresPerPixel = degreesPerPixel(wmts.maxLevel) * M_PER_DEG;
  const zoom = Math.round(Math.log2(MERCATOR_Z0_M_PER_PX / metresPerPixel));
  return Math.max(0, Math.min(19, zoom));
}

/**
 * `levels` argument for a slippy overlay. The count stops at the source
 * grid ({@link sourceTileLevel}), while the matrix name in the URL stays
 * the published set so lower zooms still resolve.
 */
export function gibsMercatorLevels(wmts: WmtsConfig): number {
  const published = gibsMercatorZoom(wmts);
  const metresPerPixel = degreesPerPixel(sourceTileLevel(wmts)) * M_PER_DEG;
  const zoom = Math.round(Math.log2(MERCATOR_Z0_M_PER_PX / metresPerPixel));
  return Math.max(0, Math.min(published, zoom)) + 1;
}

/**
 * Ground size of one texel at the level the globe actually drapes, in
 * metres. That is the source grid for a coarse layer, and the published
 * max level otherwise.
 */
export function gibsNativeMetresPerPixel(wmts: WmtsConfig): number {
  return degreesPerPixel(sourceTileLevel(wmts)) * M_PER_DEG;
}

/**
 * Slippy-map template for a GIBS layer in Web Mercator. Always PNG: the
 * palette carries a transparency chunk, so no-data stays see-through when the
 * tile is draped on the satellite base. The geographic WMTS `ext` is a
 * different matrix and is not reused here.
 */
export function gibsMercatorTemplate(
  gibsLayerId: string,
  time: string | null,
  wmts: WmtsConfig
): string {
  const zoom = gibsMercatorZoom(wmts);
  const timeSeg = time ? `${time}/` : "";
  return `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${gibsLayerId}/default/${timeSeg}GoogleMapsCompatible_Level${zoom}/{z}/{y}/{x}.png`;
}
