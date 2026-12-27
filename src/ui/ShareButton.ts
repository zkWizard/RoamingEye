/**
 * "Share view" button. A press opens the Share this view sheet, where a
 * visitor can copy the link, save a postcard, or share on X.
 *
 * The visible label is "Share view". WCAG 2.5.3 (label in name) requires
 * those words to be part of the accessible name, so the name is "Share view,
 * open share options".
 */

const LINK_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`;

export class ShareButton {
  private readonly button: HTMLButtonElement;

  constructor(
    container: HTMLElement,
    private readonly onOpen: () => void
  ) {
    this.button = document.createElement("button");
    this.button.type = "button";
    this.button.className = "share-button";
    this.button.title = "Share this view";
    this.button.setAttribute("aria-haspopup", "dialog");
    // The visible label ("Share view") has to sit inside the name (WCAG
    // 2.5.3). The tooltip stays the longer description a pointer user sees.
    this.button.setAttribute("aria-label", "Share view, open share options");
    this.button.innerHTML =
      `<span class="share-button__icon">${LINK_ICON}</span>` +
      `<span class="share-button__label">Share view</span>`;

    this.button.addEventListener("click", () => {
      this.onOpen();
    });

    container.appendChild(this.button);
  }
}
