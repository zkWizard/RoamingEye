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
import {
  DEFAULT_FRAME_MS,
  recentReplayIndex,
  TimePlayer,
} from "../lib/timePlayer";
import { ICONS } from "./icons";

type PlayUi = typeof import("./playStage");
type PlayMode = "years" | "seasons" | "record" | "days";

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
  /** Warm the next few visitor playback frames so the run stays smooth. */
  prefetchFrames?: (indexes: number[]) => void;
  /** A static picture has nothing to play, so Play stays quiet. */
  staticLayer?: boolean;
  /** Turn preview holding on before the first visitor frame is requested. */
  onVisitorPrepare?: () => void;
  /** Visitor playback started or stopped, including a pause. */
  onVisitorRunChange?: (active: boolean, mode?: PlayMode) => void;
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
export class TimeSlider {
  private readonly months: YearMonth[];
  private readonly onChange: (index: number, ym: YearMonth) => void;

  private readonly track: HTMLDivElement;
  private readonly handle: HTMLDivElement;
  private readonly readout: HTMLDivElement;
  private readonly prevBtn: HTMLButtonElement;
  private readonly nextBtn: HTMLButtonElement;
  private readonly playBtn: HTMLButtonElement;
  private readonly player: TimePlayer;

  private index: number;
  private dragging = false;
  /** A start was announced, so a stop is worth announcing too. */
  private announcedStart = false;
  /** Year labels the ruler is currently drawn with; see renderTicks. */
  private labelKey = "";
  /** Base label for the forward stepper, before the end-of-record suffix. */
  private readonly nextStepLabel: string;
  private readonly stepUnit: "month" | "year" | "day";
  private readonly onUserScrub?: () => void;
  private readonly replayFrom?: () => number;
  private readonly stepBetween?: (from: YearMonth, to: YearMonth) => string;
  private readonly isFrameReady?: () => boolean;
  private readonly prefetchFrames?: (indexes: number[]) => void;
  private readonly staticLayer: boolean;
  private readonly onVisitorPrepare?: () => void;
  private readonly onVisitorRunChange?: (
    active: boolean,
    mode?: PlayMode
  ) => void;
  /** A drag counts as one scrub, on the first month it actually changes. */
  private scrubNoted = false;
  /**
   * Today's Earth is a single day, so the month slider is held. The readout
   * shows that day instead of the monthly record.
   */
  private held = false;
  /** Last month whose picture is on the globe. Labels follow this, not a load. */
  private shownIndex: number;
  private holdingLabel = false;
  private visitorRun = false;
  private pausedVisitor = false;
  private lastMode: PlayMode | undefined;
  private runSteps: number[] = [];
  private endedNaturally = false;
  private playUi: PlayUi | undefined;
  private playUiLoad: Promise<PlayUi> | undefined;
  private revealTimer: number | undefined;
  /** Bumped when a late Play chunk or ended callback must be ignored. */
  private playEpoch = 0;

