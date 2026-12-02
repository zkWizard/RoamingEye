import { afterEach, describe, expect, it, vi } from "vitest";
import { PerspectiveCamera, Vector3, type Points } from "three";
import { globeLatitude, latLngToVector3, vector3ToLatLng } from "../lib/geo";
import { GLOBE_RADIUS } from "./types";
import { CitiesOverlay } from "./CitiesOverlay";

const TOKYO = { name: "Tokyo", lat: 35.687, lon: 139.7495 };

interface StubNode {
  textContent: string;
  style: { transform?: string };
  children: StubNode[];
  appendChild(child: StubNode): StubNode;
}

function cityUrl(): string {
  return (
    "data:application/json," +
    encodeURIComponent(
      JSON.stringify([
        {
          ...TOKYO,
          country: "Japan",
          pop: 35676000,
          capital: true,
        },
      ])
    )
  );
}

/** Enough of a document for the overlay to build its dot and its name. */
function stubDom(): StubNode {
  const make = (): StubNode & {
    tag: string;
    className: string;
    hidden: boolean;
    width: number;
    height: number;
    setAttribute(): void;
    classList: { toggle(): void };
    getContext(): {
      createRadialGradient: () => { addColorStop(): void };
      fillRect(): void;
      fillStyle: string;
    };
  } => {
    const el = {
      tag: "",
      className: "",
      hidden: false,
      textContent: "",
      width: 0,
      height: 0,
      style: {} as { transform?: string },
      children: [] as StubNode[],
      appendChild(child: StubNode) {
        this.children.push(child);
        return child;
      },
      setAttribute() {},
      classList: { toggle() {} },
      getContext() {
        return {
          createRadialGradient: () => ({ addColorStop() {} }),
          fillRect() {},
          fillStyle: "",
        };
      },
    };
    return el;
  };
  const body = make();
  vi.stubGlobal("document", {
    createElement: () => make(),
    querySelector: () => null,
    body,
  });
  vi.stubGlobal("window", { innerWidth: 800 });
  return body;
}

function cameraOn(lat: number, lon: number): PerspectiveCamera {
  const camera = new PerspectiveCamera(45, 1, 0.01, 10);
  camera.position.copy(latLngToVector3(lat, lon, 1.15));
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return camera;
}

function project(
  camera: PerspectiveCamera,
  point: Vector3,
  size: number
): { x: number; y: number } {
  const projected = point.clone().project(camera);
  return {
    x: ((projected.x + 1) / 2) * size,
    y: ((1 - projected.y) / 2) * size,
  };
}

describe("CitiesOverlay placement", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("places the dot and the name at the globe latitude", async () => {
    const body = stubDom();
    const radius = GLOBE_RADIUS * 1.004;
    const overlay = new CitiesOverlay(cityUrl(), radius);
    overlay.object.visible = true;
    await overlay.ensureLoaded();

    const expected = latLngToVector3(
      globeLatitude(TOKYO.lat),
      TOKYO.lon,
      radius
    );
    const points = overlay.object.children[0] as Points;
    const attr = points.geometry.getAttribute("position");
    expect(attr.getX(0)).toBeCloseTo(expected.x, 5);
    expect(attr.getY(0)).toBeCloseTo(expected.y, 5);
    expect(attr.getZ(0)).toBeCloseTo(expected.z, 5);

    const geodetic = latLngToVector3(TOKYO.lat, TOKYO.lon, radius);
    expect(expected.distanceTo(geodetic)).toBeGreaterThan(0.002);

    const camera = cameraOn(globeLatitude(TOKYO.lat), TOKYO.lon);
    overlay.update(camera, 800, 0);
    const span = body.children[0]?.children.find(
      (node) => node.textContent === "Tokyo"
    );
    const match = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(
      span?.style.transform ?? ""
    );
    expect(match).not.toBeNull();
    const drawn = { x: Number(match?.[1]), y: Number(match?.[2]) };
    const onGlobe = project(camera, expected, 800);
    const onGeodetic = project(camera, geodetic, 800);
    expect(drawn.x).toBeCloseTo(onGlobe.x, 0);
    expect(drawn.y).toBeCloseTo(onGlobe.y, 0);
    expect(
      Math.hypot(drawn.x - onGeodetic.x, drawn.y - onGeodetic.y)
    ).toBeGreaterThan(10);
  });

  it("reports the catalog latitude from a pick and from hover", async () => {
    stubDom();
    const overlay = new CitiesOverlay(cityUrl());
    overlay.object.visible = true;
    await overlay.ensureLoaded();

    const camera = cameraOn(globeLatitude(TOKYO.lat), TOKYO.lon);
    const hit = overlay.pick(400, 400, camera, 800, 800);
    expect(hit).not.toBeNull();
    expect(hit?.lat).toBeCloseTo(TOKYO.lat, 4);
    expect(hit?.lon).toBeCloseTo(TOKYO.lon, 4);
    expect(hit?.title).toBe("Tokyo");
    const globeLat = globeLatitude(TOKYO.lat);
    expect(Math.abs((hit?.lat ?? 0) - globeLat)).toBeGreaterThan(0.1);

    const back = vector3ToLatLng(new Vector3(hit!.x, hit!.y, hit!.z));
    expect(back.lat).toBeCloseTo(globeLat, 2);
    expect(back.lon).toBeCloseTo(TOKYO.lon, 2);

    expect(overlay.hoverSource?.describe(0)).toBe("Tokyo · Japan");
    expect(overlay.nearbyBundle().cities[0]?.lat).toBe(TOKYO.lat);
  });
});
