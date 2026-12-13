/**
 * Turn one vector tile into footprints.
 *
 * Overture's buildings archive is the source. It has a `building` layer and
 * a `building_part` layer, with height and floor counts. OpenFreeMap is the
 * same OpenMapTiles `building` layer the app used before, and it still
 * supplies the road lines. A parent that has parts in the tile is left
 * flat, so the parts are the blocks and the outline is not a second roof.
 */

import {
  buildingHiddenIn3d,
  limitSlenderHeight,
  presentDeckSpan,
  standingTop,
  unmeasuredClassStands,
} from "./buildingHeight";
import {
  fillBuildingBudget,
  footprintAcrossM,
  footprintAreaM2,
  footprintFromProps,
  parentCovered,
  shellsAndHoles,
  tileCell,
  withoutCoveringDuplicates,
  type LatLon,
  type Shell,
} from "./footprintSelect";
import { mvtToLatLon } from "./tileCoords";
import { roadGlow, type RoadGlow } from "./streetLights";

export interface PreparedFootprint {
  ring: LatLon[];
  holes: LatLon[][];
  top: number;
  minH: number;
  seed: number;
  colour: unknown;
  roofShape: string | null;
  roofHeight: number | null;
  roof?: { r: number; g: number; b: number } | null;
}

export interface RoadLine {
  points: LatLon[];
  glow: RoadGlow;
}

export interface ParsedTile {
  parts: PreparedFootprint[];
  roads: RoadLine[];
}

/** Kept per tile. Past this, the taller block in each patch of the tile wins. */
export const MAX_BUILDINGS = 2400;
/**
 * Unmeasured blocks added on top of the measured ones. The cap stays well
 * under the mesh budget so a residential tile does not fill every slot.
 */
export const IMPLIED_LIMIT = 800;
const GRID = 8;
/** Sheds and fragments below this are not worth a block. */
const MIN_AREA_M2 = 16;
const MAX_ROAD_POINTS = 4000;

type FeatureLike = {
  type: number;
  properties: unknown;
  loadGeometry: () => { x: number; y: number }[][];
};

type LayerLike = {
  length: number;
  extent: number;
  feature: (index: number) => FeatureLike;
};

type TileLike = {
  layers: Record<string, LayerLike | undefined>;
};

export async function readBuildingsTile(
  buffer: ArrayBuffer,
  tileX: number,
  tileY: number,
  zoom: number,
  source: "overture" | "openfreemap",
  breathe: () => Promise<void> = () => Promise.resolve()
): Promise<ParsedTile> {
  const [{ VectorTile }, { default: Pbf }] = await Promise.all([
    import("@mapbox/vector-tile"),
    import("pbf"),
  ]);
  const tile = new VectorTile(new Pbf(new Uint8Array(buffer))) as TileLike;
  const roads =
    source === "openfreemap" ? readRoads(tile, tileX, tileY, zoom) : [];
  const parts = await readParts(tile, tileX, tileY, zoom, source, breathe);
  return { parts, roads };
}

