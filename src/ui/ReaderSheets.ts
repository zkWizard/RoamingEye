/**
 * The Save video sheet and the About this layer sheet.
 *
 * Loaded on the first open, so the entry chunk keeps only the click.
 * One card at a time. Save video sits off the globe. About this layer keeps
 * its own place above the dock and the camera buttons.
 */
import { clipRecordingSupported } from "../lib/clipFrame";
import {
  CLIP_MAKE_ANOTHER,
  clipAgainLabel,
  clipOfferCopy,
  clipPlaceLabel,
  clipProgressFraction,
  clipRange,
  clipStatusCopy,
  type ClipChoiceId,
  type ClipPhase,
  type ClipSpan,
} from "../lib/clipOffer";
import { aboutCopy, type AboutMode } from "../lib/layerAboutCopy";
import {
  placeReaderSheet,
  placeSaveVideoSheet,
  type Rect,
} from "../lib/readerSheetPlace";
import { afterResize } from "../lib/resizeFrame";
import type { LayerId } from "../lib/timeline";

export interface SaveVideoFacts {
  title: string;
  searched: string;
  region: string;
  wholeEarth: boolean;
  date: string;
  length: number;
  index: number;
  restartFrom: number;
  still: boolean;
  daily: boolean;
  canOrbit: boolean;
  labelAt(index: number): string;
}

export interface ClipViewSnap {
  index: number;
  lat: number;
  lon: number;
  distance: number;
  pitch: number;
  heading: number;
  orbit: boolean;
}

export interface SaveVideoHost {
  facts(): SaveVideoFacts;
  /**  The picture on screen while a save is running. */
  index(): number;
  record(
    choice: ClipChoiceId,
    range: { from: number; to: number },
    signal: AbortSignal
  ): Promise<ClipPhase | "nothing">;
  /** Stop the playback. Cancel uses this so a stopped save is not kept. */
  stop(): void;
  snapshot(): ClipViewSnap;
  restore(snap: ClipViewSnap): void;
  /** 0 at the start of a circle, 1 at the end. */
  orbitProgress(): number;
  announce(message: string): void;
  setAboutExpanded(open: boolean): void;
}

export interface AboutHost {
  mode: AboutMode;
  layerId: LayerId;
  day?: string;
  setAboutExpanded(open: boolean): void;
}

interface SheetParts {
  root: HTMLDivElement;
  title: HTMLHeadingElement;
  body: HTMLParagraphElement;
  note: HTMLParagraphElement;
  status: HTMLParagraphElement;
  meter: HTMLDivElement;
  meterFill: HTMLSpanElement;
  choices: HTMLDivElement;
  cancel: HTMLButtonElement;
  again: HTMLButtonElement;
  link: HTMLAnchorElement;
  close: HTMLButtonElement;
}

let parts: SheetParts | null = null;
let stopWatch: (() => void) | null = null;
let poll = 0;
let recordAbort: AbortController | undefined;
let setAboutExpanded: ((open: boolean) => void) | undefined;
let range: { from: number; to: number } | null = null;
let saveHost: SaveVideoHost | null = null;
let savedSnap: ClipViewSnap | null = null;
let pendingAbout: AboutHost | null = null;

function browserCanRecord(): boolean {
  return clipRecordingSupported({
    mediaRecorder: typeof MediaRecorder !== "undefined",
    captureStream:
      typeof HTMLCanvasElement !== "undefined" &&
      typeof HTMLCanvasElement.prototype.captureStream === "function",
    isTypeSupported: (mime) => {
      if (typeof MediaRecorder === "undefined") return false;
      try {
        return MediaRecorder.isTypeSupported(mime);
      } catch {
        return false;
      }
    },
  });
}

function boxOf(selector: string): Rect | null {
  const el = document.querySelector(selector);
  if (!el) return null;
  const style = getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return null;
  const rect = el.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) return null;
  return {
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
    left: rect.left,
  };
}

function headerBottom(): number {
  let bottom = 64;
  for (const selector of [".brand", ".search"]) {
    const el = document.querySelector(selector);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.height > 0) bottom = Math.max(bottom, rect.bottom);
  }
  return Math.round(bottom);
}

