import {
  splitFromPointer,
  compareCaption,
  compareChipDate,
  clampSplit,
  fitCompareLine,
  MIN_SPLIT,
  MAX_SPLIT,
  type ScreenBox,
} from "../lib/compare";
import { plainLayerName } from "../lib/plainLanguage";
import {
  formatTimelineLabel,
  type LayerConfig,
  type YearMonth,
} from "../lib/timeline";
import { afterResize } from "../lib/resizeFrame";
import { hideWelcomeIfOpen } from "./hideWelcome";
import { setMonthCompareExit } from "./monthCompareBridge";

/**
 * Comparison-mode UI: the toggle button (top-right cluster) and, while
 * comparing, a draggable divider over the globe with a date chip on each side
 * (left = pinned "before", right = the live timeline month).
 *
 * Both chips carry the layer so their dates read at its publishing cadence :
 * an annual product is dated by year, never by the placeholder month its
 * timeline entries are built from (see `compareCaption`).
 *
 * The handle is a WAI-ARIA window splitter: focusable, arrow-operable, and
 * carrying its position as a value. It advertised `role="separator"` and named
 * itself "drag to sweep" from the start, but had no `tabindex`, no key
 * handler, and no `aria-valuenow`: so the seam could only ever be moved by
 * pointer. A keyboard or screen-reader user could enable compare, and then
 * read two months frozen at a 50/50 split with no way to sweep between them:
 * the toggle worked and the workflow it exists for did not. Sweeping IS the
 * comparison: pre/post eruption, drought years, decade-apart snowlines are
 * all read by moving the seam across the feature: so this was the app's core
 * change-detection gesture being pointer-only, not a rough edge on it.
 *
 * Arrows step 1% for placing the seam on a coastline or a caldera rim,
 * Shift/PageUp/PageDown 10% to cross the globe, Home/End go to the clamped
 * extremes. `aria-valuetext` names the months rather than reading a bare
 * percentage, so each step announces which month now holds which side.
 */

/** Arrow-key step, as a fraction of viewport width; Shift and PageUp/Dn take the coarse one. */
const FINE_STEP = 0.01;
const COARSE_STEP = 0.1;

/** ARIA reports the split as a percentage, matching the CSS `left` it drives. */
const toPercent = (fraction: number): number => Math.round(fraction * 100);

const COMPARE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18"/><path d="M8 7H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h3"/><path d="M16 7h3a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-3"/></svg>`;

export interface CompareCallbacks {
  /** Try to start comparing; return false if unavailable (static layer). */
  onEnable: () => boolean;
  onDisable: () => void;
  onSplitChange: (fraction: number) => void;
}

