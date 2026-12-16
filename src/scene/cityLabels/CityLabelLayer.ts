import { Vector3, type PerspectiveCamera } from "three";
import {
  ellipsoidRadiusUnits,
  metresAboveEllipsoid,
  obliqueMetresPerPixel,
} from "../../lib/cameraZoom";
import {
  geodeticLatitude,
  globeLatitude,
  latLngToVector3,
  vector3ToLatLng,
} from "../../lib/geo";
import { tileIndex, tileKey } from "../osmBuildings/tileCoords";
import {
  boxesFromRects,
  keepVisibleLabels,
  phoneControlBox,
  type ElementRect,
} from "./collide";
import {
  dedupeLabels,
  kindOpacity,
  labelBoxSize,
  labelGap,
  labelLiftPx,
  labelLimit,
  labelScale,
  labelTileZoom,
  labelsFromFeatures,
  orderForCollision,
  type LabelKind,
  type LabelScale,
  type LonLat,
  type MapLabel,
  type TileFeature,
} from "./select";
import "./cityLabels.css";

const FRONT_DOT = 0.18;
const MAX_TILES = 9;
const CACHE_LIMIT = 36;
const TILE_ROOT = "https://tiles.openfreemap.org/planet/latest";

export interface CityLabelView {
  camera: PerspectiveCamera;
  /** Ground aim, unit-globe latitude. */
  lat: number;
  lon: number;
  pitchDeg: number;
  viewportWidthPx: number;
  viewportHeightPx: number;
}

type VtFeature = {
  type: number;
  properties: Record<string, unknown>;
  loadGeometry: () => { x: number; y: number }[][];
};

type VtLayer = {
  length: number;
  feature: (index: number) => VtFeature;
};

/**
 * Collision-managed names for neighbourhoods, major roads, parks, and water
 * at city zoom. Loaded only once the camera is in that band. Words stay
 * upright in screen space, above the building meshes.
 */
export class CityLabelLayer {
  private root: HTMLDivElement | null = null;
  private readonly nodes = new Map<string, HTMLSpanElement>();
  private readonly cache = new Map<string, MapLabel[]>();
  private readonly inflight = new Set<string>();
  private wanted = new Set<string>();
  private readonly projected = new Vector3();
  private readonly cameraDir = new Vector3();
  private compact = false;
  private chrome: { id: string; x: number; y: number; w: number; h: number }[] =
    [];
  private chromeAt = 0;

  update(view: CityLabelView | null): void {
    if (!view || view.viewportHeightPx < 10) {
      this.hide();
      return;
    }
    const eye = vector3ToLatLng(view.camera.position);
    const altitude = Math.max(
      1,
      metresAboveEllipsoid(view.camera.position.length(), eye.lat)
    );
    const mpp = obliqueMetresPerPixel(
      altitude,
      view.viewportHeightPx,
      view.camera.fov,
      view.pitchDeg
    );
    if (
      kindOpacity("water", mpp) <= 0 &&
      kindOpacity("neighbourhood", mpp) <= 0
    ) {
      this.hide();
      return;
    }
    this.ensureRoot(view.viewportWidthPx < 720);
    const zoom = labelTileZoom(mpp);
    const geoLat = geodeticLatitude(view.lat);
    this.syncTiles(geoLat, view.lon, zoom);
    this.paint(view, mpp, { lat: geoLat, lon: view.lon });
  }

  private ensureRoot(compact: boolean): void {
    if (!this.root) {
      const root = document.createElement("div");
      root.className = "city-cartography";
      root.setAttribute("aria-hidden", "true");
      (document.querySelector("#app") ?? document.body).appendChild(root);
      this.root = root;
    }
    this.root.hidden = false;
    if (compact !== this.compact) {
      this.compact = compact;
      this.root.classList.toggle("city-cartography--compact", compact);
    }
  }

  private hide(): void {
    if (this.root) this.root.hidden = true;
  }

