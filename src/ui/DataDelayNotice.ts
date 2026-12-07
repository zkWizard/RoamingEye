import {
  assessDataDelay,
  type DataDelayState,
  type LayerTimestamp,
} from "../lib/dataDelay";
import { mountCuteIcon } from "./cuteIcon";

export interface DataDelayNoticeOptions {
  /**
   * "banner" joins the shared stack over the globe.
   * "inline" stays where the caller mounts `root` (a card or a chip).
   */
  variant?: "banner" | "inline";
  /**
   * Keep an age line when the feed is still inside its cadence.
   * The wind card does this. Other layers speak up only when delayed.
   */
  showWhenFresh?: boolean;
}

/**
 * Accessible delay line. The root stays mounted so a screen reader can
 * hear the sentence arrive. The pill is inserted only while there is
 * something to say. Hiding the root itself would take the live region
 * out of the accessibility tree, and the text would never be announced.
 */
export class DataDelayNotice {
  readonly root: HTMLElement;
  private readonly pill: HTMLElement;
  private readonly mark: HTMLElement;
  private readonly text: HTMLElement;
  private readonly showWhenFresh: boolean;
  private painted = "";
  private paintedDelayed = false;

  constructor(options: DataDelayNoticeOptions = {}) {
    const variant = options.variant ?? "banner";
    this.showWhenFresh = options.showWhenFresh ?? false;
    this.root = document.createElement("div");
    this.root.className =
      variant === "inline" ? "data-delay data-delay--inline" : "data-delay";
    this.root.setAttribute("role", "status");
    this.root.setAttribute("aria-live", "polite");
    this.pill = document.createElement("p");
    this.pill.className = "data-delay__pill";
    this.mark = document.createElement("span");
    this.mark.className = "cute-icon cute-icon--box";
    this.mark.hidden = true;
    this.text = document.createElement("span");
    this.pill.append(this.mark, this.text);
    if (variant === "banner") ensureDataDelayStack().append(this.root);
  }

  render(
    layer: LayerTimestamp,
    visible: boolean,
    now = Date.now()
  ): DataDelayState {
    const state = assessDataDelay(layer, now);
    this.root.dataset.feed = layer.feed;
    const text =
      visible && (this.showWhenFresh || state.delayed)
        ? state.delayed
          ? state.text
          : state.ageLabel
        : "";
    this.paint(text, state.delayed);
    return state;
  }

  /**
   * Paint a sentence the caller already wrote.
   * An empty string hides the pill and leaves the live region mounted.
   */
  showLine(text: string, delayed: boolean): void {
    this.paint(text, delayed);
  }

  private paint(text: string, delayed: boolean): void {
    if (!text) {
      if (this.painted === "") return;
      if (this.pill.isConnected) this.pill.remove();
      this.painted = "";
      return;
    }
    if (
      text === this.painted &&
      delayed === this.paintedDelayed &&
      this.pill.isConnected
    ) {
      return;
    }
    this.painted = text;
    this.paintedDelayed = delayed;
    this.pill.classList.toggle("is-delayed", delayed);
    this.mark.hidden = !delayed;
    if (delayed) mountCuteIcon(this.mark, "hourglass", 14);
    if (this.text.textContent !== text) this.text.textContent = text;
    if (!this.pill.isConnected) this.root.append(this.pill);
  }
}

/** Shared stack for banner pills and the cyclones empty note. */
export function ensureDataDelayStack(): HTMLElement {
  const existing = document.getElementById("data-delay-stack");
  if (existing) return existing;
  const stack = document.createElement("div");
  stack.id = "data-delay-stack";
  stack.className = "data-delay-stack";
  (document.getElementById("app") ?? document.body).append(stack);
  return stack;
}
