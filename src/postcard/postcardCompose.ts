/**
 * Offscreen Canvas 2D compositor. Draws the live globe into a framed
 * postcard PNG. Loaded only with the postcard modal.
 */

import {
  coverSourceRect,
  postcardLayout,
  squareCropAround,
  closeCropSize,
  wideCropAround,
  type CoverRect,
} from "./postcardLayout";
import {
  POSTCARD_WATERMARK,
  postcardSubtitle,
  type PostcardFrame,
} from "./postcardMeta";

export interface PostcardPaint {
  source: CanvasImageSource;
  sourceWidth: number;
  sourceHeight: number;
  frame: PostcardFrame;
  title: string;
  layerName: string;
  dateLabel: string;
  caption: string;
}

const FONT = '"Geist Variable", Geist, ui-sans-serif, sans-serif';

function palette(frame: PostcardFrame): {
  bg: string;
  title: string;
  meta: string;
  caption: string;
  mark: string;
} {
  if (frame === "light") {
    return {
      bg: "#f4efe6",
      title: "#1b1a17",
      meta: "#5c564c",
      caption: "#3a342c",
      mark: "rgba(40, 34, 26, 0.45)",
    };
  }
  if (frame === "bleed") {
    return {
      bg: "#05070d",
      title: "#f7f4ee",
      meta: "rgba(247, 244, 238, 0.82)",
      caption: "#f7f4ee",
      mark: "rgba(247, 244, 238, 0.7)",
    };
  }
  return {
    bg: "#12151c",
    title: "#f4f1ea",
    meta: "#b7c0ce",
    caption: "#e6e1d6",
    mark: "rgba(232, 238, 247, 0.42)",
  };
}

/**
 * Find the lit globe on the live canvas. A phone seats the Earth above
 * centre, so a crop on the canvas middle would cut the picture in half.
 */
function globeSquareCrop(
  source: CanvasImageSource,
  srcW: number,
  srcH: number
): CoverRect {
  const fallback = squareCropAround(srcW, srcH, srcW / 2, srcH / 2);
  const probe = document.createElement("canvas");
  probe.width = srcW;
  probe.height = srcH;
  const ctx = probe.getContext("2d", { willReadFrequently: true });
  if (!ctx) return fallback;
  try {
    ctx.drawImage(source, 0, 0, srcW, srcH);
    const pixels = ctx.getImageData(0, 0, srcW, srcH).data;
    let sumX = 0;
    let sumY = 0;
    let lit = 0;
    const step = Math.max(1, Math.floor(Math.min(srcW, srcH) / 180));
    for (let y = 0; y < srcH; y += step) {
      for (let x = 0; x < srcW; x += step) {
        const i = (y * srcW + x) * 4;
        if (pixels[i] + pixels[i + 1] + pixels[i + 2] > 36) {
          sumX += x;
          sumY += y;
          lit += 1;
        }
      }
    }
    if (lit < 8) return fallback;
    return squareCropAround(srcW, srcH, sumX / lit, sumY / lit);
  } catch {
    return fallback;
  }
}

function fitLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}...`).width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut}...`;
}

/** Tight crop of a city close-up, so downtown fills the preview. */
export function cropCloseViewFromSnapshot(
  source: HTMLCanvasElement,
  previewWidth: number,
  previewHeight: number
): HTMLCanvasElement {
  const square = globeSquareCrop(source, source.width, source.height);
  const tight = Math.max(1, Math.round(Math.min(square.sw, square.sh) * 0.62));
  const cx = square.sx + square.sw / 2;
  const cy = square.sy + square.sh / 2;
  const crop = wideCropAround(
    source.width,
    source.height,
    cx,
    cy,
    previewWidth,
    previewHeight
  );
  const sized = closeCropSize(
    tight,
    previewWidth,
    previewHeight,
    Math.min(crop.sw, source.width),
    Math.min(crop.sh, source.height)
  );
  const sw = sized.sw;
  const sh = sized.sh;
  const sx = Math.min(Math.max(0, cx - sw / 2), Math.max(0, source.width - sw));
  const sy = Math.min(
    Math.max(0, cy - sh / 2),
    Math.max(0, source.height - sh)
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(sw));
  canvas.height = Math.max(1, Math.round(sh));
  const ctx = canvas.getContext("2d");
  if (!ctx) return source;
  try {
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    return canvas;
  } catch {
    return source;
  }
}

