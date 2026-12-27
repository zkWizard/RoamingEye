/**
 * Visitor Play: the monthly choice, the run, and the date on screen.
 * Loaded with the Play UI so the entry chunk keeps only small hooks.
 */

import { DEFAULT_FRAME_MS } from "../lib/timePlayer";
import { indexToFraction, type YearMonth } from "../lib/timeline";
import {
  monthlyPlayNeedsChoice,
  playCaption,
  playHoldMs,
  playModeForUnit,
  playReadout,
  prefersReducedMotion,
  resumePlaySteps,
  upcomingPlaySteps,
  visitorPlaySteps,
  type PlayMode,
  type PlayUnit,
} from "../lib/timePlay";
import {
  bindPlayStage,
  closePlayChoice,
  finishPlayStage,
  hidePlayStage,
  openPlayChoice,
  playChoiceOpen,
  showPlayStage,
} from "./playStageUi";
import { createPlayWarmer, type PlayWarmTarget } from "./playWarm";
import type { LayerConfig } from "../lib/timeline";

/** Small surface the entry slider exposes to the lazy Play chunk. */
export interface PlaySlider {
  readonly months: readonly YearMonth[];
  readonly stepUnit: PlayUnit;
  index: number;
  shownIndex: number;
  held: boolean;
  holdingLabel: boolean;
  readonly playing: boolean;
  readonly player: {
    play(
      until?: number,
      frameMs?: number,
      run?: { steps?: readonly number[]; holdMs?: number }
    ): void;
    readonly playing: boolean;
  };
  readonly track: {
    isConnected: boolean;
    setAttribute(name: string, value: string): void;
  };
  readonly handle: { style: { left: string } };
  readonly readout: { textContent: string | null };
  readonly formatLabel: (ym: YearMonth) => string;
  readonly isFrameReady?: () => boolean;
  readonly replayFrom?: () => number;
  readonly onUserScrub?: () => void;
  readonly onVisitorRunChange?: (active: boolean) => void;
  readonly visitorWarm?: () => {
    textures: PlayWarmTarget;
    layer: LayerConfig;
    monthAt: (index: number) => YearMonth | undefined;
  };
  update(index: number, emit: boolean): void;
  pause(): void;
}

export interface PlaySession {
  press(): void;
  end(): void;
  playbackStopped(): void;
  revealShown(): void;
  endedNaturally(): boolean;
}

export function createPlaySession(slider: PlaySlider): PlaySession {
  return new VisitorPlay(slider);
}

class VisitorPlay implements PlaySession {
  private visitorRun = false;
  private pausedVisitor = false;
  private ended = false;
  private prepared = false;
  private lastMode: PlayMode | undefined;
  /** The full run, kept for the caption and for Play again. */
  private fullSteps: number[] = [];
  private lastWarmed = -1;
  private revealedIndex = -1;
  private revealTimer: number | undefined;
  private holding = false;
  private readonly warmer;

  constructor(private readonly slider: PlaySlider) {
    const target = slider.visitorWarm?.()?.textures;
    this.warmer = target ? createPlayWarmer(target) : undefined;
    bindPlayStage({
      onYears: () => this.start("years"),
      onSeasons: () => this.start("seasons"),
      onAgain: () => this.replay(),
      onDismiss: () => {
        this.ended = false;
      },
    });
  }

  endedNaturally(): boolean {
    return this.ended;
  }

  press(): void {
    if (this.slider.held) return;
    if (this.slider.playing) {
      this.slider.pause();
      return;
    }
    if (playChoiceOpen()) {
      closePlayChoice();
      return;
    }
    if (this.pausedVisitor && this.lastMode && this.fullSteps.length >= 2) {
      this.resume();
      return;
    }
    if (this.ended && this.lastMode) {
      this.replay();
      return;
    }
    if (
      monthlyPlayNeedsChoice(
        this.slider.stepUnit,
        this.slider.months,
        this.slider.index
      )
    ) {
      openPlayChoice(this.slider.months, this.slider.index);
      return;
    }
    const mode =
      this.slider.stepUnit === "month"
        ? "seasons"
        : playModeForUnit(this.slider.stepUnit);
    this.start(mode);
  }

  end(): void {
    const notify = this.visitorRun || this.prepared;
    this.visitorRun = false;
    this.pausedVisitor = false;
    this.ended = false;
    this.prepared = false;
    this.fullSteps = [];
    this.lastWarmed = -1;
    this.revealedIndex = -1;
    this.clearRevealTimer();
    this.holding = false;
    this.slider.holdingLabel = false;
    closePlayChoice();
    hidePlayStage();
    this.warmer?.stop();
    if (notify) this.slider.onVisitorRunChange?.(false);
  }

  playbackStopped(): void {
    if (!this.visitorRun) return;
    const last = this.fullSteps[this.fullSteps.length - 1];
    const finished = last !== undefined && this.slider.index === last;
    this.holding = false;
    this.slider.holdingLabel = false;
    this.slider.onVisitorRunChange?.(false);
    this.prepared = false;
    this.visitorRun = false;
    this.warmer?.stop();
    this.clearRevealTimer();
    if (finished) {
      this.ended = true;
      this.pausedVisitor = false;
      this.paint(true);
      return;
    }
    this.pausedVisitor = this.fullSteps.length >= 2;
    hidePlayStage();
  }

