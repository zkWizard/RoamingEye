/**
 * The actions pill's More menu: a disclosure, not an ARIA menu. The trigger
 * carries `aria-expanded`, and the items are ordinary buttons in tab order, so
 * Tab walks into them straight from the trigger and a screen reader reads them
 * as the buttons they are.
 *
 * It closes on Escape (with focus back on the trigger), on a press outside it,
 * when focus leaves it, and when an item is chosen. Choosing runs in the
 * capture phase, before the item's own handler: an item that opens a panel
 * (Find software, the shortcuts sheet) hands focus into that panel, and the
 * panel's FocusTrap records where focus came from so it can return it on
 * close. Moving focus to the trigger first means the trap records the
 * trigger, which stays on screen, not an item the menu is about to hide.
 *
 * The exports are the exception: they report in place ("Copied!", a download
 * starting), so choosing one leaves the menu open to show it. Share view
 * closes itself after a successful copy. On a phone the confirmation is one
 * toast, and leaving the menu open painted that line a second time.
 */

/**
 * Pointer versus keyboard, for this menu and the full-page panels.
 *
 * A click moves focus onto Close. Treating that move as a key press leaves
 * the blue ring on a control the visitor clicked. Panels read `data-input`
 * when they move focus. A later Tab, Enter, Space, or Escape sets it back
 * to the keyboard, so the ring returns for keys.
 */
if (typeof document !== "undefined") {
  const root = document.documentElement;
  document.addEventListener(
    "pointerdown",
    () => {
      root.dataset.input = "pointer";
    },
    true
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (
        event.key === "Tab" ||
        event.key === "Enter" ||
        event.key === " " ||
        event.key === "Escape"
      ) {
        root.dataset.input = "key";
      }
    },
    true
  );
}

/** True when the last input was a key, so a moved focus should show its ring. */
export function focusRingForLastInput(): boolean {
  return document.documentElement.dataset.input !== "pointer";
}

export class ActionMenu {
  constructor(
    private readonly trigger: HTMLElement,
    private readonly menu: HTMLElement
  ) {
    trigger.addEventListener("click", () => {
      if (this.isOpen) this.close(false);
      else this.open();
    });

    menu.addEventListener(
      "click",
      (e) => {
        const item = (e.target as Element).closest("button");
        // Share view closes itself once the copy lands, so a blocked
        // clipboard can still show its prompt with the menu open. Exports
        // report in place ("Copied!", a download starting).
        if (
          item &&
          !item.closest("#export") &&
          !item.classList.contains("share-button")
        ) {
          this.close(true);
        }
      },
      { capture: true }
    );

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !this.isOpen) return;
      e.preventDefault();
      this.close(true);
    });

    document.addEventListener(
      "pointerdown",
      (e) => {
        if (this.isOpen && !this.owns(e.target)) this.close(false);
      },
      { capture: true }
    );

    // Tabbing past the last item, or `?` raising the shortcuts sheet over it.
    menu.addEventListener("focusout", (e) => {
      if (this.isOpen && !this.owns(e.relatedTarget)) this.close(false);
    });
  }

  get isOpen(): boolean {
    return !this.menu.hidden;
  }

  open(): void {
    this.menu.hidden = false;
    this.trigger.setAttribute("aria-expanded", "true");
  }

  close(focusTrigger: boolean): void {
    this.menu.hidden = true;
    this.trigger.setAttribute("aria-expanded", "false");
    if (focusTrigger) {
      this.trigger.focus({
        preventScroll: true,
        focusVisible: focusRingForLastInput(),
      });
    }
  }

  private owns(target: EventTarget | null): boolean {
    return (
      target instanceof Node &&
      (this.menu.contains(target) || this.trigger.contains(target))
    );
  }
}