async function readParts(
  tile: TileLike,
  tileX: number,
  tileY: number,
  zoom: number,
  source: "overture" | "openfreemap",
  breathe: () => Promise<void>
): Promise<PreparedFootprint[]> {
  const names =
    source === "overture" ? ["building", "building_part"] : ["building"];
  const collected: {
    feature: FeatureLike;
    props: Record<string, unknown>;
    part: boolean;
  }[] = [];
  let seen = 0;
  for (const name of names) {
    const layer = tile.layers[name];
    if (!layer) continue;
    for (let i = 0; i < layer.length; i++) {
      seen += 1;
      if (seen % 500 === 0) await breathe();
      const feature = layer.feature(i);
      if (feature.type !== 3) continue;
      const props = feature.properties as Record<string, unknown>;
      if (source === "openfreemap" && buildingHiddenIn3d(props)) continue;
      collected.push({ feature, props, part: name === "building_part" });
    }
  }
  const partParents = new Set<string>();
  if (source === "overture") {
    for (const item of collected) {
      if (!item.part) continue;
      const parent = footprintFromProps(item.props).parentId;
      if (parent) partParents.add(parent);
    }
  }
  const known: BudgetFootprint[] = [];
  const implied: BudgetFootprint[] = [];
  seen = 0;
  for (const item of collected) {
    seen += 1;
    if (seen % 500 === 0) await breathe();
    const info = footprintFromProps(item.props);
    if (info.skip) continue;
    if (
      source === "overture" &&
      !item.part &&
      parentCovered(info.hasParts, info.id, partParents)
    ) {
      continue;
    }
    if (!info.known && !unmeasuredClassStands(item.props.class)) continue;
    const layerName = item.part ? "building_part" : "building";
    const layer = tile.layers[layerName];
    const extent = layer?.extent || 4096;
    const geometry = item.feature.loadGeometry();
    const rings = geometry.map((ring) =>
      ring.map((point) =>
        mvtToLatLon(point.x, point.y, tileX, tileY, zoom, extent)
      )
    );
    for (const shell of shellsAndHoles(rings)) {
      const area = footprintAreaM2(shell);
      if (area < MIN_AREA_M2) continue;
      let seed = 0;
      for (const point of shell.outer) seed += point.lat * 1000 + point.lon;
      const minH = info.known ? Math.max(0, info.minH) : 0;
      const across = footprintAcrossM(shell);
      let top = standingTop(info.height, info.known, area, seed, minH);
      const span = top - minH;
      const capped = limitSlenderHeight(span, across);
      const deck = presentDeckSpan(capped, minH);
      top = Math.round((minH + deck) * 10) / 10;
      if (!(top - minH > 0.5)) continue;
      const prepared: BudgetFootprint = {
        shell,
        known: info.known,
        ring: shell.outer,
        holes: shell.holes,
        top,
        minH,
        seed,
        colour: info.colour,
        roofShape: info.roofShape,
        roofHeight: info.roofHeight,
      };
      if (info.known) known.push(prepared);
      else implied.push(prepared);
    }
  }
  const open = withoutCoveringDuplicates([...known, ...implied]);
  const keptKnown = open.filter((part) => part.known);
  const keptImplied = open.filter((part) => !part.known);
  const cellOf = (part: BudgetFootprint) => {
    const anchor = part.ring[0];
    if (!anchor) return 0;
    return tileCell(anchor.lat, anchor.lon, tileX, tileY, zoom, GRID);
  };
  return fillBuildingBudget(
    keptKnown,
    keptImplied,
    MAX_BUILDINGS,
    IMPLIED_LIMIT,
    cellOf,
    (part) => part.top,
    GRID * GRID
  );
}

interface BudgetFootprint extends PreparedFootprint {
  shell: Shell;
  known: boolean;
}

function readRoads(
  tile: TileLike,
  tileX: number,
  tileY: number,
  zoom: number
): RoadLine[] {
  const layer = tile.layers.transportation;
  if (!layer) return [];
  const extent = layer.extent || 4096;
  const collected: RoadLine[] = [];
  for (let i = 0; i < layer.length; i++) {
    const feature = layer.feature(i);
    if (feature.type !== 2) continue;
    const props = feature.properties as Record<string, unknown>;
    const glow = roadGlow(props.class, props.brunnel);
    if (!glow) continue;
    for (const line of feature.loadGeometry()) {
      if (!line || line.length < 2) continue;
      const points = line.map((point) =>
        mvtToLatLon(point.x, point.y, tileX, tileY, zoom, extent)
      );
      collected.push({ points, glow });
    }
  }
  collected.sort((a, b) => b.glow.gain - a.glow.gain);
  const roads: RoadLine[] = [];
  let budget = 0;
  for (const road of collected) {
    if (budget + road.points.length > MAX_ROAD_POINTS) continue;
    roads.push(road);
    budget += road.points.length;
  }
  return roads;
}
