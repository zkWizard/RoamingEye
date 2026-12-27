/**
 * Clickable city pins for the open finder. Labels sit on the globe and
 * hide once a place turns past the limb or lands on nearby controls.
 */

import { Camera, Vector3 } from "three";
import { geodeticLatLngToVector3 } from "../lib/geo";

export interface FinderPin {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

interface PinLabel {
  el: HTMLButtonElement;
  position: Vector3;
  normal: Vector3;
}

const FRONT_FACING_DOT = 0.18;

const CHROME_SELECTORS = [
  ".search",
  "#explore",
  "#controls",
  ".tilt-dock",
  ".where-to-go",
  ".overlay--top",
  ".surprise-me",
  "#discover-open",
  ".overlay--bottom",
] as const;

function chromeBoxes(): DOMRect[] {
  const boxes: DOMRect[] = [];
  for (const selector of CHROME_SELECTORS) {
    const node = document.querySelector(selector);
    if (!(node instanceof HTMLElement) || node.hidden) continue;
    const style = window.getComputedStyle(node);
    if (style.display === "none" || style.visibility === "hidden") continue;
    const box = node.getBoundingClientRect();
    if (box.width < 1 || box.height < 1) continue;
    boxes.push(box);
  }
  return boxes;
}

function overlapsChrome(box: DOMRect, chrome: readonly DOMRect[]): boolean {
  for (const other of chrome) {
    if (
      box.right <= other.left + 1 ||
      box.left >= other.right - 1 ||
      box.bottom <= other.top + 1 ||
      box.top >= other.bottom - 1
    ) {
      continue;
    }
    return true;
  }
  return false;
}

export class WhereToGoPins {
  private readonly layer: HTMLDivElement;
  private readonly labels: PinLabel[] = [];
  private readonly projected = new Vector3();
  private readonly cameraDir = new Vector3();
  private frame = 0;
  private camera: Camera | null = null;
  onPick: ((id: string) => void) | null = null;

  constructor(parent: HTMLElement) {
    this.layer = document.createElement("div");
    this.layer.className = "where-to-go-pins";
    this.layer.hidden = true;
    parent.append(this.layer);
    this.layer.addEventListener("click", (event) => {
      const button = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        "[data-pin]"
      );
      const id = button?.dataset.pin;
      if (id) this.onPick?.(id);
    });
  }

  show(pins: readonly FinderPin[], camera: Camera): void {
    this.hide();
    this.camera = camera;
    this.layer.hidden = false;
    for (const pin of pins) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "where-to-go-pin";
      el.dataset.pin = pin.id;
      el.textContent = pin.name;
      el.setAttribute("aria-label", `Fly to ${pin.name}`);
      this.layer.append(el);
      this.labels.push({
        el,
        position: geodeticLatLngToVector3(pin.lat, pin.lon, 1.02),
        normal: geodeticLatLngToVector3(pin.lat, pin.lon, 1).normalize(),
      });
    }
    this.tick();
  }

  hide(): void {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.labels.length = 0;
    this.layer.replaceChildren();
    this.layer.hidden = true;
  }

  private tick = (): void => {
    this.frame = requestAnimationFrame(this.tick);
    const camera = this.camera;
    if (!(camera instanceof Camera) || this.labels.length === 0) return;
    this.cameraDir.copy(camera.position).normalize();
    const width = window.innerWidth;
    const height = window.innerHeight;
    const chrome = chromeBoxes();
    for (const label of this.labels) {
      const facing = label.normal.dot(this.cameraDir) > FRONT_FACING_DOT;
      if (!facing) {
        label.el.hidden = true;
        continue;
      }
      this.projected.copy(label.position).project(camera);
      const x = ((this.projected.x + 1) / 2) * width;
      const y = ((1 - this.projected.y) / 2) * height;
      label.el.style.transform = `translate(-50%, -130%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      label.el.hidden = false;
      const box = label.el.getBoundingClientRect();
      label.el.hidden = overlapsChrome(box, chrome);
    }
  };
}
