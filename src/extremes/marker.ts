import type { PerspectiveCamera } from "three";
import { Vector3 } from "three";
import { globeLatitude, latLngToVector3 } from "../lib/geo";

const scratch = new Vector3();

/**
 * A glowing name pill that tracks a place on the globe. The host camera
 * projects the point each frame while the showcase is open.
 */
export class ExtremeMarker {
  readonly root: HTMLElement;
  private lat = 0;
  private lon = 0;
  private frame = 0;
  private running = false;

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly canvas: HTMLCanvasElement
  ) {
    const root = document.createElement("div");
    root.className = "extremes-pill";
    root.hidden = true;
    root.setAttribute("aria-hidden", "true");
    document.body.append(root);
    this.root = root;
  }

  show(name: string, lat: number, lon: number): void {
    this.lat = lat;
    this.lon = lon;
    this.root.textContent = name;
    this.root.hidden = false;
    this.start();
  }

  hide(): void {
    this.root.hidden = true;
    this.stop();
  }

  destroy(): void {
    this.hide();
    this.root.remove();
  }

  private start(): void {
    if (this.running) return;
    this.running = true;
    const tick = (): void => {
      if (!this.running) return;
      this.place();
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  private stop(): void {
    this.running = false;
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private place(): void {
    const rect = this.canvas.getBoundingClientRect();
    scratch.copy(latLngToVector3(globeLatitude(this.lat), this.lon, 1.012));
    const facing =
      scratch.x * this.camera.position.x +
      scratch.y * this.camera.position.y +
      scratch.z * this.camera.position.z;
    if (facing <= scratch.lengthSq()) {
      this.root.hidden = true;
      return;
    }
    scratch.project(this.camera);
    if (scratch.z < -1 || scratch.z > 1) {
      this.root.hidden = true;
      return;
    }
    const x = rect.left + ((scratch.x + 1) / 2) * rect.width;
    const y = rect.top + ((1 - scratch.y) / 2) * rect.height;
    this.root.hidden = false;
    this.root.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -130%)`;
    if (this.coversChrome()) this.root.hidden = true;
  }

  private coversChrome(): boolean {
    const pill = this.root.getBoundingClientRect();
    if (pill.width < 2 || pill.height < 2) return false;
    const blockers = [
      ".extremes",
      ".overlay--top",
      ".search",
      ".toolbar",
      ".view-cards",
      "#controls",
      ".overlay--bottom",
    ];
    for (const selector of blockers) {
      const el = document.querySelector(selector);
      if (!(el instanceof HTMLElement) || el.hidden) continue;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const box = el.getBoundingClientRect();
      if (box.width < 2 || box.height < 2) continue;
      const overlap =
        pill.left < box.right &&
        pill.right > box.left &&
        pill.top < box.bottom &&
        pill.bottom > box.top;
      if (overlap) return true;
    }
    return false;
  }
}
