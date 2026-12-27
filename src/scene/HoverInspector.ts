import {
  Object3D,
  PerspectiveCamera,
  Raycaster,
  Vector2,
  Vector3,
} from "three";
import { pickGround } from "../lib/groundPick";
import { vector3ToLatLng, formatLatLng, geodeticLatitude } from "../lib/geo";
import {
  clampReadoutAboveFloor,
  placeReadout,
  type ReadoutBox,
} from "./readoutPlace";
import type {
  Admin1Region,
  CountryIndex,
  RegionIndex,
} from "../lib/countryIndex";
import type { HoverLineSource, HoverPointSource } from "../overlays/types";

// Hit radius around a point marker, in world units (about 0.69° on the unit
// globe). CSS-pixel markers do not pass their pixel size as this radius.
export const POINT_THRESHOLD = 0.012;

// Hit radius around a line, in world units. Tighter than the point threshold:
// plate linework spans the whole globe, so a generous radius would shadow the
// point markers sitting on top of it.
const LINE_THRESHOLD = 0.006;

// A marker hit may sit slightly beyond the earth hit near the limb (markers
// float just above the surface); anything farther than this is on the far
// side of the globe and ignored.
const FAR_SIDE_SLACK = 0.05;

/**
 * Coordinates and place name for a point on the unit globe.
 *
 * `point.lat` is the globe angle (geocentric), the same number the share
 * hash stores. Everyday maps and the Natural Earth borders are WGS84
 * geodetic latitude, about 0.2 degrees farther from the equator at
 * mid-latitudes. Convert once here, before the text and before either
 * lookup. Callers (the pointer ray and the keyboard aim) pass the globe
 * angle and must not convert again. Longitude is already the same on both.
 */
export function describeGroundPoint(
  point: { lat: number; lon: number },
  admin1: RegionIndex<Admin1Region> | undefined,
  country: CountryIndex | undefined
): string {
  const place = { lat: geodeticLatitude(point.lat), lon: point.lon };
  let text = formatLatLng(place);
  const region = admin1?.lookup(place.lat, place.lon);
  if (region) {
    text += ` · ${region.name}, ${region.country}`;
  } else {
    const name = country?.lookup(place.lat, place.lon);
    if (name) text += ` · ${name}`;
  }
  return text;
}

/**
 * The place under a point, once a lookup index is in. A province reads
 * "Paris, France", a country reads as itself, and open water reads
 * "Open ocean" only after the country index has loaded. Until then the
 * caller keeps the label hidden rather than inventing a name.
 */
/** How far a coarse coast may miss land before the pill says open ocean. */
const COAST_SNAP_KM = [8, 16, 28, 40] as const;

function wrapLon(lon: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return Object.is(wrapped, -0) ? 0 : wrapped;
}

/**
 * Natural Earth 110m coasts skip bays and reclaimed shore. A miss still
 * names the land a short way off, so a city on the water is not "Open ocean".
 */
function nearbyLandName(
  lat: number,
  lon: number,
  admin1: RegionIndex<Admin1Region> | undefined,
  country: CountryIndex | undefined
): string | null {
  let countryHit: string | null = null;
  for (const km of COAST_SNAP_KM) {
    for (let step = 0; step < 8; step += 1) {
      const angle = (step / 8) * Math.PI * 2;
      const lat2 = lat + (Math.cos(angle) * km) / 110.574;
      if (lat2 > 90 || lat2 < -90) continue;
      const cos = Math.cos((lat * Math.PI) / 180);
      const lon2 = wrapLon(
        lon + (Math.sin(angle) * km) / (111.32 * Math.max(0.2, Math.abs(cos)))
      );
      const region = admin1?.lookup(lat2, lon2);
      if (region) return `${region.name}, ${region.country}`;
      if (!countryHit) countryHit = country?.lookup(lat2, lon2) ?? null;
    }
    if (countryHit) return countryHit;
  }
  return countryHit;
}

export function groundPlaceName(
  point: { lat: number; lon: number },
  admin1: RegionIndex<Admin1Region> | undefined,
  country: CountryIndex | undefined
): string | null {
  if (!admin1 && !country) return null;
  const place = { lat: geodeticLatitude(point.lat), lon: point.lon };
  const region = admin1?.lookup(place.lat, place.lon);
  if (region) return `${region.name}, ${region.country}`;
  const name = country?.lookup(place.lat, place.lon);
  if (name) return name;
  const nearby = nearbyLandName(place.lat, place.lon, admin1, country);
  if (nearby) return nearby;
  return country ? "Open ocean" : null;
}

