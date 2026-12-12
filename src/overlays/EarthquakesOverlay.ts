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
import {
  answerMarkerPx,
  answerRingPx,
  biggestQuakeIndex,
} from "../ask/quakeMarkers";
import { earthquakeCard } from "../lib/earthquakeCard";
import { setLabelMarks } from "../lib/labelMarks";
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
  /** Cinematic marks for the events an answer counted. Null on the month layer. */
  private glow: {
    tick(nowMs: number): void;
    dispose(): void;
    points: Points;
    quakes: readonly Earthquake[];
  } | null = null;
  private glowToken = 0;

  constructor(
    private readonly url = USGS_FEED_URL,
    private readonly radius = GLOBE_RADIUS * 1.006
  ) {
    this.object.visible = false;
    // Today's Earth is its own group, drawn after every group still at
    // the default order, so the photo was covering these marks. Paint
    // the quakes after that photo. Place names stay above them.
    this.object.renderOrder = 2;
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
    this.glow?.tick(performance.now());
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
    this.glowToken += 1;
    this.clearGlow();
    if (!wanted) setLabelMarks([]);
    if (!this.feedSnapshot) return;
    const events = this.shownEvents();
    this.paint(events);
    if (!wanted || events.length === 0) {
      setLabelMarks([]);
      return;
    }
    const biggest = biggestQuakeIndex(events.map((event) => event.magnitude));
    setLabelMarks(
      events.map((event, index) => ({
        lat: event.lat,
        lon: event.lon,
        radiusPx:
          (index === biggest
            ? answerRingPx(event.magnitude)
            : answerMarkerPx(event.magnitude)) * 0.5,
      }))
    );
    const token = this.glowToken;
    // The glow chunk stays off the first script. The small pins stand in
    // until it arrives, then the counted events replace them.
    void import("./quakeGlow").then(({ mountQuakeGlow }) => {
      if (token !== this.glowToken) return;
      this.clearMarkers();
      const glow = mountQuakeGlow(this.object, events, this.radius, Date.now());
      if (!glow) return;
      this.glow = glow;
      this.hoverSources[0] = {
        points: glow.points,
        describe: (pointIndex) => this.describeQuake(glow.quakes[pointIndex]),
      };
    });
  }

  private clearGlow(): void {
    const glow = this.glow;
    this.glow = null;
    glow?.dispose();
  }

  /**
   * One location-quality clause. A station gap covers the place and the
   * depth, so it wins when a default depth would also apply.
   */
  private describeQuake(quake: Earthquake | undefined): string | undefined {
    if (!quake) return undefined;
    const note = this.networkNote(quake) ?? this.depthNote(quake.depthKm);
    const observation = formatEarthquakeObservation(quake);
    return note ? `${observation} · ${note}` : observation;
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
        describe: (pointIndex) => this.describeQuake(inBucket[pointIndex]),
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
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    const points = new Points(geometry, material);
    points.renderOrder = 4;
    return points;
  }
}

/**
 * A ring with a dark rim and a dark centre. Vertex colour tints the white
 * band, and the rim stays dark, so the mark reads on bright land and on
 * the ocean.
 */
function makeRingTexture(): Texture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const center = size / 2;
    const disc = (radius: number, color: string): void => {
      ctx.beginPath();
      ctx.arc(center, center, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    };
    disc(30, "rgba(6, 8, 12, 0.96)");
    disc(22, "rgba(255,255,255,1)");
    disc(8, "rgba(6, 8, 12, 0.96)");
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
