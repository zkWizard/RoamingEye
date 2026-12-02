import { describe, expect, it } from "vitest";
import { poseVectors } from "./cameraPose";
import { ellipsoidRadiusUnits } from "./cameraZoom";
import { geodeticLatitude, globeLatitude, vector3ToLatLng } from "./geo";
import {
  groundPickRadius,
  groundSurfaceForView,
  pickGround,
} from "./groundPick";

const PARIS = { lat: 48.8566, lon: 2.3522 };
const LONDON = { lat: 51.5074, lon: -0.1278 };

function tiltedView(geodeticLat: number, lon: number, altitude: number) {
  const globe = globeLatitude(geodeticLat);
  const surface = ellipsoidRadiusUnits(globe);
  const pose = {
    lat: globe,
    lon,
    distance: surface + altitude,
    pitch: 60,
    heading: 0,
  };
  const { eye, target } = poseVectors(pose, surface);
  const direction = target.clone().sub(eye).normalize();
  return { globe, eye, target, direction };
}

function southKm(hitLat: number, aimLat: number): number {
  return (hitLat - aimLat) * 111.2;
}

describe("tilted ground pick", () => {
  it("names London on the terrain, and the unit sphere about 60 km south", () => {
    const view = tiltedView(LONDON.lat, LONDON.lon, 0.027);
    expect(view.eye.length()).toBeGreaterThan(1);
    const surface = groundSurfaceForView({
      cameraDistance: view.eye.length(),
      latDeg: geodeticLatitude(view.globe),
      terrainDrawn: false,
      comparing: false,
    });
    expect(surface).toBe("terrain");

    const terrain = pickGround(
      view.eye,
      view.direction,
      groundPickRadius(surface, view.globe)
    );
    const shell = pickGround(view.eye, view.direction, 1);
    expect(terrain).not.toBeNull();
    expect(shell).not.toBeNull();

    expect(terrain!.place.lat).toBeCloseTo(LONDON.lat, 2);
    expect(terrain!.place.lon).toBeCloseTo(LONDON.lon, 2);
    expect(Math.abs(southKm(terrain!.place.lat, LONDON.lat))).toBeLessThan(2);

    expect(shell!.place.lat).toBeCloseTo(50.91, 1);
    expect(shell!.place.lat).toBeLessThan(LONDON.lat);
    expect(southKm(shell!.place.lat, LONDON.lat)).toBeLessThan(-40);
    expect(southKm(shell!.place.lat, LONDON.lat)).toBeGreaterThan(-80);
  });

  it("names Paris on the terrain, and the unit sphere in Essonne", () => {
    const view = tiltedView(PARIS.lat, PARIS.lon, 0.027);
    const terrain = pickGround(
      view.eye,
      view.direction,
      groundPickRadius("terrain", view.globe)
    );
    const shell = pickGround(view.eye, view.direction, 1);
    expect(terrain!.place.lat).toBeCloseTo(PARIS.lat, 2);
    expect(Math.abs(southKm(terrain!.place.lat, PARIS.lat))).toBeLessThan(2);
    expect(shell!.place.lat).toBeCloseTo(48.31, 1);
    expect(shell!.place.lat).toBeLessThan(48.5);
    expect(southKm(shell!.place.lat, PARIS.lat)).toBeLessThan(-40);
  });

  it("keeps a flat view on the same latitude for either surface", () => {
    const globe = globeLatitude(PARIS.lat);
    const surface = ellipsoidRadiusUnits(globe);
    const { eye, target } = poseVectors(
      {
        lat: globe,
        lon: PARIS.lon,
        distance: surface + 0.027,
        pitch: 0,
        heading: 0,
      },
      surface
    );
    const direction = target.clone().sub(eye).normalize();
    const terrain = pickGround(
      eye,
      direction,
      groundPickRadius("terrain", globe)
    );
    const shell = pickGround(eye, direction, 1);
    expect(terrain!.place.lat).toBeCloseTo(shell!.place.lat, 2);
    expect(terrain!.place.lat).toBeCloseTo(PARIS.lat, 2);
  });

  it("uses the science sphere from orbit, and the terrain up close", () => {
    expect(
      groundSurfaceForView({
        cameraDistance: 3.2,
        latDeg: 48.86,
        terrainDrawn: false,
        comparing: false,
      })
    ).toBe("sphere");
    expect(
      groundSurfaceForView({
        cameraDistance: 1.02,
        latDeg: 48.86,
        terrainDrawn: false,
        comparing: false,
      })
    ).toBe("terrain");
    expect(
      groundSurfaceForView({
        cameraDistance: 1.02,
        latDeg: 48.86,
        terrainDrawn: false,
        comparing: true,
      })
    ).toBe("sphere");
    expect(
      groundSurfaceForView({
        cameraDistance: 0.997,
        latDeg: 40.76,
        terrainDrawn: false,
        comparing: false,
      })
    ).toBe("terrain");
  });

  it("lands the center ray on the pose aim", () => {
    const view = tiltedView(PARIS.lat, PARIS.lon, 0.05);
    const hit = pickGround(
      view.eye,
      view.direction,
      groundPickRadius("terrain", view.globe)
    );
    const aim = vector3ToLatLng(view.target);
    expect(hit!.globe.lat).toBeCloseTo(aim.lat, 4);
    expect(hit!.globe.lon).toBeCloseTo(aim.lon, 4);
  });
});
