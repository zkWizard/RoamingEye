import {
  OCEAN_LABELS,
  labelClearsFrame,
  shiftLabelOffMarks,
  type ScreenMark,
  type ScreenRect,
} from "./atlasLabels";
import { formatLocalClock } from "./zoneClock";

/**
 * Country-name anchors the borders overlay draws, measured from the
 * longest ring of each named country. A time label steps off these
 * points so it does not sit on the name.
 */
export const COUNTRY_NAME_ANCHORS: readonly {
  name: string;
  lat: number;
  lon: number;
}[] = [
  { name: "Canada", lat: 56.47, lon: -90.96 },
  { name: "United States", lat: 38.23, lon: -90.22 },
  { name: "Mexico", lat: 23.82, lon: -103.05 },
  { name: "Brazil", lat: -9.54, lon: -56.94 },
  { name: "Greenland", lat: 74.08, lon: -40.99 },
  { name: "Russia", lat: 59.12, lon: 90.96 },
  { name: "China", lat: 37.28, lon: 105.78 },
  { name: "India", lat: 23.93, lon: 83.49 },
  { name: "Australia", lat: -23.77, lon: 133.28 },
  { name: "Algeria", lat: 29.7, lon: 3.21 },
  { name: "Kazakhstan", lat: 47.25, lon: 65.05 },
  { name: "Argentina", lat: -37.08, lon: -65.15 },
  { name: "South Africa", lat: -28.6, lon: 24.82 },
  { name: "Saudi Arabia", lat: 23.97, lon: 43.71 },
  { name: "Indonesia", lat: -2.11, lon: 121.56 },
  { name: "Egypt", lat: 28.32, lon: 31.58 },
  { name: "Japan", lat: 35.62, lon: 135.83 },
  { name: "Philippines", lat: 15.28, lon: 121.8 },
  { name: "Chile", lat: -38.34, lon: -71.47 },
  { name: "Papua New Guinea", lat: -7.93, lon: 146.37 },
];

export interface NameAnchor {
  name: string;
  lat: number;
  lon: number;
  /** Pixels to keep clear around the name. */
  radius: number;
}

/** Country names plus the five ocean names the borders overlay draws. */
export function placeNameAnchors(): NameAnchor[] {
  const countries = COUNTRY_NAME_ANCHORS.map((place) => ({
    ...place,
    radius: place.name.includes(" ") ? 52 : 40,
  }));
  const oceans = OCEAN_LABELS.map((place) => ({
    name: place.name,
    lat: place.lat,
    lon: place.lon,
    radius: 58,
  }));
  return [...countries, ...oceans];
}

/**
 * Local time for a zone label. "9:00 pm", not "UTC+9".
 * The offset still sets the clock. The letters UTC stay off the globe.
 */
export function formatZoneClockLabel(
  nowMs: number,
  offsetHours: number
): string {
  const full = formatLocalClock(nowMs, offsetHours);
  const cut = full.indexOf(" (");
  return cut === -1 ? full : full.slice(0, cut);
}

export interface ZoneLabelPoint {
  x: number;
  y: number;
  /** 1 faces the camera. Below about 0.25 the letters squash on the limb. */
  facing: number;
  text: string;
}

export interface PlacedZoneLabel {
  index: number;
  x: number;
  y: number;
}

function halfFor(text: string): { w: number; h: number } {
  return { w: Math.max(28, Math.ceil(text.length * 3.7)), h: 11 };
}

function hitsMark(
  x: number,
  y: number,
  half: { w: number; h: number },
  mark: ScreenMark,
  gap: number
): boolean {
  const nearestX = Math.min(Math.max(mark.x, x - half.w), x + half.w);
  const nearestY = Math.min(Math.max(mark.y, y - half.h), y + half.h);
  const dx = nearestX - mark.x;
  const dy = nearestY - mark.y;
  const limit = mark.radius + gap;
  return dx * dx + dy * dy < limit * limit;
}

function clearsMarks(
  x: number,
  y: number,
  half: { w: number; h: number },
  marks: readonly ScreenMark[],
  gap: number
): boolean {
  return !marks.some((mark) => hitsMark(x, y, half, mark, gap));
}

function boxesOverlap(
  a: { x: number; y: number; halfW: number; halfH: number },
  b: { x: number; y: number; halfW: number; halfH: number },
  gap: number
): boolean {
  return !(
    a.x + a.halfW + gap < b.x - b.halfW ||
    b.x + b.halfW + gap < a.x - a.halfW ||
    a.y + a.halfH + gap < b.y - b.halfH ||
    b.y + b.halfH + gap < a.y - a.halfH
  );
}

/**
 * Pick a screen spot for each time label.
 *
 * Face-on labels win. A label that would cover a country or ocean name,
 * another time, or the search, panel, or timeline is nudged aside, then
 * dropped if it still cannot sit in the clear. A null slot means hidden.
 */
export function layoutZoneLabels(input: {
  points: readonly ZoneLabelPoint[];
  viewport: { width: number; height: number };
  obstacles: readonly ScreenRect[];
  marks: readonly ScreenMark[];
}): Array<PlacedZoneLabel | null> {
  const out: Array<PlacedZoneLabel | null> = input.points.map(() => null);
  const order = input.points
    .map((point, index) => ({ point, index }))
    .filter((item) => item.point.facing > 0.28)
    .sort((a, b) => b.point.facing - a.point.facing);
  const placed: {
    x: number;
    y: number;
    halfW: number;
    halfH: number;
  }[] = [];

  for (const item of order) {
    const { point, index } = item;
    const half = halfFor(point.text);
    const shifted = shiftLabelOffMarks(
      { x: point.x, y: point.y },
      half,
      input.marks,
      8
    );
    const candidates = [
      shifted,
      { x: point.x, y: point.y - 22 },
      { x: point.x, y: point.y + 22 },
      { x: point.x - 30, y: point.y },
      { x: point.x + 30, y: point.y },
      { x: shifted.x, y: shifted.y - 24 },
      { x: shifted.x, y: shifted.y + 24 },
    ];
    let chosen: { x: number; y: number } | null = null;
    for (const spot of candidates) {
      const box = {
        x: spot.x,
        y: spot.y,
        halfW: half.w,
        halfH: half.h,
      };
      if (!labelClearsFrame(box, input.viewport, input.obstacles, 4)) {
        continue;
      }
      if (!clearsMarks(spot.x, spot.y, half, input.marks, 6)) continue;
      if (placed.some((other) => boxesOverlap(box, other, 4))) continue;
      chosen = spot;
      break;
    }
    if (!chosen) continue;
    placed.push({
      x: chosen.x,
      y: chosen.y,
      halfW: half.w,
      halfH: half.h,
    });
    out[index] = { index, x: chosen.x, y: chosen.y };
  }
  return out;
}
