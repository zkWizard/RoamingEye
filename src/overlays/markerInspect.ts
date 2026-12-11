import {
  BufferAttribute,
  BufferGeometry,
  LineBasicMaterial,
  LineLoop,
  type Object3D,
} from "three";
import type { OverlaySelection } from "./types";
import { EntityCard } from "../ui/EntityCard";
import {
  formatLocalClock,
  loadZoneAnchors,
  nearbyZoneOffset,
} from "../lib/zoneClock";

let card: EntityCard | null = null;
let ring: LineLoop | null = null;
let refineToken = 0;

function ensureCard(): EntityCard {
  if (card) return card;
  const next = new EntityCard();
  next.onClose = () => hideMarkerInspect();
  next.onFollow = null;
  card = next;
  return next;
}

function ensureRing(scene: { add(object: Object3D): void }): LineLoop {
  if (ring) return ring;
  const positions: number[] = [];
  const steps = 40;
  const radius = 0.035;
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
    color: 0xfff4c2,
    transparent: true,
    opacity: 0.95,
    depthTest: false,
  });
  const loop = new LineLoop(geometry, material);
  loop.renderOrder = 4;
  loop.visible = false;
  scene.add(loop);
  ring = loop;
  return loop;
}

function render(selection: OverlaySelection): void {
  ensureCard().show(
    {
      title: selection.title,
      fields: selection.fields,
      note: selection.note,
      following: false,
      followable: false,
    },
    // A tap opened this card. Focusing Close would paint the keyboard ring.
    { takeFocus: false }
  );
}

function placeRing(
  scene: { add(object: Object3D): void },
  selection: OverlaySelection
): void {
  const loop = ensureRing(scene);
  loop.visible = true;
  loop.position.set(selection.x, selection.y, selection.z);
  loop.lookAt(0, 0, 0);
}

/**
 * Open the plain-language card for a quake, volcano, or city. City local
 * time starts from longitude, then updates once the time-zone labels load.
 */
export function showMarkerInspect(
  selection: OverlaySelection,
  scene: { add(object: Object3D): void }
): void {
  const token = ++refineToken;
  render(selection);
  placeRing(scene, selection);
  if (!selection.id.startsWith("city:")) return;
  void loadZoneAnchors().then((anchors) => {
    if (token !== refineToken || !anchors) return;
    const offset = nearbyZoneOffset(selection.lat, selection.lon, anchors);
    if (offset === null) return;
    const value = formatLocalClock(Date.now(), offset);
    const fields = selection.fields.map((field) =>
      field.label === "Local time" ? { label: field.label, value } : field
    );
    render({ ...selection, fields });
  });
}

export function hideMarkerInspect(): void {
  refineToken += 1;
  card?.hide();
  if (ring) ring.visible = false;
}
