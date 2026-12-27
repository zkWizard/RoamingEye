import {
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Scene,
  Texture,
  Vector2,
  WebGLRenderer,
} from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CompareController } from "./CompareController";
import { LAYERS } from "../lib/timeline";

const { loadAbortableTexture } = vi.hoisted(() => ({
  loadAbortableTexture: vi.fn(),
}));

vi.mock("../lib/textures", () => ({
  loadAbortableTexture,
}));

/**
 * The comparison split has to be like-for-like: both halves are the same
 * product at the same resolution, so a difference across the seam belongs to
 * the two months and not to the renderer. HD tiles can only ever hold the
 * live month, so they must not be drawn on either side.
 */

/** Record what each scissored pass would actually draw. */
interface Pass {
  hdVisible: boolean;
  map: Texture | null;
}

function stubLoader(texture: Texture): void {
  loadAbortableTexture.mockResolvedValue(texture);
}

async function flush(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function fakeRenderer(record: () => void): WebGLRenderer {
  return {
    getSize: (target: Vector2) => target.set(800, 400),
    setScissorTest: () => {},
    setScissor: () => {},
    render: () => record(),
  } as unknown as WebGLRenderer;
}

async function splitPasses(hd: Object3D): Promise<{
  passes: Pass[];
  material: MeshStandardMaterial;
}> {
  const liveTexture = new Texture();
  const pinnedTexture = new Texture();
  const material = new MeshStandardMaterial({ map: liveTexture });
  stubLoader(pinnedTexture);

  const controller = new CompareController(material, 1);
  controller.enable(LAYERS.ndvi, { year: 2019, month: 8 });
  await flush();
  expect(controller.showing).toBe(true);

  const passes: Pass[] = [];
  const renderer = fakeRenderer(() =>
    passes.push({ hdVisible: hd.visible, map: material.map })
  );
  controller.renderSplit(renderer, new Scene(), new PerspectiveCamera(), [hd]);
  expect(passes.map((pass) => pass.map)).toEqual([pinnedTexture, liveTexture]);
  return { passes, material };
}

describe("CompareController.renderSplit", () => {
  afterEach(() => {
    loadAbortableTexture.mockReset();
    vi.restoreAllMocks();
  });

  it("suppresses live-only imagery on BOTH sides of the split", async () => {
    const hd = new Object3D();
    hd.visible = true;

    const { passes } = await splitPasses(hd);

    // The live pass is the one that used to keep its HD tiles, leaving the
    // "after" half sharper than the "before" half it is being differenced
    // against.
    expect(passes.map((pass) => pass.hdVisible)).toEqual([false, false]);
  });

  it("restores the live-only overlay's own visibility after the split", async () => {
    const shown = new Object3D();
    shown.visible = true;
    expect((await splitPasses(shown)).passes).toHaveLength(2);
    expect(shown.visible).toBe(true);

    // An overlay the user turned off stays off. The split saves and restores
    // the real state rather than switching tiles back on.
    const hidden = new Object3D();
    hidden.visible = false;
    expect((await splitPasses(hidden)).passes).toHaveLength(2);
    expect(hidden.visible).toBe(false);
  });

  it("hands the globe material back its live texture", async () => {
    const hd = new Object3D();
    const { passes, material } = await splitPasses(hd);
    expect(material.map).toBe(passes[1].map);
  });

  it("asks for a close picture of both months when the camera is near a place", async () => {
    const liveTexture = new Texture();
    const pinnedTexture = new Texture();
    const material = new MeshStandardMaterial({ map: liveTexture });
    stubLoader(pinnedTexture);
    const controller = new CompareController(material, 1);
    controller.enable(LAYERS.landcover, { year: 2001, month: 1 });
    controller.setLiveMonth(LAYERS.landcover, { year: 2024, month: 1 });
    await flush();

    const camera = new PerspectiveCamera();
    camera.position.set(0, 0.6, 1.18);
    const renderer = fakeRenderer(() => {});
    controller.renderSplit(renderer, new Scene(), camera, []);
    await new Promise((resolve) => setTimeout(resolve, 320));
    await flush();

    const urls = loadAbortableTexture.mock.calls.map((call) => String(call[0]));
    expect(urls.some((url) => url.includes("WIDTH=1024"))).toBe(true);
    expect(
      urls.filter((url) => url.includes("WIDTH=1024")).length
    ).toBeGreaterThanOrEqual(2);
    expect(urls.some((url) => url.includes("TRANSPARENT=TRUE"))).toBe(true);
  });

  it("does not ask again for a close picture that already failed", async () => {
    const liveTexture = new Texture();
    const pinnedTexture = new Texture();
    const material = new MeshStandardMaterial({ map: liveTexture });
    loadAbortableTexture.mockImplementation((url: string) => {
      if (String(url).includes("WIDTH=1024")) {
        return Promise.reject(new Error("close picture failed"));
      }
      return Promise.resolve(pinnedTexture);
    });
    const controller = new CompareController(material, 1);
    controller.enable(LAYERS.landcover, { year: 2001, month: 1 });
    controller.setLiveMonth(LAYERS.landcover, { year: 2024, month: 1 });
    await flush();

    const camera = new PerspectiveCamera();
    camera.position.set(0, 0.2, 1.03);
    const renderer = fakeRenderer(() => {});
    controller.renderSplit(renderer, new Scene(), camera, []);
    await new Promise((resolve) => setTimeout(resolve, 320));
    await flush();
    const afterFail = loadAbortableTexture.mock.calls.filter((call) =>
      String(call[0]).includes("WIDTH=1024")
    ).length;
    expect(afterFail).toBeGreaterThanOrEqual(2);

    controller.renderSplit(renderer, new Scene(), camera, []);
    await new Promise((resolve) => setTimeout(resolve, 320));
    await flush();
    const afterRetry = loadAbortableTexture.mock.calls.filter((call) =>
      String(call[0]).includes("WIDTH=1024")
    ).length;
    expect(afterRetry).toBe(afterFail);
  });
});
