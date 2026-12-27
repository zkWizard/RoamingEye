import type { MapOverlay } from "../overlays/types";
import { revealSettingsFold } from "./settingsCopy";
import type { ViewCard } from "./viewCards";
import { afterResize } from "../lib/resizeFrame";
import type { LayerId } from "../lib/timeline";

/**
 * The picture card that should wear the blue border. Today's Earth and a
 * borrowed satellite photo cover the thematic colour, so the Satellite photo
 * card is the one that looks selected while that picture is on the globe.
 */
export function activeViewCardId(
  layer: LayerId | undefined,
  photoCovering: boolean
): string | null {
  if (photoCovering) return "photo";
  if (layer === undefined) return null;
  return layer;
}

/**
 * Kept for callers that still ask which colour layer is on. A photo covering
 * the colour returns null, because no colour card is the current view.
 */
export function activeViewCardLayer(
  layer: LayerId | undefined,
  photoCovering: boolean
): LayerId | null {
  if (photoCovering || layer === undefined) return null;
  return layer;
}

/**
 * True when the dock is showing a photo, so no colour card should look
 * selected. A city search does this by putting "Satellite photo" on the
 * pill. Today's Earth and a borrowed photo do it too.
 */
export function dockPhotoCoversLayer(input: {
  todayEarth: boolean;
  photoBase: boolean;
  satelliteLabel: boolean;
}): boolean {
  return input.todayEarth || input.photoBase || input.satelliteLabel;
}

/** The card that should wear the blue outline for this dock. */
export function activeCardForDock(
  layer: LayerId | undefined,
  dock: {
    todayEarth: boolean;
    photoBase: boolean;
    satelliteLabel: boolean;
  }
): string | null {
  return activeViewCardId(layer, dockPhotoCoversLayer(dock));
}

export interface ToolbarHandlers {
  /** Switch the globe to this card's layer and overlays. */
  onView?: (card: ViewCard) => void;
  /** Same view, with the then-and-now comparison turned on. */
  onThenNow?: (card: ViewCard) => void;
  onShare?: (card: ViewCard) => void;
  onClip?: (card: ViewCard) => void;
  /** Play a curated story by id. The list itself loads on first open. */
  onStory?: (id: string) => void;
}

const PHONE_QUERY = "(max-width: 540px), (max-height: 460px)";

type OverlayToggle = (
  overlay: MapOverlay,
  on: boolean,
  /** False when code pressed the button. A real press is true. */
  trusted?: boolean
) => void;

/**
 * The right-hand panel: picture cards for a first visit, a labeled list of
 * map details, and a settings fold for the two switches that don't change
 * what you're looking at. On a phone it is a bottom sheet, collapsed until
 * the visitor pulls it up.
 */
export class Toolbar {
  private readonly buttons = new Map<string, HTMLButtonElement>();
  private readonly cards = new Map<string, HTMLElement>();
  private readonly container: HTMLElement;
  private readonly body: HTMLElement;
  private readonly handle: HTMLButtonElement;
  private readonly phone = window.matchMedia(PHONE_QUERY);
  private sheetOpen = false;
  private storiesLoaded = false;
  private activeLayer: LayerId | undefined;
  /** Today's Earth or a satellite photo is covering the thematic colour. */
  private layerCovered = false;

