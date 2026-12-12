import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Group,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  Texture,
  Vector3,
} from "three";
import { cityCard } from "../lib/cityCard";
import {
  ellipsoidRadiusUnits,
  metresAboveEllipsoid,
  nadirMetresPerPixel,
} from "../lib/cameraZoom";
import {
  geodeticLatLngToVector3,
  globeLatitude,
  vector3ToLatLng,
} from "../lib/geo";
import { fetchJson } from "../lib/net";
import {
  parseCityList,
  cityHoverLabel,
  cityLabelsToKeep,
  cityNameHandoff,
  labelOpacity,
  labelTiltBoost,
  LABEL_COUNT,
  type City,
  type CityLabelBox,
} from "../lib/cities";
import { formatCityClock, offsetFromLongitude } from "../lib/zoneClock";
import { MARKER_CSS_PX } from "../scene/markerScale";
import { ICONS } from "../ui/icons";
import { pickMarkers } from "./markerPick";
import {
  GLOBE_RADIUS,
  once,
  type HoverPointSource,
  type MapOverlay,
  type OverlaySelection,
} from "./types";

/** A label must face the camera at least this much to show (hides the limb). */
const FRONT_FACING_DOT = 0.25;
/**
 * Metres-scale lift above the ellipsoid photograph, in globe radii.
 * About 130 m: under the 250 m camera floor, so a street view does not
 * look up at the name, and enough that the dot is not coplanar with the
 * mesh. The orbital photo uses the constructor radius instead (1.004),
 * which clears the science sphere. A 25 km float on the close photograph
 * draws the city a few hundred pixels above the ground.
 */
const TERRAIN_LIFT = 0.00002;

interface CityLabel {
  el: HTMLSpanElement;
  position: Vector3;
  /** Unit surface normal at the city — for the far-side test. */
  normal: Vector3;
}

/**
 * Major populated places from Natural Earth (public domain), as glowing dots.
 * At close zoom the biggest cities get DOM name labels, projected to screen
 * space each frame and hidden on the globe's far side.
 */
export class CitiesOverlay implements MapOverlay {
  readonly id = "cities";
  readonly label = "Cities";
  readonly icon = ICONS.cities;
  readonly object = new Group();

  /** Set once loaded. Lets the HoverInspector name the dot under the cursor. */
  hoverSource: HoverPointSource | undefined;
  private markers: Points | null = null;
  private cities: readonly City[] = [];

  private labelLayer: HTMLDivElement | undefined;
  private labels: CityLabel[] = [];
  private readonly projected = new Vector3();
  private readonly cameraDir = new Vector3();
  /** Which photograph the dots are pinned to. The orbital sphere until told. */
  private anchor: "sphere" | "terrain" = "sphere";

  constructor(
    // BASE_URL-aware so the fetch works when the site is hosted on a subpath.
    private readonly url = `${import.meta.env.BASE_URL}data/cities.json`,
    private readonly radius = GLOBE_RADIUS * 1.004
  ) {
    this.object.visible = false;
    // Same order as country borders, above Today's Earth. City dots
    // use a later mesh order so they stay above the lines.
    this.object.renderOrder = 2;
  }

  private readonly loadOnce = once(() => this.load());

  ensureLoaded(): Promise<void> {
    return this.loadOnce();
  }

  /** Cities already parsed. Empty until loaded. */
  nearbyBundle(): { cities: readonly City[] } {
    return { cities: this.cities };
  }

  /** Project the label positions for the current view (render-loop hook). */
  update(
    camera: PerspectiveCamera,
    viewportHeightPx: number,
    pitchDeg = 0,
    anchor: "sphere" | "terrain" = this.anchor
  ): void {
    if (anchor !== this.anchor) {
      this.anchor = anchor;
      this.reposition();
    }
    const layer = this.labelLayer;
    if (!layer) return;
    const eye = vector3ToLatLng(camera.position);
    const altitude = Math.max(
      1,
      metresAboveEllipsoid(camera.position.length(), eye.lat)
    );
    // Overhead resolution, not the tilted one. A 60 degree tilt halves the
    // oblique figure and would hide the city name at 170 km, which is still
    // a city overview. Street scale is what should hand the name off, and
    // the tilt boost below keeps it readable once the view pitches.
    const metresPerPixel = nadirMetresPerPixel(
      altitude,
      viewportHeightPx,
      camera.fov
    );
    const opacity = this.object.visible
      ? labelOpacity(camera.position.length()) *
        cityNameHandoff(metresPerPixel) *
        labelTiltBoost(pitchDeg)
      : 0;
    if (opacity === 0) {
      layer.hidden = true;
      return;
    }
    layer.hidden = false;
    layer.style.opacity = Math.min(1, opacity).toFixed(2);
    layer.classList.toggle("city-labels--tilted", pitchDeg >= 5);

    const width = window.innerWidth;
    this.cameraDir.copy(camera.position).normalize();
    const fontPx = pitchDeg >= 5 ? 13 : 12;
    const pending: {
      el: HTMLSpanElement;
      box: CityLabelBox;
      x: number;
      y: number;
    }[] = [];
    for (const label of this.labels) {
      const facing = label.normal.dot(this.cameraDir) > FRONT_FACING_DOT;
      if (!facing) {
        label.el.hidden = true;
        continue;
      }
      this.projected.copy(label.position).project(camera);
      const x = ((this.projected.x + 1) / 2) * width;
      const y = ((1 - this.projected.y) / 2) * viewportHeightPx;
      const text = label.el.textContent ?? "";
      const boxWidth = Math.ceil(text.length * fontPx * 0.58) + 16;
      const boxHeight = fontPx + 8;
      pending.push({
        el: label.el,
        x,
        y,
        box: {
          x: x - boxWidth / 2,
          y: y - boxHeight * 1.35,
          width: boxWidth,
          height: boxHeight,
        },
      });
    }
    const keep = cityLabelsToKeep(pending.map((item) => item.box));
    pending.forEach((item, index) => {
      const shown = keep[index] === true;
      item.el.hidden = !shown;
      if (!shown) return;
      item.el.style.transform = `translate(-50%, -130%) translate(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px)`;
    });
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
    const city = this.cities[hit.index];
    if (!city) return null;
    // hit is the globe position of the dot (the ring uses it). lat and lon
    // stay the catalog's geodetic values. Hover text comes from the city
    // record, not from converting the dot back with vector3ToLatLng.
    const clock = formatCityClock(Date.now(), offsetFromLongitude(city.lon));
    const card = cityCard(city, clock);
    return {
      id: `city:${city.name}:${city.lat.toFixed(3)}:${city.lon.toFixed(3)}`,
      title: card.title,
      lat: city.lat,
      lon: city.lon,
      x: hit.x,
      y: hit.y,
      z: hit.z,
      screenDist: hit.screenDist,
      fields: card.fields,
    };
  }

