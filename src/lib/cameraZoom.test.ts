import { describe, expect, it } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import { latLngToVector3 } from "./geo";
import {
  ALTITUDE_ZOOM_STEP,
  MAX_CAMERA_DISTANCE,
  MIN_AGL_M,
  altitudeZoomDistance,
  clipPlanes,
  ellipsoidRadiusUnits,
  metresAboveEllipsoid,
  minimumCameraDistance,
  easedAltitudeDistance,
  nadirMetresPerPixel,
  obliqueMetresPerPixel,
  pinchAltitudeFactor,
  raySpherePoint,
  resolveGroundPoint,
  phoneGlobeFitDistance,
  phoneGlobeVerticalPan,
  thenNowPhonePan,
  storyStripBandBottom,
  photoOverlayResolution,
  scienceOverlayResolution,
  studyBaseErrorTarget,
  studyPhotoResolution,
  terrainErrorTarget,
  terrainHeightScale,
  wheelAltitudeFactor,
  beginStraightFlight,
  clearFlightTarget,
  currentFlightTarget,
  flightDurationSeconds,
  flightFrameSeconds,
  flightDestinationAltitudeM,
} from "./cameraZoom";
import { phoneGlobeClearAim, phoneGlobePixelRadius } from "./phoneGlobePlace";

describe("ellipsoidRadiusUnits", () => {
  it("is the scaled equatorial radius at the equator and shorter at the poles", () => {
    expect(ellipsoidRadiusUnits(0)).toBeCloseTo(0.996, 6);
    expect(ellipsoidRadiusUnits(90)).toBeLessThan(ellipsoidRadiusUnits(0));
    expect(ellipsoidRadiusUnits(-90)).toBeCloseTo(ellipsoidRadiusUnits(90), 8);
  });

  it("puts Houston a few kilometres inside the unit sphere", () => {
    const houston = ellipsoidRadiusUnits(29.76);
    expect(houston).toBeLessThan(1);
    expect(houston).toBeGreaterThan(0.994);
  });
});

describe("flightDestinationAltitudeM", () => {
  it("reads a Tokyo landing as a few kilometres up", () => {
    const lat = 35.68;
    const landing = ellipsoidRadiusUnits(lat) + (3000 / 6_378_137) * 0.996;
    expect(flightDestinationAltitudeM(landing, lat)).toBeGreaterThan(2500);
    expect(flightDestinationAltitudeM(landing, lat)).toBeLessThan(3500);
  });

  it("does not treat that same landing as ground level at the equator", () => {
    const lat = 35.68;
    const landing = ellipsoidRadiusUnits(lat) + (3000 / 6_378_137) * 0.996;
    // The camera is still over the Pacific when the flight starts. Measuring
    // the Tokyo distance at latitude 0 puts it under the equatorial radius.
    expect(metresAboveEllipsoid(landing, 0)).toBeLessThan(1);
    expect(flightDestinationAltitudeM(landing, lat)).toBeGreaterThan(2500);
  });
});

describe("minimumCameraDistance", () => {
  it("sits about MIN_AGL above flat ground and clears a summit", () => {
    const houston = minimumCameraDistance(29.76, 15);
    expect(metresAboveEllipsoid(houston, 29.76)).toBeCloseTo(MIN_AGL_M, 0);
    const everest = minimumCameraDistance(27.99, 8848);
    expect(metresAboveEllipsoid(everest, 27.99)).toBeGreaterThan(8800);
    expect(everest).toBeGreaterThan(houston);
  });

  it("is far inside the old orbital floor of 1.06", () => {
    expect(minimumCameraDistance(29.76)).toBeLessThan(1.01);
  });
});

describe("altitude zoom", () => {
  const floor = minimumCameraDistance(29.76);
  const limits = { min: floor, max: MAX_CAMERA_DISTANCE };

  it("multiplies altitude, so the old floor is not the end of the wheel", () => {
    const surface = ellipsoidRadiusUnits(29.76);
    let distance = 1.06;
    const startAgl = distance - surface;
    distance = altitudeZoomDistance(
      distance,
      surface,
      1 / ALTITUDE_ZOOM_STEP,
      limits
    );
    expect(distance - surface).toBeCloseTo(startAgl / ALTITUDE_ZOOM_STEP, 8);
    expect(distance).toBeLessThan(1.06);
  });

  it("reaches street level from the old floor and stops on the ground clearance", () => {
    const surface = ellipsoidRadiusUnits(29.76);
    let distance = 1.06;
    for (let i = 0; i < 40; i++) {
      distance = altitudeZoomDistance(
        distance,
        surface,
        1 / ALTITUDE_ZOOM_STEP,
        limits
      );
    }
    expect(distance).toBeCloseTo(floor, 8);
    expect(metresAboveEllipsoid(distance, 29.76)).toBeCloseTo(MIN_AGL_M, 0);
  });

  it("zooms back out to the same orbital cap", () => {
    const surface = ellipsoidRadiusUnits(29.76);
    let distance = floor;
    for (let i = 0; i < 40; i++) {
      distance = altitudeZoomDistance(
        distance,
        surface,
        ALTITUDE_ZOOM_STEP,
        limits
      );
    }
    expect(distance).toBeCloseTo(MAX_CAMERA_DISTANCE, 6);
  });
});

