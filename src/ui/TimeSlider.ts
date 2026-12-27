import {
  type YearMonth,
  fractionToIndex,
  indexToFraction,
  formatYm,
} from "../lib/timeline";
import {
  labeledTimelineYears,
  yearsOnTimeline,
} from "../lib/timelineYearLabels";
import { recentReplayIndex, TimePlayer } from "../lib/timePlayer";
import { ICONS } from "./icons";
import type { PlaySession, PlaySlider } from "./playController";
import type { PlayWarmTarget } from "./playWarm";
import type { LayerConfig } from "../lib/timeline";

type PlayUi = typeof import("./playStage");

export interface TimeSliderOptions {
  /**
   * Whether the entry last shown is on screen yet. Playback holds on an entry
   * until it is, so the readout never runs ahead of the globe.
   */
  isFrameReady?: () => boolean;
  /** Told whenever playback starts or stops, for any reason. */
  onPlayingChange?: (playing: boolean) => void;
  /**
   * Play pressed on the newest entry starts here instead of at the first
   * entry. Rain uses it so the time-lapse is the recent days.
   */
  replayFrom?: () => number;
  /** Names the step between two neighbouring entries. Rain mixes months and days. */
  stepBetween?: (from: YearMonth, to: YearMonth) => string;
  /**
   * The visitor moved the month: a drag, a step, an arrow key, or starting
   * playback. Story playback and programmatic seeks do not call this.
   */
  onUserScrub?: () => void;
  /** A static picture has nothing to play, so Play stays quiet. */
  staticLayer?: boolean;
  /** Visitor playback started or stopped, including a pause. */
  onVisitorRunChange?: (active: boolean) => void;
  /** Texture cache the Play chunk warms. */
  visitorWarm?: () => {
    textures: PlayWarmTarget;
    layer: LayerConfig;
    monthAt: (index: number) => YearMonth | undefined;
  };
}

/**
 * A horizontal ruler-style time scrubber: one major tick per year (labelled),
 * twelve minor ticks per year (months), and a draggable handle. Supports mouse,
 * touch (Pointer Events), and keyboard. A prev/next button pair steps one
 * entry at a time: precise where the drag handle is coarse: and a play
 * button runs the record forward as a time-lapse (lib/timePlayer.ts). Any
 * hand on the controls (a drag, a key, a step) pauses it: the reader has
 * taken over.
 */
export class TimeSlider implements PlaySlider {
  readonly months: YearMonth[];
  readonly stepUnit: "month" | "year" | "day";
  index: number;
  shownIndex: number;
  held = false;
  holdingLabel = false;
  readonly track: HTMLDivElement;
  readonly handle: HTMLDivElement;
  readonly readout: HTMLDivElement;
  readonly formatLabel: (ym: YearMonth) => string;
  readonly isFrameReady?: () => boolean;
  readonly replayFrom?: () => number;
  readonly onUserScrub?: () => void;
  readonly onVisitorRunChange?: (active: boolean) => void;
  readonly visitorWarm?: TimeSliderOptions["visitorWarm"];

  private readonly onChange: (index: number, ym: YearMonth) => void;
  private readonly prevBtn: HTMLButtonElement;
  private readonly nextBtn: HTMLButtonElement;
  private readonly playBtn: HTMLButtonElement;
  readonly player: TimePlayer;

  private dragging = false;
  /** A start was announced, so a stop is worth announcing too. */
  private announcedStart = false;
  /** Year labels the ruler is currently drawn with; see renderTicks. */
  private labelKey = "";
  /** Base label for the forward stepper, before the end-of-record suffix. */
  private readonly nextStepLabel: string;
  private readonly stepBetween?: (from: YearMonth, to: YearMonth) => string;
  private readonly staticLayer: boolean;
  /** A drag counts as one scrub, on the first month it actually changes. */
  private scrubNoted = false;
  private playUiLoad: Promise<PlayUi> | undefined;
  private session: PlaySession | undefined;
  /** Bumped when a late Play chunk must be ignored. */
  private playEpoch = 0;

