import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineLoop,
  Material,
  PerspectiveCamera,
  Raycaster,
  Vector2,
} from "three";
import { pickGround } from "../lib/groundPick";
import { geodeticLatLngToVector3, type LatLng } from "../lib/geo";
import { dragBounds, boundsUsable } from "../lib/probe";
import type { Bounds } from "../lib/imagery";
import { GLOBE_RADIUS } from "../overlays/types";

/** Segments per rectangle edge, so the outline hugs the sphere's curvature. */
const EDGE_SEGMENTS = 24;
const OUTLINE_RADIUS = GLOBE_RADIUS * 1.006;

/** What a keyboard corner press did, so the host can say so in the HUD. */
export type CornerOutcome = "anchored" | "completed" | "rejected";

/**
 * "Draw a study region" interaction: while armed, a pointer drag on the globe
 * sweeps out a lat/lon bounding box, outlined live on the surface. On release
 * the box goes to `onComplete` (unless it was a stray click); the outline
 * stays up until `clear()`. It marks what an open region chart refers to.
 *
 * The host disables OrbitControls while armed (see onModeChange), so the drag
 * belongs to the drawer alone.
 *
 * A drag is two corners and the travel between them, which a keyboard cannot
 * express in one gesture, so `markCorner`/`stretchTo` split it into the two
 * corners alone, taken from wherever the arrow keys have aimed the camera.
 */
export class RegionDrawer {
  readonly object = new Group();

