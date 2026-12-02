import { clipRecordingSupported } from "../lib/clipFrame";
import { sceneForStory } from "../lib/scenes";
import { STORIES, type Story } from "../lib/stories";
import { formatYm } from "../lib/timeline";
import { tourProgress } from "../lib/tourRecord";
import { ICONS } from "./icons";
import { markStoriesWelcomed } from "../lib/storiesWelcome";

/**
 * The card shown while a story (lib/stories.ts) plays. It is loaded only once
 * a story is asked for: the one-line invitation a first visit sees is plain
 * markup in index.html, so the stories cost the entry chunk nothing.
 *
 * The card names the story, says what to watch for, and offers Replay,
 * Next, Save video, and Record this tour. While the scene plays, a caption
 * line names the shot on screen. Record this tour is hidden where the
 * browser cannot record video. While a tour is recording, the card shows
 * how far along it is and a Cancel button.
 * It is not a live region: starting a story announces its title once
 * (through the app's announcer), and the dock's month readout carries the
 * progress, as it does for any playback.
 */
export interface StoryCardHandlers {
  /** Play a story: switch layer, fly, and run its months. */
  play(story: Story): void;
  /** Story mode is over (closed); undo what it switched on. */
  end(): void;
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
}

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

export class StoryCard {
  private readonly card: HTMLElement;
  private readonly eyebrow: HTMLElement;
  private readonly title: HTMLElement;
  private readonly caption: HTMLElement;
  private readonly blurb: HTMLElement;
  private readonly replayBtn: HTMLButtonElement;
  private readonly nextBtn: HTMLButtonElement;
  private readonly saveBtn: HTMLButtonElement;
  private readonly recordBtn: HTMLButtonElement;
  private readonly recordingPanel: HTMLElement;
  private readonly meter: HTMLElement;
  private readonly meterValue: HTMLElement;
  private readonly status: HTMLElement;
  private index = -1;
  private recording = false;
  private recordingIndex = -1;
  private recordingAbort: AbortController | undefined;

  constructor(
    root: HTMLElement,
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

    this.eyebrow = document.createElement("p");
    this.eyebrow.className = "stories__eyebrow";
    this.title = document.createElement("h2");
    this.title.className = "stories__title";
    this.caption = document.createElement("p");
    this.caption.className = "stories__caption";
    this.caption.hidden = true;
    this.blurb = document.createElement("p");
    this.blurb.className = "stories__blurb";

    const actions = document.createElement("div");
    actions.className = "stories__actions";
    this.replayBtn = document.createElement("button");
    this.replayBtn.type = "button";
    this.replayBtn.className = "stories__button";
    this.replayBtn.textContent = "Replay";
    this.replayBtn.addEventListener("click", () => this.show(this.index));
    this.nextBtn = document.createElement("button");
    this.nextBtn.type = "button";
    this.nextBtn.className = "stories__button stories__button--primary";
    this.nextBtn.addEventListener("click", () =>
      this.show((this.index + 1) % STORIES.length)
    );
    // Save video replays the story from the top and records it. While it
    // records, the button says so and waits; the recording ends when the
    // playback does, so Next or Close (which stop it) end it early.
    this.saveBtn = document.createElement("button");
    this.saveBtn.type = "button";
    this.saveBtn.className = "stories__button";
    this.saveBtn.textContent = "Save video";
    this.saveBtn.addEventListener("click", () => void this.save());
    actions.append(this.replayBtn, this.nextBtn, this.saveBtn);

    this.recordBtn = document.createElement("button");
    this.recordBtn.type = "button";
    this.recordBtn.className = "stories__record";
    this.recordBtn.textContent = "Record this tour";
    this.recordBtn.hidden = !thisBrowserRecords();
    this.recordBtn.addEventListener("click", () => void this.record());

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
    row.append(this.status, cancel);
    this.recordingPanel.append(this.meter, row);

    this.card.append(
      close,
      this.eyebrow,
      this.title,
      this.caption,
      this.blurb,
      actions,
      this.recordBtn,
      this.recordingPanel
    );
    this.card.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      this.close();
    });

    root.append(this.card);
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
    markStoriesWelcomed();
    this.card.hidden = false;
    this.eyebrow.textContent = `Story ${index + 1} of ${STORIES.length} · ${formatYm(story.from)} – ${formatYm(story.to)}`;
    this.title.textContent = story.title;
    this.blurb.textContent = story.blurb;
    this.setCaption(sceneForStory(story.id)?.keyframes[0]?.caption.text ?? "");
    const next = STORIES[(index + 1) % STORIES.length];
    this.nextBtn.textContent = "Next story";
    this.nextBtn.title = `Next: ${next.title}`;
    this.handlers.announce?.(`Story: ${story.title}`);
    this.handlers.play(story);
  }

  /** The shot line. Empty hides it, so a story with no scene keeps the blurb. */
  setCaption(text: string): void {
    const line = text.trim();
    this.caption.textContent = line;
    this.caption.hidden = line.length === 0;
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
    this.recordingAbort?.abort();
    if (this.index < 0) return;
    this.index = -1;
    this.card.hidden = true;
    this.handlers.end();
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
    this.saveBtn.textContent = "Recording…";
    this.saveBtn.classList.add("is-recording");
    try {
      await this.handlers.save(story, () => this.show(index));
    } finally {
      this.saveBtn.disabled = false;
      this.saveBtn.textContent = "Save video";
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

  private enterRecording(): void {
    this.replayBtn.disabled = true;
    this.nextBtn.disabled = true;
    this.saveBtn.disabled = true;
    this.recordBtn.hidden = true;
    this.recordingPanel.hidden = false;
    this.status.textContent = "Recording…";
    this.meterValue.style.width = "0%";
    this.meter.setAttribute("aria-valuenow", "0");
  }

  private leaveRecording(): void {
    this.replayBtn.disabled = false;
    this.nextBtn.disabled = false;
    this.saveBtn.disabled = false;
    this.recordBtn.hidden = !thisBrowserRecords();
    this.recordingPanel.hidden = true;
  }

  /** Story mode ends quietly when the reader goes elsewhere (a new layer). */
  dismiss(): void {
    this.close();
  }
}