  private syncTiles(lat: number, lon: number, zoom: number): void {
    const [cx, cy] = tileIndex(lat, lon, zoom);
    const wanted = new Set<string>();
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        wanted.add(tileKey(zoom, cx + dx, cy + dy));
      }
    }
    this.wanted = wanted;
    for (const key of this.cache.keys()) {
      if (!wanted.has(key) && this.cache.size > CACHE_LIMIT)
        this.cache.delete(key);
    }
    for (const key of wanted) {
      if (this.cache.has(key) || this.inflight.has(key)) continue;
      if (this.inflight.size >= MAX_TILES) break;
      void this.loadTile(key);
    }
  }

  private async loadTile(key: string): Promise<void> {
    const [z, x, y] = key.split("/").map(Number);
    this.inflight.add(key);
    try {
      const res = await fetch(`${TILE_ROOT}/${key}.pbf`, {
        cache: "force-cache",
      });
      if (!res.ok) return;
      const buffer = await res.arrayBuffer();
      if (buffer.byteLength === 0 || !this.wanted.has(key)) return;
      const labels = await parseTile(buffer, x, y, z);
      if (!this.wanted.has(key)) return;
      this.cache.set(key, labels);
    } catch {
      /* empty tile or a dropped request */
    } finally {
      this.inflight.delete(key);
    }
  }

  private paint(view: CityLabelView, mpp: number, aim: LonLat): void {
    const root = this.root;
    if (!root) return;
    const fresh: MapLabel[] = [];
    for (const key of this.wanted) {
      const labels = this.cache.get(key);
      if (!labels) continue;
      for (const label of labels) {
        if (mpp <= label.maxMpp && kindOpacity(label.kind, mpp) > 0.04) {
          fresh.push(label);
        }
      }
    }
    this.cameraDir.copy(view.camera.position).normalize();
    const width = view.viewportWidthPx;
    const height = view.viewportHeightPx;
    const padRight = this.compact
      ? 12
      : Math.min(420, Math.round(width * 0.34));
    const viewport = {
      width,
      height,
      padLeft: this.compact ? 16 : 20,
      padRight,
      // Below the wordmark and the search field, and clear of the bottom bar.
      padTop: this.compact ? 132 : 128,
      padBottom: this.compact ? 176 : 124,
    };
    const onScreen: MapLabel[] = [];
    const boxes: { id: string; x: number; y: number; w: number; h: number }[] =
      [];
    const placed = new Map<
      string,
      {
        x: number;
        y: number;
        opacity: number;
        kind: LabelKind;
        scale: LabelScale;
        name: string;
      }
    >();
    const score = new Map<string, number>();
    for (const label of dedupeLabels(fresh, aim)) {
      const spot = this.screenPoint(label, view.camera, viewport);
      if (!spot) continue;
      const lift = labelLiftPx(label.kind, view.pitchDeg);
      const scale = labelScale(label.kind, label.priority);
      const size = labelBoxSize(label.name, label.kind, this.compact, scale);
      const x = Math.round(spot.x);
      const y = Math.round(spot.y - lift);
      const box = { id: label.id, x, y, w: size.w, h: size.h };
      if (
        x - size.w / 2 < viewport.padLeft ||
        x + size.w / 2 > width - padRight ||
        y - size.h / 2 < viewport.padTop ||
        y + size.h / 2 > height - viewport.padBottom
      ) {
        continue;
      }
      onScreen.push(label);
      boxes.push(box);
      const dist = Math.hypot(x - width / 2, y - height / 2);
      const weight =
        label.kind === "neighbourhood" ? 6 : label.kind === "park" ? 24 : 70;
      score.set(label.id, dist + label.priority * weight);
      placed.set(label.id, {
        x,
        y,
        opacity: kindOpacity(label.kind, mpp),
        kind: label.kind,
        scale,
        name: label.name,
      });
    }
    const ordered = orderForCollision(
      onScreen,
      this.compact,
      (label) => score.get(label.id) ?? 0
    );
    const orderedBoxes = ordered.flatMap((label) => {
      const box = boxes.find((item) => item.id === label.id);
      return box ? [box] : [];
    });
    const keep = new Set(
      keepVisibleLabels(
        orderedBoxes,
        viewport,
        labelGap(this.compact),
        labelLimit(this.compact),
        this.reserved(width, height)
      )
    );
    for (const [id, node] of this.nodes) {
      if (keep.has(id)) continue;
      node.remove();
      this.nodes.delete(id);
    }
    for (const id of keep) {
      const spot = placed.get(id);
      if (!spot) continue;
      let node = this.nodes.get(id);
      if (!node) {
        node = document.createElement("span");
        const scaleClass =
          spot.kind === "neighbourhood"
            ? ` city-cartography__label--${spot.scale}`
            : "";
        node.className = `city-cartography__label city-cartography__label--${spot.kind}${scaleClass}`;
        node.textContent = spot.name;
        root.appendChild(node);
        this.nodes.set(id, node);
      }
      node.style.opacity = spot.opacity.toFixed(2);
      node.style.transform = `translate(${spot.x}px, ${spot.y}px) translate(-50%, -50%)`;
    }
  }

  /** Wordmark, search, panels, and the place card. Refreshed a few times a second. */
  private reserved(
    width: number,
    height: number
  ): { id: string; x: number; y: number; w: number; h: number }[] {
    const now = performance.now();
    if (now - this.chromeAt > 400) {
      this.chromeAt = now;
      this.chrome = this.readChrome();
    }
    return this.compact
      ? [phoneControlBox(width, height), ...this.chrome]
      : this.chrome;
  }

  private readChrome(): {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
  }[] {
    if (typeof document === "undefined") return [];
    const rects: ElementRect[] = [];
    for (const id of CHROME) {
      const el = document.querySelector(id);
      if (!(el instanceof HTMLElement) || el.hidden) continue;
      const style = getComputedStyle(el);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        style.opacity === "0"
      ) {
        continue;
      }
      const box = el.getBoundingClientRect();
      rects.push({
        id,
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height,
      });
    }
    return boxesFromRects(rects, 8);
  }

  private screenPoint(
    label: MapLabel,
    camera: PerspectiveCamera,
    viewport: { width: number; height: number }
  ): { x: number; y: number } | null {
    let best: { x: number; y: number; score: number } | null = null;
    const { width, height } = viewport;
    for (const sample of label.samples) {
      // Anchor on the ellipsoid. A fractional lift (even 0.2%) sits above a
      // street-level camera, so project() drops every name.
      const position = latLngToVector3(
        globeLatitude(sample.lat),
        sample.lon,
        ellipsoidRadiusUnits(sample.lat)
      );
      this.projected.copy(position);
      if (
        this.projected.dot(this.cameraDir) <=
        FRONT_DOT * this.projected.length()
      ) {
        continue;
      }
      this.projected.project(camera);
      if (this.projected.z < -1 || this.projected.z > 1) continue;
      const x = ((this.projected.x + 1) / 2) * width;
      const y = ((1 - this.projected.y) / 2) * height;
      // A long road can have its nearest sample over the horizon. Use a
      // sample that actually lands in the picture.
      if (x < 0 || x > width || y < 0 || y > height) continue;
      const dx = x - width / 2;
      const dy = y - height / 2;
      const score = dx * dx + dy * dy;
      if (!best || score < best.score) best = { x, y, score };
    }
    return best ? { x: best.x, y: best.y } : null;
  }
}

