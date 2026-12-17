/**
 * The storm highlight wants the clouds left in the daily photo.
 * The usual pass paints pale ocean grey, and that pass was eating
 * the swirl. Other views keep the calm ocean.
 */

let keep = false;
const listeners = new Set<() => void>();

export function keepCloudDetail(on: boolean): void {
  if (keep === on) return;
  keep = on;
  for (const listener of listeners) listener();
}

export function cloudDetailKept(): boolean {
  return keep;
}

export function onCloudDetail(listener: () => void): void {
  listeners.add(listener);
}
