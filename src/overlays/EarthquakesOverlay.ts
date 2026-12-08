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
import {
  GLOBE_RADIUS,
  once,
  type HoverPointSource,
  type MapOverlay,
  type OverlaySelection,
} from "./types";
import { pickMarkers } from "./markerPick";
import { DataDelayNotice } from "../ui/DataDelayNotice";
import { ICONS } from "../ui/icons";
import { earthquakeCard } from "../lib/earthquakeCard";
import { geodeticLatLngToVector3 } from "../lib/geo";
import { loadEarthquakeFeed, usgsFdsnMonthUrl } from "../lib/earthquakes";
import { fetchJson } from "../lib/net";
import type { CityPoint } from "../lib/nearestCity";
import {
  parseEarthquakeFeedSnapshot,
  depthClass,
  formatEarthquakeObservation,
  DEPTH_CLASS_COLORS,
  MAGNITUDE_SIZE_BUCKETS,
  quakesMatching,
  USGS_FEED_URL,
  type DepthClass,
  type Earthquake,
  type EarthquakeFeedSnapshot,
} from "../lib/earthquakes";

/**
 * Live seismicity: the last 30 days of M4.5+ earthquakes from the USGS feed.
 *
 * Marker size scales with magnitude (three buckets so we can keep cheap
 * PointsMaterials) and color encodes hypocenter depth using the seismological
 * convention: shallow = red, intermediate = amber, deep = blue. Together they
 * trace plate boundaries and subduction zones — the geology audience's map.
 * The hex values live in lib/earthquakes.ts, shared with the legend key.
 */

const DEPTH_COLORS = Object.fromEntries(
  Object.entries(DEPTH_CLASS_COLORS).map(([k, hex]) => [k, new Color(hex)])
) as Record<DepthClass, Color>;

/**
 * Magnitude buckets → point diameter in CSS pixels, largest first.
 * Shared with the legend key (lib/earthquakes.ts) exactly as the depth colors
 * are, so the sizes on the globe and the sizes in the key stay one definition.
 * Drawn with size attenuation off: a world-unit size grew as the camera
 * approached the ground, and these numbers are pixels, not scene units.
 */
const SIZE_BUCKETS = MAGNITUDE_SIZE_BUCKETS;

/** Maximum number of point sources exposed for hover inspection. */
export const EARTHQUAKE_HOVER_SOURCE_COUNT = SIZE_BUCKETS.length;

function bucketFor(magnitude: number): (typeof SIZE_BUCKETS)[number] {
  return SIZE_BUCKETS.find((b) => magnitude >= b.min) ?? SIZE_BUCKETS[2];
}

export class EarthquakesOverlay implements MapOverlay {
  readonly id = "quakes";
  readonly label = "Earthquakes";
  readonly detail = "Last 30 days (live)";
  readonly icon = ICONS.quakes;
  readonly object = new Group();

  /** One hover source per magnitude-size bucket, in rendered point order. */
  readonly hoverSources: Array<HoverPointSource | undefined> = new Array(
    SIZE_BUCKETS.length
  );
  private feedSnapshot: EarthquakeFeedSnapshot | null = null;
  private readonly delay = new DataDelayNotice();
  private readonly markerClouds: { points: Points; quakes: Earthquake[] }[] =
    [];
  /** Major cities, for "how far" when the USGS place has no distance. */
  private cities: CityPoint[] | null = null;
  /**
   * While an answer is up, only these events are drawn. Null keeps the
   * whole loaded month, which is what the layer's own label describes.
   */
  private answerWanted:
    | readonly {
        time: number;
        lat: number;
        lon: number;
      }[]
    | null = null;
  private ringTexture: Texture | null = null;
  private depthNote: (depthKm: number) => string | null = () => null;
  private networkNote: (quake: Earthquake) => string | null = () => null;

  constructor(
    private readonly url = USGS_FEED_URL,
    private readonly radius = GLOBE_RADIUS * 1.006
  ) {
    this.object.visible = false;
  }

  private readonly loadOnce = once(() => this.load());

  ensureLoaded(): Promise<void> {
    return this.loadOnce();
  }

  update(): void {
    this.delay.render(
      {
        feed: "earthquakes",
        updatedAt: this.feedSnapshot?.metadata.generatedTime ?? null,
      },
      this.object.visible
    );
  }

  /** The source-aware snapshot retained after a successful fetch and parse. */
  get snapshot(): EarthquakeFeedSnapshot | null {
    return this.feedSnapshot;
  }

  /** Quakes already parsed from the summary feed. Empty until loaded. */
  nearbyBundle(): { quakes: Earthquake[] } {
    return { quakes: this.shownEvents() };
  }

  /**
   * Draw only the quakes an answer just counted. Pass null to put the
   * whole month back, which is the layer the menu describes.
   */
  showForAnswer(
    wanted: readonly { time: number; lat: number; lon: number }[] | null
  ): void {
    this.answerWanted = wanted;
    if (this.feedSnapshot) this.paint(this.shownEvents());
  }

