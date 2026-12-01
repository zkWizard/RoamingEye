import { describe, expect, it } from "vitest";
import {
  BufferGeometry,
  Float32BufferAttribute,
  PerspectiveCamera,
  Points,
} from "three";
import { latLngToVector3 } from "../lib/geo";
import {
  MARKER_TAP_PHONE_PX,
  pickMarkers,
  pickNearestScreen,
} from "./markerPick";

describe("screen pick", () => {
  it("keeps a phone-sized target that sits outside a 24px cell", () => {
    const points = [{ x: 40, y: 0 }];
    expect(pickNearestScreen(points, 0, 0, 18)).toBeNull();
    expect(pickNearestScreen(points, 0, 0, MARKER_TAP_PHONE_PX)).toEqual({
      index: 0,
      dist: 40,
    });
  });

  it("picks the closer marker and ignores a miss", () => {
    const points = [
      { x: 0, y: 0 },
      { x: 30, y: 0 },
    ];
    expect(pickNearestScreen(points, 8, 0, 18)?.index).toBe(0);
    expect(pickNearestScreen(points, 100, 100, 18)).toBeNull();
    expect(pickNearestScreen(points, 0, 0, 0)).toBeNull();
  });
});

describe("marker projection", () => {
  function cameraOn(lat: number, lon: number): PerspectiveCamera {
    const camera = new PerspectiveCamera(45, 1, 0.1, 100);
    const point = latLngToVector3(lat, lon, 3);
    camera.position.copy(point);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    return camera;
  }

  function cloud(lat: number, lon: number): Points {
    const point = latLngToVector3(lat, lon, 1);
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute([point.x, point.y, point.z], 3)
    );
    return new Points(geometry);
  }

  it("hits the marker facing the camera and skips the far side", () => {
    const camera = cameraOn(0, 0);
    const front = cloud(0, 0);
    const hit = pickMarkers([front], camera, 100, 100, 200, 200, 18);
    expect(hit?.index).toBe(0);
    expect(hit && hit.screenDist).toBeLessThan(5);

    const back = cloud(0, 180);
    expect(pickMarkers([back], camera, 100, 100, 200, 200, 200)).toBeNull();
  });

  it("chooses the closer cloud when two markers are on screen", () => {
    const camera = cameraOn(0, 0);
    const left = cloud(0, -8);
    const center = cloud(0, 0);
    const hit = pickMarkers([left, center], camera, 100, 100, 200, 200, 80);
    expect(hit?.cloud).toBe(1);
  });
});
