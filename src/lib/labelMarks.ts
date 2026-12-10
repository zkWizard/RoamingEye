/**
 * Marks a place name should step away from.
 * The quake answer publishes these. The station path uses the same shift.
 */

export interface LabelMark {
  lat: number;
  lon: number;
  /** Half the on-screen size, in CSS pixels. */
  radiusPx: number;
}

let marks: LabelMark[] = [];

export function setLabelMarks(next: readonly LabelMark[]): void {
  marks = next.map((mark) => ({
    lat: mark.lat,
    lon: mark.lon,
    radiusPx: mark.radiusPx,
  }));
}

export function labelMarks(): readonly LabelMark[] {
  return marks;
}
