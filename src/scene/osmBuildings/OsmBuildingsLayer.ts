import { Group, Mesh, type ShaderMaterial } from "three";
import {
  parseBuildingHeight,
  parseBuildingMinHeight,
  placeLabelName,
} from "./buildingHeight";
import {
  baseRawMetres,
  extrudeMetres,
  rawGroundMetres,
} from "./buildingPlacement";
import { buildTileGeometry, placeOnEllipsoid } from "./buildingExtrude";
import { createBuildingMaterial } from "./buildingMaterial";
import { buildingSunDirection } from "./buildingSun";
import { facadeKind, facadeSeedUnit, facadeWallRgb } from "./buildingFacade";
import { parseOsmColour } from "./buildingTint";
import {
  mvtToLatLon,
  tileCenterLatLon,
  tileIndex,
  tileKey,
} from "./tileCoords";
import { PlaceLabelLayer, type PlaceLabel } from "./placeLabels";
import { cityNightFactor, streetLightAmount } from "./cityNight";
import {
  createNightGround,
  nightGroundRadius,
  placeNightGround,
} from "./cityGround";
import {
  buildStreetGeometry,
  createStreetMaterial,
  roadGlow,
  type RoadGlow,
  type StreetLine,
} from "./streetLights";

const BUILDING_ZOOM = 14;
const MAX_TILES = 9;
/** One merged mesh per tile, so the cap can cover a whole Manhattan block. */
const MAX_BUILDINGS = 1800;
/** Road vertices kept per tile. Brighter classes win if a tile is over this. */
const MAX_ROAD_POINTS = 4000;

type Prepared = {
  ring: { lat: number; lon: number }[];
  top: number;
  minH: number;
  seed: number;
  colour: unknown;
};

type RoadLine = {
  points: { lat: number; lon: number }[];
  glow: RoadGlow;
};

type ParsedTile = {
  parts: Prepared[];
  places: PlaceLabel[];
  roads: RoadLine[];
};

type TileRecord = { mesh: Mesh | null; streets: Mesh | null; key: string };

type FootprintJob = {
  feature: {
    loadGeometry: () => { x: number; y: number }[][];
    properties: unknown;
  };
  props: Record<string, unknown>;
  sortHeight: number;
};

/**
 * Extruded OSM building footprints (OpenFreeMap vector tiles) at city zoom.
 * Loaded lazily from TerrainGlobe; fetches only the tiles under the view aim.
 * Each tile is one building mesh. The shader shades it from the real sun
 * and draws the windows, so the blocks stay one draw. At night one disc
 * darkens the ground photo, and a second mesh per tile lays street-light
 * glow on the roads from the same tile.
 */
export class OsmBuildingsLayer {
  readonly root: Group;

  private readonly tiles = new Map<string, TileRecord>();
  private readonly pending = new Map<string, ParsedTile>();
  private readonly inflight = new Set<string>();
  private readonly places = new PlaceLabelLayer();
  private readonly material = createBuildingMaterial();
  private readonly streetsMaterial = createStreetMaterial();
  private readonly nightGround: Mesh;
  private readonly nightGroundMaterial: ShaderMaterial;
  private visible = false;

  constructor(
    private readonly parent: Group,
    private readonly sampleElevation: (
      latDeg: number,
      lonDeg: number
    ) => number | null,
    private readonly terrainHeightScale: () => number
  ) {
    this.root = new Group();
    this.root.name = "osm-buildings";
    parent.add(this.root);
    this.root.visible = false;
    const ground = createNightGround();
    this.nightGround = ground.mesh;
    this.nightGroundMaterial = ground.material;
    this.root.add(this.nightGround);
  }

  shouldShow(obliqueMpp: number, pitchDeg: number): boolean {
    return pitchDeg >= 5 && obliqueMpp > 0 && obliqueMpp < 200;
  }

