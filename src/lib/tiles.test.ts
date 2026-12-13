import { describe, it, expect } from "vitest";
import { eyeLatLon } from "./cameraPose";
import { geodeticLatitude } from "./geo";
import {
  clampedTileBounds,
  meshSegmentsForSpan,
  tileGridSize,
  tileSpanDegrees,
  degreesPerPixel,
  tileBounds,
  wrapLon,
  tileForLatLon,
  levelForDegPerPixel,
  visibleArcDegrees,
  tilesInView,
  gibsWmtsTileUrl,
  gibsMercatorLevels,
  gibsMercatorTemplate,
  gibsMercatorZoom,
  gibsNativeMetresPerPixel,
  sourceTileLevel,
  centralAngleRad,
  angleToTileRad,
  selectLodTiles,
  ancestorOf,
  ancestorUvRect,
  TILE_TEXTURE_BYTES,
  textureBudgetBytes,
  TileRetryLedger,
  TILE_RETRY_BASE_MS,
  TILE_RETRY_MAX_MS,
  type TileAddress,
} from "./tiles";

describe("tile grid (the real GIBS EPSG:4326 pyramid: regression #141)", () => {
  it("matches GetCapabilities: 0.5625°/px at level 0, halving per level", () => {
    expect(degreesPerPixel(0)).toBe(0.5625);
    expect(degreesPerPixel(5)).toBeCloseTo(0.5625 / 32);
    expect(tileSpanDegrees(0)).toBe(288);
    expect(tileSpanDegrees(3)).toBe(36);
    expect(tileSpanDegrees(6)).toBe(4.5);
  });

  it("matrices are the capabilities' ceil-covers, not a power-of-two quadtree", () => {
    // Verbatim from the live 1km TileMatrixSet (MatrixWidth×MatrixHeight).
    expect(tileGridSize(0)).toEqual({ rows: 1, cols: 2 });
    expect(tileGridSize(1)).toEqual({ rows: 2, cols: 3 });
    expect(tileGridSize(2)).toEqual({ rows: 3, cols: 5 });
    expect(tileGridSize(3)).toEqual({ rows: 5, cols: 10 });
    expect(tileGridSize(4)).toEqual({ rows: 10, cols: 20 });
    expect(tileGridSize(6)).toEqual({ rows: 40, cols: 80 });
  });
});

describe("tileBounds", () => {
  it("grid space is anchored at −180/+90; edge tiles overhang the map", () => {
    expect(tileBounds({ level: 0, row: 0, col: 0 })).toEqual({
      north: 90,
      south: -198, // overhangs the south — padding in the imagery
      west: -180,
      east: 108,
    });
    expect(tileBounds({ level: 0, row: 0, col: 1 })).toEqual({
      north: 90,
      south: -198,
      west: 108,
      east: 396, // overhangs the east
    });
  });

  it("clampedTileBounds trims the overhang to the world", () => {
    expect(clampedTileBounds({ level: 0, row: 0, col: 1 })).toEqual({
      north: 90,
      south: -90,
      west: 108,
      east: 180,
    });
    // Level 2 bottom row: raw south 90 − 3·72 = −126 → clamped to the pole.
    expect(clampedTileBounds({ level: 2, row: 2, col: 0 }).south).toBe(-90);
    // Interior tiles are untouched.
    const interior = { level: 4, row: 5, col: 7 };
    expect(clampedTileBounds(interior)).toEqual(tileBounds(interior));
  });

  it("row 0 is the northernmost row (WMTS convention)", () => {
    expect(tileBounds({ level: 2, row: 0, col: 0 }).north).toBe(90);
  });

  it("pins the empirically verified fixtures from the #141 diagnosis", () => {
    // Fetching 1km/3/2/5 from GIBS returns the Congo Basin: exactly
    // (18°N–18°S, 0°–36°E) — a 36°-span level-3 tile.
    expect(clampedTileBounds({ level: 3, row: 2, col: 5 })).toEqual({
      north: 18,
      south: -18,
      west: 0,
      east: 36,
    });
    // The Canadian Maritimes point that exposed the bug now addresses a tile
    // that actually contains it.
    const tile = tileForLatLon(42.5, -60, 3);
    expect(tile).toEqual({ level: 3, row: 1, col: 3 });
    expect(tileBounds(tile)).toEqual({
      north: 54,
      south: 18,
      west: -72,
      east: -36,
    });
  });
});

