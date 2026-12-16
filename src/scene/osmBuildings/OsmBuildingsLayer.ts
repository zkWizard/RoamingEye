import {
  CanvasTexture,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector4,
} from "three";
import {
  baseRawMetres,
  extrudeMetres,
  rawGroundMetres,
} from "./buildingPlacement";
import {
  buildTileGeometry,
  placeOnEllipsoid,
  tileClipMetres,
  writeRoofAttribute,
  type FootprintPart,
} from "./buildingExtrude";
import { createBuildingMaterial } from "./buildingMaterial";
import { buildingEdgeRange } from "./buildingEdge";
import { buildingSunDirection } from "./buildingSun";
import { facadeKind, facadeSeedUnit, facadeWallRgb } from "./buildingFacade";
import { parseOsmColour } from "./buildingTint";
import {
  imageryTileUrl,
  paintRoofShades,
  rgbaFromBitmap,
  type RgbaImage,
} from "./roofShade";
import { ROOF_DETAIL_STEPS, roofChildTiles } from "./roofProject";
import { createNightGround } from "./cityGround";
import {
  buildStreetGeometry,
  createStreetMaterial,
  type StreetLine,
} from "./streetLights";
import { tileCenterLatLon, tileIndex, tileKey } from "./tileCoords";
import { openBuildingArchive } from "./overtureSource";
import {
  readBuildingsTile,
  type ParsedTile,
  type RoadLine,
} from "./readBuildingsTile";
import type { PmArchive } from "./pmtiles";
const BUILDING_ZOOM = 14;
/** Two tiles each way: a 5 by 5 block, so the city does not stop in a tight disc. */
const TILE_RADIUS = 2;
const MAX_TILES = (TILE_RADIUS * 2 + 1) ** 2;

type TileRecord = {
  mesh: Mesh | null;
  streets: Mesh | null;
  key: string;
  fade: { value: number } | null;
  /** First frame the mesh was on screen. The fade starts then. */
  born: number | null;
  parts: FootprintPart[];
  origin: { lat: number; lon: number };
  tx: number;
  ty: number;
};

const FADE_MS = 640;

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

/** Squared tile steps from the view, so the middle of the city loads first. */
function tileRing(key: string, cx: number, cy: number): number {
  const parts = key.split("/");
  const x = Number(parts[1]);
  const y = Number(parts[2]);
  const dx = (Number.isFinite(x) ? x : 0) - cx;
  const dy = (Number.isFinite(y) ? y : 0) - cy;
  return dx * dx + dy * dy;
}

/**
 * Extruded building footprints at city zoom. Overture's buildings archive
 * is the source (free, no key, read with range requests). OpenFreeMap is
 * the fallback when that archive does not answer, and it still supplies
 * the road lines. Loaded lazily from TerrainGlobe. Each tile is one mesh.
 * The shader shades it from the real sun and draws the windows. A low
 * block grows a simple hip roof. Walls and roofs take their colour from
 * the satellite picture, and the mesh fades in when it first appears.
 * Blocks thin out before the edge of the loaded square, one whole
 * footprint at a time, so the city does not end in a circle of specks.
 */
export class OsmBuildingsLayer {
  readonly root: Group;

  private readonly tiles = new Map<string, TileRecord>();
  private readonly pending = new Map<string, ParsedTile>();
  private readonly inflight = new Set<string>();
  /** One roof sample at a time, so a city landing does not read nine images. */
  private shadeChain: Promise<void> = Promise.resolve();
  /** One roof picture in flight. It starts only once the blocks are up. */
  private roofBusy = false;
  /** Frames spent with every download finished and a tile still waiting. */
  private roofHold = 0;
  /** Roof pictures wait, so the ground tiles finish and every block can seat. */
  private roofAfter = 0;
  private readonly roofTextures = new Map<string, CanvasTexture>();
  /** Null after the archive has already failed, so a city does not retry it. */
  private archivePromise: Promise<PmArchive | null> | null = null;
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
    this.syncNight();
    if (!show) return;