describe("wheel and pinch factors", () => {
  it("treats one mouse notch as one altitude step", () => {
    expect(wheelAltitudeFactor(-100, 0, false)).toBeCloseTo(
      1 / ALTITUDE_ZOOM_STEP,
      8
    );
    expect(wheelAltitudeFactor(100, 0, false)).toBeCloseTo(
      ALTITUDE_ZOOM_STEP,
      8
    );
  });

  it("amplifies a trackpad pinch and caps a single wild event", () => {
    const pinch = wheelAltitudeFactor(-12, 0, true);
    expect(pinch).toBeLessThan(1);
    // ctrlKey is the trackpad pinch: the same delta moves much further in.
    expect(pinch).toBeLessThan(wheelAltitudeFactor(-12, 0, false));
    expect(wheelAltitudeFactor(-10_000, 0, true)).toBeCloseTo(
      Math.pow(ALTITUDE_ZOOM_STEP, -6),
      8
    );
  });

  it("scales a two-finger pinch with the fingers", () => {
    expect(pinchAltitudeFactor(100, 200)).toBeCloseTo(0.5, 8);
    expect(pinchAltitudeFactor(200, 100)).toBeCloseTo(2, 8);
    expect(pinchAltitudeFactor(0, 100)).toBe(1);
  });
});

describe("eased altitude zoom", () => {
  const surface = ellipsoidRadiusUnits(29.76);

  it("moves toward the destination without reaching it in one short frame", () => {
    const step = easedAltitudeDistance(1.06, surface + 0.001, surface, 1 / 60);
    expect(step.distance).toBeLessThan(1.06);
    expect(step.distance).toBeGreaterThan(surface + 0.001);
    expect(step.settled).toBe(false);
  });

  it("lands on the destination after a short glide", () => {
    let distance = 1.06;
    let settled = false;
    for (let i = 0; i < 90 && !settled; i++) {
      const step = easedAltitudeDistance(
        distance,
        surface + 0.001,
        surface,
        1 / 60
      );
      distance = step.distance;
      settled = step.settled;
    }
    expect(settled).toBe(true);
    expect(distance).toBeCloseTo(surface + 0.001, 6);
  });

  it("does not move when no time has passed", () => {
    const step = easedAltitudeDistance(1.06, 1.02, surface, 0);
    expect(step.distance).toBe(1.06);
    expect(step.settled).toBe(false);
  });

  it("leaves street altitude on the first zoom-out frame", () => {
    const street = surface + 250 / 6_378_137;
    const wide = surface + 0.4;
    const step = easedAltitudeDistance(street, wide, surface, 1 / 60);
    expect(step.distance - surface).toBeGreaterThan((street - surface) * 8);
  });
});

describe("beginStraightFlight", () => {
  it("keeps an explicit length and remembers the city", () => {
    const duration = beginStraightFlight(
      { x: 0, y: 0, z: 2 },
      { x: 1, y: 0, z: 0 },
      1.7,
      10,
      20,
      1.5
    );
    expect(duration).toBe(1.7);
    expect(currentFlightTarget()).toEqual({ lat: 10, lon: 20, distance: 1.5 });
    clearFlightTarget();
    expect(currentFlightTarget()).toBeNull();
  });

  it("uses the clock it stamped when the frame does not pass one", () => {
    const duration = beginStraightFlight(
      { x: 0, y: 0, z: 2 },
      { x: 0, y: 0, z: 1 },
      undefined,
      0,
      0,
      1
    );
    const step = flightFrameSeconds(0.4, { elapsed: 0, duration });
    expect(step).toBeCloseTo(0.1);
  });
});