  revealShown(): void {
    if (!this.slider.track.isConnected) return;
    if (this.holding && !(this.slider.isFrameReady?.() ?? true)) {
      this.clearRevealTimer();
      this.revealTimer = window.setTimeout(() => this.revealShown(), 60);
      return;
    }
    this.clearRevealTimer();
    const fresh = this.revealedIndex !== this.slider.index;
    this.slider.shownIndex = this.slider.index;
    this.revealedIndex = this.slider.index;
    this.paintShown();
    if (fresh && this.visitorRun && this.slider.playing) {
      this.warmUpcoming();
      this.paint(false);
    }
  }

  private start(mode: PlayMode): void {
    if (this.slider.held || this.slider.playing) return;
    let steps = visitorPlaySteps(
      this.slider.months,
      this.slider.index,
      this.slider.stepUnit,
      mode,
      this.slider.replayFrom ? this.slider.replayFrom() : 0
    );
    if (steps.length < 2 && this.slider.months.length >= 2) {
      steps = this.slider.months.map((_, index) => index);
    }
    this.begin(mode, steps, steps, true);
  }

  private replay(): void {
    const mode = this.lastMode ?? playModeForUnit(this.slider.stepUnit);
    if (this.fullSteps.length >= 2) {
      this.begin(mode, this.fullSteps, this.fullSteps, true);
      return;
    }
    this.start(mode);
  }

  private resume(): void {
    const mode = this.lastMode;
    if (!mode) {
      this.press();
      return;
    }
    const remain = resumePlaySteps(this.fullSteps, this.slider.index);
    if (remain.length < 2) {
      this.ended = true;
      this.pausedVisitor = false;
      this.paint(true);
      return;
    }
    this.begin(mode, this.fullSteps, remain, false);
  }

  private begin(
    mode: PlayMode,
    full: number[],
    play: number[],
    jumpToFirst: boolean
  ): void {
    if (play.length < 2) {
      this.slider.holdingLabel = false;
      return;
    }
    this.prepared = true;
    this.visitorRun = true;
    this.pausedVisitor = false;
    this.ended = false;
    this.lastMode = mode;
    this.fullSteps = full;
    this.lastWarmed = -1;
    this.revealedIndex = -1;
    this.holding = true;
    this.slider.holdingLabel = true;
    this.slider.onVisitorRunChange?.(true);
    const first = play[0]!;
    if (jumpToFirst && this.slider.index !== first) {
      this.slider.update(first, true);
    }
    this.warmUpcoming(play);
    this.slider.player.play(undefined, undefined, {
      steps: play,
      holdMs: playHoldMs(prefersReducedMotion(), mode, DEFAULT_FRAME_MS),
    });
    const started = this.slider.player.playing;
    if (!started) {
      this.holding = false;
      this.slider.holdingLabel = false;
      this.visitorRun = false;
      this.prepared = false;
      this.slider.onVisitorRunChange?.(false);
      return;
    }
    this.slider.onUserScrub?.();
    this.paint(false);
  }

  private warmUpcoming(steps = this.remainingFromHere()): void {
    if (!this.visitorRun || !this.warmer) return;
    const at = this.slider.index;
    if (at === this.lastWarmed) return;
    this.lastWarmed = at;
    const warm = this.slider.visitorWarm?.();
    if (!warm) return;
    const upcoming = upcomingPlaySteps(steps, at, 4)
      .map((index) => warm.monthAt(index))
      .filter((ym): ym is YearMonth => ym !== undefined);
    if (upcoming.length > 0) this.warmer.warm(warm.layer, upcoming);
  }

  private remainingFromHere(): number[] {
    const at = this.fullSteps.indexOf(this.slider.index);
    return at < 0 ? this.fullSteps : this.fullSteps.slice(at);
  }

  private paintShown(): void {
    const ym = this.slider.months[this.slider.shownIndex];
    if (!ym) return;
    const fraction = indexToFraction(
      this.slider.shownIndex,
      this.slider.months.length
    );
    this.slider.handle.style.left = `${fraction * 100}%`;
    this.slider.readout.textContent = this.slider.formatLabel(ym);
    this.slider.track.setAttribute(
      "aria-valuenow",
      String(this.slider.shownIndex)
    );
    this.slider.track.setAttribute(
      "aria-valuetext",
      this.slider.formatLabel(ym)
    );
  }

  private paint(ended: boolean): void {
    if (!this.visitorRun && !ended) return;
    const ym = this.slider.months[this.slider.shownIndex];
    if (!ym) return;
    const mode = this.lastMode ?? playModeForUnit(this.slider.stepUnit);
    const date = playReadout(ym, this.slider.stepUnit, mode);
    const line = playCaption(
      this.slider.months,
      this.fullSteps,
      this.slider.stepUnit,
      mode
    );
    if (ended) finishPlayStage(date, line);
    else showPlayStage(date, line);
  }

  private clearRevealTimer(): void {
    if (this.revealTimer === undefined) return;
    window.clearTimeout(this.revealTimer);
    this.revealTimer = undefined;
  }
}

export { monthlyPlayNeedsChoice };
