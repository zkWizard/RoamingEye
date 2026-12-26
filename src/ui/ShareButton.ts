import { shareOrCopy } from "../lib/shareLink";
import { shareCopiedView } from "./shareCopyNotice";

/**
 * "Share view" button. Asks the app for the current shareable URL (main.ts
 * owns the view state). On a phone with a share sheet it opens that sheet.
 * Otherwise it writes the link to the clipboard and flashes a brief
 * confirmation. On a desktop that flash is the button's own label. On a
 * phone the button lives in the top bar. A successful copy keeps the
 * existing Link copied confirmation.
 *
 * The visible label is "Share view". WCAG 2.5.3 (label in name) requires
 * those words to be part of the accessible name, so the name is "Share view,
 * copy link to this view" rather than the tooltip alone. The name stays
 * pinned across the "Link copied!" flash: a copy flips no state, and swapping
 * only the visible label leaves the accessibility tree byte-identical. The
 * clipboard itself is silent. The flash and the phone toast are pixels only
 * (the toast is aria-hidden), so an optional `announce` gives the copy a
 * voice. The prompt fallback below stays silent on purpose: a modal prompt
 * takes focus and reads itself.
 */

const LINK_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`;

export class ShareButton {
  private readonly button: HTMLButtonElement;
  private resetTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    container: HTMLElement,
    getShareUrl: () => string,
    private readonly announce?: (message: string) => void,
    private readonly onShare?: () => void
  ) {
    this.button = document.createElement("button");
    this.button.type = "button";
    this.button.className = "share-button";
    this.button.title = "Copy link to this view";
    // The visible label ("Share view") has to sit inside the name (WCAG
    // 2.5.3). The tooltip stays the longer description a pointer user sees.
    this.button.setAttribute(
      "aria-label",
      "Share view, copy link to this view"
    );
    this.button.innerHTML =
      `<span class="share-button__icon">${LINK_ICON}</span>` +
      `<span class="share-button__label">Share view</span>`;

    this.button.addEventListener("click", () => {
      void this.share(getShareUrl());
    });

    container.appendChild(this.button);
  }

  private async share(url: string): Promise<void> {
    const result = await shareOrCopy(url, "Share view");
    if (result === "cancelled") return;
    this.onShare?.();
    // A blocked clipboard opens a prompt, which already speaks. Stay quiet.
    if (result === "prompted") return;
    if (result === "copied") {
      this.flash("Link copied!");
      this.announce?.("Link copied");
      return;
    }
    this.flash("Shared");
    this.announce?.("Shared");
  }

  private flash(text: string): void {
    const label = this.button.querySelector(".share-button__label");
    if (!label) return;
    const menu = this.button.closest("#more-menu");
    const inPhoneMenu =
      document.querySelector("#app.mobile-compact-ui") !== null &&
      menu !== null;
    const menuOpen = menu instanceof HTMLElement && !menu.hidden;
    const view = shareCopiedView(
      {
        inPhoneMenu,
        menuOpen,
        onScreen: this.button.getClientRects().length > 0,
      },
      text
    );
    if (menu instanceof HTMLElement && menuOpen && !view.menuOpen) {
      closePhoneMoreMenu(menu);
    }
    label.textContent = view.buttonLabel;
    this.button.classList.toggle("share-button--copied", view.buttonCopied);
    if (view.toastText) showShareToast(view.toastText);
    else hideShareToast();
    clearTimeout(this.resetTimer);
    this.resetTimer = setTimeout(() => {
      label.textContent = "Share view";
      this.button.classList.remove("share-button--copied");
      hideShareToast();
    }, 1600);
  }
}

/** Hide the phone More menu after a copy, and return focus to its button. */
function closePhoneMoreMenu(menu: HTMLElement): void {
  menu.hidden = true;
  const trigger = document.querySelector<HTMLElement>("#more-button");
  if (!trigger) return;
  trigger.setAttribute("aria-expanded", "false");
  const showRing = document.documentElement.dataset.input !== "pointer";
  trigger.focus({ preventScroll: true, focusVisible: showRing });
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

/** A confirmation that does not depend on the button being on screen. */
function showShareToast(text: string): void {
  let toast = document.querySelector<HTMLElement>(".share-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "share-toast";
    toast.setAttribute("aria-hidden", "true");
    document.body.append(toast);
  }
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideShareToast, 1600);
}

function hideShareToast(): void {
  const toast = document.querySelector<HTMLElement>(".share-toast");
  if (toast) toast.hidden = true;
}
