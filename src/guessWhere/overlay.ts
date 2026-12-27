import {
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  Vector3,
  type PerspectiveCamera,
} from "three";
import { globeLatitude, latLngToVector3 } from "../lib/geo";
import { GLOBE_RADIUS } from "../overlays/types";
import { markerWorldSlope, pinPlacement } from "../scene/markerScale";
import { GUESS_COPY } from "./copy";
import type { LatLon } from "./state";

const GUESS_COLOR = 0xffd166;
const ANSWER_COLOR = 0x5fd38a;
const ARC_COLOR = 0x7ee0ff;
const PIN_CSS_PX = 32;
const ARC_CSS_PX = 11;
const ARC_BEADS_MIN = 140;

/**
 * Guess pin, answer pin, and a glowing arc between them.
 * Lives in the lazy game chunk so the first script stays small.
 * The arc is a chain of small spheres so it stays visible on a phone.
 */
export class GuessOverlay {
  readonly object = new Group();
  private guessPin: Mesh | undefined;
  private answerPin: Mesh | undefined;
  private beads: Mesh[] = [];
  private beadAt: Vector3[] = [];
  private guess: LatLon | null = null;
  private answer: LatLon | null = null;
  private readonly youLabel = makeLabel("guess-pin-label guess-pin-label--you");
  private readonly hereLabel = makeLabel(
    "guess-pin-label guess-pin-label--here"
  );

  constructor() {
    this.object.renderOrder = 12;
    this.object.frustumCulled = false;
    this.youLabel.textContent = GUESS_COPY.youPin;
    this.hereLabel.textContent = GUESS_COPY.answerPin;
    document.body.append(this.youLabel, this.hereLabel);
  }

  showGuess(guess: LatLon): void {
    this.guess = guess;
    this.guessPin = this.replacePin(this.guessPin, guess, GUESS_COLOR);
  }

  showAnswer(guess: LatLon, answer: LatLon): void {
    this.guess = guess;
    this.answer = answer;
    this.guessPin = this.replacePin(this.guessPin, guess, GUESS_COLOR);
    this.answerPin = this.replacePin(this.answerPin, answer, ANSWER_COLOR);
    this.drawArc(guess, answer);
  }

  clear(): void {
    this.clearPin("guess");
    this.clearPin("answer");
    this.clearArc();
    this.guess = null;
    this.answer = null;
    hideLabel(this.youLabel);
    hideLabel(this.hereLabel);
  }

  update(
    camera: PerspectiveCamera,
    canvas: HTMLCanvasElement,
    viewportHeightPx: number
  ): void {
    const distance = camera.position.length();
    if (this.guessPin && this.guess) {
      placePin(this.guessPin, this.guess, distance, viewportHeightPx, camera);
    }
    if (this.answerPin && this.answer) {
      placePin(this.answerPin, this.answer, distance, viewportHeightPx, camera);
    }
    placeLabel(this.youLabel, this.guessPin, camera, canvas);
    placeLabel(this.hereLabel, this.answerPin, camera, canvas);
    separateLabels(this.youLabel, this.hereLabel);
    keepLabelOffCard(this.youLabel);
    keepLabelOffCard(this.hereLabel);
    const beadRadius = pinPlacement(
      distance,
      GLOBE_RADIUS,
      ARC_CSS_PX,
      viewportHeightPx,
      camera.fov
    ).radius;
    for (let i = 0; i < this.beads.length; i++) {
      const bead = this.beads[i];
      const at = this.beadAt[i];
      bead.position.copy(at);
      bead.scale.setScalar(beadRadius);
      bead.visible = facesCamera(at, camera);
    }
  }

  private replacePin(
    current: Mesh | undefined,
    at: LatLon,
    color: number
  ): Mesh {
    if (current) {
      this.object.remove(current);
      current.geometry.dispose();
      (current.material as MeshBasicMaterial).dispose();
    }
    const pin = new Mesh(
      new SphereGeometry(1, 16, 16),
      new MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        depthTest: false,
      })
    );
    pin.renderOrder = 20;
    pin.frustumCulled = false;
    pin.position.copy(surfacePoint(at, GLOBE_RADIUS * 1.006));
    pin.scale.setScalar(1e-5);
    this.object.add(pin);
    return pin;
  }

  private clearPin(which: "guess" | "answer"): void {
    const pin = which === "guess" ? this.guessPin : this.answerPin;
    if (!pin) return;
    this.object.remove(pin);
    pin.geometry.dispose();
    (pin.material as MeshBasicMaterial).dispose();
    if (which === "guess") this.guessPin = undefined;
    else this.answerPin = undefined;
  }

  private drawArc(from: LatLon, to: LatLon): void {
    this.clearArc();
    const points = arcPoints(from, to, arcBeadCount(from, to));
    for (const point of points) {
      const bead = new Mesh(
        new SphereGeometry(1, 10, 10),
        new MeshBasicMaterial({
          color: ARC_COLOR,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
          depthTest: false,
        })
      );
      bead.renderOrder = 21;
      bead.frustumCulled = false;
      bead.position.copy(point);
      bead.scale.setScalar(1e-5);
      this.object.add(bead);
      this.beads.push(bead);
      this.beadAt.push(point);
    }
  }

  private clearArc(): void {
    for (const bead of this.beads) {
      this.object.remove(bead);
      bead.geometry.dispose();
      (bead.material as MeshBasicMaterial).dispose();
    }
    this.beads = [];
    this.beadAt = [];
  }
}

