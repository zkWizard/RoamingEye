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
import { pinPlacement } from "../scene/markerScale";
import type { LatLon } from "./state";

const GUESS_COLOR = 0xffd166;
const ANSWER_COLOR = 0x5fd38a;
const ARC_COLOR = 0x7ee0ff;
const PIN_CSS_PX = 28;
const ARC_CSS_PX = 16;
const ARC_BEADS = 64;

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

  constructor() {
    this.object.renderOrder = 12;
    this.object.frustumCulled = false;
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
  }

  update(camera: PerspectiveCamera, viewportHeightPx: number): void {
    const distance = camera.position.length();
    if (this.guessPin && this.guess) {
      placePin(this.guessPin, this.guess, distance, viewportHeightPx, camera);
    }
    if (this.answerPin && this.answer) {
      placePin(this.answerPin, this.answer, distance, viewportHeightPx, camera);
    }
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
      const facing =
        at.x * camera.position.x +
        at.y * camera.position.y +
        at.z * camera.position.z;
      bead.visible = facing > at.lengthSq() * 0.92;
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
    const points = arcPoints(from, to, ARC_BEADS);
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

function placePin(
  pin: Mesh,
  at: LatLon,
  cameraDistance: number,
  viewportHeightPx: number,
  camera: PerspectiveCamera
): void {
  const placed = pinPlacement(
    cameraDistance,
    GLOBE_RADIUS,
    PIN_CSS_PX,
    viewportHeightPx,
    camera.fov
  );
  pin.position.copy(surfacePoint(at, placed.center));
  pin.scale.setScalar(placed.radius);
  const dot =
    pin.position.x * camera.position.x +
    pin.position.y * camera.position.y +
    pin.position.z * camera.position.z;
  pin.visible = dot > pin.position.lengthSq();
}

function arcPoints(from: LatLon, to: LatLon, segments: number): Vector3[] {
  const a = surfacePoint(from, 1).normalize();
  const b = surfacePoint(to, 1).normalize();
  const angle = Math.acos(Math.min(1, Math.max(-1, a.dot(b))));
  const lift = 0.1 + Math.min(0.32, angle * 0.2);
  const points: Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = slerp(a, b, t);
    const height = GLOBE_RADIUS + lift * Math.sin(Math.PI * t);
    points.push(p.multiplyScalar(height));
  }
  return points;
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