describe("flightDurationSeconds", () => {
  it("gives a city jump more time than a nudge, and stays bounded", () => {
    expect(flightDurationSeconds(0.05)).toBeLessThan(
      flightDurationSeconds(1.6)
    );
    expect(flightDurationSeconds(4)).toBe(2.6);
    expect(flightDurationSeconds(0)).toBe(0.9);
  });
});

describe("flightFrameSeconds", () => {
  it("keeps a stalled fly-to to one frame and lets a path catch up", () => {
    expect(flightFrameSeconds(0.25, false)).toBeCloseTo(0.1);
    expect(flightFrameSeconds(0.25, true)).toBeCloseTo(0.25);
    expect(flightFrameSeconds(-1, false)).toBe(0);
  });

  it("keeps early slow frames smooth and still lands by about three seconds", () => {
    const duration = 2.6;
    let elapsed = 0;
    let wall = 0;
    const early: number[] = [];
    while (elapsed < duration - 1e-6 && wall < 6) {
      const step = flightFrameSeconds(0.4, { elapsed, duration, wall });
      if (wall < 1.2) early.push(step);
      elapsed += step;
      wall += 0.4;
    }
    expect(early.length).toBeGreaterThan(0);
    for (const step of early) expect(step).toBeCloseTo(0.1);
    expect(elapsed).toBeGreaterThanOrEqual(duration - 1e-6);
    expect(wall).toBeLessThanOrEqual(3);
  });

  it("does not stretch a fast machine out to the wall-clock cap", () => {
    const duration = 2.6;
    let elapsed = 0;
    let wall = 0;
    while (elapsed < duration - 1e-6 && wall < 6) {
      const step = flightFrameSeconds(0.016, { elapsed, duration, wall });
      elapsed += step;
      wall += 0.016;
    }
    expect(wall).toBeLessThan(2.9);
    expect(wall).toBeGreaterThan(2.4);
  });

  it("skips ahead once the real clock is past the budget", () => {
    const step = flightFrameSeconds(0.4, {
      t0: performance.now() - 2600,
      elapsed: 0.4,
      duration: 2.6,
    });
    expect(step).toBeGreaterThan(1);
  });
});

describe("terrain error target", () => {
  it("stays coarse from orbit and sharp at street level", () => {
    expect(terrainErrorTarget(8_000)).toBe(8);
    expect(terrainErrorTarget(0.3)).toBe(1.25);
    const city = terrainErrorTarget(150);
    expect(city).toBeGreaterThan(1.25);
    expect(city).toBeLessThan(3);
  });

  it("keeps pitched targets sharp through a mountain close-up", () => {
    expect(terrainErrorTarget(40, 55)).toBeLessThanOrEqual(1.15);
    expect(terrainErrorTarget(40, 0)).toBeGreaterThan(1.15);
    expect(terrainErrorTarget(4, 55)).toBe(1);
  });
});

describe("satellite photo resolution", () => {
  it("stays one slippy tile from orbit and asks for street tiles up close", () => {
    expect(photoOverlayResolution(8_000)).toBe(256);
    expect(photoOverlayResolution(80)).toBe(256);
    expect(photoOverlayResolution(40)).toBe(512);
    expect(photoOverlayResolution(4)).toBe(512);
    expect(photoOverlayResolution(0)).toBe(256);
  });
});

describe("close-up base", () => {
  it("asks for a finer zoom around the box and stays coarse from orbit", () => {
    expect(studyBaseErrorTarget(824)).toBeLessThanOrEqual(1.5);
    expect(studyBaseErrorTarget(824)).toBeLessThan(terrainErrorTarget(824));
    expect(studyBaseErrorTarget(8_000)).toBe(terrainErrorTarget(8_000));
    expect(studyBaseErrorTarget(0.3)).toBe(terrainErrorTarget(0.3));
    expect(studyPhotoResolution(824)).toBe(512);
    expect(studyPhotoResolution(8_000)).toBe(256);
    expect(studyPhotoResolution(40)).toBe(512);
  });
});

describe("science overlay resolution", () => {
  it("gives a regional 1 km layer a sharp composite", () => {
    // The photograph budget here is several screen pixels, which is the blur
    // when the colour is stuck at 256 texels.
    const screen = 1_400;
    expect(terrainErrorTarget(screen)).toBeGreaterThan(4);
    expect(scienceOverlayResolution(screen, 978)).toBe(1024);
  });

  it("stays at the slippy tile size once the mesh is finer than the data", () => {
    expect(scienceOverlayResolution(20, 978)).toBe(256);
  });

  it("caps a wide view so every tile does not grow a huge canvas", () => {
    expect(scienceOverlayResolution(8_000, 978)).toBe(1024);
  });

  it("returns the floor when the inputs are not usable", () => {
    expect(scienceOverlayResolution(0, 978)).toBe(256);
    expect(scienceOverlayResolution(1_400, 0)).toBe(256);
  });
});

