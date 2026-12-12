import {
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  Group,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  Texture,
  type PerspectiveCamera,
} from "three";
import { geodeticLatLngToVector3 } from "../lib/geo";
import { volcanoCard } from "../lib/volcanoCard";
import { fetchJson } from "../lib/net";
import {
  parseVolcanoCatalog,
  type VolcanoCatalogSnapshot,
} from "../lib/volcanoCatalog";
import {
  eruptionClass,
  volcanoHoverLabel,
  volcanoMarkerPx,
  ERUPTION_CLASS_COLORS,
  type EruptionClass,
  type Volcano,
} from "../lib/volcanoes";
import { ICONS } from "../ui/icons";
import { pickMarkers } from "./markerPick";
import {
  GLOBE_RADIUS,
  once,
  type HoverPointSource,
  type MapOverlay,
  type OverlaySelection,
} from "./types";

/**
 * Holocene volcanoes from the Smithsonian Global Volcanism Program.
 *
 * Color encodes how recently each volcano erupted: the instrumental era
 * (since 1900) hot orange, the written record (1 CE–1899) amber, and
 * Holocene-evidence-only a muted violet, so active arcs pop while the full
 * Holocene population still traces the plate boundaries.
 * The hex values live in lib/volcanoes.ts, shared with the legend key.
 */

const CLASS_COLORS = Object.fromEntries(
  Object.entries(ERUPTION_CLASS_COLORS).map(([k, hex]) => [k, new Color(hex)])
) as Record<EruptionClass, Color>;

export class VolcanoesOverlay implements MapOverlay {
  readonly id = "volcanoes";
  readonly label = "Volcanoes";
  readonly detail = "Mountains that can erupt";
  readonly icon = ICONS.volcanoes;
  readonly object = new Group();

  /** Set once loaded. Lets the HoverInspector describe the marker under the cursor. */
  hoverSource: HoverPointSource | undefined;
  private markers: Points | null = null;
  private material: PointsMaterial | null = null;
  private volcanoes: readonly Volcano[] = [];
  /** Source and parser coverage for the exact records rendered by this load. */
  catalogSnapshot: VolcanoCatalogSnapshot | undefined;

  constructor(
    // BASE_URL-aware so the fetch works when the site is hosted on a subpath.
    private readonly url = `${import.meta.env.BASE_URL}data/volcanoes.json`,
    private readonly radius = GLOBE_RADIUS * 1.005
  ) {
    this.object.visible = false;
    // Same order as country borders, above Today's Earth. Triangles
    // use a later mesh order so they stay above the lines.
    this.object.renderOrder = 2;
  }

  private readonly loadOnce = once(() => this.load());

  ensureLoaded(): Promise<void> {
    return this.loadOnce();
  }

  /** Shrink the triangles when the whole Earth is in view so a chain stays separate. */
  update(camera: PerspectiveCamera): void {
    if (!this.material) return;
    const px = volcanoMarkerPx(camera.position.length());
    if (this.material.size !== px) this.material.size = px;
  }

  /** Holocene volcanoes already parsed. Empty until loaded. */
  nearbyBundle(): { volcanoes: readonly Volcano[] } {
    return { volcanoes: this.volcanoes };
  }

  private async load(): Promise<void> {
    const snapshot = parseVolcanoCatalog(await fetchJson<unknown>(this.url));
    this.catalogSnapshot = snapshot;
    const volcanoes = snapshot.records;
    this.volcanoes = volcanoes;
    const points = this.buildPoints(volcanoes);
    this.markers = points;
    this.object.add(points);
    this.hoverSource = {
      points,
      describe: (index) =>
        volcanoes[index] ? volcanoHoverLabel(volcanoes[index]) : undefined,
    };
  }

  pick(
    x: number,
    y: number,
    camera: PerspectiveCamera,
    width: number,
    height: number
  ): OverlaySelection | null {
    if (!this.object.visible || !this.markers) return null;
    const hit = pickMarkers([this.markers], camera, x, y, width, height);
    if (!hit) return null;
    const volcano = this.volcanoes[hit.index];
    if (!volcano) return null;
    const card = volcanoCard(volcano);
    const number = volcano.sourceRecord?.volcanoNumber;
    return {
      id:
        number !== null && number !== undefined
          ? `volcano:${number}`
          : `volcano:${volcano.name}:${volcano.lat.toFixed(3)}`,
      title: card.title,
      lat: volcano.lat,
      lon: volcano.lon,
      x: hit.x,
      y: hit.y,
      z: hit.z,
      screenDist: hit.screenDist,
      fields: card.fields,
      note: card.note,
    };
  }

  private buildPoints(volcanoes: readonly Volcano[]): Points {
    const positions: number[] = [];
    const colors: number[] = [];
    for (const v of volcanoes) {
      const p = geodeticLatLngToVector3(v.lat, v.lon, this.radius);
      positions.push(p.x, p.y, p.z);
      const c = CLASS_COLORS[eruptionClass(v.lastEruptionYear)];
      colors.push(c.r, c.g, c.b);
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));

    const material = new PointsMaterial({
      // CSS pixels. Smaller than an earthquake circle, and smaller still
      // when the camera is far (see update). Attenuation on kept a fixed
      // world size, so a city zoom drew each volcano as a huge disc.
      size: volcanoMarkerPx(3),
      vertexColors: true,
      sizeAttenuation: false,
      map: makeTriangleTexture(),
      transparent: true,
      depthWrite: false,
    });
    this.material = material;
    const points = new Points(geometry, material);
    // Above the plate and time-zone strokes, and above Today's Earth.
    points.renderOrder = 4;
    return points;
  }
}

/**
 * An upward triangle with a dark rim. Vertex colour tints the white fill
 * and leaves the rim dark, so neighbours stay separate and the mark is
 * not another filled circle.
 */
function makeTriangleTexture(): Texture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const draw = (inset: number): void => {
      ctx.beginPath();
      ctx.moveTo(size / 2, inset);
      ctx.lineTo(size - inset, size - inset * 0.6);
      ctx.lineTo(inset, size - inset * 0.6);
      ctx.closePath();
    };
    draw(3);
    ctx.fillStyle = "rgba(10, 8, 14, 0.96)";
    ctx.fill();
    draw(12);
    ctx.fillStyle = "rgba(255,255,255,0.98)";
    ctx.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
