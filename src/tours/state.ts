/**
 * Guided tour session. Pure state so Node tests can start, step, wrap,
 * end auto play, and close without a globe.
 */

export type TourView = "closed" | "picker" | "tour";

export interface TourSession {
  view: TourView;
  tourId: string | null;
  stopIndex: number;
  stopCount: number;
  autoPlay: boolean;
  /** True after auto play finishes the last stop. */
  ended: boolean;
}

export const AUTO_PLAY_HOLD_MS = 6000;

export function closedTourSession(): TourSession {
  return {
    view: "closed",
    tourId: null,
    stopIndex: 0,
    stopCount: 0,
    autoPlay: false,
    ended: false,
  };
}

export function openTourPicker(session: TourSession): TourSession {
  return {
    view: "picker",
    tourId: session.tourId,
    stopIndex: session.stopIndex,
    stopCount: session.stopCount,
    autoPlay: false,
    ended: session.ended,
  };
}

export function startTour(
  _session: TourSession,
  tourId: string,
  stopCount: number
): TourSession {
  const count = Number.isFinite(stopCount)
    ? Math.max(0, Math.floor(stopCount))
    : 0;
  if (!tourId || count < 1) return closedTourSession();
  return {
    view: "tour",
    tourId,
    stopIndex: 0,
    stopCount: count,
    autoPlay: false,
    ended: false,
  };
}

function clampIndex(index: number, stopCount: number): number {
  if (stopCount < 1) return 0;
  if (index < 0) return 0;
  if (index >= stopCount) return stopCount - 1;
  return index;
}

/** Step forward. The last stop wraps back to the first. */
export function nextStop(session: TourSession): TourSession {
  if (session.view !== "tour" || session.stopCount < 1) return session;
  const next = session.stopIndex + 1;
  const wrapped = next >= session.stopCount;
  return {
    ...session,
    stopIndex: wrapped ? 0 : next,
    ended: false,
  };
}

/** Step back. The first stop wraps to the last. */
export function prevStop(session: TourSession): TourSession {
  if (session.view !== "tour" || session.stopCount < 1) return session;
  const prev = session.stopIndex - 1;
  const wrapped = prev < 0;
  return {
    ...session,
    stopIndex: wrapped ? session.stopCount - 1 : prev,
    ended: false,
  };
}

export function goToStop(session: TourSession, index: number): TourSession {
  if (session.view !== "tour" || session.stopCount < 1) return session;
  return {
    ...session,
    stopIndex: clampIndex(index, session.stopCount),
    ended: false,
  };
}

export function toggleAutoPlay(session: TourSession): TourSession {
  if (session.view !== "tour") return session;
  const onLast =
    session.stopCount > 0 && session.stopIndex >= session.stopCount - 1;
  if (session.ended || onLast) {
    return { ...session, autoPlay: true, ended: false, stopIndex: 0 };
  }
  return { ...session, autoPlay: !session.autoPlay };
}

/**
 * Advance auto play after a hold. On the last stop the tour ends and
 * auto play turns off, instead of wrapping on its own.
 */
export function autoPlayTick(session: TourSession): TourSession {
  if (session.view !== "tour" || !session.autoPlay || session.stopCount < 1) {
    return session;
  }
  if (session.stopIndex >= session.stopCount - 1) {
    return { ...session, autoPlay: false, ended: true };
  }
  return {
    ...session,
    stopIndex: session.stopIndex + 1,
    ended: false,
  };
}

export function closeTourSession(): TourSession {
  return closedTourSession();
}

export function pauseAutoPlay(session: TourSession): TourSession {
  if (!session.autoPlay) return session;
  return { ...session, autoPlay: false };
}
