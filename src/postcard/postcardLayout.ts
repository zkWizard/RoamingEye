/**
 * Pixel boxes for a framed postcard. The compositor and the tests share
 * this math so a frame toggle cannot drift from the preview.
 */

import type { PostcardFrame } from "./postcardMeta";

export interface PostcardBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PostcardPoint {
  x: number;
  y: number;
}

export interface PostcardLayout {
  width: number;
  height: number;
  pad: number;
  photo: PostcardBox;
  title: PostcardPoint;
  subtitle: PostcardPoint;
  caption: PostcardPoint;
  watermark: PostcardPoint;
  overlay: boolean;
}

export interface CoverRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

const OUTPUT_WIDTH = 1200;
const FRAME_PAD = 40;
const FOOTER = 136;
const FOOTER_CAPTION = 176;
const BLEED_INSET = 36;

function clampSize(value: number, fallback: number): number {
  if (!Number.isFinite(value) || value <= 0) return fallback;
  return value;
}

/** A square crop that stays inside the source and sits on (cx, cy). */
export function squareCropAround(
  srcW: number,
  srcH: number,
  cx: number,
  cy: number
): CoverRect {
  const w = clampSize(srcW, 1);
  const h = clampSize(srcH, 1);
  const side = Math.min(w, h);
  const maxX = w - side;
  const maxY = h - side;
  const sx = Math.min(maxX, Math.max(0, cx - side / 2));
  const sy = Math.min(maxY, Math.max(0, cy - side / 2));
  return { sx, sy, sw: side, sh: side };
}

/**
 * A wide crop with the destination aspect, kept inside the source and
 * centred on (cx, cy). Used when a close view should fill a wide preview.
 */
export function wideCropAround(
  srcW: number,
  srcH: number,
  cx: number,
  cy: number,
  dstW: number,
  dstH: number
): CoverRect {
  const w = clampSize(srcW, 1);
  const h = clampSize(srcH, 1);
  const dw = clampSize(dstW, 1);
  const dh = clampSize(dstH, 1);
  const dstRatio = dw / dh;
  let sw = w;
  let sh = w / dstRatio;
  if (sh > h) {
    sh = h;
    sw = h * dstRatio;
  }
  if (sw > w) {
    sw = w;
    sh = w / dstRatio;
  }
  const sx = Math.min(w - sw, Math.max(0, cx - sw / 2));
  const sy = Math.min(h - sh, Math.max(0, cy - sh / 2));
  return { sx, sy, sw, sh };
}

/**
 * Close-up crop whose width and height keep the preview box aspect.
 * Shrinking one side alone would stretch the picture.
 */
export function closeCropSize(
  tight: number,
  previewWidth: number,
  previewHeight: number,
  maxWidth: number,
  maxHeight: number
): { sw: number; sh: number } {
  const aspect = Math.max(previewWidth, 1) / Math.max(previewHeight, 1);
  let sh = Math.max(1, tight);
  let sw = sh * aspect;
  if (sw > maxWidth) {
    sw = Math.max(1, maxWidth);
    sh = sw / aspect;
  }
  if (sh > maxHeight) {
    sh = Math.max(1, maxHeight);
    sw = sh * aspect;
  }
  if (sw > maxWidth) {
    sw = Math.max(1, maxWidth);
    sh = sw / aspect;
  }
  return { sw, sh };
}

/** Centre-crop a source so it covers the destination box. */
export function coverSourceRect(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): CoverRect {
  const sw0 = clampSize(srcW, 1);
  const sh0 = clampSize(srcH, 1);
  const dw = clampSize(dstW, 1);
  const dh = clampSize(dstH, 1);
  const srcRatio = sw0 / sh0;
  const dstRatio = dw / dh;
  if (srcRatio > dstRatio) {
    const sw = sh0 * dstRatio;
    return { sx: (sw0 - sw) / 2, sy: 0, sw, sh: sh0 };
  }
  const sh = sw0 / dstRatio;
  return { sx: 0, sy: (sh0 - sh) / 2, sw: sw0, sh };
}

export function postcardLayout(input: {
  sourceWidth: number;
  sourceHeight: number;
  frame: PostcardFrame;
  hasCaption: boolean;
}): PostcardLayout {
  const framed = input.frame !== "bleed";
  const pad = framed ? FRAME_PAD : 0;
  const footer = framed ? (input.hasCaption ? FOOTER_CAPTION : FOOTER) : 0;

  // A square photo crops the live canvas to the globe in the middle, so
  // the postcard is the Earth rather than the empty sky around it.
  const photoW = OUTPUT_WIDTH - pad * 2;
  const photoH = photoW;

  const width = photoW + pad * 2;
  const height = photoH + pad * 2 + footer;
  const photo = { x: pad, y: pad, w: photoW, h: photoH };

  if (!framed) {
    const left = BLEED_INSET;
    const titleY = height - (input.hasCaption ? 118 : 86);
    return {
      width,
      height,
      pad,
      photo,
      title: { x: left, y: titleY },
      subtitle: { x: left, y: titleY + 32 },
      caption: { x: left, y: titleY + 60 },
      watermark: { x: width - BLEED_INSET, y: height - 28 },
      overlay: true,
    };
  }

  const textX = pad;
  const titleY = pad + photoH + 48;
  return {
    width,
    height,
    pad,
    photo,
    title: { x: textX, y: titleY },
    subtitle: { x: textX, y: titleY + 32 },
    caption: { x: textX, y: titleY + 60 },
    watermark: { x: width - pad, y: height - 28 },
    overlay: false,
  };
}
