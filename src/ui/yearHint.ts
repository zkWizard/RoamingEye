/**
 * The sentence "Slide this bar to move through the years" belongs on a
 * year ruler the visitor can actually move. A single day (Today's Earth,
 * a satellite photo) has no such bar, and neither does a dock that has
 * folded the ruler away.
 */

const HINT_KEY = "roamingeye:time-hint";

export interface YearHintInput {
  /** The visitor already moved the bar, so the sentence is retired. */
  retired: boolean;
  /** Today's Earth, a satellite day, or any other one-day dock. */
  singleDay: boolean;
  /** The ruler is on screen and accepts a drag or a key. */
  sliderUsable: boolean;
  /** How many different years that ruler covers. */
  yearCount: number;
}

/** True only when a multi-year slider is present and usable. */
export function yearHintShouldShow(input: YearHintInput): boolean {
  return (
    !input.retired &&
    !input.singleDay &&
    input.sliderUsable &&
    input.yearCount >= 2
  );
}

/**
 * Years covered by the ruler. The track's label is Year, Month, or Day.
 * A day ruler counts as more than one year once it is longer than a year.
 */
export function yearCountFromSlider(label: string, valueMax: number): number {
  const steps = valueMax + 1;
  if (!Number.isFinite(steps) || steps <= 0) return 0;
  if (label === "Year") return steps;
  if (label === "Month") return Math.ceil(steps / 12);
  if (label === "Day") return steps > 366 ? 2 : 1;
  return 0;
}

export interface YearHintState {
  hidden: boolean;
  /** We hid it because the bar was gone. A phone dismiss is not this. */
  held: boolean;
}

/**
 * Next hint state. A hide we caused can come back with the bar. A hide
 * something else caused (the phone bubble, a first visit that has not
 * offered the sentence) stays hidden.
 */
export function nextYearHint(input: {
  retired: boolean;
  shouldShow: boolean;
  hidden: boolean;
  held: boolean;
}): YearHintState {
  if (input.retired) return { hidden: true, held: false };
  if (input.shouldShow) {
    if (input.held) return { hidden: false, held: false };
    return { hidden: input.hidden, held: false };
  }
  if (!input.hidden) return { hidden: true, held: true };
  return { hidden: true, held: input.held };
}

function singleDayDock(doc: Document): boolean {
  const controls = doc.getElementById("controls");
  if (controls?.classList.contains("is-today-earth")) return true;
  return doc.querySelector(".legend.is-satellite") !== null;
}

/** True when the node and every ancestor are actually painted. */
function isPainted(el: HTMLElement): boolean {
  const view = el.ownerDocument.defaultView;
  if (!view) return false;
  for (let node: HTMLElement | null = el; node; node = node.parentElement) {
    const style = view.getComputedStyle(node);
    if (style.display === "none" || style.visibility === "hidden") return false;
  }
  return true;
}

function sliderReading(doc: Document): {
  usable: boolean;
  yearCount: number;
} {
  const track = doc.querySelector<HTMLElement>(".timeline__track");
  if (!track) return { usable: false, yearCount: 0 };
  const yearCount = yearCountFromSlider(
    track.getAttribute("aria-label") ?? "",
    Number(track.getAttribute("aria-valuemax"))
  );
  const usable =
    track.getAttribute("aria-hidden") !== "true" &&
    track.tabIndex >= 0 &&
    isPainted(track);
  return { usable, yearCount };
}

function describedBy(doc: Document, on: boolean): void {
  const track = doc.querySelector(".timeline__track");
  if (!track) return;
  if (on) track.setAttribute("aria-describedby", "time-hint");
  else track.removeAttribute("aria-describedby");
}

/** Hide or restore the year sentence to match the dock that is on screen. */
export function applyYearHint(doc: Document = document): void {
  const hint = doc.getElementById("time-hint");
  if (!hint) return;
  let retired: boolean;
  try {
    retired = localStorage.getItem(HINT_KEY) === "done";
  } catch {
    retired = true;
  }
  const slider = sliderReading(doc);
  const shouldShow = yearHintShouldShow({
    retired,
    singleDay: singleDayDock(doc),
    sliderUsable: slider.usable,
    yearCount: slider.yearCount,
  });
  const hiddenNow = hint.hidden !== false;
  const next = nextYearHint({
    retired,
    shouldShow,
    hidden: hiddenNow,
    held: hint.dataset.yearHeld === "1",
  });
  if (hiddenNow !== next.hidden) hint.hidden = next.hidden;
  if ((hint.dataset.yearHeld === "1") !== next.held) {
    if (next.held) hint.dataset.yearHeld = "1";
    else delete hint.dataset.yearHeld;
  }
  describedBy(doc, !next.hidden);
}

let started = false;

/**
 * Keep the sentence in step with the dock. Safe to call again: the first
 * call owns the watcher.
 */
export function watchYearHint(doc: Document = document): void {
  applyYearHint(doc);
  if (started) return;
  started = true;
  const observer = new MutationObserver(() => applyYearHint(doc));
  const controls = doc.getElementById("controls");
  if (controls) {
    observer.observe(controls, {
      attributes: true,
      attributeFilter: ["class"],
    });
  }
  const legend = doc.getElementById("legend");
  if (legend) {
    observer.observe(legend, {
      attributes: true,
      attributeFilter: ["class"],
    });
  }
  const timeline = doc.getElementById("timeline");
  if (timeline) {
    // A new ruler (layer change) and the track's own state. The play
    // button's class is left alone so a tour can start without this
    // watcher running on every frame of the flight.
    observer.observe(timeline, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "aria-hidden",
        "aria-label",
        "aria-valuemax",
        "tabindex",
      ],
    });
  }
}