  constructor(
    container: HTMLElement,
    overlays: MapOverlay[],
    onToggle: OverlayToggle,
    isOn: (overlay: MapOverlay) => boolean = (o) => Boolean(o.defaultOn),
    private readonly handlers: ToolbarHandlers = {}
  ) {
    this.container = container;
    container.classList.add("toolbar");
    container.setAttribute("role", "region");
    container.setAttribute("aria-label", "Earth views");
    container.replaceChildren();

    this.handle = document.createElement("button");
    this.handle.type = "button";
    this.handle.className = "toolbar__handle";
    this.handle.setAttribute("aria-controls", "toolbar-body");
    this.handle.innerHTML =
      `<span class="toolbar__grab" aria-hidden="true"></span>` +
      `<span class="toolbar__handle-label">Map</span>`;
    this.wireSheet();

    this.body = document.createElement("div");
    this.body.className = "toolbar__body";
    this.body.id = "toolbar-body";

    this.body.appendChild(this.buildViews());
    this.body.appendChild(
      this.buildFold("Map details", overlays, onToggle, isOn, "details", true)
    );
    if (overlays.some((overlay) => overlay.group === "live")) {
      this.body.appendChild(
        this.buildFold("Live", overlays, onToggle, isOn, "live", false)
      );
    }
    this.body.appendChild(
      this.buildFold("Settings", overlays, onToggle, isOn, "settings", false)
    );
    if (handlers.onStory) this.body.appendChild(this.buildStories());

    container.append(this.handle, this.body);

    this.body.addEventListener(
      "scroll",
      () => {
        this.updateOverflow();
        // The last scroll step can land after this event. Read the fade again
        // on the next frame so the end of the sheet is marked correctly.
        requestAnimationFrame(() => this.updateOverflow());
      },
      { passive: true }
    );
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(
        afterResize(() => {
          this.updateOverflow();
          this.publishHeight();
        })
      ).observe(container, { box: "border-box" });
      // The sheet keeps a fixed height. Opening a fold grows the content
      // inside it, which does not resize the sheet, so the fade has to
      // follow each section.
      const contentResize = new ResizeObserver(
        afterResize(() => this.updateOverflow())
      );
      for (const child of this.body.children) contentResize.observe(child);
    }
    this.phone.addEventListener("change", () => this.applySheetMode());
    this.applySheetMode();
  }

  /**
   * Highlight the card for the view the globe is showing.
   * Pass covered when a photo (Today's Earth, a satellite picture) is
   * what the visitor actually sees, so the Satellite photo card looks
   * selected.
   */
  setActiveLayer(id: LayerId, covered = false): void {
    this.activeLayer = id;
    this.layerCovered = covered;
    this.paintActiveCard();
  }

  private paintActiveCard(): void {
    const current = activeViewCardId(this.activeLayer, this.layerCovered);
    let currentTitle = "";
    for (const [id, el] of this.cards) {
      const on =
        current === "photo" ? id === "photo" : el.dataset.layer === current;
      el.classList.toggle("is-current", on);
      const open = el.querySelector(".view-card__open");
      const badge = el.querySelector<HTMLElement>(".view-card__on");
      if (badge) {
        badge.hidden = !on;
        badge.textContent = on ? "On" : "";
      }
      const title =
        el.querySelector(".view-card__title")?.textContent?.trim() ?? "";
      const blurb =
        el.querySelector(".view-card__blurb")?.textContent?.trim() ?? "";
      open?.setAttribute(
        "aria-label",
        on ? `${title} On ${blurb}` : `${title} ${blurb}`
      );
      if (on) {
        el.setAttribute("aria-current", "true");
        open?.setAttribute("aria-current", "true");
        currentTitle = title;
      } else {
        el.removeAttribute("aria-current");
        open?.removeAttribute("aria-current");
      }
    }
    this.container.dataset.currentView = currentTitle;
    for (const button of this.container.querySelectorAll<HTMLButtonElement>(
      ".view-cards__action"
    )) {
      const action = button.dataset.action ?? button.textContent ?? "";
      button.setAttribute(
        "aria-label",
        currentTitle ? `${action}, ${currentTitle}` : action
      );
    }
    this.revealCurrentView();
  }

  /** A view behind More views has to open that fold, or the On badge is hidden. */
  private revealCurrentView(): void {
    const current = [...this.cards.values()].find((card) =>
      card.classList.contains("is-current")
    );
    if (!current?.classList.contains("view-card--extra")) return;
    this.container.querySelector(".view-cards")?.classList.add("is-expanded");
    const more =
      this.container.querySelector<HTMLButtonElement>(".view-cards__more");
    if (!more) return;
    more.setAttribute("aria-expanded", "true");
    more.textContent = "Fewer views";
  }

  press(overlayId: string, on: boolean): boolean {
    const button = this.buttons.get(overlayId);
    if (!button || (button.getAttribute("aria-pressed") === "true") === on) {
      return false;
    }
    button.click();
    return true;
  }

  setPressed(overlayId: string, on: boolean): void {
    this.buttons.get(overlayId)?.setAttribute("aria-pressed", String(on));
  }

  setPending(overlayId: string, pending: boolean): void {
    const button = this.buttons.get(overlayId);
    if (!button) return;
    if (pending) {
      button.dataset.state = "pending";
      button.setAttribute("aria-busy", "true");
    } else {
      delete button.dataset.state;
      button.removeAttribute("aria-busy");
    }
  }

  private buildViews(): HTMLElement {
    const section = document.createElement("section");
    section.className = "toolbar__views";
    const head = document.createElement("div");
    head.className = "toolbar__views-head";
    const heading = document.createElement("h2");
    heading.className = "toolbar__heading";
    heading.textContent = "What do you want to see?";
    head.appendChild(heading);
    section.appendChild(head);

    const scroller = document.createElement("div");
    scroller.className = "view-cards-scroller";
    const grid = document.createElement("div");
    grid.className = "view-cards";
    scroller.append(grid);
    section.appendChild(scroller);
    // The card list, its pictures, and the shared actions stay out of the
    // entry chunk.
    void import("./cardRail").then(async ({ mountPictureCards }) => {
      const cards = await mountPictureCards(grid, this.handlers, section);
      for (const [id, article] of cards) this.cards.set(id, article);
      this.paintActiveCard();
      this.updateOverflow();
    });
    return section;
  }

  private buildFold(
    title: string,
    overlays: MapOverlay[],
    onToggle: OverlayToggle,
    isOn: (overlay: MapOverlay) => boolean,
    group: "details" | "settings" | "live",
    open: boolean
  ): HTMLElement {
    const fold = document.createElement("details");
    fold.className = "toolbar__fold";
    if (group === "details") fold.classList.add("toolbar__fold--details");
    if (group === "settings") fold.classList.add("toolbar__fold--settings");
    if (group === "live") fold.classList.add("toolbar__fold--live");
    fold.open = open;
    const summary = document.createElement("summary");
    summary.textContent = title;
    fold.appendChild(summary);
    const list = document.createElement("div");
    list.className = "toolbar__list";
    list.setAttribute("role", "group");
    list.setAttribute("aria-label", title);
    for (const overlay of overlays) {
      if ((overlay.group ?? "details") !== group) continue;
      list.appendChild(this.buildToggle(overlay, onToggle, isOn));
    }
    fold.appendChild(list);
    fold.addEventListener("toggle", () => {
      this.updateOverflow();
      if (group === "settings" && fold.open) revealSettingsFold(fold);
    });
    return fold;
  }

  private buildToggle(
    overlay: MapOverlay,
    onToggle: OverlayToggle,
    isOn: (overlay: MapOverlay) => boolean
  ): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "toolbar__item";
    button.dataset.overlay = overlay.id;
    button.title = overlay.detail
      ? `${overlay.label}: ${overlay.detail}`
      : overlay.label;
    button.setAttribute("aria-pressed", String(isOn(overlay)));
    const text = overlay.detail
      ? `<span class="toolbar__text"><span class="toolbar__label">${overlay.label}</span><span class="toolbar__detail">${overlay.detail}</span></span>`
      : `<span class="toolbar__text"><span class="toolbar__label">${overlay.label}</span></span>`;
    button.innerHTML = `<span class="toolbar__icon">${overlay.icon}</span>${text}`;
    button.addEventListener("click", (event) => {
      if (button.dataset.state === "pending") return;
      const on = button.getAttribute("aria-pressed") !== "true";
      button.setAttribute("aria-pressed", String(on));
      onToggle(overlay, on, event.isTrusted);
    });
    this.buttons.set(overlay.id, button);
    return button;
  }

  private buildStories(): HTMLElement {
    const fold = document.createElement("details");
    fold.className = "toolbar__fold toolbar__stories";
    const summary = document.createElement("summary");
    summary.textContent = "Stories";
    fold.appendChild(summary);
    const note = document.createElement("p");
    note.className = "toolbar__note";
    note.textContent = "A few months in one place, told as a short tour.";
    const list = document.createElement("div");
    list.className = "toolbar__story-list";
    fold.append(note, list);
    fold.addEventListener("toggle", () => {
      this.updateOverflow();
      if (!fold.open || this.storiesLoaded) return;
      this.storiesLoaded = true;
      void import("../lib/stories").then(
        ({ STORIES }) => {
          for (const story of STORIES) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "toolbar__story";
            const title = document.createElement("span");
            title.className = "toolbar__story-title";
            title.textContent = story.title;
            const blurb = document.createElement("span");
            blurb.className = "toolbar__story-blurb";
            blurb.textContent = story.blurb;
            button.append(title, blurb);
            button.addEventListener("click", (event) => {
              if (event.detail > 0) button.blur();
              this.handlers.onStory?.(story.id);
            });
            list.appendChild(button);
          }
          this.updateOverflow();
        },
        () => {
          this.storiesLoaded = false;
          note.textContent = "Stories didn't load. Open this again to retry.";
        }
      );
    });
    return fold;
  }

  private wireSheet(): void {
    let startY = 0;
    let dy = 0;
    this.handle.addEventListener("pointerdown", (event) => {
      startY = event.clientY;
      dy = 0;
    });
    this.handle.addEventListener("pointermove", (event) => {
      if (event.buttons === 0 && event.pointerType === "mouse") return;
      dy = event.clientY - startY;
    });
    this.handle.addEventListener("click", () => {
      if (dy < -28) this.setSheetOpen(true);
      else if (dy > 28) this.setSheetOpen(false);
      else this.setSheetOpen(!this.sheetOpen);
      dy = 0;
    });
  }

  private usesCompactChrome(): boolean {
    return (
      document.getElementById("app")?.classList.contains("mobile-compact-ui") ??
      false
    );
  }

  /** Open the map sheet (phones; compact chrome uses the More menu instead). */
  openSheet(): void {
    if (!this.phone.matches) return;
    this.setSheetOpen(true);
  }

  /** Drop the map sheet so a readout can use the globe. */
  closeSheet(): void {
    if (!this.sheetOpen) return;
    this.setSheetOpen(false);
  }

  /** Re-measure chrome when `mobile-compact-ui` or viewport changes. */
  syncChrome(): void {
    this.applySheetMode();
  }

  private applySheetMode(): void {
    const phone = this.phone.matches;
    const compact = this.usesCompactChrome();
    // Compact chrome opens the sheet from More, so the grabber stays hidden
    // until the sheet is up. It is then the way back: without it the sheet
    // covers the timeline and nothing on screen closes it.
    const showHandle = phone && (!compact || this.sheetOpen);
    this.handle.hidden = !showHandle;
    this.container.classList.toggle("is-collapsed", phone && !this.sheetOpen);
    this.handle.setAttribute("aria-expanded", String(!phone || this.sheetOpen));
    const label = this.handle.querySelector(".toolbar__handle-label");
    if (label) label.textContent = compact && this.sheetOpen ? "Close" : "Map";
    this.handle.classList.toggle(
      "toolbar__handle--close",
      compact && this.sheetOpen
    );
    this.placeSheetClose(compact && this.sheetOpen);
    if (compact && this.sheetOpen) {
      this.handle.setAttribute("aria-label", "Close map");
    } else {
      this.handle.removeAttribute("aria-label");
    }
    this.updateOverflow();
    this.publishHeight();
  }

  private setSheetOpen(open: boolean): void {
    this.sheetOpen = open;
    this.applySheetMode();
  }

  /** Keep Close on the heading row of the open phone sheet. */
  private placeSheetClose(onRow: boolean): void {
    const head = this.container.querySelector(".toolbar__views-head");
    if (onRow && head) {
      head.appendChild(this.handle);
      return;
    }
    if (this.handle.parentElement !== this.container) {
      this.container.insertBefore(this.handle, this.body);
    }
  }

  /**
   * Phone layout reserves this against the bottom dock. An open sheet covers
   * the dock on purpose, so the reserve stays the handle height and the dock
   * does not jump.
   */
  private publishHeight(): void {
    const phone = this.phone.matches;
    const compact = this.usesCompactChrome();
    if (phone && compact && !this.sheetOpen) {
      document.documentElement.style.setProperty("--toolbar-height", "0px");
      return;
    }
    const source =
      phone && this.sheetOpen && !compact ? this.handle : this.container;
    const height = source.getBoundingClientRect().height;
    document.documentElement.style.setProperty(
      "--toolbar-height",
      `${Math.round(height * 100) / 100}px`
    );
  }

  private updateOverflow(): void {
    const el = this.body;
    if (this.container.classList.contains("is-collapsed")) {
      this.container.dataset.overflow = "none";
      return;
    }
    const down = el.scrollHeight - el.clientHeight;
    if (down <= 2) {
      this.container.dataset.overflow = "none";
      return;
    }
    const pos = el.scrollTop;
    const atStart = pos <= 2;
    const atEnd = pos >= down - 2;
    this.container.dataset.overflow = atStart
      ? "end"
      : atEnd
        ? "start"
        : "both";
  }
}
