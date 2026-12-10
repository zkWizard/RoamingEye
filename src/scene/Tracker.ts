import {
  BufferAttribute,
  BufferGeometry,
  Group,
  LineBasicMaterial,
  LineLoop,
  type PerspectiveCamera,
} from "three";
import { latLngToVector3 } from "../lib/geo";
import { OrbitTrack } from "../live/satellites/orbitTrack";
import {
  isStationNorad,
  readStationNumbers,
  stationCardTitle,
  stationSpeech,
  stationSpeechShort,
} from "../live/satellites/stationSpeech";
import { MARKER_INSPECT_IDS } from "../overlays/inspectTap";
import type { MapOverlay, OverlaySelection } from "../overlays/types";
import { EntityCard } from "../ui/EntityCard";

/**
 * Geocentric distance while a station is followed. A chord between the
 * old view and the station is shorter than this and must not become
 * the altitude.
 */
export const FOLLOW_DISTANCE = 2.5;

export interface TrackerHost {
  canvas: HTMLCanvasElement;
  camera: PerspectiveCamera;
  controls: { enabled: boolean };
  instant: boolean;
  overlays: () => readonly MapOverlay[];
  scene: { add(object: Group): void };
  onFollowChange?: (noradId: number | undefined) => void;
  /** Follow just took the camera. The host ends a story that is still open. */
  onFollowEngage?: () => void;
  /** Follow stopped, or the card was closed. */
  onFollowRelease?: () => void;
  /** Ask the selected layer for an orbit and a 90 minute ground track. */
  onPaths?: (noradId: number) => void;
}

/**
 * Click to select, then follow. Picking is delegated to each overlay's
 * `pick` (a spatial hash, not a raycast over the cloud). The highlight
 * and the ground track live here so the next live layer can reuse them.
 */
export class Tracker {
  readonly object = new Group();
  private readonly card: EntityCard;
  private readonly ring: LineLoop;
  private readonly track = new OrbitTrack();
  private selection: OverlaySelection | null = null;
  private following = false;
  private followNorad: number | undefined;
  private pointer: { x: number; y: number } | null = null;
  private moved = false;
  private note = "";
  private placeName: string | null = null;
  private placeToken = 0;
  private placeChecked = 0;