  constructor(
    container: HTMLElement,
    months: YearMonth[],
    initialIndex: number,
    onChange: (index: number, ym: YearMonth) => void,
    // Annual layers label entries "2024" rather than "Jan 2024".
    private readonly formatLabel: (ym: YearMonth) => string = formatYm,
    // Annual layers step by year, so the buttons say so. Rain says day.
    stepUnit: "month" | "year" | "day" = "month",
    // The scrubbed value lives on the TRACK, so a screen reader reads it back
    // from `aria-valuetext` only while the track holds focus. The steppers move
    // that same value from outside it, where nothing reports the result.
    private readonly announce?: (message: string) => void,
    options: TimeSliderOptions = {}
  ) {
    this.months = months;
    this.onChange = onChange;
    this.index = Math.min(months.length - 1, Math.max(0, initialIndex));

    this.stepUnit = stepUnit;
    this.onUserScrub = options.onUserScrub;
    this.replayFrom = options.replayFrom;
    this.stepBetween = options.stepBetween;
    this.isFrameReady = options.isFrameReady;
    this.prefetchFrames = options.prefetchFrames;
    this.staticLayer = options.staticLayer === true;
    this.onVisitorPrepare = options.onVisitorPrepare;
    this.onVisitorRunChange = options.onVisitorRunChange;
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
    this.playBtn.addEventListener("click", () => this.onPlayPress());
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
      onFrameShown: () => this.revealShown(),
      onPlayingChange: (playing) => {
        if (!playing) this.onPlaybackStopped();
        this.reflectPlaying(playing);
        options.onPlayingChange?.(playing);
      },
    });

    this.attachEvents();
    this.observeWidth();
    this.update(this.index, false);
    this.reflectPlaying(false);
    document.querySelector(".play-stage")?.setAttribute("hidden", "");
    document.querySelector(".play-choice")?.setAttribute("hidden", "");
  }

  get playing(): boolean {
    return this.player.playing;
  }

  play(): void {
    this.abandonVisitor();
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
    this.abandonVisitor();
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
    this.dismissVisitorChrome();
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
      this.dismissVisitorChrome();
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
    this.onPlayPress();
  }

  /** Play, Pause, resume, or the monthly choice. Save video still calls play(). */
  onPlayPress(): void {
    if (this.held || this.staticLayer || this.months.length < 2) return;
    if (this.playing) {
      this.player.pause();
      return;
    }
    if (this.playUi?.playChoiceOpen()) {
      this.playUi.closePlayChoice();
      this.playBtn.focus();
      return;
    }
    if (this.pausedVisitor && this.lastMode && this.runSteps.length >= 2) {
      this.resumeVisitorPlay();
      return;
    }
    void this.beginVisitorPlay();
  }

  private async beginVisitorPlay(): Promise<void> {
    const epoch = this.playEpoch;
    try {
      const ui = await this.loadPlayUi();
      if (!this.stillCurrent(epoch) || this.held || this.playing) return;
      this.bindVisitorUi(ui);
      if (this.endedNaturally && this.lastMode) {
        this.startVisitorPlay(this.lastMode, ui);
        return;
      }
      if (ui.monthlyPlayNeedsChoice(this.stepUnit, this.months, this.index)) {
        ui.openPlayChoice(this.months, this.index);
        return;
      }
      const mode =
        this.stepUnit === "month"
          ? "seasons"
          : ui.playModeForUnit(this.stepUnit);
      this.startVisitorPlay(mode, ui);
    } catch {
      if (!this.stillCurrent(epoch) || this.held || this.playing) return;
      this.fallbackPlay();
    }
  }

  private fallbackPlay(): void {
    this.abandonVisitor();
    this.rewindForReplay();
    this.player.play();
    if (this.player.playing) this.onUserScrub?.();
  }

  private startVisitorPlay(mode: PlayMode, ui: PlayUi): void {
    if (this.held || this.playing) return;
    const rainFrom = this.replayFrom ? this.replayFrom() : 0;
    const steps = ui.visitorPlaySteps(
      this.months,
      this.index,
      this.stepUnit,
      mode,
      rainFrom
    );
    this.beginVisitorSteps(mode, steps, ui, true);
  }

  private resumeVisitorPlay(): void {
    const ui = this.playUi;
    const mode = this.lastMode;
    if (!ui || !mode) {
      void this.beginVisitorPlay();
      return;
    }
    const steps = ui.resumePlaySteps(this.runSteps, this.index);
    this.beginVisitorSteps(mode, steps, ui, false);
  }

  private beginVisitorSteps(
    mode: PlayMode,
    steps: number[],
    ui: PlayUi,
    jumpToFirst: boolean
  ): void {
    if (steps.length < 2) {
      this.holdingLabel = false;
      return;
    }
    this.onVisitorPrepare?.();
    this.visitorRun = true;
    this.pausedVisitor = false;
    this.endedNaturally = false;
    this.lastMode = mode;
    this.runSteps = steps;
    this.holdingLabel = true;
    this.onVisitorRunChange?.(true, mode);
    const first = steps[0]!;
    if (jumpToFirst && this.index !== first) this.update(first, true);
    this.warmUpcoming(ui);
    this.player.play(undefined, undefined, {
      steps,
      holdMs: ui.playHoldMs(ui.prefersReducedMotion(), mode, DEFAULT_FRAME_MS),
    });
    if (!this.player.playing) {
      this.holdingLabel = false;
      this.visitorRun = false;
      this.clearRevealTimer();
      this.onVisitorRunChange?.(false);
      return;
    }
    this.revealShown();
    this.onUserScrub?.();
    this.bindVisitorUi(ui);
    this.paintVisitorStage(ui, false);
  }

  private bindVisitorUi(ui: PlayUi): void {
    ui.bindPlayStage({
      onYears: () => this.startVisitorPlay("years", ui),
      onSeasons: () => this.startVisitorPlay("seasons", ui),
      onAgain: () =>
        this.startVisitorPlay(
          this.lastMode ?? ui.playModeForUnit(this.stepUnit),
          ui
        ),
      onDismiss: () => {
        this.endedNaturally = false;
        this.reflectPlaying(false);
      },
    });
  }

  private loadPlayUi(): Promise<PlayUi> {
    if (this.playUi) return Promise.resolve(this.playUi);
    if (!this.playUiLoad) {
      this.playUiLoad = import("./playStage").then(
        (ui) => {
          this.playUi = ui;
          return ui;
        },
        (err: unknown) => {
          this.playUiLoad = undefined;
          throw err;
        }
      );
    }
    return this.playUiLoad;
  }

  private stillCurrent(epoch: number): boolean {
    return epoch === this.playEpoch && this.track.isConnected && !this.held;
  }

  private paintVisitorStage(ui: PlayUi, ended: boolean): void {
    if (!this.visitorRun && !ended) return;
    const ym = this.months[this.shownIndex];
    if (!ym) return;
    const mode = this.lastMode ?? ui.playModeForUnit(this.stepUnit);
    const date = ui.playReadout(ym, this.stepUnit, mode);
    const line = ui.playCaption(
      this.months,
      this.runSteps,
      this.stepUnit,
      mode
    );
    if (ended) ui.finishPlayStage(date, line);
    else ui.showPlayStage(date, line);
  }

  private hideVisitorUi(): void {
    this.playUi?.closePlayChoice();
    this.playUi?.hidePlayStage();
  }

  private onPlaybackStopped(): void {
    this.clearRevealTimer();
    const ended =
      this.visitorRun &&
      this.runSteps.length > 0 &&
      this.index === this.runSteps[this.runSteps.length - 1];
    this.holdingLabel = false;
    this.revealShown();
    if (!this.visitorRun) return;
    this.onVisitorRunChange?.(false, this.lastMode);
    if (ended) {
      this.endedNaturally = true;
      this.pausedVisitor = false;
      this.visitorRun = false;
      const epoch = this.playEpoch;
      void this.loadPlayUi().then(
        (ui) => {
          if (!this.stillCurrent(epoch) || this.playing || this.held) return;
          if (!this.endedNaturally) return;
          this.paintVisitorStage(ui, true);
        },
        () => {
          // The run already finished. A missing chunk just skips the card.
        }
      );
      return;
    }
    this.pausedVisitor = this.runSteps.length >= 2;
    this.visitorRun = false;
    this.hideVisitorUi();
  }

  private warmUpcoming(ui?: PlayUi): void {
    if (!this.visitorRun) return;
    const helper = ui ?? this.playUi;
    if (!helper) return;
    this.prefetchFrames?.(
      helper.upcomingPlaySteps(this.runSteps, this.index, 4)
    );
  }

  private frameReady(): boolean {
    return this.isFrameReady ? this.isFrameReady() : true;
  }

  private clearRevealTimer(): void {
    if (this.revealTimer === undefined) return;
    window.clearTimeout(this.revealTimer);
    this.revealTimer = undefined;
  }

  private revealShown(): void {
    if (!this.track.isConnected) return;
    if (this.holdingLabel && !this.frameReady()) {
      this.clearRevealTimer();
      this.revealTimer = window.setTimeout(() => this.revealShown(), 60);
      return;
    }
    this.clearRevealTimer();
    this.shownIndex = this.index;
    this.paintShown();
    if (this.visitorRun && this.playing) {
      this.warmUpcoming();
      if (this.playUi) this.paintVisitorStage(this.playUi, false);
    }
  }

  private abandonVisitor(): void {
    this.playEpoch += 1;
    this.endedNaturally = false;
    this.pausedVisitor = false;
    this.visitorRun = false;
    this.holdingLabel = false;
    this.runSteps = [];
    this.clearRevealTimer();
    this.hideVisitorUi();
    this.onVisitorRunChange?.(false);
  }

  private dismissVisitorChrome(): void {
    this.abandonVisitor();
    this.reflectPlaying(false);
  }

  /**
   * The button names what a press will do, like the theme toggle, so it says
   * "Pause" while playing and carries no `aria-pressed` beside that. The
   * spoken line reports where playback started or came to rest, which the
   * slider's own value would read out only while the track held focus.
   */
  private reflectPlaying(playing: boolean): void {
    const label = playing
      ? "Pause (P)"
      : this.endedNaturally
        ? "Play again (P)"
        : "Play (P)";
    this.playBtn.innerHTML = playing ? ICONS.pause : ICONS.play;
    this.playBtn.setAttribute("aria-label", label);
    this.playBtn.title = label;
    this.playBtn.classList.toggle("is-playing", playing);
    if (!this.announce || !this.track.isConnected) return;
    const at = this.formatLabel(this.months[this.shownIndex]);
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
      this.dismissVisitorChrome();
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
      this.dismissVisitorChrome();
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
        this.onPlayPress();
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
      this.dismissVisitorChrome();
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
    this.update(Math.min(this.months.length - 1, Math.max(0, index)), false);
  }

  /**
   * Jump to an entry and tell the listener, the way a click on the ruler
   * does. A running time-lapse stops: the reader asked for a month.
   */
  seek(index: number): void {
    this.player.pause();
    this.dismissVisitorChrome();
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

  private paintShown(): void {
    const ym = this.months[this.shownIndex];
    if (!ym) return;
    const fraction = indexToFraction(this.shownIndex, this.months.length);
    this.handle.style.left = `${fraction * 100}%`;
    this.readout.textContent = this.formatLabel(ym);
    this.track.setAttribute("aria-valuenow", String(this.shownIndex));
    this.track.setAttribute("aria-valuetext", this.formatLabel(ym));
  }

  private update(index: number, emit: boolean): void {
    const changed = index !== this.index;
    this.index = index;
    const ym = this.months[index];

    if (this.holdingLabel && emit) {
      // Keep the last picture's date until the new one is on the globe.
    } else {
      this.shownIndex = index;
      this.paintShown();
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
    if (this.holdingLabel && emit) this.revealShown();
  }
}