export class CompareControls {
  private readonly button: HTMLButtonElement;
  private readonly divider: HTMLElement;
  private readonly pinnedChip: HTMLElement;
  private readonly pinnedRole: HTMLElement;
  private readonly pinnedDetail: HTMLElement;
  private readonly liveChip: HTMLElement;
  private readonly liveRole: HTMLElement;
  private readonly liveDetail: HTMLElement;
  private readonly handle: HTMLElement;
  private readonly done: HTMLButtonElement;
  private active = false;
  private split = 0.5;
  private resetTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    buttonMount: HTMLElement,
    dividerMount: HTMLElement,
    private readonly callbacks: CompareCallbacks,
    /**
     * Voice for the refusal path only. A press that TAKES flips `aria-pressed`
     * on the button under focus, which assistive tech reads by itself; a press
     * that is turned away changes no state at all (see `flash`).
     */
    private readonly announce?: (message: string) => void
  ) {
    this.button = document.createElement("button");
    this.button.type = "button";
    this.button.className = "compare-button";
    this.button.title = "Compare two months";
    this.button.setAttribute("aria-pressed", "false");
    this.button.innerHTML =
      `<span class="compare-button__icon">${COMPARE_ICON}</span>` +
      `<span class="compare-button__label">Compare</span>`;
    this.button.addEventListener("click", () => this.toggle());
    buttonMount.appendChild(this.button);

    this.divider = dividerMount;
    this.divider.classList.add("compare-divider");
    this.divider.setAttribute("aria-hidden", "true");

    this.pinnedChip = document.createElement("span");
    this.pinnedChip.className =
      "compare-divider__chip compare-divider__chip--pinned";
    this.pinnedRole = document.createElement("span");
    this.pinnedRole.className = "compare-divider__role";
    this.pinnedDetail = document.createElement("span");
    this.pinnedDetail.className = "compare-divider__detail";
    this.pinnedChip.append(this.pinnedRole, this.pinnedDetail);
    this.liveChip = document.createElement("span");
    this.liveChip.className =
      "compare-divider__chip compare-divider__chip--live";
    this.liveRole = document.createElement("span");
    this.liveRole.className = "compare-divider__role";
    this.liveDetail = document.createElement("span");
    this.liveDetail.className = "compare-divider__detail";
    this.liveChip.append(this.liveRole, this.liveDetail);

    const handle = document.createElement("div");
    handle.className = "compare-divider__handle";
    handle.setAttribute("role", "separator");
    handle.setAttribute(
      "aria-label",
      "Drag to move the line between the two months. Arrow keys move it too."
    );
    // A separator only counts as a splitter once it is focusable and carries a
    // value; without both, assistive tech reads a static line.
    handle.tabIndex = 0;
    handle.setAttribute("aria-orientation", "vertical");
    handle.setAttribute("aria-valuemin", String(toPercent(MIN_SPLIT)));
    handle.setAttribute("aria-valuemax", String(toPercent(MAX_SPLIT)));
    handle.addEventListener("keydown", (e) => this.onKeyDown(e));
    this.handle = handle;

    this.divider.append(this.pinnedChip, handle, this.liveChip);
    this.done = document.createElement("button");
    this.done.type = "button";
    this.done.className = "compare-done";
    this.done.textContent = "Done";
    this.done.title = "Close the comparison";
    this.done.addEventListener("click", () => {
      const phone = document
        .getElementById("app")
        ?.classList.contains("mobile-compact-ui");
      this.setActive(false);
      if (phone) document.getElementById("more-button")?.focus();
      else this.button.focus();
    });
    document.getElementById("app")?.appendChild(this.done);
    this.watchChrome();
    this.applySplit(this.split, false);

    // Escape is how every other mode and panel in this app is left: the
    // region drawer, the probe panel, the layer selector, all four overlays :
    // and compare was the one that ignored it. Sweeping is where that bites: a
    // keyboard user reaches the seam by Tab, and from the handle the toggle
    // that owns the mode is 28 Tabs forward along the ring (2 backward, if you
    // know to go backward). So the mode could be entered from the keyboard,
    // and the documented way out of everything else did nothing.
    //
    // The listener sits on the divider rather than the document for the reason
    // ProbePanel's does: from the globe, Escape must keep its existing meaning
    // (disarming the region drawer), which a document-level handler would
    // swallow. `setActive(false)` already hands focus back to the button.
    this.divider.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !this.active) return;
      this.setActive(false);
    });
    setMonthCompareExit(() => this.exit());
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "Escape" || !this.active) return;
        if (e.defaultPrevented) return;
        if (typingInField(e) || escapeTakenByPanel(e)) return;
        e.preventDefault();
        this.setActive(false);
      },
      true
    );

    // Drag anywhere on the divider (pointer capture keeps fast drags smooth).
    this.divider.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      this.divider.setPointerCapture(e.pointerId);
      this.divider.classList.add("is-dragging");
      this.moveTo(e.clientX);
    });
    this.divider.addEventListener("pointermove", (e) => {
      if (!this.divider.hasPointerCapture(e.pointerId)) return;
      e.preventDefault();
      this.moveTo(e.clientX);
    });
    const endDrag = (): void => {
      this.divider.classList.remove("is-dragging");
    };
    this.divider.addEventListener("pointerup", endDrag);
    this.divider.addEventListener("pointercancel", endDrag);
  }

  /** Reflect the timeline month on the live ("after") chip. */
  setLiveMonth(layer: LayerConfig, ym: YearMonth): void {
    this.layer = layer;
    this.liveMonth = ym;
    this.fillChip(this.liveRole, this.liveDetail, "Now", layer, ym);
    this.updateCaption();
  }

  /** Called by the app once the pinned month is known/loaded. */
  showDivider(layer: LayerConfig, pinned: YearMonth, split: number): void {
    this.layer = layer;
    this.fillChip(this.pinnedRole, this.pinnedDetail, "Then", layer, pinned);
    this.pinnedMonth = pinned;
    // The split arrives from the controller (deep links restore one), so this
    // reflects it rather than notifying it back.
    // The line can only be placed once it is on screen. Placing it before
    // that left a phone compare with the date badges on the wordmark.
    this.divider.classList.add("is-visible");
    this.divider.setAttribute("aria-hidden", "false");
    this.applySplit(split, false);
    this.updateCaption();
    this.place();
  }

  /** Force-exit compare (e.g. on layer switch). No-op when inactive. */
  exit(): void {
    if (this.active) this.setActive(false);
  }

  /**
   * Restore an already-running comparison (deep link): reflect the active
   * state and show the divider without going through the enable callback.
   */
  restore(layer: LayerConfig, pinned: YearMonth, split: number): void {
    this.setActive(true);
    this.showDivider(layer, pinned, split);
  }

  private layer: LayerConfig | undefined;
  private pinnedMonth: YearMonth | undefined;
  private liveMonth: YearMonth | undefined;

  private updateCaption(): void {
    if (this.layer && this.pinnedMonth && this.liveMonth) {
      this.divider.title = compareCaption(
        this.layer,
        this.pinnedMonth,
        this.liveMonth
      );
    }
    this.updateValueText();
  }

  /**
   * What each arrow press announces. A bare "62" tells a screen-reader user
   * nothing about a change-detection view, so the value is read back as the
   * share of the globe each month currently holds: pinned ("before") on the
   * left, the live timeline month on the right, both through the layer's own
   * formatter so an annual product still reads as a year.
   */
  private updateValueText(): void {
    const pct = toPercent(this.split);
    if (this.layer && this.pinnedMonth && this.liveMonth) {
      const pinned = formatTimelineLabel(this.layer, this.pinnedMonth);
      const live = formatTimelineLabel(this.layer, this.liveMonth);
      this.handle.setAttribute(
        "aria-valuetext",
        `${pct}% Then ${pinned}, ${100 - pct}% Now ${live}`
      );
    } else {
      this.handle.setAttribute("aria-valuetext", `${pct}%`);
    }
  }

  /** Single writer for the seam: CSS position, ARIA value, and the callback. */
  private applySplit(fraction: number, notify: boolean): void {
    this.split = clampSplit(fraction);
    this.divider.style.left = `${this.split * 100}%`;
    this.handle.setAttribute("aria-valuenow", String(toPercent(this.split)));
    this.updateValueText();
    if (notify) this.callbacks.onSplitChange(this.split);
    this.place();
  }

  private onKeyDown(e: KeyboardEvent): void {
    const step = e.shiftKey ? COARSE_STEP : FINE_STEP;
    let next: number;
    switch (e.key) {
      case "ArrowLeft":
        next = this.split - step;
        break;
      case "ArrowRight":
        next = this.split + step;
        break;
      case "PageDown":
        next = this.split - COARSE_STEP;
        break;
      case "PageUp":
        next = this.split + COARSE_STEP;
        break;
      case "Home":
        next = MIN_SPLIT;
        break;
      case "End":
        next = MAX_SPLIT;
        break;
      default:
        return;
    }
    // Only after a key we actually handle: Tab and Esc must still get out.
    e.preventDefault();
    this.applySplit(next, true);
  }

  private toggle(): void {
    if (this.active) {
      this.setActive(false); // setActive(false) notifies onDisable
      return;
    }
    if (!this.callbacks.onEnable()) {
      this.flash("Only one picture");
      return;
    }
    this.setActive(true);
    // Opening compare shortens the phone search field, so the line is
    // placed again after that layout lands.
    this.place();
  }

  private setActive(on: boolean): void {
    this.active = on;
    this.button.setAttribute("aria-pressed", String(on));
    this.button.classList.toggle("compare-button--active", on);
    document.getElementById("app")?.classList.toggle("is-comparing", on);
    this.setFacing(on);
    if (on) {
      hideWelcomeIfOpen();
      document.querySelector<HTMLButtonElement>("#discover-close")?.click();
      document
        .querySelector(".searched-place:not(.whats-here)")
        ?.classList.add("is-compare-folded");
    } else {
      document
        .querySelector(".searched-place:not(.whats-here)")
        ?.classList.remove("is-compare-folded");
    }
    if (!on) {
      // The divider goes display:none here, so a keyboard user who was
      // sweeping when compare exited (their own toggle, or a layer switch
      // calling exit()) would lose focus to <body>. Hand it back to the
      // button that owns the mode.
      const wasSweeping = this.divider.contains(document.activeElement);
      this.divider.classList.remove("is-visible");
      this.divider.setAttribute("aria-hidden", "true");
      if (wasSweeping) this.button.focus();
      this.callbacks.onDisable();
    }
  }

  private moveTo(clientX: number): void {
    this.applySplit(splitFromPointer(clientX, window.innerWidth), true);
  }

  /**
   * Report a press the mode refused, by swapping the button's own label for
   * 1.6 s ("Compare" to "Only one picture").
   *
   * That swap was the whole answer, and it is a purely visual one. The refusal
   * changes nothing else: `aria-pressed` stays "false", no divider appears,
   * and focus stays on the button: so there is no state change for assistive
   * tech to read, and rewriting the accessible name of the element that
   * already holds focus is not re-announced. A screen-reader user pressing
   * Compare on the one static layer got silence, which is indistinguishable
   * from a dead button; they would press it again.
   *
   * So the refusal gets the same voice the label gives sighted users, carrying
   * the visible string verbatim so the two channels cannot drift. Only this
   * path speaks: a press that succeeds is already carried by `aria-pressed`,
   * and announcing there too would be chatter over a state the control holds.
   */
  private flash(text: string): void {
    const label = this.button.querySelector(".compare-button__label");
    if (!label) return;
    label.textContent = text;
    this.announce?.(`Compare: ${text}`);
    clearTimeout(this.resetTimer);
    this.resetTimer = setTimeout(() => {
      if (!this.active) label.textContent = "Compare";
    }, 1600);
  }

  private setFacing(comparing: boolean): void {
    const label = this.button.querySelector(".compare-button__label");
    if (label) label.textContent = comparing ? "Done" : "Compare";
    this.button.title = comparing
      ? "Close the comparison"
      : "Compare two months";
  }

  private fillChip(
    role: HTMLElement,
    detail: HTMLElement,
    side: "Then" | "Now",
    layer: LayerConfig,
    ym: YearMonth
  ): void {
    role.textContent = side;
    detail.textContent = `${plainLayerName(layer.id)} · ${compareChipDate(layer, ym)}`;
  }

  private watchChrome(): void {
    const schedulePlace = afterResize(() => this.place());
    const watch = new ResizeObserver(schedulePlace);
    for (const sel of [
      ".controls",
      ".toolbar",
      ".actions",
      ".search",
      ".brand",
      ".tilt-dock",
      ".happening-now",
      ".explore",
    ]) {
      const el = document.querySelector(sel);
      if (el) watch.observe(el);
    }
    window.addEventListener("resize", schedulePlace);
    new MutationObserver(schedulePlace).observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "hidden"],
    });
  }

  /** Keep the line, the handle, and the badges in the open part of the window. */
  private place(): void {
    if (!this.active && !this.divider.classList.contains("is-visible")) return;
    const read = (sel: string): ScreenBox | null => {
      const el = document.querySelector(sel);
      if (!(el instanceof HTMLElement)) return null;
      const style = getComputedStyle(el);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        style.opacity === "0"
      ) {
        return null;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return null;
      return {
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
      };
    };
    const some = (selectors: string[]): ScreenBox[] =>
      selectors.flatMap((sel) => {
        const box = read(sel);
        return box ? [box] : [];
      });
    const answer = read(".answer-card");
    const above = some([
      ".brand",
      ".search",
      ".actions",
      ".happening-now",
      ".explore",
    ]);
    if (answer && answer.top < window.innerHeight * 0.45) above.push(answer);
    const fit = fitCompareLine(
      window.innerWidth,
      window.innerHeight,
      this.split,
      above,
      some([".controls", ".time-hint"]),
      some([".tilt-dock"]),
      some([".toolbar"])
    );
    this.divider.style.setProperty("--compare-top", `${fit.top}px`);
    this.divider.style.setProperty("--compare-bottom", `${fit.bottom}px`);
    this.divider.style.setProperty("--compare-handle", `${fit.handle}px`);
    this.pinnedChip.style.maxWidth = `${fit.leftChip}px`;
    this.liveChip.style.maxWidth = `${fit.rightChip}px`;
  }
}