describe("terrain height scale", () => {
  it("is true scale when level", () => {
    expect(terrainHeightScale(10, 0)).toBe(1);
  });

  it("eases exaggeration down when the view is close enough to stretch imagery", () => {
    expect(terrainHeightScale(400, 55)).toBeCloseTo(1.75, 5);
    expect(terrainHeightScale(8, 55)).toBeCloseTo(1.5, 5);
    const mid = terrainHeightScale(80, 55);
    expect(mid).toBeGreaterThan(1.5);
    expect(mid).toBeLessThan(1.75);
  });
});

describe("oblique metres per pixel", () => {
  it("tightens under pitch so the tile budget follows the near ground", () => {
    const nadir = nadirMetresPerPixel(25_000, 900, 45);
    const pitched = obliqueMetresPerPixel(25_000, 900, 45, 55);
    expect(pitched).toBeLessThan(nadir);
    expect(pitched).toBeCloseTo(nadir * Math.cos((55 * Math.PI) / 180), 5);
  });
});

describe("nadir resolution and clip planes", () => {
  it("reports a few tens of centimetres per pixel at the street-level floor", () => {
    const mpp = nadirMetresPerPixel(MIN_AGL_M, 900, 45);
    expect(mpp).toBeGreaterThan(0.15);
    expect(mpp).toBeLessThan(0.4);
  });

  it("pulls the near plane inside the old 0.01 once the camera is close", () => {
    const surface = ellipsoidRadiusUnits(29.76);
    const street = minimumCameraDistance(29.76);
    const clip = clipPlanes(street, surface);
    expect(clip.near).toBeLessThan(0.01);
    expect(clip.near).toBeLessThan(street - surface);
    expect(clip.far / clip.near).toBeLessThan(2_000);
    const orbit = clipPlanes(3.2, surface);
    expect(orbit.far).toBeGreaterThan(40);
    expect(orbit.near).toBeLessThan(3.2 - surface);
  });
});

describe("resolveGroundPoint", () => {
  it("keeps an outside mesh hit and intersects the ellipsoid from inside", () => {
    const mesh = { x: 1, y: 0, z: 0 };
    expect(
      resolveGroundPoint(
        1.5,
        0,
        { x: 2, y: 0, z: 0 },
        { x: -1, y: 0, z: 0 },
        mesh
      )
    ).toBe(mesh);
    const camera = latLngToVector3(29.76, -95.37, minimumCameraDistance(29.76));
    const origin = { x: camera.x, y: camera.y, z: camera.z };
    const direction = camera.clone().negate().normalize();
    const hit = resolveGroundPoint(camera.length(), 29.76, origin, direction, {
      x: 0,
      y: 0,
      z: 0,
    });
    expect(hit).not.toBeNull();
    const point = new Vector3(hit!.x, hit!.y, hit!.z);
    expect(point.length()).toBeCloseTo(ellipsoidRadiusUnits(29.76), 4);
    expect(point.distanceTo(camera)).toBeLessThan(0.01);
  });

  it("returns null when the ray misses the sphere", () => {
    expect(
      raySpherePoint({ x: 2, y: 2, z: 0 }, { x: 0, y: 1, z: 0 }, 0.5)
    ).toBeNull();
  });
});

describe("phoneGlobeFitDistance", () => {
  it("fits a round limb inside a 390x844 phone band", () => {
    const canvasW = 390;
    const canvasH = 844;
    const box = Math.min(canvasW - 32, 620);
    const distance = phoneGlobeFitDistance(45, canvasW, canvasH, box, box);
    const tanHalf = Math.tan((45 * Math.PI) / 180 / 2);
    const diameter =
      (1 / Math.sqrt(distance * distance - 1) / tanHalf) * canvasH;
    expect(diameter).toBeCloseTo(box, 0);
    expect(diameter).toBeLessThanOrEqual(canvasW);
    const capped =
      (1 / Math.sqrt(MAX_CAMERA_DISTANCE ** 2 - 1) / tanHalf) * canvasH;
    expect(capped).toBeGreaterThan(canvasW);
  });
});