  constructor(
    container: HTMLElement,
    months: YearMonth[],
    initialIndex: number,
    onChange: (index: number, ym: YearMonth) => void,
    // Annual layers label entries "2024" rather than "Jan 2024".
    formatLabel: (ym: YearMonth) => string = formatYm,
    // Annual layers step by year, so the buttons say so. Rain says day.
    stepUnit: "month" | "year" | "day" = "month",
    // The scrubbed value lives on the TRACK, so a screen reader reads it back
    // from `aria-valuetext` only while the track holds focus. The steppers move
    // that same value from outside it, where nothing reports the result.
    private readonly announce?: (message: string) => void,
    options: TimeSliderOptions = {}
  ) {
    this.months = months;
    this.formatLabel = formatLabel;
    this.onChange = onChange;
    this.index = Math.min(months.length - 1, Math.max(0, initialIndex));

    this.stepUnit = stepUnit;
    this.onUserScrub = options.onUserScrub;
    this.replayFrom = options.replayFrom;
    this.stepBetween = options.stepBetween;
    this.isFrameReady = options.isFrameReady;
    this.staticLayer = options.staticLayer === true;
    this.onVisitorRunChange = options.onVisitorRunChange;
    this.visitorWarm = options.visitorWarm;
    this.shownIndex = this.index;

    container.classList.add("timeline");
    container.innerHTML = "";

    this.readout = document.createElement("div");
    this.readout.className = "timeline__readout";
    container.appendChild(this.readout);

    // Before the track, as a video player puts it: play, then the scrubber.
    this.playBtn = document.createElement("button");
    this.playBtn.type = "button";
    this.playBtn.className = "timeline__play";
    this.playBtn.addEventListener("click", () => this.toggle());
    container.appendChild(this.playBtn);

    this.track = document.createElement("div");
    this.track.className = "timeline__track";
    this.track.tabIndex = 0;
    this.track.setAttribute("role", "slider");
    this.track.setAttribute(
      "aria-label",
      stepUnit === "year" ? "Year" : stepUnit === "day" ? "Day" : "Month"
    );
    this.track.setAttribute("aria-valuemin", "0");
    this.track.setAttribute("aria-valuemax", String(months.length - 1));
    container.appendChild(this.track);

    const line = document.createElement("div");
    line.className = "timeline__line";
    this.track.appendChild(line);

    this.renderTicks();

    this.handle = document.createElement("div");
    this.handle.className = "timeline__handle";
    this.track.appendChild(this.handle);

    const steps = document.createElement("div");
    steps.className = "timeline__steps";
    this.prevBtn = this.makeStep(
      ICONS.chevronLeft,
      `Previous ${stepUnit} (←)`,
      -1
    );
    this.nextStepLabel = `Next ${stepUnit} (→)`;
    this.nextBtn = this.makeStep(ICONS.chevronRight, this.nextStepLabel, 1);
    steps.append(this.prevBtn, this.nextBtn);
    container.appendChild(steps);

    this.player = new TimePlayer({
      index: () => this.index,
      length: () => this.months.length,
      go: (index) => this.update(index, true),
      ready: options.isFrameReady ?? (() => true),
      // A layer switch rebuilds the slider into the same container; the old
      // one's track is detached then, and its playback ends with it.
      alive: () => this.track.isConnected,
      onFrameShown: () => {
        if (this.holdingLabel) this.session?.revealShown();
      },
      onPlayingChange: (playing) => {
        if (!playing) this.session?.playbackStopped();
        this.reflectPlaying(playing);
        options.onPlayingChange?.(playing);
      },
    });

    this.attachEvents();
    this.observeWidth();
    this.update(this.index, false);
    this.reflectPlaying(false);
  }

  get playing(): boolean {
    return this.player.playing;
  }

  play(): void {
    this.endVisitor(true);
    this.rewindForReplay();
    this.player.play();
  }

  /**
   * At the newest entry, play starts on a recent point: the last two years,
   * or the recent days for rain. It does not jump to the first month.
   */
  private rewindForReplay(): void {
    if (this.playing) return;
    if (this.index !== this.months.length - 1) return;
    const from = this.replayFrom
      ? this.replayFrom()
      : recentReplayIndex(this.months.length, this.stepUnit);
    if (from >= 0 && from < this.index) this.update(from, true);
  }

  pause(): void {
    this.player.pause();
  }

  /**
   * Seek to `from` and play to `to`, inclusive: a story's stretch of the
   * record. The seek is a real change, so the globe shows `from` first.
   */
  playRange(from: number, to: number, frameMs?: number): void {
    const last = this.months.length - 1;
    this.endVisitor(true);
    this.player.pause();
    this.update(Math.min(last, Math.max(0, from)), true);
    this.player.play(Math.min(last, Math.max(0, to)), frameMs);
  }