function place(root: HTMLElement): void {
  const view = { width: window.innerWidth, height: window.innerHeight };
  const obstacles = {
    dock: boxOf(".overlay--bottom"),
    tilt: boxOf(".tilt-dock"),
    explore: boxOf("#explore"),
    draw: boxOf(".draw-banner"),
    headerBottom: headerBottom(),
  };
  const spot =
    root.dataset.kind === "clip"
      ? placeSaveVideoSheet(view, obstacles)
      : placeReaderSheet(view, obstacles);
  root.style.left = `${spot.left}px`;
  root.style.width = `${spot.width}px`;
  root.style.bottom = `${spot.bottom}px`;
  root.style.maxHeight = `${spot.maxHeight}px`;
}

function watch(root: HTMLElement): void {
  stopWatch?.();
  const apply = afterResize(() => place(root));
  const observer = new ResizeObserver(apply);
  const dock = document.querySelector(".overlay--bottom");
  const tilt = document.querySelector(".tilt-dock");
  const explore = document.querySelector("#explore");
  const draw = document.querySelector(".draw-banner");
  if (dock) observer.observe(dock);
  if (tilt) observer.observe(tilt);
  if (explore) observer.observe(explore);
  if (draw) observer.observe(draw);
  const mutations = new MutationObserver(() => {
    const banner = document.querySelector(".draw-banner");
    if (banner) observer.observe(banner);
    apply();
  });
  mutations.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["hidden", "class", "style"],
  });
  window.addEventListener("resize", apply);
  stopWatch = () => {
    observer.disconnect();
    mutations.disconnect();
    window.removeEventListener("resize", apply);
    stopWatch = null;
  };
}

function focusQuiet(el: HTMLElement): void {
  el.focus({ preventScroll: true, focusVisible: false });
}

function onEscape(event: KeyboardEvent): void {
  if (event.key !== "Escape" || !parts || parts.root.hidden) return;
  const target = event.target;
  if (target instanceof HTMLElement) {
    if (
      target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.isContentEditable
    ) {
      return;
    }
  }
  event.preventDefault();
  event.stopPropagation();
  dismiss();
}

function build(): SheetParts {
  const root = document.createElement("div");
  root.className = "reader-sheet";
  root.hidden = true;
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-labelledby", "reader-sheet-title");

  const head = document.createElement("div");
  head.className = "reader-sheet__head";
  const title = document.createElement("h2");
  title.id = "reader-sheet-title";
  title.className = "reader-sheet__title";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "reader-sheet__close";
  close.textContent = "Close";
  close.addEventListener("click", () => dismiss());
  head.append(title, close);

  const body = document.createElement("p");
  body.className = "reader-sheet__body";
  const note = document.createElement("p");
  note.className = "reader-sheet__note";
  const status = document.createElement("p");
  status.className = "reader-sheet__status";
  status.setAttribute("role", "status");

  const meter = document.createElement("div");
  meter.className = "reader-sheet__meter";
  meter.hidden = true;
  meter.setAttribute("role", "progressbar");
  meter.setAttribute("aria-label", "Video progress");
  meter.setAttribute("aria-valuemin", "0");
  meter.setAttribute("aria-valuemax", "100");
  meter.setAttribute("aria-valuenow", "0");
  const meterFill = document.createElement("span");
  meter.append(meterFill);

  const choices = document.createElement("div");
  choices.className = "reader-sheet__choices";
  choices.hidden = true;

  const actions = document.createElement("div");
  actions.className = "reader-sheet__actions";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "reader-sheet__cancel";
  cancel.textContent = "Cancel";
  cancel.hidden = true;
  cancel.addEventListener("click", () => {
    recordAbort?.abort();
  });
  const again = document.createElement("button");
  again.type = "button";
  again.className = "reader-sheet__again";
  again.textContent = CLIP_MAKE_ANOTHER;
  again.hidden = true;
  again.addEventListener("click", () => {
    if (saveHost) showChoices(saveHost);
  });
  const link = document.createElement("a");
  link.className = "reader-sheet__link";
  link.hidden = true;
  actions.append(cancel, again, link);

  root.append(head, body, note, choices, status, meter, actions);
  document.body.append(root);
  document.addEventListener("keydown", onEscape, true);

  return {
    root,
    title,
    body,
    note,
    status,
    meter,
    meterFill,
    choices,
    cancel,
    again,
    link,
    close,
  };
}

function sheet(): SheetParts {
  parts ??= build();
  return parts;
}

function stopPoll(): void {
  window.clearInterval(poll);
  poll = 0;
}

function restoreView(): void {
  if (saveHost && savedSnap) saveHost.restore(savedSnap);
  savedSnap = null;
}

