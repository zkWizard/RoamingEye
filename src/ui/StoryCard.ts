import { clipRecordingSupported } from "../lib/clipFrame";
import { sceneForStory } from "../lib/scenes";
import { STORIES, type Story } from "../lib/stories";
import { storyStepLabel, storyTransportState } from "../lib/storyCopy";
import { formatYm } from "../lib/timeline";
import { tourProgress } from "../lib/tourRecord";
import { mountCuteIcon } from "./cuteIcon";
import { ICONS } from "./icons";
import { afterResize } from "../lib/resizeFrame";
import { markStoriesWelcomed } from "../lib/storiesWelcome";

/**
 * The card shown while a story (lib/stories.ts) plays. It is loaded only once
 * a story is asked for: the one-line invitation a first visit sees is plain
 * markup in index.html, so the stories cost the entry chunk nothing.
 *
 * The card names the story, says what to watch for, and offers Back, Next,
 * Exit, Pause, Replay, Next story, Save video, and Record this tour. While
 * the scene plays, a caption line names the shot on screen and a count
 * says which stop this is, for example "Step 1 of 4". Back returns to the
 * previous stop, Next moves to the following one, and Exit leaves the
 * tour. Record this tour is hidden where the browser cannot record video.
 * While a tour is recording, the card shows how far along it is and a
 * Cancel button.
 *
 * On a phone (600px wide or less, and tall enough to hold the timeline),
 * the same card starts as a caption strip just above the timeline: the
 * title, the shot line, "Step 1 of 4", and Back, Next, and Exit in words. A
 * tap on the words opens the full card. The strip tells the globe where
 * it sits (`roamingeye-story-chrome`) so the subject stays in the open
 * middle.
 *
 * It is not a live region: starting a story announces its title once
 * (through the app's announcer), and the dock's month readout carries the
 * progress, as it does for any playback.
 */
export interface StoryCardHandlers {
  /** Play a story: switch layer, fly, and run its months. */
  play(story: Story): void;
  /**
   * Story mode is over. `restoreDate` is true when the reader closed the
   * card, so the timeline can return to the newest month.
   */
  end(restoreDate?: boolean): void;
  /**
   * Record the story as a video: `replay` plays it from the top, and the
   * promise settles once the file is saved (or the recording failed).
   */
  save?(story: Story, replay: () => void): Promise<void>;
  /**
   * Record the cinematic tour from the first shot. `replay` starts it.
   * Aborting `signal` cancels and saves nothing.
   */
  record?(story: Story, replay: () => void, signal: AbortSignal): Promise<void>;
  announce?(message: string): void;
  /** Hold the tour, or carry on if it is already held. */
  pause?(): void;
  /** Jump to the next part of the tour. */
  skip?(): void;
  /** Jump back to the previous part of the tour. */
  back?(): void;
}

export type StoryPlayback = "playing" | "paused" | "ended";

/** Phone widths, but not a short landscape screen that already folds the card. */
const PHONE_STORY = "(max-width: 600px) and (min-height: 461px)";

const glyph = (paths: string): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

const GLYPHS = {
  replay: glyph(
    `<path d="M4.8 12a7.2 7.2 0 1 0 2.1-5.1"/><path d="M4.8 4.6V9.2h4.6"/>`
  ),
  back: glyph(`<path d="m15 6-6 6 6 6"/>`),
  next: glyph(`<path d="m9 6 6 6-6 6"/>`),
  save: glyph(
    `<path d="M12 4.5v9"/><path d="m8.2 10.2 3.8 3.8 3.8-3.8"/><path d="M5 19h14"/>`
  ),
  record: glyph(
    `<rect x="3.5" y="6.5" width="11" height="11" rx="2"/><path d="m14.5 10 5-2.6v9.2l-5-2.6"/>`
  ),
  pause: glyph(
    `<path d="M7.5 6h3v12h-3zM13.5 6h3v12h-3z" fill="currentColor" stroke="none"/>`
  ),
  play: glyph(`<path d="M9 6.5v11l8-5.5z" fill="currentColor" stroke="none"/>`),
  skip: glyph(`<path d="m5 6 6 6-6 6"/><path d="m13 6 6 6-6 6"/>`),
  exit: glyph(
    `<path d="M10 6H6v12h4"/><path d="M10 12h8"/><path d="m15 8 4 4-4 4"/>`
  ),
  more: glyph(`<path d="m6 14 6-6 6 6"/>`),
};

