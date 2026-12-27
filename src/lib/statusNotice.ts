/**
 * Delay pills and the empty-storm note sit in one stack above the dock.
 * Then vs Now chips and the phone story caption occupy that same band, so
 * the stack has to rise above whichever of those reaches highest.
 */

export const STATUS_NOTICE_GAP = 12;
/** Chrome in the upper half is not a dock neighbour. */
export const STATUS_NOTICE_LOWER_BAND = 0.45;

export interface NoticeBox {
  top: number;
  bottom: number;
}

/**
 * Highest top the notice stack must clear. Upper chrome, such as the phone
 * Then and Now chips, stays out of the measurement.
 */
export function statusNoticeLimit(input: {
  viewportHeight: number;
  dockTop: number;
  boxes: Array<NoticeBox | null | undefined>;
}): number {
  let limit = input.dockTop;
  const mid = input.viewportHeight * STATUS_NOTICE_LOWER_BAND;
  for (const box of input.boxes) {
    if (!box) continue;
    if (!(box.bottom > box.top)) continue;
    if (box.bottom < mid) continue;
    if (box.top >= input.dockTop) continue;
    limit = Math.min(limit, box.top);
  }
  return limit;
}

/** CSS `bottom` for the notice stack, measured up from the viewport floor. */
export function statusNoticeBottom(input: {
  viewportHeight: number;
  limitTop: number;
  gap?: number;
}): number {
  const gap = input.gap ?? STATUS_NOTICE_GAP;
  return Math.max(gap, Math.round(input.viewportHeight - input.limitTop + gap));
}