function endRecording(): void {
  recordAbort?.abort();
  recordAbort = undefined;
  stopPoll();
}

/** Hide the card. A save that is still running is stopped and not kept. */
export function dismiss(): void {
  if (!parts) return;
  const running = Boolean(recordAbort) || Boolean(savedSnap);
  endRecording();
  parts.root.hidden = true;
  stopWatch?.();
  setAboutExpanded?.(false);
  if (!running) restoreView();
}

function show(root: HTMLElement): void {
  root.hidden = false;
  place(root);
  watch(root);
}

function paintOffer(
  ui: SheetParts,
  offer: { heading: string; body: string; note: string }
): void {
  ui.title.textContent = offer.heading;
  ui.body.textContent = offer.body;
  ui.body.hidden = offer.body.length === 0;
  ui.note.textContent = offer.note;
  ui.note.hidden = offer.note.length === 0;
}

function hideIntro(ui: SheetParts): void {
  ui.body.hidden = true;
  ui.note.hidden = true;
}

function paintStatus(ui: SheetParts, text: string): void {
  ui.status.hidden = text.length === 0;
  if (ui.status.textContent === text) return;
  ui.status.textContent = text;
}

function paintProgress(ui: SheetParts, fraction: number, label: string): void {
  const percent = Math.round(Math.min(1, Math.max(0, fraction)) * 100);
  ui.meterFill.style.width = `${percent}%`;
  ui.meter.setAttribute("aria-valuenow", String(percent));
  ui.meter.setAttribute("aria-valuetext", label);
}

function placeOf(facts: SaveVideoFacts): string {
  return clipPlaceLabel({
    searched: facts.searched,
    region: facts.region,
    wholeEarth: facts.wholeEarth,
  });
}

function spanFrom(facts: SaveVideoFacts): {
  span: ClipSpan;
  from: number;
  to: number;
} {
  const { from, to, steps } = clipRange(facts);
  return {
    from,
    to,
    span: {
      title: facts.title,
      fromLabel: facts.labelAt(from),
      toLabel: facts.labelAt(to),
      steps,
    },
  };
}

function paintChoices(
  ui: SheetParts,
  host: SaveVideoHost,
  choices: { id: ClipChoiceId; label: string; detail: string }[]
): void {
  ui.choices.replaceChildren();
  ui.choices.hidden = choices.length === 0;
  for (const choice of choices) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "reader-sheet__choice";
    button.dataset.choice = choice.id;
    const label = document.createElement("span");
    label.className = "reader-sheet__choice-label";
    label.textContent = choice.label;
    const detail = document.createElement("span");
    detail.className = "reader-sheet__choice-detail";
    detail.textContent = choice.detail;
    button.append(label, detail);
    button.addEventListener("click", () => startChoice(host, choice.id));
    ui.choices.append(button);
  }
}

function showChoices(host: SaveVideoHost): void {
  const ui = sheet();
  saveHost = host;
  const facts = host.facts();
  const planned = spanFrom(facts);
  range = { from: planned.from, to: planned.to };
  const offer = clipOfferCopy({
    place: placeOf(facts),
    view: facts.title,
    date: facts.date,
    still: facts.still,
    daily: facts.daily,
    canOrbit: facts.canOrbit,
    wholeEarth: facts.wholeEarth,
    span: planned.span,
  });
  paintOffer(ui, offer);
  paintChoices(ui, host, offer.choices);
  paintStatus(ui, "");
  ui.meter.hidden = true;
  ui.cancel.hidden = true;
  ui.again.hidden = true;
  ui.again.textContent = CLIP_MAKE_ANOTHER;
  ui.link.hidden = true;
  show(ui.root);
  const first = ui.choices.querySelector("button");
  focusQuiet(first ?? ui.close);
}