describe("tileForLatLon", () => {
  it("round-trips: the found tile's bounds contain the point", () => {
    for (const [lat, lon] of [
      [0, 0],
      [45.5, -122.6], // Portland
      [-33.9, 151.2], // Sydney
      [64.1, -21.9], // Reykjavík
    ] as const) {
      const tile = tileForLatLon(lat, lon, 5);
      const b = tileBounds(tile);
      expect(lat).toBeGreaterThanOrEqual(b.south);
      expect(lat).toBeLessThanOrEqual(b.north);
      expect(lon).toBeGreaterThanOrEqual(b.west);
      expect(lon).toBeLessThanOrEqual(b.east);
    }
  });

  it("clamps the poles and wraps the antimeridian", () => {
    const northPole = tileForLatLon(90, 0, 3);
    expect(northPole.row).toBe(0);
    const southPole = tileForLatLon(-90, 0, 3);
    expect(southPole.row).toBe(tileGridSize(3).rows - 1);
    // lon 190 ≡ -170
    expect(tileForLatLon(0, 190, 3)).toEqual(tileForLatLon(0, -170, 3));
  });

  it("wrapLon wraps into [-180, 180)", () => {
    expect(wrapLon(0)).toBe(0);
    expect(wrapLon(190)).toBe(-170);
    expect(wrapLon(-190)).toBe(170);
    expect(wrapLon(540)).toBe(-180);
  });
});

describe("meshSegmentsForSpan", () => {
  it("scales with span (~2°/segment) within sane bounds", () => {
    expect(meshSegmentsForSpan(72)).toBe(36); // level-2 tile
    expect(meshSegmentsForSpan(36)).toBe(18);
    expect(meshSegmentsForSpan(4.5)).toBe(8); // floor: tiny tiles stay cheap
    expect(meshSegmentsForSpan(288)).toBe(48); // cap
  });
});

describe("levelForDegPerPixel", () => {
  it("picks the coarsest level meeting the target", () => {
    // Level 0 texel = 0.5625°: anything coarser needs level 0.
    expect(levelForDegPerPixel(1, 6)).toBe(0);
    expect(levelForDegPerPixel(degreesPerPixel(3), 6)).toBe(3);
    // Slightly finer than level 3 → level 4.
    expect(levelForDegPerPixel(degreesPerPixel(3) * 0.99, 6)).toBe(4);
  });

  it("clamps to the layer's max level", () => {
    expect(levelForDegPerPixel(1e-9, 6)).toBe(6);
  });
});

describe("visibleArcDegrees", () => {
  it("is horizon-limited from far away (always < 180°)", () => {
    const far = visibleArcDegrees(50, 45);
    expect(far).toBeLessThan(180);
    expect(far).toBeGreaterThan(150);
  });

  it("is FOV-limited near the surface and shrinks with altitude", () => {
    const low = visibleArcDegrees(1.05, 45);
    const high = visibleArcDegrees(1.5, 45);
    expect(low).toBeLessThan(high);
    expect(low).toBeGreaterThan(0);
    expect(low).toBeLessThan(10); // a close camera sees a few degrees
  });
});

