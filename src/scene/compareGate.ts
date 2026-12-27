import type { Camera, Object3D, Scene, WebGLRenderer } from "three";
import type { LayerConfig, YearMonth } from "../lib/timeline";

/**
 * The compare renderer is a later chunk. Until that chunk is attached, the
 * home globe draws one month and the render loop treats compare as off.
 */
export interface CompareSplit {
  split: number;
  readonly active: boolean;
  readonly pinned: YearMonth | undefined;
  readonly showing: boolean;
  enable(layer: LayerConfig, ym: YearMonth): void;
  setLiveMonth?(layer: LayerConfig, ym: YearMonth): void;
  disable(): void;
  renderSplit(
    renderer: WebGLRenderer,
    scene: Scene,
    camera: Camera,
    liveOnly?: Object3D[],
    aim?: { lat: number; lon: number }
  ): void;
}

let impl: CompareSplit | undefined;

export const compareGate = {
  get split(): number {
    return impl?.split ?? 0.5;
  },
  set split(value: number) {
    if (impl) impl.split = value;
  },
  get active(): boolean {
    return impl?.active ?? false;
  },
  get pinned(): YearMonth | undefined {
    return impl?.pinned;
  },
  get showing(): boolean {
    return impl?.showing ?? false;
  },
  enable(layer: LayerConfig, ym: YearMonth): void {
    impl?.enable(layer, ym);
  },
  setLiveMonth(layer: LayerConfig, ym: YearMonth): void {
    impl?.setLiveMonth?.(layer, ym);
  },
  disable(): void {
    impl?.disable();
  },
  renderSplit(
    renderer: WebGLRenderer,
    scene: Scene,
    camera: Camera,
    liveOnly?: Object3D[],
    aim?: { lat: number; lon: number }
  ): void {
    impl?.renderSplit(renderer, scene, camera, liveOnly, aim);
  },
  attach(next: CompareSplit): void {
    impl = next;
  },
};