describe("storyStripBandBottom", () => {
  it("uses the strip top while the caption stays compact", () => {
    expect(storyStripBandBottom(520, 400, false, 110)).toBe(400);
  });

  it("keeps the compact height when the full card is open", () => {
    expect(storyStripBandBottom(520, 180, true, 110)).toBe(402);
  });

  it("falls back to the dock when the strip has no box yet", () => {
    expect(storyStripBandBottom(520, 0, false, 0)).toBe(520);
    expect(storyStripBandBottom(520, 180, true, Number.NaN)).toBe(180);
  });
});

describe("phoneGlobePixelRadius", () => {
  it("is the inverse of the fit distance", () => {
    const box = 358;
    const distance = phoneGlobeFitDistance(45, 390, 844, box, box);
    expect(phoneGlobePixelRadius(45, 844, distance) * 2).toBeCloseTo(box, 0);
  });
});

describe("phoneGlobeClearAim", () => {
  const north = { left: 7, top: 490, right: 51, bottom: 534 };
  const threeD = { left: 7, top: 540, right: 51, bottom: 584 };
  const orbit = { left: 7, top: 589, right: 98, bottom: 633 };

  it("centers in the band when the corner buttons miss the limb", () => {
    const aim = phoneGlobeClearAim(74, 642, 195, 181, [north, threeD, orbit]);
    expect(aim).toBeCloseTo(358, 0);
    const topGap = aim - 181 - 74;
    const bottomGap = 642 - (aim + 181);
    expect(topGap).toBeCloseTo(bottomGap, 0);
    expect(bottomGap).toBeGreaterThan(80);
  });

  it("raises only enough when a button moves up into the limb", () => {
    const raisedNorth = { ...north, top: 400, bottom: 444 };
    const aim = phoneGlobeClearAim(74, 642, 195, 181, [
      raisedNorth,
      threeD,
      orbit,
    ]);
    const reach = 181 + 12;
    const dx = 195 - raisedNorth.right;
    const expected = raisedNorth.top - Math.sqrt(reach * reach - dx * dx);
    expect(aim).toBeCloseTo(expected, 4);
    expect(aim).toBeLessThan(358);
    expect(aim).toBeGreaterThan(74 + 181);
  });

  it("lifts again when the same button moves further up", () => {
    const first = phoneGlobeClearAim(74, 642, 195, 181, [
      { ...north, top: 430, bottom: 474 },
    ]);
    const second = phoneGlobeClearAim(74, 642, 195, 181, [
      { ...north, top: 400, bottom: 444 },
    ]);
    expect(second).toBeLessThan(first);
    expect(first).toBeLessThan(358);
  });

  it("treats a bar under the centre as a full clearance", () => {
    const bar = { left: 0, top: 500, right: 390, bottom: 560 };
    const aim = phoneGlobeClearAim(74, 642, 195, 181, [bar]);
    expect(aim).toBeCloseTo(500 - (181 + 12), 4);
  });
});

describe("thenNowPhonePan", () => {
  it("lifts a close story into the open strip above the cards", () => {
    expect(thenNowPhonePan(844, 180, 420)).toBeLessThan(0);
  });

  it("leaves the camera alone when the cards leave no strip", () => {
    expect(thenNowPhonePan(844, 400, 420)).toBe(0);
  });
});

describe("phoneGlobeVerticalPan", () => {
  it("is zero when the globe stays in the middle of the canvas", () => {
    expect(phoneGlobeVerticalPan(844, 422)).toBeCloseTo(0, 5);
  });

  it("slides the limb without stretching it into an oval", () => {
    const width = 390;
    const height = 844;
    const camera = new PerspectiveCamera(45, width / height, 0.01, 100);
    camera.position.set(0, 0, 3.2);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const aimY = 330;
    camera.projectionMatrix.elements[9] += phoneGlobeVerticalPan(height, aimY);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    const d = camera.position.z;
    const z = 1 / d;
    const radius = Math.sqrt(1 - z * z);
    const point = new Vector3();
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let step = 0; step < 64; step += 1) {
      const angle = (step / 64) * Math.PI * 2;
      point.set(Math.cos(angle) * radius, Math.sin(angle) * radius, z);
      point.project(camera);
      const px = ((point.x + 1) / 2) * width;
      const py = ((1 - point.y) / 2) * height;
      minX = Math.min(minX, px);
      maxX = Math.max(maxX, px);
      minY = Math.min(minY, py);
      maxY = Math.max(maxY, py);
    }
    const pixelW = maxX - minX;
    const pixelH = maxY - minY;
    expect(Math.abs(pixelW - pixelH)).toBeLessThan(1.5);
    expect((minY + maxY) / 2).toBeCloseTo(aimY, 0);
  });
});
