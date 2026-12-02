const FOCUSABLE =
  "button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])";

/**
 * The last control that actually held focus. A click on a row that cannot
 * take focus (a search match) blurs the field onto the page body before the
 * panel opens, so the body is not a useful trigger to return to.
 */
let lastFocused: HTMLElement | null = null;

if (typeof document !== "undefined") {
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
 * that had focus is remembered as the trigger. Escape, and the panel's own
 * close control, hand focus back. A later refresh of an already open panel
 * does not grab the keyboard again. A close that happens while focus is
 * already somewhere else (a click on the globe) leaves that click alone.
 */
export class PanelFocus {
  private opener: HTMLElement | null = null;
  private held = false;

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

  /** Call after the panel is visible, and only on the closed-to-open edge. */
  enter(): void {
    if (this.held) return;
    this.held = true;
    this.opener = triggerFor(this.root);
    this.root
      .querySelector<HTMLElement>(FOCUSABLE)
      ?.focus({ preventScroll: true });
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