  /**
   * Show `index` without stopping playback. A tour calls this when the camera
   * arrives on a shot, so the month matches the place on screen.
   */
  showMonth(index: number): void {
    const last = this.months.length - 1;
    this.update(Math.min(last, Math.max(0, index)), true);
  }

  /**
   * Continue a held playback. Does nothing if one is already running, and
   * does not jump back to an earlier month.
   */
  resumeHold(until: number, frameMs: number): void {
    this.endVisitor(true);
    if (this.playing) return;
    this.player.play(until, frameMs);
  }

  /**
   * Seek to `index` and tell the app, without starting playback. An event
   * opens on its month; a story uses {@link playRange}, which also plays.
   */
  goTo(index: number): void {
    const last = this.months.length - 1;
    this.player.pause();
    this.endVisitor(false);
    this.update(Math.min(last, Math.max(0, index)), true);
  }

  /**
   * Hold the month slider and show `caption`, or let it go and restore the
   * month. A held slider ignores play, steps, and drags.
   */
  setHeld(held: boolean, caption = ""): void {
    this.held = held;
    if (held) {
      this.player.pause();
      this.endVisitor(false);
    }
    for (const el of [this.track, this.playBtn, this.prevBtn, this.nextBtn]) {
      if (held) el.setAttribute("aria-hidden", "true");
      else el.removeAttribute("aria-hidden");
    }
    if (held) {
      this.track.tabIndex = -1;
      this.readout.textContent = caption;
      return;
    }
    this.track.tabIndex = 0;
    this.update(this.index, false);
  }

  toggle(): void {
    if (this.held || this.staticLayer || this.months.length < 2) return;
    if (this.playing) {
      this.player.pause();
      return;
    }
    void this.beginVisitorPlay();
  }

  private async beginVisitorPlay(): Promise<void> {
    const epoch = this.playEpoch;
    try {
      const ui = await this.loadPlayUi();
      if (epoch !== this.playEpoch || !this.track.isConnected || this.held) {
        return;
      }
      if (this.playing) return;
      this.session ??= ui.createPlaySession(this);
      this.session.press();
    } catch {
      if (epoch !== this.playEpoch || this.held || this.playing) return;
      this.rewindForReplay();
      this.player.play();
      if (this.player.playing) this.onUserScrub?.();
    }
  }

  private loadPlayUi(): Promise<PlayUi> {
    if (!this.playUiLoad) {
      this.playUiLoad = import("./playStage").catch((err: unknown) => {
        this.playUiLoad = undefined;
        throw err;
      });
    }
    return this.playUiLoad;
  }

  private endVisitor(stopPlayback: boolean): void {
    this.playEpoch += 1;
    this.holdingLabel = false;
    if (stopPlayback && this.player.playing) this.player.pause();
    this.session?.end();
    this.reflectPlaying(this.player.playing);
  }

  /**
   * The button names what a press will do, like the theme toggle, so it says
   * "Pause" while playing and carries no `aria-pressed` beside that. The
   * spoken line reports where playback started or came to rest, which the
   * slider's own value would read out only while the track held focus.
   */
  private reflectPlaying(playing: boolean): void {
    if (this.staticLayer) {
      const label = "This picture stays the same";
      this.playBtn.innerHTML = ICONS.play;
      this.playBtn.setAttribute("aria-disabled", "true");
      this.playBtn.setAttribute("aria-label", label);
      this.playBtn.title = label;
      return;
    }
    const label = playing
      ? "Pause (P)"
      : this.session?.endedNaturally()
        ? "Play again (P)"
        : "Play (P)";
    this.playBtn.innerHTML = playing ? ICONS.pause : ICONS.play;
    this.playBtn.setAttribute("aria-label", label);
    this.playBtn.title = label;
    this.playBtn.classList.toggle("is-playing", playing);
    if (!this.announce || !this.track.isConnected) return;
    const at = this.formatLabel(
      this.months[playing ? this.index : this.shownIndex]
    );
    if (playing) this.announce(`Playing from ${at}`);
    else if (this.announcedStart) {
      this.announce(
        this.index === this.months.length - 1
          ? `Reached ${at}, the newest published`
          : `Paused at ${at}`
      );
    }
    this.announcedStart = playing;
  }