/** Wide crop of the current view, so a close place fills the preview box. */
export function cropWideViewFromSnapshot(
  source: HTMLCanvasElement,
  previewWidth: number,
  previewHeight: number
): HTMLCanvasElement {
  const square = globeSquareCrop(source, source.width, source.height);
  const crop = wideCropAround(
    source.width,
    source.height,
    square.sx + square.sw / 2,
    square.sy + square.sh / 2,
    previewWidth,
    previewHeight
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(crop.sw));
  canvas.height = Math.max(1, Math.round(crop.sh));
  const ctx = canvas.getContext("2d");
  if (!ctx) return source;
  try {
    ctx.drawImage(
      source,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      0,
      0,
      canvas.width,
      canvas.height
    );
    return canvas;
  } catch {
    return source;
  }
}

/** Square crop of the lit globe, for a compact share preview. */
export function cropGlobeFromSnapshot(
  source: HTMLCanvasElement
): HTMLCanvasElement {
  const crop = globeSquareCrop(source, source.width, source.height);
  const canvas = document.createElement("canvas");
  const side = Math.max(1, Math.round(Math.min(crop.sw, crop.sh)));
  canvas.width = side;
  canvas.height = side;
  const ctx = canvas.getContext("2d");
  if (!ctx) return source;
  try {
    ctx.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, side, side);
    return canvas;
  } catch {
    return source;
  }
}

/** Paint a postcard onto a new canvas. */
export function composePostcard(paint: PostcardPaint): HTMLCanvasElement {
  const layout = postcardLayout({
    sourceWidth: paint.sourceWidth,
    sourceHeight: paint.sourceHeight,
    frame: paint.frame,
    hasCaption: paint.caption.trim().length > 0,
  });
  const canvas = document.createElement("canvas");
  canvas.width = layout.width;
  canvas.height = layout.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const colors = palette(paint.frame);
  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, layout.width, layout.height);

  const globe = globeSquareCrop(
    paint.source,
    paint.sourceWidth,
    paint.sourceHeight
  );
  const crop = coverSourceRect(
    globe.sw,
    globe.sh,
    layout.photo.w,
    layout.photo.h
  );
  crop.sx += globe.sx;
  crop.sy += globe.sy;
  ctx.drawImage(
    paint.source,
    crop.sx,
    crop.sy,
    crop.sw,
    crop.sh,
    layout.photo.x,
    layout.photo.y,
    layout.photo.w,
    layout.photo.h
  );

  if (layout.overlay) {
    const fade = ctx.createLinearGradient(
      0,
      layout.height * 0.55,
      0,
      layout.height
    );
    fade.addColorStop(0, "rgba(5, 7, 13, 0)");
    fade.addColorStop(1, "rgba(5, 7, 13, 0.78)");
    ctx.fillStyle = fade;
    ctx.fillRect(0, layout.height * 0.55, layout.width, layout.height * 0.45);
  }

  const maxText =
    layout.width - layout.title.x - (layout.overlay ? 36 : layout.pad);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = colors.title;
  ctx.font = `700 36px ${FONT}`;
  ctx.fillText(
    fitLine(ctx, paint.title || "Earth", maxText),
    layout.title.x,
    layout.title.y
  );

  ctx.fillStyle = colors.meta;
  ctx.font = `500 22px ${FONT}`;
  ctx.fillText(
    fitLine(ctx, postcardSubtitle(paint.layerName, paint.dateLabel), maxText),
    layout.subtitle.x,
    layout.subtitle.y
  );

  if (paint.caption.trim()) {
    ctx.fillStyle = colors.caption;
    ctx.font = `500 22px ${FONT}`;
    ctx.fillText(
      fitLine(ctx, paint.caption.trim(), maxText),
      layout.caption.x,
      layout.caption.y
    );
  }

  ctx.fillStyle = colors.mark;
  ctx.font = `500 16px ${FONT}`;
  ctx.textAlign = "right";
  ctx.fillText(POSTCARD_WATERMARK, layout.watermark.x, layout.watermark.y);
  ctx.textAlign = "left";
  return canvas;
}

export function canvasToPngBlob(
  canvas: HTMLCanvasElement
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

export async function copyPngBlob(blob: Blob): Promise<"copied" | "blocked"> {
  try {
    if (
      typeof ClipboardItem === "undefined" ||
      typeof navigator.clipboard?.write !== "function"
    ) {
      return "blocked";
    }
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return "copied";
  } catch {
    return "blocked";
  }
}

export function downloadPngBlob(blob: Blob, filename: string): void {
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(href);
}