  private shownEvents(): Earthquake[] {
    return quakesMatching(this.feedSnapshot?.events ?? [], this.answerWanted);
  }

  private async load(): Promise<void> {
    const citiesUrl = `${import.meta.env.BASE_URL}data/cities.json`;
    const [depthMod, networkMod, citiesMod, feed, cityJson] = await Promise.all(
      [
        import("../lib/seismicFixedDepth"),
        import("../lib/seismicNetworkGeometry"),
        import("../lib/cities"),
        loadEarthquakeFeed({ urls: [this.url, usgsFdsnMonthUrl()] }),
        fetchJson<unknown>(citiesUrl).catch(() => null),
      ]
    );
    const { reportedDepthBasisNote } = depthMod;
    const { networkGeometryNote } = networkMod;
    this.cities = cityJson ? citiesMod.parseCityList(cityJson) : [];
    this.depthNote = reportedDepthBasisNote;
    this.networkNote = networkGeometryNote;
    this.feedSnapshot = parseEarthquakeFeedSnapshot(feed);
    this.paint(this.shownEvents());
  }

  private clearMarkers(): void {
    for (const cloud of this.markerClouds) {
      this.object.remove(cloud.points);
      cloud.points.geometry.dispose();
      const material = cloud.points.material;
      if (!Array.isArray(material)) material.dispose();
    }
    this.markerClouds.length = 0;
    this.hoverSources.fill(undefined);
  }

  private paint(quakes: readonly Earthquake[]): void {
    this.clearMarkers();
    for (const [bucketIndex, bucket] of SIZE_BUCKETS.entries()) {
      const inBucket = quakes.filter((q) => bucketFor(q.magnitude) === bucket);
      if (inBucket.length === 0) continue;
      const points = this.buildPoints(inBucket, bucket.size);
      this.object.add(points);
      this.markerClouds.push({ points, quakes: inBucket });
      this.hoverSources[bucketIndex] = {
        points,
        // Size is a CSS-pixel diameter, not a world radius. The shared hover
        // threshold stays in world units; using size/2 here would make every
        // quake a planet-sized hit target.
        describe: (pointIndex) => {
          const quake = inBucket[pointIndex];
          if (!quake) return undefined;
          // The marker's color already asserts a depth class. Where the feed's
          // depth is one of the conventional operator defaults, say so rather
          // than let the readout imply an independently resolved hypocenter.
          //
          // A station gap past the one threshold USGS publishes qualifies the
          // whole location solution — the place and the depth together, and so
          // the marker's own position — which is strictly more than the
          // default-depth clause says. So it takes the slot when both apply,
          // rather than trailing a second qualifier on one readout.
          const note = this.networkNote(quake) ?? this.depthNote(quake.depthKm);
          const observation = formatEarthquakeObservation(quake);
          return note ? `${observation} · ${note}` : observation;
        },
      };
    }
  }

  pick(
    x: number,
    y: number,
    camera: PerspectiveCamera,
    width: number,
    height: number
  ): OverlaySelection | null {
    if (!this.object.visible || this.markerClouds.length === 0) return null;
    const hit = pickMarkers(
      this.markerClouds.map((cloud) => cloud.points),
      camera,
      x,
      y,
      width,
      height
    );
    if (!hit) return null;
    const quake = this.markerClouds[hit.cloud]?.quakes[hit.index];
    if (!quake) return null;
    const card = earthquakeCard(quake, Date.now(), this.cities);
    const sourceId = quake.sourceRecord?.id;
    return {
      id: sourceId
        ? `quake:${sourceId}`
        : `quake:${quake.time}:${quake.lat.toFixed(3)}:${quake.lon.toFixed(3)}`,
      title: card.title,
      lat: quake.lat,
      lon: quake.lon,
      x: hit.x,
      y: hit.y,
      z: hit.z,
      screenDist: hit.screenDist,
      fields: card.fields,
      note: card.note,
    };
  }

  private ring(): Texture {
    return (this.ringTexture ??= makeRingTexture());
  }

  private buildPoints(quakes: readonly Earthquake[], size: number): Points {
    const positions: number[] = [];
    const colors: number[] = [];
    for (const q of quakes) {
      const v = geodeticLatLngToVector3(q.lat, q.lon, this.radius);
      positions.push(v.x, v.y, v.z);
      const c = DEPTH_COLORS[depthClass(q.depthKm)];
      colors.push(c.r, c.g, c.b);
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));

    const material = new PointsMaterial({
      size,
      vertexColors: true,
      sizeAttenuation: false,
      map: this.ring(),
      transparent: true,
      depthWrite: false,
    });
    return new Points(geometry, material);
  }
}

/** A soft ring sprite so overlapping epicenters read as clusters, not blobs. */
function makeRingTexture(): Texture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const half = size / 2;
    const g = ctx.createRadialGradient(half, half, 0, half, half, half);
    g.addColorStop(0, "rgba(255,255,255,0.9)");
    g.addColorStop(0.45, "rgba(255,255,255,0.65)");
    g.addColorStop(0.7, "rgba(255,255,255,0.25)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