/**
 * Shows a small readout near the cursor for whatever point of the globe is
 * under it. Coordinates always, plus the country/territory once the lookup
 * index is available. Overlay point markers (cities, volcanoes) registered
 * via addPointSource take precedence with their own text. Hidden while
 * dragging (rotate/zoom) or off the globe.
 */
export class HoverInspector {
  private readonly raycaster = new Raycaster();
  private readonly ndc = new Vector2();
  private readonly scratch = new Vector3();
  private readonly sources: Array<() => HoverPointSource | undefined> = [];
  private readonly lineSources: Array<() => HoverLineSource | undefined> = [];
  private countryIndex: CountryIndex | undefined;
  private admin1Index: RegionIndex<Admin1Region> | undefined;
  private pointerDown = false;
  /** The point the keyboard is on, while the globe holds keyboard focus. */
  private aimed: { lat: number; lon: number } | undefined;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly camera: PerspectiveCamera,
    private readonly tooltip: HTMLElement,
    private readonly groundRadius: () => number
  ) {
    this.raycaster.params.Points.threshold = POINT_THRESHOLD;
    this.raycaster.params.Line.threshold = LINE_THRESHOLD;
    canvas.addEventListener("pointermove", (e) => this.onMove(e));
    canvas.addEventListener("pointerleave", () => this.hide());
    canvas.addEventListener("pointerdown", () => {
      this.pointerDown = true;
      this.hide();
    });
    window.addEventListener("pointerup", () => {
      this.pointerDown = false;
    });
  }

  setCountryIndex(index: CountryIndex): void {
    this.countryIndex = index;
  }

  setAdmin1Index(index: RegionIndex<Admin1Region>): void {
    this.admin1Index = index;
  }

  /** Country or region at a globe point, or null until a lookup has loaded. */
  placeName(point: { lat: number; lon: number }): string | null {
    return groundPlaceName(point, this.admin1Index, this.countryIndex);
  }

  /**
   * Register overlay markers to name on hover. Sources load lazily, so this
   * takes a getter that may return undefined until the overlay has data.
   */
  addPointSource(source: () => HoverPointSource | undefined): void {
    this.sources.push(source);
  }

  /**
   * Register overlay linework to name on hover (e.g. plate boundaries). Point
   * markers take precedence: a marker names one specific feature, while a line
   * only names the boundary it belongs to.
   */
  addLineSource(source: () => HoverLineSource | undefined): void {
    this.lineSources.push(source);
  }

  private onMove(event: PointerEvent): void {
    if (this.pointerDown) return; // don't distract while rotating/zooming

    const rect = this.canvas.getBoundingClientRect();
    this.ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);

    const ground = this.groundUnderRay();
    const marker = this.pickMarker(ground?.distance);
    if (marker) {
      this.show(marker, event.clientX, event.clientY);
      return;
    }
    if (!ground) {
      this.hide();
      return;
    }

    this.show(
      this.describe(vector3ToLatLng(ground.point)),
      event.clientX,
      event.clientY
    );
  }

  /**
   * Name a point of the globe: coordinates always, plus where they fall once
   * the lookup indexes are in. Prefer the province/state ("Ontario, Canada").
   * First-level admin is how field sites and records are organized. Fall
   * back to the country alone where admin-1 has no coverage (ocean, some
   * microstates), and to bare coordinates until the indexes lazy-load.
   *
   * Public because the pointer is not the only thing that aims at the globe:
   * `nameAim` falls back to this for the point the keyboard is on, and the two
   * must read identically. Both pass a unit-globe angle. The map latitude
   * conversion happens once inside {@link describeGroundPoint}.
   */
  describe(point: { lat: number; lon: number }): string {
    return describeGroundPoint(point, this.admin1Index, this.countryIndex);
  }

  /** Text for the nearest visible overlay marker under the cursor, if any. */
  private pickMarker(earthDistance: number | undefined): string | undefined {
    let best: { distance: number; text: string } | undefined;
    for (const get of this.sources) {
      const source = get();
      if (!source || !isShown(source.points)) continue;
      // A source that varies marker size in world units can pass its own
      // radius. Declaring one can only widen a hit region, never tighten it
      // below the aim these markers already accept. CSS-pixel markers (a
      // searched place, quakes, volcanoes, cities) do not: those sizes are
      // not world radii.
      this.raycaster.params.Points.threshold = Math.max(
        source.hitRadius ?? 0,
        POINT_THRESHOLD
      );
      // Intersections come back sorted nearest-first.
      for (const hit of this.raycaster.intersectObject(source.points, false)) {
        if (hit.index === undefined) continue;
        if (
          earthDistance !== undefined &&
          hit.distance > earthDistance + FAR_SIDE_SLACK
        ) {
          break; // this and everything after is behind the globe
        }
        if (best && hit.distance >= best.distance) break;
        const text = source.describe(hit.index);
        if (text) {
          best = { distance: hit.distance, text };
          break;
        }
      }
    }
    return best?.text ?? this.pickLine(earthDistance);
  }

  /** Text for the nearest visible overlay line under the cursor, if any. */
  private pickLine(earthDistance: number | undefined): string | undefined {
    let best: { distance: number; text: string } | undefined;
    for (const get of this.lineSources) {
      const source = get();
      if (!source || !isShown(source.lines)) continue;
      for (const hit of this.raycaster.intersectObject(source.lines, false)) {
        if (hit.index === undefined) continue;
        if (
          earthDistance !== undefined &&
          hit.distance > earthDistance + FAR_SIDE_SLACK
        ) {
          break; // this and everything after is behind the globe
        }
        if (best && hit.distance >= best.distance) break;
        // three.js reports the segment's FIRST vertex index; LineSegments
        // consumes two vertices per segment, so halving recovers the segment.
        const text = source.describe(hit.index / 2);
        if (text) {
          best = { distance: hit.distance, text };
          break;
        }
      }
    }
    return best?.text;
  }

  /**
   * Show the readout for the point the KEYBOARD is aiming at, anchored to the
   * middle of the canvas.
   *
   * The pointer carries its own aim: wherever the cursor is, that is the point,
   * and the readout follows it. A keyboard has no cursor — it turns the globe
   * under a fixed aim, the camera subpoint, which is exactly the middle of the
   * view and exactly what Enter charts. That point was never drawn or named, so
   * arrowing the globe reported nothing at all and the only way to find out
   * where you had arrived was to press Enter and read the probe that opened.
   * Anchoring here puts the same text the cursor gets on the point the keys are
   * actually on; `position()` then offsets it clear so the point stays visible.
   */
  aimAt(point: { lat: number; lon: number }): void {
    this.aimed = point;
    const rect = this.canvas.getBoundingClientRect();
    this.show(
      this.nameAim(point),
      rect.left + rect.width / 2,
      rect.top + rect.height / 2
    );
  }

  /**
   * Name whatever the KEYBOARD's aim is on — an overlay record when one is
   * under it, the coordinates otherwise. Exactly what the cursor gets.
   *
   * `describe` alone used to answer here, so the five registered sources —
   * cities, volcanoes, the earthquake magnitude bands, the user's location and
   * the plate linework — had no keyboard path at all: arrow a volcano into the
   * middle of the view and the readout gave its latitude, never that it was a
   * volcano, and the spoken aim said the same. That is 1,196 bundled GVP
   * volcanoes and the live USGS feed reachable by pointer alone.
   *
   * The aim is the ground point in the middle of the view. That point is at
   * NDC (0, 0), so the pointer's own hit test answers for the reticle
   * unchanged: same ground, same sources, same thresholds, same
   * marker-over-line precedence. Sharing the ray is what keeps the two
   * readouts from drifting.
   *
   * A record is named without moving the aim or qualifying it. The hit radius
   * is `POINT_THRESHOLD`, 0.012 world units (about 0.69° on the unit globe),
   * so a near miss stays unnamed and the reticle does not jump to the record.
   * Nor does naming one promise that Enter charts it:
   * the pointer has always named a marker while its click probed the raw
   * surface point under the cursor (see the probe's `pointerup`), and Enter
   * charts the subpoint the same way. The alternative — snapping the aim to
   * the record — would move the reticle off the point the arrow keys steer and
   * the hash records, which is the one thing about this aim that cannot move.
   */
  nameAim(point: { lat: number; lon: number }): string {
    this.ndc.set(0, 0);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const ground = this.groundUnderRay();
    const named = this.pickMarker(ground?.distance);
    if (named) return named;
    if (!ground) return this.describe(point);
    return this.describe(vector3ToLatLng(ground.point));
  }

  /**
   * The point of the drawn ground under the current ray.
   *
   * The radius comes from the same choice click, Near here, and the center
   * readout use. Up close that is the ellipsoid the camera is aimed at.
   * The unit sphere sits about 25 km outside it, and a tilted ray hits that
   * shell first, tens of kilometres toward the camera.
   */
  private groundUnderRay(): { point: Vector3; distance: number } | null {
    const hit = pickGround(
      this.raycaster.ray.origin,
      this.raycaster.ray.direction,
      this.groundRadius()
    );
    if (!hit) return null;
    this.scratch.copy(hit.point);
    return { point: this.scratch, distance: hit.distance };
  }

  /** Drop the keyboard aim — the globe has lost keyboard focus. */
  clearAim(): void {
    this.aimed = undefined;
    this.hide();
  }

  private show(text: string, x: number, y: number): void {
    this.tooltip.textContent = text;
    this.tooltip.classList.add("is-visible");
    this.tooltip.setAttribute("aria-hidden", "false");

    this.position(x, y);
  }

  /**
   * Place the readout near the cursor, flipping to the far side when that
   * would run past an edge, then clamping so a wide box stays on screen.
   * A zoomed city fills the corner under the wordmark, and the header does
   * not take the pointer, so a pill that would cover RoamingEye or the
   * search moves to the next clear row and asks the cards under it to drop.
   *
   * Offsets go to `transform`, not `left`/`top`: the box is `position: fixed`
   * with `width: auto`, so writing an offset to `left` also shrinks the space
   * it may lay out in, and the width read back on the next move would be the
   * width at the previous cursor position. Anchored at the origin, the
   * measurement below is always against the full viewport.
   */
  private position(x: number, y: number): void {
    const pad = 14;
    const width = this.tooltip.offsetWidth;
    const height = this.tooltip.offsetHeight;
    const placed = placeReadout({
      cursorX: x,
      cursorY: y,
      width,
      height,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      obstacles: this.chromeBoxes(),
      pad,
    });
    const root = document.documentElement;
    if (placed.stackFloor > 0) {
      root.style.setProperty("--top-stack-floor", `${placed.stackFloor}px`);
    } else {
      root.style.removeProperty("--top-stack-floor");
    }
    let top = placed.top;
    // On a narrow phone the expanded dock, the credits, and the drag hint
    // sit on the lower globe. Keep the pill above them, or hide it when
    // that row is gone.
    if (window.innerWidth <= 540) {
      const floor = this.phoneBottomFloor();
      if (floor !== null) {
        const clamped = clampReadoutAboveFloor({
          top,
          height,
          floor,
          pad,
        });
        if (!clamped.fits) {
          this.tooltip.classList.remove("is-visible");
          this.tooltip.setAttribute("aria-hidden", "true");
          return;
        }
        top = clamped.top;
      }
    }
    // Whole pixels. A fractional translate blurs the text.
    this.tooltip.style.transform = `translate(${placed.left}px, ${top}px)`;
  }

  /** Top of the phone dock or credits, whichever sits higher. */
  private phoneBottomFloor(): number | null {
    let floor = window.innerHeight;
    let found = false;
    for (const selector of [
      ".controls",
      ".attribution",
      ".overlay--bottom",
      ".explore__line",
    ]) {
      const el = document.querySelector(selector);
      if (!(el instanceof HTMLElement)) continue;
      const style = getComputedStyle(el);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        style.opacity === "0"
      ) {
        continue;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      floor = Math.min(floor, rect.top);
      found = true;
    }
    return found ? floor : null;
  }

  /**
   * Chrome the pill must not cover. The chart chip under the wordmark is
   * left out on purpose: it drops to `--top-stack-floor` instead, so the
   * pill can sit between the name and that chip. A chart parked on the
   * right (the phone close-up) stays put and the pill goes around it.
   */
  private chromeBoxes(): ReadoutBox[] {
    const boxes: ReadoutBox[] = [];
    const take = (el: Element | null): void => {
      if (!(el instanceof HTMLElement)) return;
      const style = getComputedStyle(el);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        style.opacity === "0"
      ) {
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      boxes.push({
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
      });
    };
    take(document.querySelector(".brand"));
    take(document.querySelector(".search"));
    take(document.querySelector(".actions"));
    take(document.querySelector("#study-chip.is-visible"));
    const chart = document.querySelector(".probe.is-open.is-photo-chip");
    if (chart instanceof HTMLElement) {
      const rect = chart.getBoundingClientRect();
      if (rect.left > window.innerWidth * 0.45) take(chart);
    }
    return boxes;
  }

  /**
   * Take the readout down — unless the keyboard is still aiming, in which case
   * fall back to its point rather than blanking. Every pointer path that hides
   * (cursor off the globe, cursor pressed to drag) says nothing about the
   * keyboard, and a user who is arrowing with a hand resting on the mouse
   * should not lose the readout to a stray pointer event.
   */
  private hide(): void {
    if (this.aimed) {
      this.aimAt(this.aimed);
      return;
    }
    document.documentElement.style.removeProperty("--top-stack-floor");
    this.tooltip.classList.remove("is-visible");
    this.tooltip.setAttribute("aria-hidden", "true");
  }
}

/** Overlays toggle visibility on their group, so check the whole ancestry. */
function isShown(object: Object3D): boolean {
  for (let o: Object3D | null = object; o; o = o.parent) {
    if (!o.visible) return false;
  }
  return true;
}