  constructor(private readonly host: TrackerHost) {
    this.ring = makeLoop(0xfff4c2, 0.055);
    this.object.add(this.ring, this.track.object);
    this.ring.visible = false;
    host.scene.add(this.object);

    this.card = new EntityCard();
    this.card.onClose = () => this.clear();
    this.card.onFollow = () => this.toggleFollow();

    host.canvas.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      this.pointer = { x: event.clientX, y: event.clientY };
      this.moved = false;
    });
    host.canvas.addEventListener("pointermove", (event) => {
      if (!this.pointer) return;
      if (
        Math.hypot(
          event.clientX - this.pointer.x,
          event.clientY - this.pointer.y
        ) > 8
      ) {
        this.moved = true;
      }
    });
    host.canvas.addEventListener("pointerup", (event) => {
      const start = this.pointer;
      const dragged = this.moved;
      this.pointer = null;
      if (!start || dragged || event.button !== 0) return;
      this.pick(event.clientX, event.clientY);
    });
    // Capture runs before OrbitControls, so a drag takes the camera back
    // on the same press that ends follow.
    window.addEventListener(
      "pointerdown",
      (event) => {
        if (!this.following || event.target !== host.canvas) return;
        this.following = false;
        host.controls.enabled = true;
        if (this.selection) this.paintCard(false);
        this.host.onFollowChange?.(undefined);
        this.host.onFollowRelease?.();
      },
      true
    );
  }

  /** Turn a layer on is the caller's job. This selects and follows by NORAD. */
  followSelection(selection: OverlaySelection, noradId: number): void {
    this.selection = selection;
    this.followNorad = noradId;
    this.following = true;
    this.note = selection.note ?? "";
    this.placeName = null;
    this.placeChecked = 0;
    this.paintCard(true);
    this.host.onFollowChange?.(noradId);
    this.host.onPaths?.(noradId);
    this.placeRing(selection.x, selection.y, selection.z);
    this.host.onFollowEngage?.();
    if (isStationNorad(noradId)) void this.refreshPlace();
  }

  clear(): void {
    this.selection = null;
    this.following = false;
    this.followNorad = undefined;
    this.note = "";
    this.placeName = null;
    this.placeToken += 1;
    this.ring.visible = false;
    this.track.clear();
    this.card.hide();
    this.host.controls.enabled = true;
    this.host.onFollowChange?.(undefined);
    this.host.onFollowRelease?.();
  }

  setNote(note: string): void {
    if (!this.selection) return;
    this.note = note;
    this.card.setNote(note);
  }

  setPaths(_orbit: Float32Array | null, ground: Float32Array | null): void {
    // A path can arrive after a story or a search has let the station go.
    // The altitude loop was a second thin line. The ground track is the path.
    if (!this.selection) {
      this.track.clear();
      return;
    }
    this.track.setGround(ground, isStationNorad(this.followNorad));
  }

  update(): void {
    const selection = this.selection;
    if (!selection) return;
    const live = this.liveFix(selection.id);
    const fix = live ?? selection;
    this.placeRing(fix.x, fix.y, fix.z);
    const view = this.host.canvas.getBoundingClientRect();
    this.track.update(this.host.camera, view.width, view.height, fix);
    if (this.following && isStationNorad(this.followNorad)) {
      const now = Date.now();
      if (now - this.placeChecked > 8000) {
        this.placeChecked = now;
        void this.refreshPlace();
      }
    }
    if (!this.following) return;
    const dest = latLngToVector3(fix.lat, fix.lon, FOLLOW_DISTANCE);
    if (this.host.instant) this.host.camera.position.copy(dest);
    else this.host.camera.position.lerp(dest, 0.15);
    this.host.camera.lookAt(0, 0, 0);
    this.host.controls.enabled = false;
  }

  get selectedNorad(): number | undefined {
    return this.followNorad;
  }

  /** Ground point the camera should frame, or null when follow is off. */
  followedGround(): { lat: number; lon: number; distance: number } | null {
    if (!this.following || !this.selection) return null;
    const live = this.liveFix(this.selection.id);
    const fix = live ?? this.selection;
    if (!Number.isFinite(fix.lat) || !Number.isFinite(fix.lon)) return null;
    return { lat: fix.lat, lon: fix.lon, distance: FOLLOW_DISTANCE };
  }

  private toggleFollow(): void {
    if (!this.selection) return;
    this.following = !this.following;
    if (this.following) this.host.onFollowEngage?.();
    else {
      this.host.controls.enabled = true;
      this.host.onFollowRelease?.();
    }
    this.paintCard(this.following);
    const norad = this.following ? this.followNorad : undefined;
    this.host.onFollowChange?.(norad);
    if (this.following && this.followNorad !== undefined) {
      this.host.onPaths?.(this.followNorad);
    }
  }

  private pick(clientX: number, clientY: number): void {
    const rect = this.host.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    let best: OverlaySelection | null = null;
    for (const overlay of this.host.overlays()) {
      if (!overlay.object.visible || !overlay.pick) continue;
      // Quakes, volcanoes, and cities open the plain marker card.
      if (MARKER_INSPECT_IDS.has(overlay.id)) continue;
      const hit = overlay.pick(x, y, this.host.camera, rect.width, rect.height);
      if (!hit) continue;
      if (!best || hit.screenDist < best.screenDist) best = hit;
    }
    if (!best) return;
    this.selection = best;
    this.following = false;
    this.followNorad = noradFromId(best.id);
    this.note = best.note ?? "";
    this.placeName = null;
    this.placeToken += 1;
    this.track.clear();
    this.host.controls.enabled = true;
    this.paintCard(false);
    this.placeRing(best.x, best.y, best.z);
    this.host.onFollowChange?.(undefined);
  }

  private liveFix(
    id: string
  ): { lat: number; lon: number; x: number; y: number; z: number } | null {
    const norad = noradFromId(id);
    if (norad === undefined) return null;
    for (const overlay of this.host.overlays()) {
      if (!("fixAt" in overlay) || !("indexOfNorad" in overlay)) continue;
      const candidate = overlay as MapOverlay & {
        indexOfNorad(id: number): number;
        fixAt(index: number): {
          lat: number;
          lon: number;
          x: number;
          y: number;
          z: number;
        } | null;
      };
      const index = candidate.indexOfNorad(norad);
      if (index < 0) continue;
      return candidate.fixAt(index);
    }
    return null;
  }

  private placeRing(x: number, y: number, z: number): void {
    if (this.track.showingIcon) {
      this.ring.visible = false;
      return;
    }
    this.ring.visible = true;
    this.ring.position.set(x, y, z);
    this.ring.lookAt(0, 0, 0);
  }

  private paintCard(following: boolean): void {
    const selection = this.selection;
    if (!selection) return;
    const numbers = isStationNorad(this.followNorad)
      ? readStationNumbers(selection.fields)
      : null;
    this.card.show({
      title: numbers ? stationCardTitle(false) : selection.title,
      fields: selection.fields,
      note: this.note,
      following,
      plainTitle: numbers ? stationCardTitle(false) : undefined,
      plainTitleShort: numbers ? stationCardTitle(true) : undefined,
      speech: numbers
        ? stationSpeech({ ...numbers, place: this.placeName })
        : undefined,
      speechShort: numbers ? stationSpeechShort(numbers) : undefined,
    });
  }

  private async refreshPlace(): Promise<void> {
    const selection = this.selection;
    if (!selection || !isStationNorad(this.followNorad)) return;
    const token = ++this.placeToken;
    const [{ loadCountryIndex }, { placeOver }] = await Promise.all([
      import("../lib/countryIndex"),
      import("../ask/place"),
    ]);
    if (token !== this.placeToken || !this.selection) return;
    const index = await loadCountryIndex().catch(() => null);
    if (token !== this.placeToken || !this.selection || !index) return;
    const live = this.liveFix(this.selection.id);
    const fix = live ?? this.selection;
    const place = placeOver(fix.lat, fix.lon, (lat, lon) =>
      index.lookup(lat, lon)
    );
    if (token !== this.placeToken || place === this.placeName) return;
    this.placeName = place;
    this.paintCard(this.following);
  }
}

function noradFromId(id: string): number | undefined {
  const match = /:(\d+)$/.exec(id);
  if (!match) return undefined;
  const norad = Number(match[1]);
  return Number.isInteger(norad) ? norad : undefined;
}

function makeLoop(color: number, radius: number): LineLoop {
  const positions: number[] = [];
  const steps = 40;
  for (let step = 0; step < steps; step += 1) {
    const angle = (step / steps) * Math.PI * 2;
    positions.push(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3)
  );
  const material = new LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0.95,
    depthTest: false,
  });
  const loop = new LineLoop(geometry, material);
  loop.renderOrder = 4;
  return loop;
}