function surfacePoint(at: LatLon, radius: number): Vector3 {
  return latLngToVector3(globeLatitude(at.lat), at.lon, radius);
}

/** True when a mark is on the near side of the horizon, not behind the Earth. */
export function facesCamera(
  point: Vector3,
  camera: PerspectiveCamera
): boolean {
  if (!(point.lengthSq() > 0)) return false;
  // Test the ground under the mark. A lifted pin stays while its place
  // is still on the near side of the horizon.
  const ground = point.clone().setLength(GLOBE_RADIUS);
  return ground.dot(camera.position) > GLOBE_RADIUS * GLOBE_RADIUS;
}

function arcBeadCount(from: LatLon, to: LatLon): number {
  const a = surfacePoint(from, 1).normalize();
  const b = surfacePoint(to, 1).normalize();
  const angle = Math.acos(Math.min(1, Math.max(-1, a.dot(b))));
  return Math.max(ARC_BEADS_MIN, Math.ceil((angle / Math.PI) * 220));
}

function placePin(
  pin: Mesh,
  at: LatLon,
  cameraDistance: number,
  viewportHeightPx: number,
  camera: PerspectiveCamera
): void {
  // Keep the pin on the place. A lifted orbit pin slides off a small phone
  // globe and looks like it is floating beside the Earth.
  const radius =
    markerWorldSlope(PIN_CSS_PX, viewportHeightPx, camera.fov) *
    Math.max(0.4, cameraDistance - GLOBE_RADIUS);
  pin.position.copy(surfacePoint(at, GLOBE_RADIUS * 1.012));
  pin.scale.setScalar(Math.max(radius, 1e-5));
  pin.visible = facesCamera(pin.position, camera);
}

function arcPoints(from: LatLon, to: LatLon, segments: number): Vector3[] {
  const a = surfacePoint(from, 1).normalize();
  const b = surfacePoint(to, 1).normalize();
  const angle = Math.acos(Math.min(1, Math.max(-1, a.dot(b))));
  const lift = 0.06 + Math.min(0.18, angle * 0.12);
  const points: Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = slerp(a, b, t);
    const height = GLOBE_RADIUS + lift * Math.sin(Math.PI * t);
    points.push(p.multiplyScalar(height));
  }
  return points;
}

function makeLabel(className: string): HTMLElement {
  const label = document.createElement("div");
  label.className = className;
  label.hidden = true;
  label.setAttribute("aria-hidden", "true");
  return label;
}

function hideLabel(label: HTMLElement): void {
  label.hidden = true;
}

function placeLabel(
  label: HTMLElement,
  pin: Mesh | undefined,
  camera: PerspectiveCamera,
  canvas: HTMLCanvasElement
): void {
  if (!pin || !pin.visible) {
    hideLabel(label);
    return;
  }
  const projected = pin.position.clone().project(camera);
  if (projected.z > 1) {
    hideLabel(label);
    return;
  }
  const rect = canvas.getBoundingClientRect();
  const x = (projected.x * 0.5 + 0.5) * rect.width + rect.left;
  const y = (-projected.y * 0.5 + 0.5) * rect.height + rect.top;
  const half = Math.max(18, label.offsetWidth / 2);
  const pad = 8;
  const clampedX = Math.min(
    rect.right - pad - half,
    Math.max(rect.left + pad + half, x)
  );
  label.hidden = false;
  label.style.transform = `translate(${Math.round(clampedX)}px, ${Math.round(y)}px) translate(-50%, calc(-100% - 14px))`;
}

function separateLabels(you: HTMLElement, here: HTMLElement): void {
  if (you.hidden || here.hidden) return;
  const a = you.getBoundingClientRect();
  const b = here.getBoundingClientRect();
  const gapX = Math.abs(a.left + a.width / 2 - (b.left + b.width / 2));
  const gapY = Math.abs(a.top + a.height / 2 - (b.top + b.height / 2));
  if (gapX > 46 || gapY > 22) return;
  nudgeLabel(you, -28, -16);
  nudgeLabel(here, 28, 10);
}

function keepLabelOffCard(label: HTMLElement): void {
  if (label.hidden) return;
  const card = document.querySelector<HTMLElement>(
    ".guess-where:not([hidden])"
  );
  if (!card) return;
  const box = label.getBoundingClientRect();
  const cardBox = card.getBoundingClientRect();
  const overlap =
    box.left < cardBox.right + 6 &&
    box.right > cardBox.left - 6 &&
    box.top < cardBox.bottom + 6 &&
    box.bottom > cardBox.top - 6;
  if (!overlap) return;
  const phone = window.innerWidth <= 540;
  if (phone) {
    const lift = box.bottom - (cardBox.top - 8);
    if (lift > 0) nudgeLabel(label, 0, -lift);
    return;
  }
  const push = cardBox.right + 8 - box.left;
  if (push > 0) nudgeLabel(label, push, 0);
}

function nudgeLabel(label: HTMLElement, dx: number, dy: number): void {
  const box = label.getBoundingClientRect();
  const x = box.left + box.width / 2 + dx;
  const y = box.bottom + dy;
  label.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
}

function slerp(a: Vector3, b: Vector3, t: number): Vector3 {
  const dot = Math.min(1, Math.max(-1, a.dot(b)));
  const omega = Math.acos(dot);
  if (omega < 1e-5) return a.clone().lerp(b, t).normalize();
  const so = Math.sin(omega);
  const left = a.clone().multiplyScalar(Math.sin((1 - t) * omega) / so);
  const right = b.clone().multiplyScalar(Math.sin(t * omega) / so);
  return left.add(right).normalize();
}