  update(view: {
    lat: number;
    lon: number;
    obliqueMpp: number;
    pitchDeg: number;
    cameraDistance: number;
    camera: import("three").PerspectiveCamera;
    viewportHeightPx: number;
  }): void {
    const show = this.shouldShow(view.obliqueMpp, view.pitchDeg);
    this.visible = show;
    this.root.visible = show;
    this.places.update(view.camera, view.viewportHeightPx, view.pitchDeg, show);
    this.syncNight(view);
    if (!show) return;

    const heightScale = this.terrainHeightScale();
    this.material.uniforms.uHeightScale.value = heightScale;
    this.streetsMaterial.uniforms.uHeightScale.value = heightScale;
    this.material.uniforms.uSunDir.value.copy(buildingSunDirection());

    const [cx, cy] = tileIndex(view.lat, view.lon, BUILDING_ZOOM);
    const wanted = new Set<string>();
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        wanted.add(tileKey(BUILDING_ZOOM, cx + dx, cy + dy));
      }
    }
    for (const key of this.tiles.keys()) {
      if (!wanted.has(key)) this.dropTile(key);
    }
    for (const key of this.pending.keys()) {
      if (!wanted.has(key)) this.pending.delete(key);
    }
    for (const key of wanted) {
      if (
        this.tiles.has(key) ||
        this.inflight.has(key) ||
        this.pending.has(key)
      )
        continue;
      if (this.tiles.size + this.inflight.size + this.pending.size >= MAX_TILES)
        break;
      void this.loadTile(key);
    }
    for (const key of this.pending.keys()) this.materialize(key);
    // TilesGroup only recomputes child matrices when the terrain transform
    // itself changes, so a footprint added afterwards would sit at the origin.
    this.root.updateMatrixWorld(true);
  }

  dispose(): void {
    for (const key of [...this.tiles.keys()]) this.dropTile(key);
    this.pending.clear();
    this.nightGround.geometry.dispose();
    this.nightGroundMaterial.dispose();
    this.material.dispose();
    this.streetsMaterial.dispose();
    this.places.dispose();
    this.parent.remove(this.root);
  }

  /** Darken the ground photo, and fade the street lamps with the same sun. */
  private syncNight(view: {
    lat: number;
    lon: number;
    obliqueMpp: number;
    pitchDeg: number;
    viewportHeightPx: number;
  }): void {
    const sun = buildingSunDirection();
    const night = cityNightFactor(
      view.lat,
      view.lon,
      sun.x,
      sun.y,
      sun.z,
      view.obliqueMpp,
      view.pitchDeg
    );
    const lamps = streetLightAmount(night);
    this.streetsMaterial.uniforms.uNight.value = lamps;
    const draw = lamps > 0.02;
    for (const entry of this.tiles.values()) {
      if (entry.streets) entry.streets.visible = draw;
    }
    const dark = night > 0.02;
    this.nightGround.visible = dark;
    if (!dark) return;
    const sampled = this.sampleElevation(view.lat, view.lon);
    this.nightGroundMaterial.uniforms.uBase.value = sampled ?? 0;
    this.nightGroundMaterial.uniforms.uHeightScale.value =
      this.terrainHeightScale();
    this.nightGroundMaterial.uniforms.uNight.value = night;
    placeNightGround(
      this.nightGround,
      view.lat,
      view.lon,
      nightGroundRadius(view.obliqueMpp, view.viewportHeightPx)
    );
  }

  private dropTile(key: string): void {
    const entry = this.tiles.get(key);
    if (!entry) return;
    if (entry.mesh) {
      entry.mesh.geometry.dispose();
      this.root.remove(entry.mesh);
    }
    if (entry.streets) {
      entry.streets.geometry.dispose();
      this.root.remove(entry.streets);
    }
    this.tiles.delete(key);
  }

  private async loadTile(key: string): Promise<void> {
    const [z, x, y] = key.split("/").map(Number);
    this.inflight.add(key);
    try {
      const url = `https://tiles.openfreemap.org/planet/latest/${z}/${x}/${y}.pbf`;
      const res = await fetch(url, { cache: "force-cache" });
      if (!res.ok) return;
      const buffer = await res.arrayBuffer();
      if (buffer.byteLength === 0) return;
      if (!this.visible) return;
      const parsed = await this.parseTile(buffer, x, y, z);
      if (!this.visible) return;
      this.pending.set(key, parsed);
      this.materialize(key);
    } catch {
      /* empty tile or a dropped request */
    } finally {
      this.inflight.delete(key);
    }
  }

  /**
   * Elevation tiles can arrive after the vector tile. Hold the footprints
   * until a sample exists, then seat them on that ground.
   */
  private materialize(key: string): void {
    const parsed = this.pending.get(key);
    if (!parsed || this.tiles.has(key)) return;
    const [z, x, y] = key.split("/").map(Number);
    const center = tileCenterLatLon(x, y, z);
    const scale = this.terrainHeightScale();
    const ground = rawGroundMetres(
      this.sampleElevation(center.lat, center.lon),
      scale
    );
    if (ground == null) return;

    const parts = [];
    for (const part of parsed.parts) {
      let raw = ground;
      const mid = part.ring[0];
      if (mid) {
        const sampled = rawGroundMetres(
          this.sampleElevation(mid.lat, mid.lon),
          scale
        );
        if (sampled != null) raw = sampled;
      }
      const extrude = extrudeMetres(part.top, part.minH);
      if (!(extrude > 0.5)) continue;
      parts.push({
        ring: part.ring,
        extrudeM: extrude,
        baseRawM: baseRawMetres(raw, part.minH),
        color: facadeWallRgb(part.top, part.seed, parseOsmColour(part.colour)),
        kind: facadeKind(part.top, part.seed),
        seedUnit: facadeSeedUnit(part.seed),
      });
    }
    const geometry = buildTileGeometry(parts, center.lat, center.lon);
    const streets = this.buildStreets(parsed.roads, center, scale, ground);
    if (!geometry && !streets) {
      this.pending.delete(key);
      if (parsed.places.length) this.places.setPlaces(parsed.places);
      return;
    }
    let mesh: Mesh | null = null;
    if (geometry) {
      mesh = new Mesh(geometry, this.material);
      mesh.frustumCulled = true;
      mesh.layers.enable(1);
      placeOnEllipsoid(mesh, center.lat, center.lon);
      this.root.add(mesh);
    }
    this.tiles.set(key, { mesh, streets, key });
    this.pending.delete(key);
    if (parsed.places.length) this.places.setPlaces(parsed.places);
    this.root.updateMatrixWorld(true);
  }

  private buildStreets(
    roads: readonly RoadLine[],
    center: { lat: number; lon: number },
    scale: number,
    ground: number
  ): Mesh | null {
    if (roads.length === 0) return null;
    const lines: { points: StreetLine[] }[] = [];
    for (const road of roads) {
      const points: StreetLine[] = [];
      for (const point of road.points) {
        let raw = ground;
        const sampled = rawGroundMetres(
          this.sampleElevation(point.lat, point.lon),
          scale
        );
        if (sampled != null) raw = sampled;
        points.push({
          lat: point.lat,
          lon: point.lon,
          base: raw,
          glow: road.glow,
        });
      }
      if (points.length >= 2) lines.push({ points });
    }
    const geometry = buildStreetGeometry(lines, center.lat, center.lon);
    if (!geometry) return null;
    const mesh = new Mesh(geometry, this.streetsMaterial);
    mesh.name = "street-lights";
    mesh.frustumCulled = true;
    mesh.layers.enable(1);
    mesh.renderOrder = 4;
    const lamps = this.streetsMaterial.uniforms.uNight.value;
    mesh.visible = typeof lamps === "number" && lamps > 0.02;
    placeOnEllipsoid(mesh, center.lat, center.lon);
    this.root.add(mesh);
    return mesh;
  }

  private async parseTile(
    buffer: ArrayBuffer,
    tileX: number,
    tileY: number,
    zoom: number
  ): Promise<ParsedTile> {
    const [{ VectorTile }, { default: Pbf }] = await Promise.all([
      import("@mapbox/vector-tile"),
      import("pbf"),
    ]);
    const tile = new VectorTile(new Pbf(new Uint8Array(buffer)));
    const parts: Prepared[] = [];
    const places: PlaceLabel[] = [];
    const roads = this.parseRoads(tile, tileX, tileY, zoom);
    const layer = tile.layers.building;
    const jobs: FootprintJob[] = [];
    if (layer) {
      const extent = layer.extent || 4096;
      for (let i = 0; i < layer.length; i++) {
        const feature = layer.feature(i);
        if (feature.type !== 3) continue;
        const props = feature.properties as Record<string, unknown>;
        const sortHeight = parseBuildingHeight(props);
        jobs.push({
          feature: feature as FootprintJob["feature"],
          props,
          sortHeight,
        });
      }
      jobs.sort((a, b) => b.sortHeight - a.sortHeight);
      let count = 0;
      for (const job of jobs) {
        if (count >= MAX_BUILDINGS) break;
        const ring = job.feature.loadGeometry()[0];
        if (!ring || ring.length < 3) continue;
        const latLng = ring.map((pt) =>
          mvtToLatLon(pt.x, pt.y, tileX, tileY, zoom, extent)
        );
        let seed = 0;
        for (const p of latLng) seed += p.lat * 1000 + p.lon;
        parts.push({
          ring: latLng,
          top: job.sortHeight,
          minH: parseBuildingMinHeight(job.props),
          seed,
          colour: job.props.colour,
        });
        count++;
      }
    }
    const placeLayer = tile.layers.place;
    if (placeLayer) {
      const extent = placeLayer.extent || 4096;
      for (let i = 0; i < placeLayer.length; i++) {
        const feature = placeLayer.feature(i);
        if (feature.type !== 1) continue;
        const props = feature.properties as Record<string, unknown>;
        const name = placeLabelName(props);
        const rank =
          typeof props.rank === "number" ? (props.rank as number) : 99;
        if (!name || rank > 14) continue;
        const pt = feature.loadGeometry()[0]?.[0];
        if (!pt) continue;
        const { lat, lon } = mvtToLatLon(
          pt.x,
          pt.y,
          tileX,
          tileY,
          zoom,
          extent
        );
        places.push({ name, lat, lon, rank });
      }
    }
    return { parts, places, roads };
  }

  private parseRoads(
    tile: {
      layers: {
        transportation?: {
          length: number;
          extent: number;
          feature: (index: number) => {
            type: number;
            properties: unknown;
            loadGeometry: () => { x: number; y: number }[][];
          };
        };
      };
    },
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
        const points = line.map((pt) =>
          mvtToLatLon(pt.x, pt.y, tileX, tileY, zoom, extent)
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
}