/** True when this browser can record a WebM or MP4 from a canvas. */
export function thisBrowserRecords(): boolean {
  const media =
    typeof MediaRecorder !== "undefined" ? MediaRecorder : undefined;
  return clipRecordingSupported({
    mediaRecorder: media !== undefined,
    captureStream:
      typeof HTMLCanvasElement !== "undefined" &&
      typeof HTMLCanvasElement.prototype.captureStream === "function",
    isTypeSupported: (mime) => media?.isTypeSupported(mime) ?? false,
  });
}

/** A click or a tap should not leave the keyboard ring painted on. */
function releasePointerFocus(button: HTMLElement): void {
  button.addEventListener("pointerup", (event) => {
    if (event.pointerType === "mouse" || event.pointerType === "touch") {
      button.blur();
    }
  });
}

function labeledButton(
  className: string,
  label: string,
  icon: string
): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  const mark = document.createElement("span");
  mark.className = "stories__glyph";
  mark.setAttribute("aria-hidden", "true");
  mark.innerHTML = icon;
  const text = document.createElement("span");
  text.className = "stories__label";
  text.textContent = label;
  button.append(mark, text);
  button.title = label;
  releasePointerFocus(button);
  return button;
}

function setButtonLabel(button: HTMLButtonElement, label: string): void {
  const text = button.querySelector(".stories__label");
  if (text) text.textContent = label;
  else button.textContent = label;
  button.title = label;
}

export class StoryCard {
  private readonly card: HTMLElement;
  private readonly eyebrow: HTMLElement;
  private readonly title: HTMLElement;
  private readonly caption: HTMLElement;
  private readonly blurb: HTMLElement;
  private readonly expandBtn: HTMLButtonElement;
  private readonly expandCount: HTMLElement;
  private readonly expandTitle: HTMLElement;
  private readonly expandCaption: HTMLElement;
  private readonly expandAction: HTMLElement;
  private readonly pauseBtn: HTMLButtonElement;
  private readonly backBtn: HTMLButtonElement;
  private readonly skipBtn: HTMLButtonElement;
  private readonly stopMark: HTMLElement;
  private readonly dateMark: HTMLElement;
  private dateLine = "";
  private stopIndex = 0;
  private stopCount = 1;
  private readonly replayBtn: HTMLButtonElement;
  private readonly nextBtn: HTMLButtonElement;
  private readonly saveBtn: HTMLButtonElement;
  private readonly recordBtn: HTMLButtonElement;
  private readonly recordingPanel: HTMLElement;
  private readonly meter: HTMLElement;
  private readonly meterValue: HTMLElement;
  private readonly status: HTMLElement;
  private index = -1;
  private expanded = false;
  private playback: StoryPlayback = "ended";
  private recording = false;
  private recordingIndex = -1;
  private recordingAbort: AbortController | undefined;
  private readonly stripMedia: MediaQueryList | undefined;