describe("tilesInView", () => {
  it("returns the containing tile plus its neighborhood", () => {
    const tiles = tilesInView(45, -120, 20, 30, 5);
    const center = tileForLatLon(45, -120, 5);
    expect(
      tiles.some((t) => t.row === center.row && t.col === center.col)
    ).toBe(true);
    expect(tiles.length).toBeGreaterThan(4);
    // All tiles intersect the requested window (loosely).
    for (const t of tiles) {
      const b = tileBounds(t);
      expect(b.north).toBeGreaterThan(45 - 11 - tileSpanDegrees(5));
      expect(b.south).toBeLessThan(45 + 11 + tileSpanDegrees(5));
    }
  });

  it("wraps across the antimeridian", () => {
    const tiles = tilesInView(0, 179, 10, 20, 4);
    const cols = tiles.map((t) => t.col);
    const { cols: totalCols } = tileGridSize(4);
    expect(cols).toContain(totalCols - 1); // west of the antimeridian
    expect(cols).toContain(0); // east of it
  });

  it("does not fetch an adjacent column when a narrow view fits one tile", () => {
    // Level 6 columns span 4.5°. This 1° view is wholly inside column 0,
    // so loading a second column would fetch imagery outside the view.
    const tiles = tilesInView(1, -178, 1, 1, 6);
    expect(new Set(tiles.map((tile) => tile.col))).toEqual(new Set([0]));
  });

  it("treats a window ending on a tile edge as half-open", () => {
    // [-180, -175.5] exactly covers column 0 at level 6. Column 1 only
    // touches the eastern edge and must not trigger another network request.
    const tiles = tilesInView(1, -177.75, 1, 4.5, 6);
    expect(new Set(tiles.map((tile) => tile.col))).toEqual(new Set([0]));
  });

  it("covers the full ring when the window spans 360°", () => {
    const tiles = tilesInView(85, 0, 5, 360, 2, 1000);
    const rows = new Set(tiles.map((t) => t.row));
    expect(rows.size).toBeGreaterThanOrEqual(1);
    const topRowTiles = tiles.filter((t) => t.row === 0);
    expect(topRowTiles).toHaveLength(tileGridSize(2).cols);
  });

  it("caps the tile count keeping the central tiles", () => {
    const tiles = tilesInView(0, 0, 60, 120, 6, 10);
    expect(tiles).toHaveLength(10);
    const center = tileForLatLon(0, 0, 6);
    expect(
      tiles.some((t) => t.row === center.row && t.col === center.col)
    ).toBe(true);
  });

  it("never repeats a tile", () => {
    const tiles = tilesInView(0, 0, 40, 80, 4);
    const keys = tiles.map((t) => `${t.row}:${t.col}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("centralAngleRad / angleToTileRad", () => {
  it("computes great-circle central angles", () => {
    expect(centralAngleRad(0, 0, 0, 0)).toBe(0);
    expect(centralAngleRad(90, 0, -90, 0)).toBeCloseTo(Math.PI);
    expect(centralAngleRad(0, 0, 0, 90)).toBeCloseTo(Math.PI / 2);
  });

  it("is zero for a point inside the tile", () => {
    const tile = tileForLatLon(45, -120, 5);
    expect(angleToTileRad(45, -120, tile)).toBe(0);
  });

  it("measures across the antimeridian, not the long way round", () => {
    // Tile hugging the antimeridian from the east; point just west of it.
    const tile = tileForLatLon(0, -179, 5);
    const angle = angleToTileRad(0, 179, tile);
    expect(angle).toBeLessThan(3 * (Math.PI / 180)); // a couple of degrees
  });

  it("measures a polar tile by the pole, not the far meridian", () => {
    // Level 4 row 0 column 10 is longitude 0 to 18 and includes the pole.
    const far = { level: 4, row: 0, col: 10 };
    const angle = angleToTileRad(60, 180, far);
    expect(angle).toBeCloseTo(centralAngleRad(60, 180, 90, 180), 6);
    expect(angle).toBeLessThan(31 * (Math.PI / 180));
  });
});

/** Longitudes at 88 N with no selected tile. Empty means the cap is covered. */
function polarHolesAt(view: {
  lat: number;
  lon: number;
  distance: number;
  fovDeg: number;
  aspect: number;
  viewportHeightPx: number;
}): number[] {
  const tiles = selectLodTiles(view, 0, 8, 160);
  const holes: number[] = [];
  for (let lon = -180; lon < 180; lon += 6) {
    const hit = tiles.some((tile) => {
      const bounds = clampedTileBounds(tile);
      if (88 > bounds.north || 88 < bounds.south) return false;
      return lon >= bounds.west && lon <= bounds.east;
    });
    if (!hit) holes.push(lon);
  }
  return holes;
}

/**
 * The drape asks for tiles around the eye, then pitches the look toward
 * the pole. These are the Live Review 14 poses.
 */
function pitchedEye(
  lat: number,
  lon: number,
  alt: number,
  pitch: number,
  aspect: number,
  height: number
) {
  const eye = eyeLatLon({ lat, lon, distance: 1 + alt, pitch, heading: 0 }, 1);
  return {
    lat: geodeticLatitude(eye.lat),
    lon: eye.lon,
    distance: eye.distance,
    fovDeg: 45,
    aspect,
    viewportHeightPx: height,
  };
}

describe("selectLodTiles", () => {
  const view = (distance: number, lat = 36, lon = -112) => ({
    lat,
    lon,
    distance,
    fovDeg: 45,
    aspect: 1.56,
    viewportHeightPx: 900,
  });

  /** True when `a` is an ancestor of `b` in the quadtree. */
  const isAncestor = (a: TileAddress, b: TileAddress): boolean => {
    if (a.level >= b.level) return false;
    const shift = b.level - a.level;
    return b.row >> shift === a.row && b.col >> shift === a.col;
  };

  it("returns nothing from far away (base texture is already as sharp)", () => {
    expect(selectLodTiles(view(4.5), 3, 11)).toEqual([]);
  });

  it("subdivides adaptively: nadir finer than the view edge", () => {
    // Mid-height view: the FOV window is wide enough that the edge tiles sit
    // meaningfully farther from the camera than the nadir tiles.
    const tiles = selectLodTiles(view(1.3), 3, 11);
    expect(tiles.length).toBeGreaterThan(4);
    // Sorted nearest-first: the subpoint tile leads and is the finest.
    const nadirLevel = tiles[0].level;
    const coarsest = Math.min(...tiles.map((t) => t.level));
    expect(angleToTileRad(36, -112, tiles[0])).toBe(0);
    expect(coarsest).toBeLessThan(nadirLevel); // mixed levels = adaptive
    for (const t of tiles) expect(t.level).toBeLessThanOrEqual(nadirLevel);
  });

  it("culls to the FOV cone: a low camera loads far fewer tiles than the horizon cap", () => {
    // At d = 1.08 the horizon cap is ~22° wide but the 45° FOV shows only a
    // few degrees — frustum culling must keep the selection tight.
    const tiles = selectLodTiles(view(1.08), 3, 11);
    expect(tiles.length).toBeGreaterThan(4);
    expect(tiles.length).toBeLessThan(100);
    const maxGamma = Math.max(...tiles.map((t) => angleToTileRad(36, -112, t)));
    expect(maxGamma).toBeLessThan(10 * (Math.PI / 180));
  });

  it("emits a non-overlapping leaf set", () => {
    const tiles = selectLodTiles(view(1.15), 3, 11);
    for (const a of tiles) {
      for (const b of tiles) {
        if (a === b) continue;
        expect(isAncestor(a, b)).toBe(false);
      }
    }
  });

  it("never selects past the horizon, even with FOV headroom", () => {
    const d = 1.3;
    const horizon = Math.acos(1 / d) + tileSpanDegrees(11) * (Math.PI / 180);
    for (const t of selectLodTiles(view(d), 3, 11)) {
      expect(angleToTileRad(36, -112, t)).toBeLessThanOrEqual(horizon);
    }
  });

  it("respects the cap, keeping the tiles nearest the subpoint", () => {
    const tiles = selectLodTiles(view(1.08), 3, 11, 5);
    expect(tiles).toHaveLength(5);
    expect(angleToTileRad(36, -112, tiles[0])).toBe(0);
  });

  it("clamps to the layer's max level", () => {
    const tiles = selectLodTiles(view(1.02), 3, 5);
    expect(tiles.length).toBeGreaterThan(0);
    for (const t of tiles) expect(t.level).toBeLessThanOrEqual(5);
  });

  it("covers the polar cap from a tilted date-line view", () => {
    const phone = pitchedEye(76, 180, 0.9, 34, 390 / 844, 844);
    const desk = pitchedEye(70, 180, 1.25, 36, 1440 / 900, 900);
    const phoneNorth = pitchedEye(84, 12, 0.8, 18, 390 / 844, 844);
    expect(polarHolesAt(phone)).toEqual([]);
    expect(polarHolesAt(desk)).toEqual([]);
    expect(polarHolesAt(phoneNorth)).toEqual([]);
    const deskTiles = selectLodTiles(desk, 0, 8, 160);
    expect(deskTiles.length).toBeLessThanOrEqual(200);
    const polarLevels = new Set(
      deskTiles
        .filter((tile) => clampedTileBounds(tile).north >= 89)
        .map((tile) => tile.level)
    );
    // One level around the cap. A coarser far side draws a hard step.
    expect(polarLevels.size).toBe(1);
  });

  it("stays on level 0 when the source grid is half a degree", () => {
    // The June 2020 dust stop sits near this distance. Without the cap the
    // nadir asks for level 3, and those tiles are flat copies of the cells.
    const tour = {
      lat: 20,
      lon: -22,
      distance: 2.85,
      fovDeg: 45,
      aspect: 1440 / 900,
      viewportHeightPx: 900,
    };
    const overzoomed = selectLodTiles(tour, 2, 5);
    expect(
      Math.max(...overzoomed.map((tile) => tile.level))
    ).toBeGreaterThanOrEqual(3);
    const capped = selectLodTiles(tour, 0, 0);
    expect(capped.length).toBeGreaterThan(0);
    for (const tile of capped) expect(tile.level).toBe(0);
  });
});

describe("sourceTileLevel", () => {
  it("stops where a source cell would otherwise be repeated", () => {
    const png = "png" as const;
    expect(
      sourceTileLevel({ set: "2km", maxLevel: 5, ext: png, cellDegrees: 0.5 })
    ).toBe(0);
    expect(
      sourceTileLevel({ set: "2km", maxLevel: 5, ext: png, cellDegrees: 0.25 })
    ).toBe(1);
    expect(
      sourceTileLevel({ set: "2km", maxLevel: 5, ext: png, cellDegrees: 0.1 })
    ).toBe(2);
    expect(
      sourceTileLevel({ set: "2km", maxLevel: 5, ext: png, cellDegrees: 0.05 })
    ).toBe(3);
    expect(
      sourceTileLevel({ set: "2km", maxLevel: 5, ext: png, cellDegrees: 0.081 })
    ).toBe(3);
  });

  it("keeps a layer that is already one cell per texel", () => {
    expect(sourceTileLevel({ set: "1km", maxLevel: 6, ext: "png" })).toBe(6);
    expect(sourceTileLevel({ set: "500m", maxLevel: 7, ext: "png" })).toBe(7);
    expect(sourceTileLevel({ set: "31.25m", maxLevel: 11, ext: "jpg" })).toBe(
      11
    );
  });
});

describe("ancestorOf", () => {
  it("halves row/col per level up", () => {
    const tile: TileAddress = { level: 5, row: 13, col: 27 };
    expect(ancestorOf(tile, 1)).toEqual({ level: 4, row: 6, col: 13 });
    expect(ancestorOf(tile, 2)).toEqual({ level: 3, row: 3, col: 6 });
    expect(ancestorOf(tile, 5)).toEqual({ level: 0, row: 0, col: 0 });
  });

  it("returns null above the root or for levelsUp < 1", () => {
    expect(ancestorOf({ level: 2, row: 1, col: 1 }, 3)).toBeNull();
    expect(ancestorOf({ level: 2, row: 1, col: 1 }, 0)).toBeNull();
  });

  it("the ancestor's bounds contain the tile's bounds", () => {
    const tile: TileAddress = { level: 6, row: 41, col: 99 };
    for (let up = 1; up <= 6; up++) {
      const anc = ancestorOf(tile, up);
      expect(anc).not.toBeNull();
      if (!anc) continue;
      const tb = tileBounds(tile);
      const ab = tileBounds(anc);
      expect(tb.north).toBeLessThanOrEqual(ab.north);
      expect(tb.south).toBeGreaterThanOrEqual(ab.south);
      expect(tb.west).toBeGreaterThanOrEqual(ab.west);
      expect(tb.east).toBeLessThanOrEqual(ab.east);
    }
  });
});

describe("ancestorUvRect", () => {
  it("one level up: quadrants, with v flipped (row 0 = north = top of image)", () => {
    // North-west child of its parent → left half, top half (v ∈ [0.5, 1]).
    expect(ancestorUvRect({ level: 3, row: 2, col: 4 }, 1)).toEqual({
      u0: 0,
      u1: 0.5,
      v0: 0.5,
      v1: 1,
    });
    // South-east child → right half, bottom half.
    expect(ancestorUvRect({ level: 3, row: 3, col: 5 }, 1)).toEqual({
      u0: 0.5,
      u1: 1,
      v0: 0,
      v1: 0.5,
    });
  });

  it("matches the geographic fraction of the ancestor's bounds", () => {
    const tile: TileAddress = { level: 6, row: 41, col: 99 };
    for (let up = 1; up <= 4; up++) {
      const anc = ancestorOf(tile, up);
      if (!anc) continue;
      const rect = ancestorUvRect(tile, up);
      const tb = tileBounds(tile);
      const ab = tileBounds(anc);
      const spanLon = ab.east - ab.west;
      const spanLat = ab.north - ab.south;
      expect(rect.u0).toBeCloseTo((tb.west - ab.west) / spanLon);
      expect(rect.u1).toBeCloseTo((tb.east - ab.west) / spanLon);
      expect(rect.v0).toBeCloseTo((tb.south - ab.south) / spanLat);
      expect(rect.v1).toBeCloseTo((tb.north - ab.south) / spanLat);
    }
  });
});

describe("texture cache budgeting", () => {
  it("one tile is ~1.3 MiB (512² RGBA + mips)", () => {
    expect(TILE_TEXTURE_BYTES).toBeGreaterThan(1024 * 1024);
    expect(TILE_TEXTURE_BYTES).toBeLessThan(1.5 * 1024 * 1024);
  });

  it("scales with device memory, clamped to [48, 192] MiB", () => {
    const mib = 1024 * 1024;
    expect(textureBudgetBytes(4)).toBe(96 * mib);
    expect(textureBudgetBytes(8)).toBe(192 * mib);
    expect(textureBudgetBytes(64)).toBe(192 * mib); // clamp high
    expect(textureBudgetBytes(1)).toBe(48 * mib); // clamp low
    expect(textureBudgetBytes(undefined)).toBe(96 * mib); // Safari/Firefox
  });
});

describe("gibsWmtsTileUrl", () => {
  const wmts = { set: "1km", maxLevel: 6, ext: "png" as const };

  it("builds the timed REST URL", () => {
    expect(
      gibsWmtsTileUrl("MODIS_Terra_L3_NDVI_Monthly", "2024-06-01", wmts, {
        level: 4,
        row: 3,
        col: 17,
      })
    ).toBe(
      "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/MODIS_Terra_L3_NDVI_Monthly/default/2024-06-01/1km/4/3/17.png"
    );
  });

  it("omits the time segment for static layers", () => {
    expect(
      gibsWmtsTileUrl(
        "ASTER_GDEM_Color_Shaded_Relief",
        null,
        { set: "31.25m", maxLevel: 11, ext: "jpg" },
        { level: 2, row: 1, col: 2 }
      )
    ).toBe(
      "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/ASTER_GDEM_Color_Shaded_Relief/default/31.25m/2/1/2.jpg"
    );
  });
});

describe("gibsMercatorTemplate", () => {
  it("matches the 1 km NDVI matrix to GoogleMapsCompatible_Level7", () => {
    const wmts = { set: "1km", maxLevel: 6, ext: "png" as const };
    expect(gibsMercatorZoom(wmts)).toBe(7);
    expect(gibsMercatorLevels(wmts)).toBe(8);
    expect(gibsNativeMetresPerPixel(wmts)).toBeGreaterThan(900);
    expect(gibsNativeMetresPerPixel(wmts)).toBeLessThan(1100);
    expect(
      gibsMercatorTemplate("MODIS_Terra_L3_NDVI_Monthly", "2024-06-01", wmts)
    ).toBe(
      "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_L3_NDVI_Monthly/default/2024-06-01/GoogleMapsCompatible_Level7/{z}/{y}/{x}.png"
    );
  });

  it("matches the 2 km land-temperature matrix to Level6", () => {
    expect(gibsMercatorZoom({ set: "2km", maxLevel: 5, ext: "png" })).toBe(6);
  });

  it("keeps the published mercator matrix and stops fetching repeated cells", () => {
    const wmts = {
      set: "2km",
      maxLevel: 5,
      ext: "png" as const,
      cellDegrees: 0.5,
    };
    expect(gibsMercatorZoom(wmts)).toBe(6);
    expect(gibsMercatorLevels(wmts)).toBe(2);
    expect(gibsNativeMetresPerPixel(wmts)).toBeCloseTo(
      0.5625 * 111319.490793,
      0
    );
    expect(
      gibsMercatorTemplate(
        "MERRA2_Total_Aerosol_Optical_Thickness_550nm_Extinction_Monthly",
        "2020-06-01",
        wmts
      )
    ).toBe(
      "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MERRA2_Total_Aerosol_Optical_Thickness_550nm_Extinction_Monthly/default/2020-06-01/GoogleMapsCompatible_Level6/{z}/{y}/{x}.png"
    );
  });

  it("omits the time segment for a static layer and still requests PNG", () => {
    expect(
      gibsMercatorTemplate("ASTER_GDEM_Color_Shaded_Relief", null, {
        set: "31.25m",
        maxLevel: 11,
        ext: "jpg",
      })
    ).toBe(
      "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/ASTER_GDEM_Color_Shaded_Relief/default/GoogleMapsCompatible_Level12/{z}/{y}/{x}.png"
    );
  });
});

describe("TileRetryLedger", () => {
  it("holds failed tile requests until their monotonic cooldown expires", () => {
    const retries = new TileRetryLedger();
    const delay = retries.recordFailure("tile", 1_000);

    expect(delay).toBe(TILE_RETRY_BASE_MS);
    expect(retries.canAttempt("tile", 1_000 + delay - 1)).toBe(false);
    expect(retries.canAttempt("tile", 1_000 + delay)).toBe(true);
  });

  it("backs off repeated failures, caps the delay, and resets on success", () => {
    const retries = new TileRetryLedger();
    let now = 0;
    let delay = 0;

    for (let attempt = 0; attempt < 10; attempt++) {
      delay = retries.recordFailure("tile", now);
      now += delay;
    }
    expect(delay).toBe(TILE_RETRY_MAX_MS);

    retries.recordSuccess("tile");
    expect(retries.canAttempt("tile", now)).toBe(true);
    expect(retries.recordFailure("tile", now)).toBe(TILE_RETRY_BASE_MS);
  });

  it("isolates retry state by complete imagery cache key", () => {
    const retries = new TileRetryLedger();
    retries.recordFailure("layer:2024-01-01:4:2:3", 100);

    expect(retries.canAttempt("layer:2024-01-01:4:2:3", 101)).toBe(false);
    expect(retries.canAttempt("layer:2024-02-01:4:2:3", 101)).toBe(true);
  });
});