const CHROME = [
  ".brand",
  "#search",
  "#actions",
  "#controls",
  ".near-here",
  ".place-insights",
  ".tilt-dock",
  ".answer-card",
  ".layer-selector",
] as const;

const LAYERS = [
  "place",
  "transportation_name",
  "poi",
  "water_name",
  "waterway",
] as const;

async function parseTile(
  buffer: ArrayBuffer,
  tileX: number,
  tileY: number,
  zoom: number
): Promise<MapLabel[]> {
  const [{ VectorTile }, { default: Pbf }] = await Promise.all([
    import("@mapbox/vector-tile"),
    import("pbf"),
  ]);
  const tile = new VectorTile(new Pbf(new Uint8Array(buffer))) as {
    layers: Record<string, VtLayer | undefined>;
  };
  const features: TileFeature[] = [];
  for (const name of LAYERS) {
    const layer = tile.layers[name];
    if (!layer) continue;
    for (let i = 0; i < layer.length; i++) {
      const feature = layer.feature(i);
      const props = feature.properties;
      if (name === "poi" && props.class !== "park") continue;
      if (name === "waterway" && props.class !== "river") continue;
      const geometry = feature.loadGeometry();
      features.push({
        layer: name,
        type: feature.type,
        properties: props,
        geometry,
      });
    }
  }
  return labelsFromFeatures(features, tileX, tileY, zoom);
}