  private makeStep(
    icon: string,
    label: string,
    delta: number
  ): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "timeline__step";
    btn.innerHTML = icon;
    btn.setAttribute("aria-label", label);
    btn.title = label;
    btn.addEventListener("click", () => {
      if (this.held) return;
      // At the ends the button is aria-disabled rather than disabled, so it
      // still receives the press: and has to decline it here.
      if (btn.getAttribute("aria-disabled") === "true") return;
      this.pause();
      this.endVisitor(false);
      const before = this.index;
      const next = this.index + delta;
      this.update(Math.min(this.months.length - 1, Math.max(0, next)), true);
      if (this.index !== before) {
        this.announce?.(this.formatLabel(this.months[this.index]));
        this.onUserScrub?.();
      }
    });
    return btn;
  }

  /** Years to print at the track's current width. Pure: no DOM writes. */
  private labelsForWidth(): number[] {
    return labeledTimelineYears(
      yearsOnTimeline(this.months),
      this.track.clientWidth || 640
    );
  }

  /**
   * Year-label density is a function of the track's width, so it cannot be
   * settled once at construction: the ruler outlives the width it was built
   * for. Rotating a phone into portrait, or dragging a desktop window narrow,
   * used to keep the wide layout's labels: measured at 320px, fourteen labels
   * sized for an 823px track overlap by 3px, where a fresh boot at that width
   * lays out six with 26px of air between them. Recompute on a real width
   * change and re-render only when the answer actually differs.
   */
  private renderTicks(): void {
    const count = this.months.length;
    // Ranges spanning decades thin out: month ticks only while they're
    // readable, and year labels sized to the track's actual width so they
    // never collide: a 360px phone gets far fewer labels than a desktop.
    const showMonthTicks = count <= 120;
    const labeledYears = new Set(this.labelsForWidth());
    this.labelKey = [...labeledYears].join(",");

    // Re-render replaces the ruler in place. The line and the handle are
    // siblings we do not own, so clear by class rather than emptying the track.
    for (const stale of this.track.querySelectorAll(
      ".timeline__tick, .timeline__year"
    )) {
      stale.remove();
    }

    this.months.forEach((ym, i) => {
      const fraction = indexToFraction(i, count);
      const isYear = (ym.month === 1 && (ym.day ?? 1) === 1) || i === 0;
      if (!isYear && !showMonthTicks) return;

      const tick = document.createElement("div");
      tick.className = `timeline__tick ${isYear ? "timeline__tick--year" : "timeline__tick--month"}`;
      tick.style.left = `${fraction * 100}%`;
      this.track.appendChild(tick);

      if (isYear && labeledYears.has(ym.year)) {
        const label = document.createElement("span");
        label.className = "timeline__year";
        label.style.left = `${fraction * 100}%`;
        label.textContent = String(ym.year);
        this.track.appendChild(label);
      }
    });
  }

  private attachEvents(): void {
    this.track.addEventListener("pointerdown", (e) => {
      if (this.held) return;
      this.pause();
      this.endVisitor(false);
      this.dragging = true;
      this.track.setPointerCapture(e.pointerId);
      this.setFromClientX(e.clientX);
    });
    this.track.addEventListener("pointermove", (e) => {
      if (this.dragging) this.setFromClientX(e.clientX);
    });
    const end = (e: PointerEvent) => {
      if (!this.dragging) return;
      this.dragging = false;
      this.scrubNoted = false;
      if (this.track.hasPointerCapture(e.pointerId)) {
        this.track.releasePointerCapture(e.pointerId);
      }
    };
    this.track.addEventListener("pointerup", end);
    this.track.addEventListener("pointercancel", end);

    this.track.addEventListener("keydown", (e) => {
      if (this.held) return;
      if (e.key === " ") {
        e.preventDefault(); // Space would otherwise scroll the page
        this.toggle();
        return;
      }
      let next: number;
      switch (e.key) {
        case "ArrowLeft":
        case "ArrowDown":
          next = this.index - 1;
          break;
        case "ArrowRight":
        case "ArrowUp":
          next = this.index + 1;
          break;
        case "PageDown":
          next = this.index - 12;
          break;
        case "PageUp":
          next = this.index + 12;
          break;
        case "Home":
          next = 0;
          break;
        case "End":
          next = this.months.length - 1;
          break;
        default:
          return;
      }
      e.preventDefault();
      this.pause();
      this.endVisitor(false);
      const before = this.index;
      this.update(Math.min(this.months.length - 1, Math.max(0, next)), true);
      if (this.index !== before) this.onUserScrub?.();
    });
  }

  /**
   * Watch the track, the element whose width the labels are budgeted against.
   * Not the container: the dock lays the timeline out with `display: contents`,
   * which leaves the container with no box of its own, so a ResizeObserver on it
   * never fires and the ruler froze at the width the page loaded at. A layer
   * switch rebuilds the slider by clearing the container, which detaches the
   * old track; a detached element reports one last resize (to no box at all),
   * so a superseded instance still gets a callback and uses it to unhook itself.
   */
  private observeWidth(): void {
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      window.requestAnimationFrame(() => {
        if (!this.track.isConnected) {
          observer.disconnect();
          this.playEpoch += 1;
          return;
        }
        // A resize fires continuously while a window is dragged, and most of
        // those widths land on the same answer: ask before rebuilding.
        if (this.labelsForWidth().join(",") === this.labelKey) return;
        this.renderTicks();
        // Ticks are appended, so they now sit above the handle in paint order.
        // Put the handle back on top without disturbing its position.
        this.track.appendChild(this.handle);
      });
    });
    observer.observe(this.track);
  }

  private setFromClientX(clientX: number): void {
    const rect = this.track.getBoundingClientRect();
    const fraction = (clientX - rect.left) / rect.width;
    const before = this.index;
    this.update(fractionToIndex(fraction, this.months.length), true);
    if (this.index === before || this.scrubNoted) return;
    this.scrubNoted = true;
    this.onUserScrub?.();
  }

  /** Programmatically move the handle without firing onChange. */
  setIndex(index: number): void {
    this.endVisitor(true);
    this.update(Math.min(this.months.length - 1, Math.max(0, index)), false);
  }

  /**
   * Jump to an entry and tell the listener, the way a click on the ruler
   * does. A running time-lapse stops: the reader asked for a month.
   */
  seek(index: number): void {
    this.player.pause();
    this.endVisitor(false);
    this.update(Math.min(this.months.length - 1, Math.max(0, index)), true);
  }

  private stepUnitWord(): string {
    return this.stepUnit === "year"
      ? "year"
      : this.stepUnit === "day"
        ? "day"
        : "month";
  }

  /** The word for the entry a step of `delta` lands on, when the layer says. */
  private stepName(delta: number, fallback: string): string {
    const there = this.months[this.index + delta];
    const here = this.months[this.index];
    if (!there || !here || !this.stepBetween) return fallback;
    const word = this.stepBetween(here, there);
    return delta < 0 ? `Previous ${word} (←)` : `Next ${word} (→)`;
  }

  update(index: number, emit: boolean): void {
    const changed = index !== this.index;
    this.index = index;
    const ym = this.months[index];

    if (this.holdingLabel && emit) {
      // Keep the last picture's date until the new one is on the globe.
    } else {
      this.shownIndex = index;
      const fraction = indexToFraction(index, this.months.length);
      this.handle.style.left = `${fraction * 100}%`;
      this.readout.textContent = this.formatLabel(ym);
      this.track.setAttribute("aria-valuenow", String(index));
      this.track.setAttribute("aria-valuetext", this.formatLabel(ym));
    }
    // `disabled` would drop the stepper out of the tab ring at the very moment
    // the user's own press reached the end of the record: the browser blurs a
    // control it disables, so focus fell to <body> and the explanation below
    // went with it: unreachable, since Tab skips disabled buttons. Grey it out
    // with `aria-disabled` instead: same announced state, but the button keeps
    // focus and the reason stays where the user just pressed.
    this.prevBtn.setAttribute("aria-disabled", String(index === 0));
    const atRecordEnd = index === this.months.length - 1;
    this.nextBtn.setAttribute("aria-disabled", String(atRecordEnd));
    const previous = this.stepName(-1, `Previous ${this.stepUnitWord()} (←)`);
    this.prevBtn.setAttribute("aria-label", previous);
    this.prevBtn.title = previous;
    // A stepper that greys out with no reason reads as a broken control :
    // the end of the scrubber is where "why is there no July?" starts. Say
    // that the record simply stops here, on the control the user just pressed.
    const nextBase = this.stepName(1, this.nextStepLabel);
    const nextLabel = atRecordEnd
      ? `${nextBase}: ${this.formatLabel(ym)} is the newest published`
      : nextBase;
    this.nextBtn.setAttribute("aria-label", nextLabel);
    this.nextBtn.title = nextLabel;

    if (emit && changed) this.onChange(index, ym);
    if (this.holdingLabel && emit) this.session?.revealShown();
  }
}
