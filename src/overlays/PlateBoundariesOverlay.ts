import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  type PerspectiveCamera,
} from "three";
import { fetchJson } from "../lib/net";
import { plainPlateSegmentLabel } from "../lib/platePlainLabel";
import { plateBoundaryRenderGeometry } from "../lib/plateBoundaryRendering";
import { PLATE_EDGE_COLOR } from "../lib/plateStyle";
import { parsePlateBoundaries } from "../lib/plates";
import { ICONS } from "../ui/icons";
import { haloLineMesh, setHaloResolution } from "./haloLines";
import {
  GLOBE_RADIUS,
  once,
  type HoverLineSource,
  type MapOverlay,
} from "./types";

/**
 * Tectonic plate boundaries (Bird 2003). Together with the earthquakes and
 * volcanoes overlays this is the intro-geology picture: seismicity and
 * volcanism lining up along the plate edges.
 *
 * All boundaries are flattened into a single LineSegments for one draw call
 * (same approach as BordersOverlay).
 */
export class PlateBoundariesOverlay implements MapOverlay {
  readonly id = "plates";
  readonly label = "Earth's plates";
  readonly detail = "Where Earth's plates meet";
  readonly icon = ICONS.plates;
  readonly object = new Group();

  /**
   * Names the plate pair of a hovered boundary once the linework has loaded.
   * Undefined until then, matching the other overlays' lazy hover sources.
   */
  hoverSource: HoverLineSource | undefined;

  constructor(
    // BASE_URL-aware so the fetch works when the site is hosted on a subpath.
    private readonly url = `${import.meta.env.BASE_URL}data/plate-boundaries.geojson`,
    private readonly radius = GLOBE_RADIUS * 1.003
  ) {
    this.object.visible = false;
    // Same order as country borders, above Today's Earth. The mesh
    // order still draws plate edges above those lines.
    this.object.renderOrder = 2;
  }

  private readonly loadOnce = once(() => this.load());

  ensureLoaded(): Promise<void> {
    return this.loadOnce();
  }

  update(_camera: PerspectiveCamera, viewportHeightPx: number): void {
    setHaloResolution(this.object, window.innerWidth, viewportHeightPx);
  }

  private async load(): Promise<void> {
    const boundaries = parsePlateBoundaries(await fetchJson<unknown>(this.url));

    // A screen-space stroke with a dark edge, so the line stays smooth on
    // dark ocean and on bright land. A one-pixel WebGL line was jagged and
    // vanished under the imagery.
    const mesh = haloLineMesh(
      boundaries.map((boundary) => boundary.points),
      this.radius,
      { widthPx: 2.6, core: PLATE_EDGE_COLOR, halo: 0x1a1008 }
    );
    if (mesh) {
      mesh.renderOrder = 3;
      this.object.add(mesh);
    }

    // The ownership index is what lets a hovered segment name its plate pair
    // again after every boundary is flattened into one draw call. The lines
    // stay invisible. The stroke above is what the visitor sees.
    const { positions, segmentBoundaries } = plateBoundaryRenderGeometry(
      boundaries,
      this.radius
    );

    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    const material = new LineBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const lines = new LineSegments(geometry, material);
    this.object.add(lines);
    this.hoverSource = {
      lines,
      describe: (segmentIndex) =>
        plainPlateSegmentLabel(boundaries, segmentBoundaries, segmentIndex),
    };
  }
}
