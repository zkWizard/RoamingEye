import { Group, PerspectiveCamera, Vector3 } from "three";
import { geodeticLatLngToVector3 } from "../lib/geo";
import { fetchJson } from "../lib/net";
import type { ScreenMark, ScreenRect } from "../lib/atlasLabels";
import {
  formatZoneClockLabel,
  layoutZoneLabels,
  placeNameAnchors,
} from "../lib/zoneLabelPlace";
import { ICONS } from "../ui/icons";
import { GLOBE_RADIUS, once, type MapOverlay } from "./types";

/** A label must face the camera at least this much to show. */
const FRONT_FACING_DOT = 0.2;

interface ZoneLabel {
  el: HTMLSpanElement;
  offset: number;
  position: Vector3;
  normal: Vector3;
}

interface NameMark {
  radius: number;
  position: Vector3;
  normal: Vector3;
}

const CHROME = [
  ".toolbar",
  ".overlay--top",
  ".search",
  ".overlay--bottom",
  ".tilt-dock",
  ".actions",
  ".entity-card",
  ".near-here",
];

function chromeObstacles(): ScreenRect[] {
  const rects: ScreenRect[] = [];
  for (const selector of CHROME) {
    const el = document.querySelector(selector);
    if (!(el instanceof HTMLElement)) continue;
    if (el.hidden) continue;
    const box = el.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) continue;
    rects.push({
      left: box.left,
      top: box.top,
      right: box.right,
      bottom: box.bottom,
    });
  }
  return rects;
}

/**
 * Time-zone boundaries from Natural Earth, with one UTC offset label per
 * zone. Boundaries rather than a colour wash, so the satellite picture stays
 * readable. Loaded only when the visitor turns the overlay on.
 */
export class TimeZonesOverlay implements MapOverlay {
  readonly id = "timezones";
  readonly label = "Time zones";
  readonly detail = "Local time in each band";
  readonly icon = ICONS.timezones;
  readonly object = new Group();

  private labelLayer: HTMLDivElement | undefined;
  private halo: typeof import("./haloLines") | undefined;
  private labels: ZoneLabel[] = [];
  private names: NameMark[] = [];
  private clockMinute = -1;
  private readonly projected = new Vector3();
  private readonly cameraDir = new Vector3();
  private readonly radius = GLOBE_RADIUS * 1.0018;

  constructor(
    private readonly url = `${import.meta.env.BASE_URL}data/time-zones.json`
  ) {
    this.object.visible = false;
    // Same order as country borders, above Today's Earth. The mesh
    // order still draws these bands above those lines.
    this.object.renderOrder = 2;
  }

  private readonly loadOnce = once(() => this.load());

  ensureLoaded(): Promise<void> {
    return this.loadOnce();
  }

  update(camera: PerspectiveCamera, viewportHeightPx: number): void {
    this.halo?.setHaloResolution(
      this.object,
      window.innerWidth,
      viewportHeightPx
    );
    const layer = this.labelLayer;
    if (!layer) return;
    if (!this.object.visible) {
      layer.hidden = true;
      return;
    }
    layer.hidden = false;
    const width = window.innerWidth;
    this.cameraDir.copy(camera.position).normalize();
    this.refreshClock();
    const marks = this.projectNames(camera, width, viewportHeightPx);
    const points = this.labels.map((label) => {
      const spot = this.project(
        label.position,
        camera,
        width,
        viewportHeightPx
      );
      return {
        x: spot.x,
        y: spot.y,
        facing: label.normal.dot(this.cameraDir),
        text: label.el.textContent ?? "",
      };
    });
    const placed = layoutZoneLabels({
      points,
      viewport: { width, height: viewportHeightPx },
      obstacles: chromeObstacles(),
      marks,
    });
    for (let index = 0; index < this.labels.length; index += 1) {
      const label = this.labels[index];
      const spot = placed[index];
      if (!label || !spot) {
        if (label) label.el.hidden = true;
        continue;
      }
      label.el.hidden = false;
      label.el.style.transform = `translate(-50%, -50%) translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px)`;
    }
  }

  private refreshClock(): void {
    const minute = Math.floor(Date.now() / 60_000);
    if (minute === this.clockMinute) return;
    this.clockMinute = minute;
    const now = Date.now();
    for (const label of this.labels) {
      label.el.textContent = formatZoneClockLabel(now, label.offset);
    }
  }

  private project(
    position: Vector3,
    camera: PerspectiveCamera,
    width: number,
    height: number
  ): { x: number; y: number } {
    this.projected.copy(position).project(camera);
    return {
      x: ((this.projected.x + 1) / 2) * width,
      y: ((1 - this.projected.y) / 2) * height,
    };
  }

  private projectNames(
    camera: PerspectiveCamera,
    width: number,
    height: number
  ): ScreenMark[] {
    const marks: ScreenMark[] = [];
    for (const name of this.names) {
      if (name.normal.dot(this.cameraDir) <= FRONT_FACING_DOT) continue;
      const spot = this.project(name.position, camera, width, height);
      marks.push({ x: spot.x, y: spot.y, radius: name.radius });
    }
    return marks;
  }

  private async load(): Promise<void> {
    const [{ labelAnchors, parseTimeZones }, halo] = await Promise.all([
      import("../lib/timeZones"),
      import("./haloLines"),
    ]);
    this.halo = halo;
    const zones = parseTimeZones(await fetchJson<unknown>(this.url));
    const lines = zones.flatMap((zone) => zone.lines);
    const mesh = halo.haloLineMesh(lines, this.radius, {
      // A quiet blue, not the white of country borders and not a neon stroke.
      widthPx: 2.4,
      core: 0x8eb7e8,
      halo: 0x071018,
    });
    if (mesh) {
      mesh.renderOrder = 3;
      this.object.add(mesh);
    }

    const layer = document.createElement("div");
    layer.className = "tz-labels";
    layer.hidden = true;
    layer.setAttribute("aria-hidden", "true");
    for (const anchor of labelAnchors(zones)) {
      const el = document.createElement("span");
      el.className = "tz-label";
      el.textContent = formatZoneClockLabel(Date.now(), anchor.offset);
      el.hidden = true;
      layer.appendChild(el);
      const position = geodeticLatLngToVector3(
        anchor.label[1],
        anchor.label[0],
        this.radius
      );
      this.labels.push({
        el,
        offset: anchor.offset,
        position,
        normal: position.clone().normalize(),
      });
    }
    this.clockMinute = Math.floor(Date.now() / 60_000);
    for (const anchor of placeNameAnchors()) {
      const position = geodeticLatLngToVector3(
        anchor.lat,
        anchor.lon,
        this.radius
      );
      this.names.push({
        radius: anchor.radius,
        position,
        normal: position.clone().normalize(),
      });
    }
    (document.querySelector("#app") ?? document.body).appendChild(layer);
    this.labelLayer = layer;
  }
}
