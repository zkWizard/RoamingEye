import { describe, expect, it } from "vitest";
import { PerspectiveCamera } from "three";
import { latLngToVector3 } from "./geo";
import { PITCH_3D_DEG } from "./cameraPose";
import {
  citySearchGaze,
  flyToDistance,
  frameBox,
  framePair,
  frameStudy,
  placeSearchDistance,
  type FrameOcclusion,
} from "./placeFrame";

const HOUSTON = { lat: 29.76, lon: -95.37 };
const AUSTIN = { lat: 30.27, lon: -97.74 };

const DESKTOP: FrameOcclusion = {
  top: 0.1,
  right: 0.27,
  bottom: 0.16,
  left: 0.3,
};
const PHONE: FrameOcclusion = {
  top: 0.09,
  right: 0.03,
  bottom: 0.45,
  left: 0.03,
};

function project(
  place: { lat: number; lon: number },
  pose: { lat: number; lon: number; distance: number },
  fov: number,
  aspect: number
): { x: number; y: number } {
  const camera = new PerspectiveCamera(fov, aspect, 0.01, 100);
  camera.position.copy(latLngToVector3(pose.lat, pose.lon, pose.distance));
  camera.up.set(0, 1, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  const ndc = latLngToVector3(place.lat, place.lon, 1).project(camera);
  return { x: ndc.x, y: ndc.y };
}

function safeNdc(occlude: FrameOcclusion, padding: number) {
  const top = occlude.top + padding;
  const bottom = occlude.bottom + padding;
  const left = occlude.left + padding;
  const right = occlude.right + padding;
  return {
    minX: -1 + 2 * left,
    maxX: 1 - 2 * right,
    maxY: 1 - 2 * top,
    minY: -1 + 2 * bottom,
  };
}

describe("framePair", () => {
  it("holds Houston and Austin in the open part of a desktop view", () => {
    const pose = framePair(HOUSTON, AUSTIN, {
      fovDeg: 45,
      aspect: 1280 / 800,
      occlude: DESKTOP,
      padding: 0.05,
    });
    // The old pair flight forced distance 2.8 (alt 1.8), a whole hemisphere.
    expect(pose.distance).toBeGreaterThan(1.02);
    expect(pose.distance).toBeLessThan(1.7);
    const safe = safeNdc(DESKTOP, 0.05);
    const pins = [HOUSTON, AUSTIN].map((place) =>
      project(place, pose, 45, 1280 / 800)
    );
    for (const pin of pins) {
      expect(pin.x).toBeGreaterThan(safe.minX);
      expect(pin.x).toBeLessThan(safe.maxX);
      expect(pin.y).toBeGreaterThan(safe.minY);
      expect(pin.y).toBeLessThan(safe.maxY);
    }
    const span = Math.abs(pins[0].x - pins[1].x);
    expect(span).toBeGreaterThan(0.18);
  });

  it("lifts both cities above a phone's bottom sheet without an 18° shove", () => {
    const pose = framePair(HOUSTON, AUSTIN, {
      fovDeg: 45,
      aspect: 390 / 844,
      occlude: PHONE,
      padding: 0.05,
    });
    const mid = (HOUSTON.lat + AUSTIN.lat) / 2;
    expect(pose.lat).toBeLessThan(mid);
    expect(mid - pose.lat).toBeLessThan(8);
    expect(pose.distance).toBeLessThan(1.8);
    const safe = safeNdc(PHONE, 0.05);
    const pins = [HOUSTON, AUSTIN].map((place) =>
      project(place, pose, 45, 390 / 844)
    );
    for (const pin of pins) {
      expect(pin.x).toBeGreaterThan(safe.minX);
      expect(pin.x).toBeLessThan(safe.maxX);
      expect(pin.y).toBeGreaterThan(safe.minY);
      expect(pin.y).toBeLessThan(safe.maxY);
    }
    expect(
      Math.hypot(pins[0].x - pins[1].x, pins[0].y - pins[1].y)
    ).toBeGreaterThan(0.12);
  });
});

describe("frameBox", () => {
  // Catalog box for California. A centred flight leaves the inland half
  // under the right-hand panel, so the open window is only the coast.
  const california: [number, number, number, number] = [
    32.55, 42, -124.4, -114.1,
  ];
  const desktop: FrameOcclusion = {
    top: 0.1,
    right: 0.28,
    bottom: 0.18,
    left: 0.02,
  };

  it("holds California in the open part of a desktop window", () => {
    const pose = frameBox(california, {
      fovDeg: 45,
      aspect: 1440 / 900,
      occlude: desktop,
      padding: 0.04,
    });
    const safe = safeNdc(desktop, 0.04);
    const [south, north, west, east] = california;
    const corners = [
      { lat: south, lon: west },
      { lat: south, lon: east },
      { lat: north, lon: west },
      { lat: north, lon: east },
    ].map((place) => project(place, pose, 45, 1440 / 900));
    for (const corner of corners) {
      expect(corner.x).toBeGreaterThan(safe.minX - 0.02);
      expect(corner.x).toBeLessThan(safe.maxX + 0.02);
      expect(corner.y).toBeGreaterThan(safe.minY - 0.02);
      expect(corner.y).toBeLessThan(safe.maxY + 0.02);
    }
    const eastEdge = Math.max(...corners.map((corner) => corner.x));
    expect(eastEdge).toBeLessThan(safe.maxX + 0.02);
    expect(pose.lon).toBeGreaterThan(-119.25);
    // A continental floor (distance 1.78) used to show all of North America.
    expect(pose.distance).toBeGreaterThan(1.15);
    expect(pose.distance).toBeLessThan(1.55);
  });

  it("lifts a wide state above a phone dock", () => {
    const pose = frameBox(california, {
      fovDeg: 45,
      aspect: 390 / 844,
      occlude: PHONE,
      padding: 0.04,
    });
    const south = project({ lat: 32.55, lon: -119.25 }, pose, 45, 390 / 844);
    const safe = safeNdc(PHONE, 0.04);
    expect(south.y).toBeGreaterThan(safe.minY - 0.04);
    expect(pose.distance).toBeGreaterThan(1.05);
    expect(pose.distance).toBeLessThan(3);
  });
});

describe("frameStudy", () => {
  const desk: FrameOcclusion = {
    top: 0.12,
    right: 0.24,
    bottom: 0.18,
    left: 0.3,
  };
  const phone: FrameOcclusion = {
    top: 0.16,
    right: 0.04,
    bottom: 0.28,
    left: 0.04,
  };

  it("fills a laptop gap with a drawn Amazon box", () => {
    const box = [-4.2, -2.6, -63.2, -60.6] as const;
    const pose = frameStudy(box, {
      fovDeg: 45,
      aspect: 1440 / 900,
      occlude: desk,
      padding: 0.04,
    });
    expect(pose.distance).toBeGreaterThan(1.02);
    expect(pose.distance).toBeLessThan(1.7);
    const safe = safeNdc(desk, 0.04);
    const corners = [
      { lat: box[0], lon: box[2] },
      { lat: box[0], lon: box[3] },
      { lat: box[1], lon: box[2] },
      { lat: box[1], lon: box[3] },
    ].map((place) => project(place, pose, 45, 1440 / 900));
    const minY = Math.min(...corners.map((corner) => corner.y));
    const maxY = Math.max(...corners.map((corner) => corner.y));
    const minX = Math.min(...corners.map((corner) => corner.x));
    const maxX = Math.max(...corners.map((corner) => corner.x));
    const height = maxY - minY;
    const width = maxX - minX;
    const freeH = safe.maxY - safe.minY;
    const freeW = safe.maxX - safe.minX;
    expect(Math.max(height / freeH, width / freeW)).toBeGreaterThan(0.9);
    expect(Math.min(height / freeH, width / freeW)).toBeGreaterThan(0.9);
  });

  it("covers the open screen once the sphere's shortfall is counted", () => {
    const desk: FrameOcclusion = {
      top: 0.08,
      right: 0.24,
      bottom: 0.18,
      left: 0.02,
    };
    const box = [-4.0, -2.8, -62.8, -61.2] as const;
    const pose = frameStudy(box, {
      fovDeg: 45,
      aspect: 1440 / 900,
      occlude: desk,
      padding: 0.012,
    });
    const safe = safeNdc(desk, 0.012);
    const corners = [
      { lat: box[0], lon: box[2] },
      { lat: box[0], lon: box[3] },
      { lat: box[1], lon: box[2] },
      { lat: box[1], lon: box[3] },
    ].map((place) => project(place, pose, 45, 1440 / 900));
    const width =
      Math.max(...corners.map((corner) => corner.x)) -
      Math.min(...corners.map((corner) => corner.x));
    const height =
      Math.max(...corners.map((corner) => corner.y)) -
      Math.min(...corners.map((corner) => corner.y));
    const freeW = safe.maxX - safe.minX;
    const freeH = safe.maxY - safe.minY;
    // The short side has to pass the chrome. 1.08 of the tangent still
    // left about 50 px of the blurry base beside the panel. Filling the
    // open rectangle is not enough: the photo also has to pass the
    // screen edge, or the base shows as a dark strip past the panel.
    expect(Math.min(width / freeW, height / freeH)).toBeGreaterThan(1.15);
    expect(Math.min(...corners.map((corner) => corner.x))).toBeLessThan(-1.04);
    expect(Math.max(...corners.map((corner) => corner.x))).toBeGreaterThan(
      1.04
    );
    expect(Math.min(...corners.map((corner) => corner.y))).toBeLessThan(-1.04);
    expect(Math.max(...corners.map((corner) => corner.y))).toBeGreaterThan(
      1.04
    );
    const phone: FrameOcclusion = {
      top: 0.18,
      right: 0.02,
      bottom: 0.22,
      left: 0.02,
    };
    const phoneBox = [-3.7, -3.1, -62.7, -61.3] as const;
    const phonePose = frameStudy(phoneBox, {
      fovDeg: 45,
      aspect: 390 / 844,
      occlude: phone,
      padding: 0.012,
    });
    const phoneSafe = safeNdc(phone, 0.012);
    const north = project(
      { lat: phoneBox[1], lon: -62 },
      phonePose,
      45,
      390 / 844
    );
    const south = project(
      { lat: phoneBox[0], lon: -62 },
      phonePose,
      45,
      390 / 844
    );
    const span = Math.abs(north.y - south.y);
    expect(span).toBeGreaterThan((phoneSafe.maxY - phoneSafe.minY) * 1.15);
  });

  it("fills a phone instead of leaving a wide band", () => {
    const box = [-3.8, -3.1, -64.5, -59.5] as const;
    const pose = frameStudy(box, {
      fovDeg: 45,
      aspect: 390 / 844,
      occlude: phone,
      padding: 0.04,
    });
    const safe = safeNdc(phone, 0.04);
    const north = project({ lat: box[1], lon: -62 }, pose, 45, 390 / 844);
    const south = project({ lat: box[0], lon: -62 }, pose, 45, 390 / 844);
    const span = Math.abs(north.y - south.y);
    expect(span).toBeGreaterThan((safe.maxY - safe.minY) * 0.9);
    expect(pose.distance).toBeLessThan(1.7);
  });
});

describe("citySearchGaze", () => {
  it("pitches a city landing and stays overhead for a country", () => {
    expect(citySearchGaze(1, 48.8)).toEqual({
      pitch: PITCH_3D_DEG,
      heading: 0,
    });
    expect(citySearchGaze(2, 48.8)).toBeUndefined();
  });
});

describe("placeSearchDistance", () => {
  const austin: [number, number, number, number] = [
    30.0987, 30.5169, -97.9384, -97.5615,
  ];
  const texas: [number, number, number, number] = [25.8, 36.5, -106.6, -93.5];

  it("opens a geocoded city on the same close frame as a catalog city", () => {
    const wide = flyToDistance(austin);
    const close = placeSearchDistance(austin, 30.2672, -97.7431);
    expect(close).toBeLessThan(wide);
    expect(citySearchGaze(close, 30.27)).toEqual({
      pitch: PITCH_3D_DEG,
      heading: 0,
    });
  });

  it("keeps a state or a country on the wide frame", () => {
    expect(placeSearchDistance(texas, 31.0, -99.0)).toBe(flyToDistance(texas));
    expect(placeSearchDistance(null, 30.27, -97.74)).toBe(flyToDistance(null));
  });
});
