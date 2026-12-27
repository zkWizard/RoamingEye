import { describe, expect, it } from "vitest";
import {
  closeCropSize,
  coverSourceRect,
  postcardLayout,
  squareCropAround,
  wideCropAround,
} from "./postcardLayout";

describe("coverSourceRect", () => {
  it("crops the sides of a wide source for a taller box", () => {
    const crop = coverSourceRect(1600, 900, 1000, 1000);
    expect(crop.sh).toBe(900);
    expect(crop.sw).toBeCloseTo(900);
    expect(crop.sx).toBeCloseTo(350);
    expect(crop.sy).toBe(0);
  });

  it("crops the top and bottom of a tall source for a wider box", () => {
    const crop = coverSourceRect(900, 1600, 1200, 800);
    expect(crop.sw).toBe(900);
    expect(crop.sh).toBeCloseTo(600);
    expect(crop.sy).toBeCloseTo(500);
    expect(crop.sx).toBe(0);
  });

  it("keeps a matching aspect uncropped", () => {
    expect(coverSourceRect(800, 600, 400, 300)).toEqual({
      sx: 0,
      sy: 0,
      sw: 800,
      sh: 600,
    });
  });
});

describe("wideCropAround", () => {
  it("takes a full-width band from a desk canvas for a wide preview", () => {
    const crop = wideCropAround(1280, 800, 640, 400, 352, 130);
    expect(crop.sw).toBe(1280);
    expect(crop.sh).toBeCloseTo(1280 / (352 / 130));
    expect(crop.sx).toBe(0);
    expect(crop.sy).toBeCloseTo((800 - crop.sh) / 2);
    expect(crop.sw / crop.sh).toBeCloseTo(352 / 130);
  });

  it("follows a phone view that sits above the canvas centre", () => {
    const crop = wideCropAround(390, 844, 195, 280, 350, 123);
    expect(crop.sw).toBe(390);
    expect(crop.sh).toBeCloseTo(390 / (350 / 123));
    expect(crop.sy).toBeCloseTo(280 - crop.sh / 2);
  });
});

describe("closeCropSize", () => {
  it("keeps the preview aspect when one side has to shrink", () => {
    const size = closeCropSize(200, 320, 140, 180, 400);
    expect(size.sw / size.sh).toBeCloseTo(320 / 140);
    expect(size.sw).toBeLessThanOrEqual(180);
    expect(size.sh).toBeLessThanOrEqual(400);
  });
});

describe("squareCropAround", () => {
  it("takes the middle square of a wide desk canvas", () => {
    expect(squareCropAround(1440, 900, 720, 450)).toEqual({
      sx: 270,
      sy: 0,
      sw: 900,
      sh: 900,
    });
  });

  it("follows a phone globe that sits above the canvas centre", () => {
    const crop = squareCropAround(390, 844, 195, 280);
    expect(crop.sw).toBe(390);
    expect(crop.sh).toBe(390);
    expect(crop.sx).toBe(0);
    expect(crop.sy).toBe(85);
  });

  it("clamps a crop that would leave the canvas", () => {
    expect(squareCropAround(390, 844, 195, 10)).toEqual({
      sx: 0,
      sy: 0,
      sw: 390,
      sh: 390,
    });
  });
});

describe("postcardLayout", () => {
  it("insets the photo and leaves a footer on a dark frame", () => {
    const layout = postcardLayout({
      sourceWidth: 1440,
      sourceHeight: 900,
      frame: "dark",
      hasCaption: false,
    });
    expect(layout.pad).toBe(40);
    expect(layout.overlay).toBe(false);
    expect(layout.photo.x).toBe(40);
    expect(layout.photo.y).toBe(40);
    expect(layout.width).toBe(layout.photo.w + 80);
    expect(layout.height).toBe(layout.photo.h + 80 + 136);
    expect(layout.photo.w).toBe(layout.photo.h);
    expect(layout.title.y).toBeGreaterThan(layout.photo.y + layout.photo.h);
    expect(layout.watermark.x).toBe(layout.width - 40);
  });

  it("grows the footer when a caption is present", () => {
    const plain = postcardLayout({
      sourceWidth: 1440,
      sourceHeight: 900,
      frame: "light",
      hasCaption: false,
    });
    const captioned = postcardLayout({
      sourceWidth: 1440,
      sourceHeight: 900,
      frame: "light",
      hasCaption: true,
    });
    expect(captioned.height).toBe(plain.height + 40);
    expect(captioned.photo).toEqual(plain.photo);
  });

  it("lets a full bleed photo fill the canvas and overlays the type", () => {
    const layout = postcardLayout({
      sourceWidth: 390,
      sourceHeight: 844,
      frame: "bleed",
      hasCaption: true,
    });
    expect(layout.pad).toBe(0);
    expect(layout.overlay).toBe(true);
    expect(layout.photo).toEqual({
      x: 0,
      y: 0,
      w: layout.width,
      h: layout.height,
    });
    expect(layout.title.y).toBeGreaterThan(layout.height / 2);
    expect(layout.watermark.x).toBe(layout.width - 36);
  });

  it("keeps a square photo for a tall phone canvas", () => {
    const layout = postcardLayout({
      sourceWidth: 390,
      sourceHeight: 844,
      frame: "dark",
      hasCaption: false,
    });
    expect(layout.photo.w).toBe(1120);
    expect(layout.photo.h).toBe(1120);
  });

  it("still builds a square photo when the canvas has no size", () => {
    const layout = postcardLayout({
      sourceWidth: 0,
      sourceHeight: 0,
      frame: "dark",
      hasCaption: false,
    });
    expect(layout.photo.w).toBe(1120);
    expect(layout.photo.h).toBe(1120);
  });
});