  constructor(
    private readonly root: HTMLElement,
    private readonly handlers: StoryCardHandlers
  ) {
    this.card = document.createElement("section");
    this.card.className = "stories__card";
    this.card.setAttribute("aria-label", "Story");
    this.card.hidden = true;

    const close = document.createElement("button");
    close.type = "button";
    close.className = "stories__close";
    close.innerHTML = ICONS.close;
    close.setAttribute("aria-label", "Close stories");
    close.title = "Close stories";
    close.addEventListener("click", () => this.close());
    releasePointerFocus(close);

    this.expandBtn = document.createElement("button");
    this.expandBtn.type = "button";
    this.expandBtn.className = "stories__expand";
    this.expandBtn.hidden = true;
    this.expandBtn.setAttribute("aria-expanded", "false");
    const expandBody = document.createElement("span");
    expandBody.className = "stories__expand-body";
    const expandLine = document.createElement("span");
    expandLine.className = "stories__expand-line";
    this.expandCount = document.createElement("span");
    this.expandCount.className = "stories__count";
    this.expandTitle = document.createElement("span");
    this.expandTitle.className = "stories__expand-title";
    const cue = document.createElement("span");
    cue.className = "stories__expand-cue";
    cue.setAttribute("aria-hidden", "true");
    cue.innerHTML = GLYPHS.more;
    expandLine.append(this.expandCount, this.expandTitle, cue);
    this.expandCaption = document.createElement("span");
    this.expandCaption.className = "stories__expand-caption";
    this.expandCaption.hidden = true;
    expandBody.append(expandLine, this.expandCaption);
    this.expandAction = document.createElement("span");
    this.expandAction.className = "stories__expand-action sr-only";
    this.expandAction.textContent = "Show the full story card";
    this.expandBtn.append(expandBody, this.expandAction);
    this.expandBtn.addEventListener("click", () => {
      this.expanded = !this.expanded;
      this.syncChrome();
    });
    releasePointerFocus(this.expandBtn);

    this.eyebrow = document.createElement("p");
    this.eyebrow.className = "stories__eyebrow";
    this.stopMark = document.createElement("span");
    this.stopMark.className = "stories__stop";
    this.dateMark = document.createElement("span");
    this.dateMark.className = "stories__when";
    this.eyebrow.append(this.stopMark, this.dateMark);
    this.title = document.createElement("h2");
    this.title.className = "stories__title";
    this.caption = document.createElement("p");
    this.caption.className = "stories__caption";
    this.caption.hidden = true;
    this.blurb = document.createElement("p");
    this.blurb.className = "stories__blurb";

    const transport = document.createElement("div");
    transport.className = "stories__transport";
    transport.setAttribute("role", "group");
    transport.setAttribute("aria-label", "Tour controls");
    this.backBtn = labeledButton(
      "stories__button stories__back",
      "Back",
      GLYPHS.back
    );
    this.backBtn.title = "Previous stop";
    this.backBtn.addEventListener("click", () => {
      if (this.backBtn.getAttribute("aria-disabled") === "true") return;
      this.handlers.back?.();
    });
    this.skipBtn = labeledButton(
      "stories__button stories__button--primary stories__next",
      "Next",
      GLYPHS.next
    );
    this.skipBtn.title = "Next stop";
    this.skipBtn.addEventListener("click", () => {
      if (this.skipBtn.getAttribute("aria-disabled") === "true") return;
      this.handlers.skip?.();
    });
    const exitBtn = labeledButton(
      "stories__button stories__exit",
      "Exit",
      GLYPHS.exit
    );
    exitBtn.title = "Leave this tour";
    exitBtn.addEventListener("click", () => this.close());
    this.pauseBtn = labeledButton("stories__button", "Pause", GLYPHS.pause);
    this.pauseBtn.addEventListener("click", () => {
      if (this.pauseBtn.getAttribute("aria-disabled") === "true") return;
      this.handlers.pause?.();
    });
    transport.append(this.backBtn, this.skipBtn, exitBtn);

    const actions = document.createElement("div");
    actions.className = "stories__actions";
    this.replayBtn = labeledButton("stories__button", "Replay", GLYPHS.replay);
    this.replayBtn.addEventListener("click", () => this.show(this.index));
    this.nextBtn = labeledButton("stories__button", "Next story", GLYPHS.next);
    this.nextBtn.addEventListener("click", () =>
      this.show((this.index + 1) % STORIES.length)
    );
    // Save video replays the story from the top and records it. While it
    // records, the button says so and waits; the recording ends when the
    // playback does, so Next or Close (which stop it) end it early.
    this.saveBtn = labeledButton("stories__button", "Save video", GLYPHS.save);
    this.saveBtn.addEventListener("click", () => void this.save());
    this.recordBtn = labeledButton(
      "stories__record",
      "Record this tour",
      GLYPHS.record
    );
    const recordMark = this.recordBtn.querySelector(".stories__glyph");
    if (recordMark instanceof HTMLElement) {
      mountCuteIcon(recordMark, "video-cam", 20);
    }
    this.recordBtn.hidden = !thisBrowserRecords();
    this.recordBtn.addEventListener("click", () => void this.record());
    actions.append(
      this.pauseBtn,
      this.replayBtn,
      this.nextBtn,
      this.saveBtn,
      this.recordBtn
    );

    this.recordingPanel = document.createElement("div");
    this.recordingPanel.className = "stories__recording";
    this.recordingPanel.hidden = true;
    this.meter = document.createElement("div");
    this.meter.className = "stories__meter";
    this.meter.setAttribute("role", "progressbar");
    this.meter.setAttribute("aria-label", "Tour recording");
    this.meter.setAttribute("aria-valuemin", "0");
    this.meter.setAttribute("aria-valuemax", "100");
    this.meter.setAttribute("aria-valuenow", "0");
    this.meterValue = document.createElement("span");
    this.meter.append(this.meterValue);
    const row = document.createElement("div");
    row.className = "stories__recording-row";
    this.status = document.createElement("p");
    this.status.className = "stories__status";
    this.status.textContent = "Recording…";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "stories__button";
    cancel.textContent = "Cancel";
    cancel.addEventListener("click", () => this.recordingAbort?.abort());
    releasePointerFocus(cancel);
    row.append(this.status, cancel);
    this.recordingPanel.append(this.meter, row);

    const controls = document.createElement("div");
    controls.className = "stories__controls";
    controls.append(transport, actions, this.recordingPanel);

    this.card.append(
      close,
      this.expandBtn,
      this.eyebrow,
      this.title,
      this.caption,
      this.blurb,
      controls
    );
    this.card.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      this.close();
    });

    root.append(this.card);

    this.stripMedia = window.matchMedia?.(PHONE_STORY);
    this.stripMedia?.addEventListener("change", () => this.syncChrome());
    window.addEventListener("resize", () => {
      if (this.index >= 0) this.syncChrome();
    });
    const dock = document.querySelector(".overlay--bottom");
    if (dock && typeof ResizeObserver !== "undefined") {
      new ResizeObserver(
        afterResize(() => {
          if (this.index >= 0 && this.wantsStrip()) this.syncChrome();
        })
      ).observe(dock);
    }
  }

  /** The story on screen, if any: the share link carries its id. */
  get activeId(): string | undefined {
    return this.index >= 0 ? STORIES[this.index].id : undefined;
  }

  /** Present and play a story; its number is its place in STORIES. */
  show(index: number): void {
    const story = STORIES[index];
    if (!story) return;
    if (this.recording && index !== this.recordingIndex) {
      this.recordingAbort?.abort();
    }
    this.index = index;
    this.expanded = false;
    this.stopIndex = 0;
    this.stopCount = Math.max(
      1,
      sceneForStory(story.id)?.keyframes.length ?? 1
    );
    this.dateLine = `${formatYm(story.from)} to ${formatYm(story.to)}`;
    markStoriesWelcomed();
    this.card.hidden = false;
    this.paintProgress();
    this.title.textContent = story.title;
    this.expandTitle.textContent = story.title;
    this.blurb.textContent = story.blurb;
    this.setCaption(sceneForStory(story.id)?.keyframes[0]?.caption.text ?? "");
    const next = STORIES[(index + 1) % STORIES.length];
    setButtonLabel(this.nextBtn, "Next story");
    this.nextBtn.title = `Next: ${next.title}`;
    this.handlers.announce?.(`Story: ${story.title}`);
    this.setPlayback("playing");
    // Play first: it clears the welcome card's inline placement, and the
    // strip has to be the placement that remains.
    this.handlers.play(story);
    this.syncChrome();
  }

  /** Playing, paused, or finished. Pause, Back, and Next follow this. */
  setPlayback(phase: StoryPlayback): void {
    this.playback = phase;
    this.syncTransport();
  }

  /** Which stop is on screen, so the card can say "Step 2 of 4". */
  setStop(index: number, count: number): void {
    if (count > 0) {
      this.stopIndex = index;
      this.stopCount = count;
    }
    this.paintProgress();
    this.syncTransport();
  }

  private paintProgress(): void {
    const label = storyStepLabel(this.stopIndex, this.stopCount);
    this.stopMark.textContent = label;
    this.dateMark.textContent = this.dateLine;
    this.expandCount.textContent = label;
    this.nameExpand();
  }

  /** The shot line. Empty hides it, so a story with no scene keeps the blurb. */
  setCaption(text: string): void {
    const line = text.trim();
    this.caption.textContent = line;
    this.caption.hidden = line.length === 0;
    this.expandCaption.textContent = line;
    this.expandCaption.hidden = line.length === 0;
    this.nameExpand();
    this.noteStripHeight();
  }

  /** How far the recording is. Ignored unless a tour is being recorded. */
  setTourShot(index: number, count: number): void {
    if (!this.recording) return;
    const progress = tourProgress(index, count);
    const percent = Math.round(progress.fraction * 100);
    this.meterValue.style.width = `${percent}%`;
    this.meter.setAttribute("aria-valuenow", String(percent));
    const label = progress.label;
    this.status.textContent = `Recording, ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
  }

  /** Play a story by its link id; false if there is no such story. */
  showById(id: string): boolean {
    const index = STORIES.findIndex((s) => s.id === id);
    if (index < 0) return false;
    this.show(index);
    return true;
  }

  /** Leave story mode: the card goes, and the story's switches are undone. */
  close(): void {
    this.finish(true);
  }

  private finish(restoreDate: boolean): void {
    this.recordingAbort?.abort();
    if (this.index < 0) return;
    this.index = -1;
    this.expanded = false;
    this.card.hidden = true;
    this.syncChrome();
    this.handlers.end(restoreDate);
  }

  private wantsStrip(): boolean {
    return (
      this.stripMedia?.matches === true && this.index >= 0 && !this.card.hidden
    );
  }

  /** Park the strip on the timeline, and tell the globe the open area changed. */
  private syncChrome(): void {
    const strip = this.wantsStrip();
    if (!strip) this.expanded = false;
    this.card.classList.toggle("is-strip", strip);
    this.card.classList.toggle("is-open", strip && this.expanded);
    this.expandBtn.hidden = !strip;
    this.expandBtn.setAttribute(
      "aria-expanded",
      String(strip && this.expanded)
    );
    const openLabel = this.expanded ? "Show less" : "Show the full story card";
    this.expandAction.textContent = openLabel;
    this.expandAction.classList.toggle("sr-only", !(strip && this.expanded));
    this.expandBtn.title = openLabel;
    this.nameExpand();
    this.placeStrip(strip);
    if (!strip) delete this.card.dataset.stripHeight;
    this.noteStripHeight();
    this.publishStripClearance();
    window.dispatchEvent(new Event("roamingeye-story-chrome"));
  }

  /** Plain-word name for the strip, including the title and the shot line. */
  private nameExpand(): void {
    if (this.expanded && this.wantsStrip()) {
      this.expandBtn.setAttribute("aria-label", "Show less");
      return;
    }
    const bits = [
      "Show the full story card",
      this.expandCount.textContent?.trim() ?? "",
      this.expandTitle.textContent?.trim() ?? "",
    ];
    const caption = this.expandCaption.textContent?.trim() ?? "";
    if (caption) bits.push(caption);
    this.expandBtn.setAttribute("aria-label", bits.filter(Boolean).join(". "));
  }

  private noteStripHeight(): void {
    if (!this.card.classList.contains("is-strip") || this.expanded) return;
    const height = Math.round(this.card.getBoundingClientRect().height);
    if (height <= 0) return;
    if (this.card.dataset.stripHeight === String(height)) return;
    this.card.dataset.stripHeight = String(height);
    this.publishStripClearance();
    window.dispatchEvent(new Event("roamingeye-story-chrome"));
  }

  /**
   * How far the compass and Orbit buttons must sit above the bottom so they
   * clear the strip. Cleared when the strip is gone.
   */
  private publishStripClearance(): void {
    const root = document.documentElement;
    if (!this.card.classList.contains("is-strip") || this.card.hidden) {
      root.style.removeProperty("--story-strip-clearance");
      return;
    }
    const app =
      this.root.offsetParent instanceof HTMLElement
        ? this.root.offsetParent
        : null;
    const appBottom = app?.getBoundingClientRect().bottom ?? window.innerHeight;
    const top = this.card.getBoundingClientRect().top;
    const clearance = Math.max(0, Math.round(appBottom - top + 12));
    root.style.setProperty("--story-strip-clearance", `${clearance}px`);
  }

  /**
   * Sit just above the timeline sheet. Only the styles this card wrote are
   * cleared, so a welcome card's own placement is left alone.
   */
  private placeStrip(strip: boolean): void {
    const root = this.root;
    if (!strip) {
      if (root.dataset.storyStrip === "1") {
        root.style.top = "";
        root.style.bottom = "";
        root.style.left = "";
        root.style.right = "";
        root.style.width = "";
        delete root.dataset.storyStrip;
      }
      return;
    }
    const dock = document.querySelector(".overlay--bottom");
    const app =
      root.offsetParent instanceof HTMLElement ? root.offsetParent : null;
    const appBox = app?.getBoundingClientRect();
    const dockTop =
      dock?.getBoundingClientRect().top ??
      (appBox?.bottom ?? window.innerHeight) - 220;
    const appRight = appBox?.right ?? window.innerWidth;
    const appBottom = appBox?.bottom ?? window.innerHeight;
    let right = 10;
    const panel = document.querySelector(".toolbar");
    if (panel) {
      const box = panel.getBoundingClientRect();
      const overlaps =
        box.width > 80 &&
        box.left > 120 &&
        box.bottom > dockTop - 160 &&
        box.top < dockTop;
      if (overlaps) right = Math.max(10, Math.round(appRight - box.left + 10));
    }
    root.dataset.storyStrip = "1";
    root.style.top = "auto";
    root.style.left = "10px";
    root.style.right = `${right}px`;
    root.style.width = "auto";
    root.style.bottom = `${Math.max(14, Math.round(appBottom - dockTop + 14))}px`;
  }

  private async save(): Promise<void> {
    const story = STORIES[this.index];
    if (
      !story ||
      !this.handlers.save ||
      this.saveBtn.disabled ||
      this.recording
    )
      return;
    const index = this.index;
    this.saveBtn.disabled = true;
    setButtonLabel(this.saveBtn, "Recording…");
    this.saveBtn.classList.add("is-recording");
    try {
      await this.handlers.save(story, () => this.show(index));
    } finally {
      this.saveBtn.disabled = false;
      setButtonLabel(this.saveBtn, "Save video");
      this.saveBtn.classList.remove("is-recording");
    }
  }

  private async record(): Promise<void> {
    const story = STORIES[this.index];
    if (
      !story ||
      !this.handlers.record ||
      this.recording ||
      this.saveBtn.disabled ||
      this.recordBtn.hidden
    ) {
      return;
    }
    const index = this.index;
    const controller = new AbortController();
    this.recordingAbort = controller;
    this.recording = true;
    this.recordingIndex = index;
    this.enterRecording();
    try {
      await this.handlers.record(
        story,
        () => {
          if (this.index === index) this.show(index);
        },
        controller.signal
      );
    } catch {
      // saveTour already tells the reader what went wrong.
    } finally {
      this.recording = false;
      this.recordingIndex = -1;
      this.recordingAbort = undefined;
      this.leaveRecording();
    }
  }

  private syncTransport(): void {
    const state = storyTransportState({
      stopIndex: this.stopIndex,
      phase: this.playback,
      recording: this.recording,
    });
    setButtonLabel(this.pauseBtn, state.pauseLabel);
    this.pauseBtn.title = state.pauseTitle;
    const mark = this.pauseBtn.querySelector(".stories__glyph");
    if (mark) {
      mark.innerHTML =
        state.pauseLabel === "Resume" ? GLYPHS.play : GLYPHS.pause;
    }
    this.pauseBtn.setAttribute("aria-disabled", String(state.nextDisabled));
    this.skipBtn.setAttribute("aria-disabled", String(state.nextDisabled));
    this.backBtn.setAttribute("aria-disabled", String(state.backDisabled));
  }

  private enterRecording(): void {
    this.replayBtn.disabled = true;
    this.nextBtn.disabled = true;
    this.saveBtn.disabled = true;
    this.recordBtn.hidden = true;
    this.syncTransport();
    this.recordingPanel.hidden = false;
    this.status.textContent = "Recording…";
    this.meterValue.style.width = "0%";
    this.meter.setAttribute("aria-valuenow", "0");
    this.noteStripHeight();
  }

  private leaveRecording(): void {
    this.replayBtn.disabled = false;
    this.nextBtn.disabled = false;
    this.saveBtn.disabled = false;
    this.recordBtn.hidden = !thisBrowserRecords();
    this.recordingPanel.hidden = true;
    this.syncTransport();
    this.noteStripHeight();
  }

  /** Story mode ends quietly when the reader goes elsewhere (a new layer). */
  dismiss(): void {
    this.finish(false);
  }
}