  private readonly raycaster = new Raycaster();
  private readonly ndc = new Vector2();
  private armed = false;
  private anchor: LatLng | undefined;
  private outline: LineLoop | undefined;
  /** Hidden once the close-up photo is up, so the box line is not on the picture. */
  private outlineHidden = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly camera: PerspectiveCamera,
    private readonly callbacks: {
      /** Fired when the drawer arms or disarms. Disable OrbitControls while on. */
      onModeChange: (armed: boolean) => void;
      onComplete: (bounds: Bounds) => void;
      /** A drag that never grew into a box. Draw mode stays on. */
      onTooSmall?: () => void;
      /** Same ground radius hover, click, and the center readout use. */
      groundRadius: () => number;
    }
  ) {
    canvas.addEventListener("pointerdown", (e) => this.onDown(e));
    canvas.addEventListener("pointermove", (e) => this.onMove(e));
    window.addEventListener("pointerup", (e) => this.onUp(e));
    window.addEventListener("pointercancel", (e) => this.onCancel(e));
  }

  /** Whether the drawer currently owns pointer input. */
  get active(): boolean {
    return this.armed;
  }

  /** Arm or disarm draw mode (the "Draw region" button). */
  setArmed(on: boolean): void {
    if (on === this.armed) return;
    this.armed = on;
    this.anchor = undefined;
    this.canvas.style.cursor = on ? "crosshair" : "";
    this.callbacks.onModeChange(on);
  }

  /** Whether a first corner is down and the box is waiting on its opposite. */
  get anchored(): boolean {
    return this.armed && this.anchor !== undefined;
  }

  /**
   * Keyboard equivalent of `pointermove`: with a corner already down, stretch
   * the box out to `point`. The arrow keys steer the camera, so its subpoint
   * is the keyboard's cursor, and this is what makes the outline follow it.
   */
  stretchTo(point: LatLng): void {
    if (!this.anchored) return;
    this.showOutline(dragBounds(this.anchor as LatLng, point));
  }

  /**
   * Keyboard equivalent of the drag: the first press puts a corner down at
   * `point`, the second takes the box.
   *
   * A rejected second corner keeps the first one. One arrow press moves in a
   * single axis, so the box a user gets by pressing Enter, arrow, Enter is
   * flat and unusable, and dropping them back out of draw mode for it would
   * punish the likeliest honest mistake. They stay armed and are told to turn
   * further, which is the one thing that fixes it.
   */
  markCorner(point: LatLng): CornerOutcome {
    if (!this.armed) return "rejected";
    if (!this.anchor) {
      this.clear();
      this.anchor = point;
      return "anchored";
    }
    this.showOutline(dragBounds(this.anchor, point));
    const bounds = this.outline?.userData.bounds as Bounds | undefined;
    if (!bounds || !boundsUsable(bounds)) {
      this.clear();
      return "rejected";
    }
    this.setArmed(false);
    this.callbacks.onComplete(bounds);
    return "completed";
  }

  /**
   * Draw the outline for a region that arrived without a drag, such as a shared link
   * restoring the box its chart is a mean over. The caption says "mean over"
   * those corners, so the corners have to be on the globe to match.
   */
  show(bounds: Bounds): void {
    this.showOutline(bounds);
  }

  /**
   * Hide the box line while the close-up photo is up, or show it again
   * when that photo closes. The box itself stays, so the chart still
   * knows its corners.
   */
  setOutlineHidden(hidden: boolean): void {
    this.outlineHidden = hidden;
    if (this.outline) this.outline.visible = !hidden;
  }

  /** Remove the drawn outline (the region's chart was dismissed). */
  clear(): void {
    if (!this.outline) return;
    this.object.remove(this.outline);
    this.outline.geometry.dispose();
    (this.outline.material as Material).dispose();
    this.outline = undefined;
  }

  private onDown(event: PointerEvent): void {
    if (!this.armed) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const hit = this.pick(event);
    if (!hit) return;
    event.preventDefault();
    try {
      this.canvas.setPointerCapture(event.pointerId);
    } catch {
      // Capture is optional. Window pointerup still finishes the box.
    }
    this.clear();
    this.anchor = hit;
  }

  private onMove(event: PointerEvent): void {
    if (!this.armed || !this.anchor) return;
    const hit = this.pick(event);
    if (!hit) return;
    this.showOutline(dragBounds(this.anchor, hit));
  }

  private onUp(event?: PointerEvent): void {
    if (!this.armed || !this.anchor) return;
    if (event) this.releasePointer(event);
    const bounds = this.outline?.userData.bounds as Bounds | undefined;
    this.anchor = undefined;
    if (bounds && boundsUsable(bounds)) {
      this.setArmed(false);
      this.callbacks.onComplete(bounds);
      return;
    }
    this.clear(); // a stray tap or a box that is still too small
    this.callbacks.onTooSmall?.();
  }

  private onCancel(event: PointerEvent): void {
    if (!this.armed) return;
    this.releasePointer(event);
    this.anchor = undefined;
    this.clear();
  }

  private releasePointer(event: PointerEvent): void {
    if (!this.canvas.hasPointerCapture?.(event.pointerId)) return;
    try {
      this.canvas.releasePointerCapture(event.pointerId);
    } catch {
      // The pointer may already be gone.
    }
  }

  private pick(event: PointerEvent): LatLng | undefined {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    return pickGround(
      this.raycaster.ray.origin,
      this.raycaster.ray.direction,
      this.callbacks.groundRadius()
    )?.place;
  }

  private showOutline(bounds: Bounds): void {
    this.clear();
    const positions: number[] = [];
    const push = (lat: number, lon: number): void => {
      const v = geodeticLatLngToVector3(lat, lon, OUTLINE_RADIUS);
      positions.push(v.x, v.y, v.z);
    };
    // Four edges, each curved along the sphere: S edge W→E, E edge S→N,
    // N edge E to W, W edge N to S, a closed loop.
    for (let i = 0; i < EDGE_SEGMENTS; i++) {
      const t = i / EDGE_SEGMENTS;
      push(bounds.south, bounds.west + t * (bounds.east - bounds.west));
    }
    for (let i = 0; i < EDGE_SEGMENTS; i++) {
      const t = i / EDGE_SEGMENTS;
      push(bounds.south + t * (bounds.north - bounds.south), bounds.east);
    }
    for (let i = 0; i < EDGE_SEGMENTS; i++) {
      const t = i / EDGE_SEGMENTS;
      push(bounds.north, bounds.east - t * (bounds.east - bounds.west));
    }
    for (let i = 0; i < EDGE_SEGMENTS; i++) {
      const t = i / EDGE_SEGMENTS;
      push(bounds.north - t * (bounds.north - bounds.south), bounds.west);
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    this.outline = new LineLoop(
      geometry,
      new LineBasicMaterial({ color: 0x4ea1ff })
    );
    this.outline.userData.bounds = bounds;
    this.outline.visible = !this.outlineHidden;
    this.object.add(this.outline);
  }
}