  private async load(): Promise<void> {
    const cities = parseCityList(await fetchJson<unknown>(this.url));

    const positions: number[] = [];
    for (const c of cities) {
      const v = this.place(c.lat, c.lon);
      positions.push(v.x, v.y, v.z);
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    const material = new PointsMaterial({
      color: 0xf4fbff,
      // CSS pixels. Attenuation on would grow this with zoom, the same way
      // the search pin used to, and three.js already accounts for pixel ratio.
      size: MARKER_CSS_PX,
      sizeAttenuation: false,
      map: makeDotTexture(),
      transparent: true,
      depthWrite: false,
      // Draw just in front of the photograph so a coplanar dot does not flicker.
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const points = new Points(geometry, material);
    points.renderOrder = 4;
    this.markers = points;
    this.cities = cities;
    this.object.add(points);
    this.hoverSource = {
      points,
      describe: (index) =>
        cities[index] ? cityHoverLabel(cities[index]) : undefined,
    };

    // Name labels for the biggest cities (the file is sorted by population).
    const layer = document.createElement("div");
    layer.className = "city-labels";
    layer.hidden = true;
    layer.setAttribute("aria-hidden", "true");
    for (const city of cities.slice(0, LABEL_COUNT)) {
      const el = document.createElement("span");
      el.className = city.capital
        ? "city-label city-label--capital"
        : "city-label";
      el.textContent = city.name;
      el.hidden = true;
      layer.appendChild(el);
      const position = this.place(city.lat, city.lon);
      this.labels.push({
        el,
        position,
        normal: position.clone().normalize(),
      });
    }
    (document.querySelector("#app") ?? document.body).appendChild(layer);
    this.labelLayer = layer;
  }

  /**
   * Where a city dot and its name sit.
   *
   * Natural Earth stores geodetic latitude. The search pin and the camera
   * use the globe angle (the same conversion CityLabelLayer applies), so the
   * name would otherwise float north of the pin. `city.lat` itself stays
   * geodetic for cards, distances, local time, hover text, and selection.
   * Placement goes through the shared helper so it cannot drift from the
   * other flat layers.
   *
   * The radius follows the photograph. From orbit that is the science sphere.
   * Up close the photograph is the scaled ellipsoid, and a dot left on the
   * sphere sits hundreds of pixels above the city.
   */
  private place(lat: number, lon: number): Vector3 {
    const radius =
      this.anchor === "terrain"
        ? ellipsoidRadiusUnits(globeLatitude(lat)) + TERRAIN_LIFT
        : this.radius;
    return geodeticLatLngToVector3(lat, lon, radius);
  }

  /** Move dots and names onto the current photograph. */
  private reposition(): void {
    if (!this.markers) return;
    const attr = this.markers.geometry.getAttribute("position");
    this.cities.forEach((city, index) => {
      const v = this.place(city.lat, city.lon);
      attr.setXYZ(index, v.x, v.y, v.z);
    });
    attr.needsUpdate = true;
    for (let i = 0; i < this.labels.length; i++) {
      const city = this.cities[i];
      const label = this.labels[i];
      if (!city || !label) continue;
      label.position.copy(this.place(city.lat, city.lon));
      label.normal.copy(label.position).normalize();
    }
  }
}

function makeDotTexture(): Texture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const center = size / 2;
    ctx.fillStyle = "rgba(6, 8, 12, 0.96)";
    ctx.beginPath();
    ctx.arc(center, center, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,1)";
    ctx.beginPath();
    ctx.arc(center, center, 18, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