    const heightScale = this.terrainHeightScale();
    this.material.uniforms.uHeightScale.value = heightScale;
    this.streetsMaterial.uniforms.uHeightScale.value = heightScale;
    this.material.uniforms.uSunDir.value.copy(buildingSunDirection());
    const edge = buildingEdgeRange(view.lat, BUILDING_ZOOM, TILE_RADIUS);
    this.material.uniforms.uEdge0.value = edge.start;
    this.material.uniforms.uEdge1.value = edge.end;

    const [cx, cy] = tileIndex(view.lat, view.lon, BUILDING_ZOOM);
    const wanted = new Set<string>();
    for (let dx = -TILE_RADIUS; dx <= TILE_RADIUS; dx++) {
      for (let dy = -TILE_RADIUS; dy <= TILE_RADIUS; dy++) {
        wanted.add(tileKey(BUILDING_ZOOM, cx + dx, cy + dy));
      }
    }
    for (const key of this.tiles.keys()) {
      if (!wanted.has(key)) this.dropTile(key);
    }
    for (const key of this.pending.keys()) {
      if (!wanted.has(key)) {
        this.pending.delete(key);
        if (!this.inflight.has(key)) this.releaseRoof(key);
      }
    }
    const ranked = [...wanted].sort(
      (a, b) => tileRing(a, cx, cy) - tileRing(b, cx, cy)
    );
    for (const key of ranked) {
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
    // Roof pictures share the photo connection with the ground. Asking for
    // them before every block is seated left a hole where the ground, and
    // then the blocks, never arrived.
    this.pumpRoofs();
    this.tickFades();
    this.syncTileFade(view.lat, view.lon);
    // TilesGroup only recomputes child matrices when the terrain transform
    // itself changes, so a footprint added afterwards would sit at the origin.
    this.root.updateMatrixWorld(true);
  }

  dispose(): void {
    for (const key of [...this.tiles.keys()]) this.dropTile(key);
    for (const key of [...this.roofTextures.keys()]) this.releaseRoof(key);
    this.pending.clear();
    this.nightGround.geometry.dispose();
    this.nightGroundMaterial.dispose();
    this.material.dispose();
    this.streetsMaterial.dispose();
    this.parent.remove(this.root);
  }

  /**
   * Keep the satellite photo the colour of the source. A night disc and the
   * street-lamp ribbons paint that photo near black or gold, so both stay off.
   * The buildings themselves still stand up.
   */
  private syncNight(): void {
    this.streetsMaterial.uniforms.uNight.value = 0;
    for (const entry of this.tiles.values()) {
      if (entry.streets) entry.streets.visible = false;
    }
    this.nightGround.visible = false;
  }

  private dropTile(key: string): void {
    this.releaseRoof(key);
    const entry = this.tiles.get(key);
    if (!entry) return;
    if (entry.mesh) {
      entry.mesh.geometry.dispose();
      const material = entry.mesh.material;
      if (material !== this.material && !Array.isArray(material)) {
        material.dispose();
      }
      this.root.remove(entry.mesh);
    }
    if (entry.streets) {
      entry.streets.geometry.dispose();
      this.root.remove(entry.streets);
    }
    this.tiles.delete(key);
  }

  private buildingsArchive(): Promise<PmArchive | null> {
    if (!this.archivePromise) {
      this.archivePromise = openBuildingArchive().catch(() => null);
    }
    return this.archivePromise;
  }

