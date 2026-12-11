const FOCUSABLE =
  "button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])";

/** The first control a visitor can actually see. A hidden chip is not it. */
function firstVisible(root: HTMLElement): HTMLElement | null {
  for (const el of root.querySelectorAll<HTMLElement>(FOCUSABLE)) {
    if (el.getClientRects().length === 0) continue;
    const style = getComputedStyle(el);
    if (style.visibility === "hidden") continue;
    return el;
  }
  return null;
}

/**
 * The last control that actually held focus. A click on a row that cannot
 * take focus (a search match) blurs the field onto the page body before the
 * panel opens, so the body is not a useful trigger to return to.
 */
let lastFocused: HTMLElement | null = null;
let acted = false;

/**
 * True after a real click, tap, or key in this visit.
 *
 * Near here uses this so a shared link does not focus Close. The browser
 * activation flag is not a safe stand-in: it can already be set on a page
 * the visitor has not touched.
 */
export function visitorHasActed(): boolean {
  return acted;
}

if (typeof document !== "undefined") {
  const note = (event: Event): void => {
    if (event.isTrusted) acted = true;
  };
  document.addEventListener("pointerdown", note, true);
  document.addEventListener("keydown", note, true);
  document.addEventListener("focusin", (event) => {
    const target = event.target;
    if (target instanceof HTMLElement && target !== document.body) {
      lastFocused = target;
    }
  });
}

/**
 * Keyboard ownership for a panel that is not a modal.
 *
 * The first time it opens, focus moves to its first control and the element
 * that had focus is remembered as the trigger. That move does not paint the
 * keyboard ring: a question or a click would otherwise box the Close button
 * in blue. Tab still draws the ring. Escape, and the panel's own close
 * control, hand focus back. A later refresh of an already open panel does
 * not grab the keyboard again. A close that happens while focus is already
 * somewhere else (a click on the globe) leaves that click alone.
 *
 * A panel that opened on its own (a shared link, before any click or key)
 * can pass `takeFocus: false`. Focus stays on the page. Escape still closes
 * the panel while focus is on the page or the globe.
 */
export class PanelFocus {
  private opener: HTMLElement | null = null;
  private held = false;
  private pageEscapeArmed = false;
  private readonly onPageEscape = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || !this.held || !this.pageEscapeArmed) return;
    if (!escapeFromThePage(event)) return;
    event.preventDefault();
    this.onEscape();
  };

  constructor(
    private readonly root: HTMLElement,
    private readonly onEscape: () => void
  ) {
    root.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !this.held) return;
      event.preventDefault();
      event.stopPropagation();
      this.onEscape();
    });
  }

  /**
   * Call after the panel is visible, and only on the closed-to-open edge.
   * `takeFocus` defaults to true. Pass false when nobody has acted yet, so
   * the browser does not draw a keyboard ring on the first control.
   */
  enter(options?: { takeFocus?: boolean }): void {
    if (this.held) return;
    this.held = true;
    this.opener = triggerFor(this.root);
    if (options?.takeFocus === false) {
      this.armPageEscape();
      return;
    }
    firstVisible(this.root)?.focus({
      preventScroll: true,
      focusVisible: false,
    });
  }

  /**
   * Call while the panel is still visible. Restores the trigger when focus
   * is still inside. A trigger that has since been removed (a search row)
   * falls back to the search field, then the globe, so focus never lands
   * on the page body.
   */
  leave(): void {
    if (!this.held) return;
    const inside = this.root.contains(document.activeElement);
    const opener = this.opener;
    this.held = false;
    this.opener = null;
    this.disarmPageEscape();
    if (!inside) return;
    const search = opener?.closest(".search")
      ? document.querySelector<HTMLElement>(".search__input")
      : null;
    if (visible(opener)) {
      opener.focus({ preventScroll: true });
      return;
    }
    if (visible(search)) {
      search.focus({ preventScroll: true });
      return;
    }
    document
      .querySelector<HTMLElement>("#globe")
      ?.focus({ preventScroll: true });
  }

  private armPageEscape(): void {
    if (this.pageEscapeArmed) return;
    this.pageEscapeArmed = true;
    document.addEventListener("keydown", this.onPageEscape);
  }

  private disarmPageEscape(): void {
    if (!this.pageEscapeArmed) return;
    this.pageEscapeArmed = false;
    document.removeEventListener("keydown", this.onPageEscape);
  }
}

/**
 * True when Escape was pressed with focus still on the page. A field, a
 * menu, or another panel keeps the key for itself.
 */
function escapeFromThePage(event: KeyboardEvent): boolean {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return true;
  if (target === document.body || target === document.documentElement) {
    return true;
  }
  return target.id === "globe";
}

function triggerFor(root: HTMLElement): HTMLElement | null {
  const active = document.activeElement;
  const candidate =
    active instanceof HTMLElement &&
    active !== document.body &&
    !root.contains(active)
      ? active
      : lastFocused;
  if (
    !(candidate instanceof HTMLElement) ||
    candidate === document.body ||
    root.contains(candidate) ||
    !candidate.isConnected
  ) {
    return document.querySelector<HTMLElement>("#globe");
  }
  return candidate;
}

function visible(el: HTMLElement | null): el is HTMLElement {
  return !!el && el.isConnected && el.getClientRects().length > 0;
}