function startChoice(host: SaveVideoHost, choice: ClipChoiceId): void {
  const ui = sheet();
  const facts = host.facts();
  const planned = spanFrom(facts);
  range = { from: planned.from, to: planned.to };
  savedSnap = host.snapshot();
  ui.choices.hidden = true;
  ui.again.hidden = true;
  hideIntro(ui);
  paintStatus(ui, clipStatusCopy("recording", "", choice, facts.wholeEarth));
  ui.meter.hidden = false;
  ui.cancel.hidden = false;
  paintProgress(
    ui,
    0,
    clipStatusCopy("recording", "", choice, facts.wholeEarth)
  );
  host.announce(
    choice === "orbit"
      ? facts.wholeEarth
        ? "Saving a video turning the Earth"
        : `Saving a video circling ${placeOf(facts)}`
      : `Saving a video of ${facts.title}`
  );
  place(ui.root);
  focusQuiet(ui.cancel);

  const controller = new AbortController();
  recordAbort = controller;
  const signal = controller.signal;
  signal.addEventListener("abort", () => host.stop(), { once: true });

  poll = window.setInterval(() => {
    if (ui.root.hidden || ui.root.dataset.kind !== "clip" || !range) return;
    if (choice === "orbit") {
      const line = clipStatusCopy("recording", "", "orbit", facts.wholeEarth);
      paintStatus(ui, line);
      paintProgress(ui, host.orbitProgress(), line);
      return;
    }
    const fraction = clipProgressFraction(host.index(), range.from, range.to);
    const month = facts.labelAt(host.index());
    const line = clipStatusCopy("recording", month, "years");
    paintStatus(ui, line);
    paintProgress(ui, fraction, line);
  }, 200);

  const finish = (result: ClipPhase | "nothing"): void => {
    if (recordAbort === controller) recordAbort = undefined;
    stopPoll();
    ui.cancel.hidden = true;
    restoreView();
    const about = pendingAbout;
    pendingAbout = null;
    if (about) {
      showAbout(about);
      return;
    }
    if (ui.root.hidden || ui.root.dataset.kind !== "clip") return;
    const phase: ClipPhase =
      result === "nothing" ? "failed" : result === "busy" ? "busy" : result;
    const line = clipStatusCopy(phase);
    hideIntro(ui);
    paintStatus(ui, line);
    ui.meter.hidden = true;
    const canAgain =
      phase === "saved" || phase === "cancelled" || phase === "failed";
    ui.again.hidden = !canAgain;
    if (canAgain) ui.again.textContent = clipAgainLabel(phase);
    host.announce(line);
    place(ui.root);
    focusQuiet(ui.again.hidden ? ui.close : ui.again);
  };

  void host.record(choice, range ?? planned, signal).then(
    (result) => {
      finish(result);
    },
    () => {
      finish("failed");
    }
  );
}

export function openSaveVideo(host: SaveVideoHost): void {
  const ui = sheet();
  if (!ui.root.hidden && ui.root.dataset.kind === "clip" && recordAbort) {
    show(ui.root);
    return;
  }
  saveHost = host;
  setAboutExpanded = host.setAboutExpanded;
  host.setAboutExpanded(false);
  endRecording();
  ui.root.dataset.kind = "clip";
  ui.link.hidden = true;

  if (!browserCanRecord()) {
    paintOffer(ui, {
      heading: "Save video",
      body: clipStatusCopy("unsupported"),
      note: "",
    });
    ui.choices.hidden = true;
    ui.choices.replaceChildren();
    paintStatus(ui, "");
    ui.meter.hidden = true;
    ui.cancel.hidden = true;
    ui.again.hidden = true;
    ui.again.textContent = CLIP_MAKE_ANOTHER;
    host.announce(clipStatusCopy("unsupported"));
    show(ui.root);
    focusQuiet(ui.close);
    return;
  }

  showChoices(host);
}

function showAbout(host: AboutHost): void {
  const ui = sheet();
  setAboutExpanded = host.setAboutExpanded;
  const copy = aboutCopy(host.mode, host.layerId, host.day);
  ui.root.dataset.kind = "about";
  paintOffer(ui, {
    heading: "About this layer",
    body: copy.lead,
    note: copy.body,
  });
  ui.choices.hidden = true;
  ui.choices.replaceChildren();
  ui.again.hidden = true;
  paintStatus(ui, copy.source);
  ui.title.textContent = copy.title;
  ui.meter.hidden = true;
  ui.cancel.hidden = true;
  if (copy.sourcesSlug) {
    ui.link.hidden = false;
    ui.link.href = `#sources/${copy.sourcesSlug}`;
    ui.link.textContent = "Where this data comes from";
  } else {
    ui.link.hidden = true;
  }
  host.setAboutExpanded(true);
  show(ui.root);
  focusQuiet(ui.close);
}

export function toggleAbout(host: AboutHost): void {
  const ui = sheet();
  if (!ui.root.hidden && ui.root.dataset.kind === "about") {
    dismiss();
    return;
  }
  if (recordAbort || savedSnap) {
    pendingAbout = host;
    endRecording();
    ui.root.hidden = true;
    stopWatch?.();
    return;
  }
  showAbout(host);
}