  private async loadTile(key: string): Promise<void> {
    const [z, x, y] = key.split("/").map(Number);
    this.inflight.add(key);
    try {
      const shadePromise = this.loadShade(z, x, y);
      const loaded = await this.fetchFootprints(z, x, y);
      if (!loaded) return;
      if (!this.visible) return;
      const parsed = await this.readOrFallback(loaded, x, y, z);
      if (!parsed || !this.visible) return;
      // Mesh as soon as the footprints arrive. Waiting a frame per tile,
      // and for the roof sample, left the far side unbuilt when the city
      // thread locked. The sample paints on afterwards.
      this.pending.set(key, parsed);
      this.materialize(key);
      this.applyShadeLater(key, x, y, z, shadePromise);
    } catch {
      /* empty tile or a dropped request */
    } finally {
      this.inflight.delete(key);
      if (!this.tiles.has(key) && !this.pending.has(key)) this.releaseRoof(key);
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
        holes: part.holes,
        extrudeM: extrude,
        baseRawM: baseRawMetres(raw, part.minH),
        color: facadeWallRgb(part.top, part.seed, parseOsmColour(part.colour)),
        kind: facadeKind(part.top, part.seed),
        seedUnit: facadeSeedUnit(part.seed),
        roofShape: part.roofShape,
        roofHeight: part.roofHeight,
        roof: part.roof ?? null,
      });
    }
    const geometry = buildTileGeometry(
      parts,
      center.lat,
      center.lon,
      tileClipMetres(x, y, z)
    );
    const streets = this.buildStreets(parsed.roads, center, scale, ground);
    if (!geometry && !streets) {
      this.pending.delete(key);
      this.releaseRoof(key);
      return;
    }
    let mesh: Mesh | null = null;
    let fade: { value: number } | null = null;
    if (geometry) {
      const material = this.materialForMesh();
      const clip = tileClipMetres(x, y, z);
      const box = material.uniforms.uRoofBox?.value;
      if (box instanceof Vector4) {
        box.set(
          clip.minE,
          clip.minN,
          clip.maxE - clip.minE,
          clip.maxN - clip.minN
        );
      }
      // Neighbouring tiles share a thin strip. One of them wins the depth
      // test so the overlap does not flicker.
      const parity = (x + y) & 1;
      material.polygonOffsetFactor = -2 - parity;
      material.polygonOffsetUnits = -2 - parity * 4;
      fade = material.uniforms.uFade;
      mesh = new Mesh(geometry, material);
      mesh.frustumCulled = true;
      mesh.layers.enable(1);
      placeOnEllipsoid(mesh, center.lat, center.lon);
      this.root.add(mesh);
    }
    this.tiles.set(key, {
      mesh,
      streets,
      key,
      fade,
      born: null,
      parts,
      origin: center,
      tx: x,
      ty: y,
    });
    if (mesh) this.applyRoof(mesh, this.roofTextures.get(key));
    this.pending.delete(key);
    this.root.updateMatrixWorld(true);
  }

  /**
   * A fresh material per tile so the fade is its own uniform. The sun and
   * the height scale stay shared with the template.
   */
  private materialForMesh(): ShaderMaterial {
    const material = this.material.clone();
    material.uniforms.uSunDir = this.material.uniforms.uSunDir;
    material.uniforms.uHeightScale = this.material.uniforms.uHeightScale;
    material.uniforms.uEdge0 = this.material.uniforms.uEdge0;
    material.uniforms.uEdge1 = this.material.uniforms.uEdge1;
    // Start visible. A fade-in that is still at zero when the city locks
    // leaves that tile as a hole, and the far tiles are the last to build.
    material.uniforms.uFade = { value: 1 };
    material.uniforms.uAim = { value: new Vector2() };
    // Solid pixels only. A transparent neighbour tile is what left the
    // towers pale and see-through after the fade finished.
    material.transparent = false;
    material.depthWrite = true;
    return material;
  }

  /**
   * The picture was still loading when the mesh went up. Tint the roofs
   * when it arrives, without building the block again.
   */
  private applyShadeLater(
    key: string,
    x: number,
    y: number,
    z: number,
    shadePromise: Promise<RgbaImage | null>
  ): void {
    void shadePromise.then((shade) => {
      if (!shade) return;
      const pending = this.pending.get(key);
      if (pending) {
        paintRoofShades(pending.parts, shade, x, y, z);
        return;
      }
      const entry = this.tiles.get(key);
      if (!entry?.mesh || entry.parts.length === 0) return;
      paintRoofShades(entry.parts, shade, x, y, z);
      writeRoofAttribute(entry.mesh.geometry, entry.parts);
    });
  }

  /**
   * One roof picture at a time, and not while a block is still waiting on
   * the ground. The centre tile is first because it was built first.
   */
  private pumpRoofs(): void {
    // Other tiles are still downloading. A roof picture now would take the
    // connection the ground needs, and those blocks never get seated.
    if (this.roofAfter === 0) this.roofAfter = performance.now() + 12_000;
    if (performance.now() < this.roofAfter) return;
    if (this.roofBusy || this.inflight.size > 0) {
      this.roofHold = 0;
      return;
    }
    if (this.pending.size > 0) {
      this.roofHold += 1;
      if (this.roofHold < 90) return;
    } else {
      this.roofHold = 0;
    }
    for (const [key, entry] of this.tiles) {
      if (!entry.mesh || this.roofTextures.has(key)) continue;
      this.roofBusy = true;
      const [z, x, y] = key.split("/").map(Number);
      void this.loadRoofMap(z, x, y)
        .then((texture) => {
          if (!texture || !this.wantsRoof(key)) {
            texture?.dispose();
            return;
          }
          const previous = this.roofTextures.get(key);
          this.roofTextures.set(key, texture);
          if (previous && previous !== texture) previous.dispose();
          const mesh = this.tiles.get(key)?.mesh;
          if (mesh) this.applyRoof(mesh, texture);
        })
        .finally(() => {
          this.roofBusy = false;
        });
      return;
    }
  }

  private wantsRoof(key: string): boolean {
    return (
      this.inflight.has(key) || this.pending.has(key) || this.tiles.has(key)
    );
  }

  private applyRoof(mesh: Mesh, texture: CanvasTexture | undefined): void {
    if (!texture) return;
    const material = mesh.material;
    if (!(material instanceof ShaderMaterial)) return;
    material.uniforms.uRoofMap.value = texture;
    material.uniforms.uHasRoofMap.value = 1;
  }

  private releaseRoof(key: string): void {
    const texture = this.roofTextures.get(key);
    if (!texture) return;
    this.roofTextures.delete(key);
    texture.dispose();
  }

  private async fetchBitmap(
    z: number,
    x: number,
    y: number
  ): Promise<ImageBitmap | null> {
    try {
      const res = await fetch(imageryTileUrl(z, x, y), {
        cache: "force-cache",
      });
      if (!res.ok) return null;
      const blob = await res.blob();
      return await createImageBitmap(blob);
    } catch {
      return null;
    }
  }

  /**
   * A 2 by 2 of the next zoom, drawn into one picture. A missing child
   * falls back to the building tile itself, stretched over the same box.
   */
  private async loadRoofMap(
    z: number,
    x: number,
    y: number
  ): Promise<CanvasTexture | null> {
    const n = 2 ** ROOF_DETAIL_STEPS;
    const children = roofChildTiles(z, x, y, ROOF_DETAIL_STEPS);
    const loaded: { dx: number; dy: number; bitmap: ImageBitmap }[] = [];
    try {
      // One picture at a time. Four at once kept the ground tiles waiting,
      // and the blocks on those tiles never appeared.
      for (const child of children) {
        const bitmap = await this.fetchBitmap(child.z, child.x, child.y);
        if (!bitmap) continue;
        loaded.push({
          dx: child.x - x * n,
          dy: child.y - y * n,
          bitmap,
        });
      }
      if (loaded.length !== children.length) {
        for (const item of loaded) item.bitmap.close();
        loaded.length = 0;
        const coarse = await this.fetchBitmap(z, x, y);
        if (!coarse) return null;
        return this.textureFromBitmaps([{ dx: 0, dy: 0, bitmap: coarse }], 1);
      }
      return this.textureFromBitmaps(loaded, n);
    } catch {
      for (const item of loaded) item.bitmap.close();
      return null;
    }
  }

  private textureFromBitmaps(
    parts: { dx: number; dy: number; bitmap: ImageBitmap }[],
    n: number
  ): CanvasTexture | null {
    const cell = 256;
    const canvas = document.createElement("canvas");
    canvas.width = n * cell;
    canvas.height = n * cell;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      for (const part of parts) part.bitmap.close();
      return null;
    }
    for (const part of parts) {
      ctx.drawImage(part.bitmap, part.dx * cell, part.dy * cell, cell, cell);
      part.bitmap.close();
    }
    const texture = new CanvasTexture(canvas);
    // The same colour space as the ground picture, so a flat roof matches it.
    texture.colorSpace = SRGBColorSpace;
    texture.magFilter = LinearFilter;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
  }

  /** The satellite tile for this square. A miss leaves the plain roof shade. */
  private loadShade(
    z: number,
    x: number,
    y: number
  ): Promise<RgbaImage | null> {
    const job = this.shadeChain.then(async () => {
      await yieldFrame();
      try {
        const res = await fetch(imageryTileUrl(z, x, y), {
          cache: "force-cache",
        });
        if (!res.ok) return null;
        const blob = await res.blob();
        const bitmap = await createImageBitmap(blob);
        try {
          return rgbaFromBitmap(bitmap);
        } finally {
          bitmap.close();
        }
      } catch {
        return null;
      }
    });
    this.shadeChain = job.then(
      () => undefined,
      () => undefined
    );
    return job;
  }

  /** Ease each new mesh in. The clock starts the first frame it is shown. */
  private tickFades(): void {
    if (!this.visible) return;
    const now = performance.now();
    for (const entry of this.tiles.values()) {
      if (!entry.fade || entry.fade.value >= 1 || !entry.mesh) continue;
      if (entry.born == null) entry.born = now;
      const t = Math.min(1, (now - entry.born) / FADE_MS);
      const eased = t * t * (3 - 2 * t);
      entry.fade.value = eased;
    }
  }

  /**
   * The rim test is per footprint in the shader, on every tile. Neighbour
   * tiles stay opaque, or the towers past the centre tile read as ghosts.
   */
  private syncTileFade(lat: number, lon: number): void {
    const deg = Math.PI / 180;
    for (const entry of this.tiles.values()) {
      if (!entry.mesh) continue;
      const material = entry.mesh.material;
      if (!(material instanceof ShaderMaterial)) continue;
      const aim = material.uniforms.uAim?.value;
      if (aim instanceof Vector2) {
        const north = (lat - entry.origin.lat) * deg * 6_371_000;
        const east =
          (lon - entry.origin.lon) *
          deg *
          6_371_000 *
          Math.cos(entry.origin.lat * deg);
        aim.set(east, north);
      }
      if (material.transparent || !material.depthWrite) {
        material.transparent = false;
        material.depthWrite = true;
        material.needsUpdate = true;
      }
    }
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

  /**
   * Overture first. A missing tile, or an archive that will not open,
   * falls back to the OpenFreeMap vector tile for that square only.
   * A tile that arrived but holds no buildings stays empty, so the two
   * sources are never drawn on top of each other.
   */
  private async fetchFootprints(
    z: number,
    x: number,
    y: number
  ): Promise<{
    bytes: ArrayBuffer;
    source: "overture" | "openfreemap";
  } | null> {
    const archive = await this.buildingsArchive();
    if (archive) {
      try {
        const tile = await archive.getTile(z, x, y);
        if (tile) {
          const copy = new Uint8Array(tile.byteLength);
          copy.set(tile);
          return { bytes: copy.buffer, source: "overture" };
        }
      } catch {
        /* the public archive hiccuped; the fallback tile still draws */
      }
    }
    const bytes = await this.fetchOpenFreeMap(z, x, y);
    if (!bytes) return null;
    return { bytes, source: "openfreemap" };
  }

  /** A bad Overture tile is read again from OpenFreeMap. */
  private async readOrFallback(
    loaded: { bytes: ArrayBuffer; source: "overture" | "openfreemap" },
    x: number,
    y: number,
    z: number
  ): Promise<ParsedTile | null> {
    try {
      return await readBuildingsTile(
        loaded.bytes,
        x,
        y,
        z,
        loaded.source,
        yieldFrame
      );
    } catch {
      if (loaded.source !== "overture") return null;
    }
    const bytes = await this.fetchOpenFreeMap(z, x, y);
    if (!bytes) return null;
    return readBuildingsTile(bytes, x, y, z, "openfreemap", yieldFrame);
  }

  private async fetchOpenFreeMap(
    z: number,
    x: number,
    y: number
  ): Promise<ArrayBuffer | null> {
    try {
      const response = await fetch(
        `https://tiles.openfreemap.org/planet/latest/${z}/${x}/${y}.pbf`
      );
      if (!response.ok) return null;
      return await response.arrayBuffer();
    } catch {
      return null;
    }
  }
}
