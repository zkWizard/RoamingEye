import {
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
} from "three";
import {
  parseBuildingHeight,
  parseBuildingMinHeight,
  placeLabelName,
} from "./buildingHeight";
import { extrudeFootprintMesh } from "./buildingExtrude";
import { mvtToLatLon, tileIndex, tileKey } from "./tileCoords";
import { PlaceLabelLayer, type PlaceLabel } from "./placeLabels";

const BUILDING_ZOOM = 14;
const MAX_TILES = 9;
const MAX_BUILDINGS = 320;

const sharedMaterial = new MeshLambertMaterial({
  // Emissive so the blocks stay readable over the photograph. The terrain
  // group does not refresh child matrices unless its own transform changes.
  color: 0xf2efe6,
  emissive: 0xe4dfd4,
  emissiveIntensity: 1,
  flatShading: true,
  side: DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -1,
});

const _matrix = new Matrix4();
const _pos = new Vector3();
const _quat = new Quaternion();
const _scale = new Vector3();
const _origin = new Vector3();

const scratch = {
  pos: _pos,
  matrix: _matrix,
  quat: _quat,
  origin: _origin,
  scale: _scale,
};

type TileRecord = { group: Group; key: string };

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
 */
export class OsmBuildingsLayer {
  readonly root: Group;

  private readonly tiles = new Map<string, TileRecord>();
  private readonly inflight = new Set<string>();
  private readonly places = new PlaceLabelLayer();
  private visible = false;

  constructor(
    private readonly parent: Group,
    private readonly sampleElevation: (
      latDeg: number,
      lonDeg: number
    ) => number,
    private readonly terrainHeightScale: () => number
  ) {
    this.root = new Group();
    this.root.name = "osm-buildings";
    parent.add(this.root);
    this.root.visible = false;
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
    if (!show) return;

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
    for (const key of wanted) {
      if (this.tiles.has(key) || this.inflight.has(key)) continue;
      if (this.tiles.size + this.inflight.size >= MAX_TILES) break;
      void this.loadTile(key);
    }
    // TilesGroup only recomputes child matrices when the terrain transform
    // itself changes, so a footprint added afterwards would sit at the origin.
    this.root.updateMatrixWorld(true);
  }

  dispose(): void {
    for (const key of [...this.tiles.keys()]) this.dropTile(key);
    this.places.dispose();
    this.parent.remove(this.root);
  }

  private dropTile(key: string): void {
    const entry = this.tiles.get(key);
    if (!entry) return;
    entry.group.traverse((child) => {
      if (child instanceof Mesh) {
        child.geometry.dispose();
      }
    });
    this.root.remove(entry.group);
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
      const { meshes, places } = await this.parseTile(buffer, x, y, z);
      if (!this.visible) {
        for (const mesh of meshes) mesh.geometry.dispose();
        return;
      }
      const group = new Group();
      for (const mesh of meshes) group.add(mesh);
      this.root.add(group);
      this.tiles.set(key, { group, key });
      if (places.length) {
        this.places.setPlaces(places);
      }
    } catch {
      /* empty tile or a dropped request */
    } finally {
      this.inflight.delete(key);
    }
  }

  private async parseTile(
    buffer: ArrayBuffer,
    tileX: number,
    tileY: number,
    zoom: number
  ): Promise<{ meshes: Mesh[]; places: PlaceLabel[] }> {
    const [{ VectorTile }, { default: Pbf }] = await Promise.all([
      import("@mapbox/vector-tile"),
      import("pbf"),
    ]);
    const tile = new VectorTile(new Pbf(new Uint8Array(buffer)));
    const meshes: Mesh[] = [];
    const places: PlaceLabel[] = [];
    const layer = tile.layers.building;
    const jobs: FootprintJob[] = [];
    if (layer) {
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
        const mesh = this.meshForFootprint(
          job.feature,
          tileX,
          tileY,
          zoom,
          job.props
        );
        if (mesh) {
          meshes.push(mesh);
          count++;
        }
      }
    }
    const placeLayer = tile.layers.place;
    if (placeLayer) {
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
        const { lat, lon } = mvtToLatLon(pt.x, pt.y, tileX, tileY, zoom);
        places.push({ name, lat, lon, rank });
      }
    }
    return { meshes, places };
  }

  private meshForFootprint(
    feature: {
      loadGeometry: () => { x: number; y: number }[][];
      properties: unknown;
    },
    tileX: number,
    tileY: number,
    zoom: number,
    props: Record<string, unknown>
  ): Mesh | null {
    const rings = feature.loadGeometry();
    const ring = rings[0];
    if (!ring || ring.length < 3) return null;

    const latLngOf = (x: number, y: number) =>
      mvtToLatLon(x, y, tileX, tileY, zoom);

    let sumLat = 0;
    let sumLon = 0;
    for (const pt of ring) {
      const { lat, lon } = latLngOf(pt.x, pt.y);
      sumLat += lat;
      sumLon += lon;
    }
    const refLat = sumLat / ring.length;
    const refLon = sumLon / ring.length;

    const height = parseBuildingHeight(props);
    const scale = this.terrainHeightScale();
    const ground = this.sampleElevation(refLat, refLon) * scale;
    // A metre of lift keeps the footprint off the displaced terrain.
    const minH = parseBuildingMinHeight(props) * scale + ground + 1.5;

    return extrudeFootprintMesh(
      ring,
      latLngOf,
      height,
      minH,
      sharedMaterial,
      scratch
    );
  }
}