function typingInField(event: KeyboardEvent): boolean {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return Boolean(
    target.closest("input, textarea, select, [contenteditable='true']")
  );
}

/** True when Escape should close a panel that is sitting on top of Compare. */
function escapeTakenByPanel(event: KeyboardEvent): boolean {
  const visible = (selector: string): boolean => {
    const node = document.querySelector(selector);
    if (!(node instanceof HTMLElement) || node.hidden) return false;
    const style = window.getComputedStyle(node);
    if (style.display === "none" || style.visibility === "hidden") return false;
    const box = node.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };
  if (document.querySelector(".actions__menu:not([hidden])")) return true;
  if (document.querySelector(".search.is-open")) return true;
  if (document.querySelector(".search__results.is-open")) return true;
  if (visible("#discover-panel")) return true;
  if (document.body.classList.contains("search-open")) return true;
  if (visible(".measure-card")) return true;
  if (document.getElementById("app")?.classList.contains("is-draw-card")) {
    return true;
  }
  // The chart closes on Escape only while focus is inside it.
  const probe = document.querySelector("#probe-panel");
  if (
    probe instanceof HTMLElement &&
    probe.classList.contains("is-open") &&
    event.target instanceof Node &&
    probe.contains(event.target)
  ) {
    return true;
  }
  if (visible(".layer-selector__panel.is-open")) return true;
  const dialogs = document.querySelectorAll('[role="dialog"]');
  for (const node of dialogs) {
    if (!(node instanceof HTMLElement)) continue;
    if (node.classList.contains("draw-banner") || node.id === "probe-panel") {
      continue;
    }
    if (node.hidden || node.getAttribute("aria-hidden") === "true") continue;
    const style = window.getComputedStyle(node);
    if (style.display === "none" || style.visibility === "hidden") continue;
    if (node.getBoundingClientRect().width < 1) continue;
    return true;
  }
  return false;
}
