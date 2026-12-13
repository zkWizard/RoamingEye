import { shareCopyNotice } from "./shareCopyNotice";

/**
 * "Share view" button. Asks the app for the current shareable URL (main.ts
 * owns the view state), writes it to the clipboard, and flashes a brief
 * confirmation. On a desktop that flash is the button's own label. On a
 * phone the button lives in More, which can close before the words can be
 * read, so the same words also appear in a toast on the page.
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
      this.onShare?.();
      void this.copy(getShareUrl());
    });

    container.appendChild(this.button);
  }

  private async copy(url: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(url);
      this.flash("Link copied!");
      this.announce?.("Link copied");
    } catch {
      // Clipboard can be blocked (permissions, non-secure context). Show the
      // URL in a prompt as a fallback so the user can still copy it.
      window.prompt("Copy this link:", url);
    }
  }

  private flash(text: string): void {
    const label = this.button.querySelector(".share-button__label");
    if (!label) return;
    const original = "Share view";
    label.textContent = text;
    this.button.classList.add("share-button--copied");
    const phoneMenu =
      document.querySelector("#app.mobile-compact-ui") !== null &&
      this.button.closest("#more-menu") !== null;
    const onScreen = this.button.getClientRects().length > 0;
    if (shareCopyNotice({ phoneMenu, onScreen }) === "toast") {
      showShareToast(text);
    }
    clearTimeout(this.resetTimer);
    this.resetTimer = setTimeout(() => {
      label.textContent = original;
      this.button.classList.remove("share-button--copied");
      hideShareToast();
    }, 1600);
  }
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
