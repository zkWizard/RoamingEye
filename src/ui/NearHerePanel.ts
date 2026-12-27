import { fitNearHereRows, nearHereYieldsOnPhone } from "../lib/nearHere";
import { DataDelayNotice } from "./DataDelayNotice";
import { cuteIconBox, type CuteIconId } from "./cuteIcon";
import { PanelFocus, visitorHasActed } from "./panelFocus";

/** Pictures for the row kinds. The word stays, so the picture only helps scanning. */
const KIND_ICON: Record<string, CuteIconId> = {
  Quake: "heartbeat-monitor",
  Volcano: "volcano",
  Fire: "flame",
  Storm: "cloud-lightning",
  City: "office-building",
};

export interface NearHereRow {
  id: string;
  kindLabel: string;
  title: string;
  detail: string;
  distanceWords: string;
  lat: number;
  lon: number;
}

export interface NearHereModel {
  place: string;
  localTime: string;
  weather: string;
  items: NearHereRow[];
  empty: string | null;
  /** Phone city zoom starts as a chip until the reader opens the list. */
  chip?: boolean;
  /** A new place starts collapsed again. */
  focusKey?: string;
}

/**
 * Compact list of what is close to the place in view. On a phone it sits
 * above the dock, the same way a city card does, so the globe stays visible.
 */
export class NearHerePanel {
  readonly root: HTMLElement;
  onFly: ((row: NearHereRow) => void) | null = null;
  onClose: (() => void) | null = null;
  private readonly focus: PanelFocus;
  private readonly placeEl: HTMLElement;
  private readonly timeEl: HTMLElement;
  private readonly weatherEl: HTMLElement;
  private readonly weatherText: HTMLElement;
  private readonly emptyText: HTMLElement;
  private readonly delay = new DataDelayNotice({ variant: "inline" });
  private weatherUpdatedAt: number | null = null;
  private readonly listEl: HTMLElement;
  private readonly emptyEl: HTMLElement;
  private readonly chipButton: HTMLButtonElement;
  private readonly chipLabel: HTMLElement;
  private focusKey = "";
  private expanded = false;
  private chipAvailable = false;

  constructor(parent: HTMLElement = document.body) {
    const root = document.createElement("aside");
    root.className = "near-here";
    root.hidden = true;
    root.setAttribute("role", "region");
    root.setAttribute("aria-label", "Near here");

    const head = document.createElement("div");
    head.className = "near-here__head";
    const titles = document.createElement("div");
    const heading = document.createElement("h2");
    heading.className = "near-here__title";
    heading.textContent = "Near here";
    this.placeEl = document.createElement("p");
    this.placeEl.className = "near-here__place";
    titles.append(heading, this.placeEl);
    const close = document.createElement("button");
    close.type = "button";
    close.className = "near-here__close";
    close.textContent = "Close";
    close.setAttribute("aria-label", "Close Near here");
    close.addEventListener("click", () => this.collapseOrDismiss());
    head.append(titles, close);

    this.chipButton = document.createElement("button");
    this.chipButton.type = "button";
    this.chipButton.className = "near-here__chip";
    this.chipButton.setAttribute("aria-expanded", "false");
    this.chipLabel = document.createElement("span");
    this.chipLabel.textContent = "Near here";
    this.chipButton.append(this.chipLabel);
    this.chipButton.addEventListener("click", () => this.expand());

    this.timeEl = document.createElement("p");
    this.timeEl.className = "near-here__time";
    this.weatherEl = document.createElement("p");
    this.weatherEl.className = "near-here__weather";
    this.weatherText = document.createElement("span");
    this.weatherEl.append(cuteIconBox("cloud", 22), this.weatherText);
    this.delay.root.classList.add("near-here__delay");

    this.listEl = document.createElement("ul");
    this.listEl.className = "near-here__list";

    this.emptyEl = document.createElement("p");
    this.emptyEl.className = "near-here__empty";
    this.emptyText = document.createElement("span");
    this.emptyEl.append(cuteIconBox("map-pin", 18), this.emptyText);

    const credit = document.createElement("p");
    credit.className = "near-here__credit";
    credit.textContent = "Weather by Open-Meteo";

    root.append(
      this.chipButton,
      head,
      this.timeEl,
      this.weatherEl,
      this.delay.root,
      this.listEl,
      this.emptyEl,
      credit
    );
    parent.append(root);
    this.root = root;
    this.focus = new PanelFocus(root, () => this.dismiss());
    root.addEventListener("scroll", () => this.syncMore(), { passive: true });

    // place() writes classes on this card. The observer hears that write.
    // A second entry puts the page in a loop and the map never paints.
    // City names also flip hidden on every frame, so only cards that
    // change this list's place should ask for another measurement.
    let placing = false;
    let queued = false;
    const place = () => {
      if (placing || this.root.hidden) return;
      placing = true;
      try {
        this.place();
      } finally {
        placing = false;
      }
    };
    const schedulePlace = () => {
      if (queued) return;
      queued = true;
      queueMicrotask(() => {
        queued = false;
        place();
      });
    };
    new MutationObserver((records) => {
      if (records.some(nearHerePlaceMutation)) schedulePlace();
    }).observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["hidden", "class"],
    });
    window.addEventListener("resize", schedulePlace);
    window.addEventListener("roamingeye:left-rail", schedulePlace);
  }

  show(model: NearHereModel): void {
    const opening = this.root.hidden;
    if (model.focusKey && model.focusKey !== this.focusKey) {
      this.focusKey = model.focusKey;
      this.expanded = false;
    }
    this.chipAvailable = model.chip === true;
    this.root.hidden = false;
    this.placeEl.textContent = model.place;
    this.timeEl.textContent = model.localTime;
    this.weatherText.textContent = model.weather;
    this.listEl.replaceChildren();
    for (const row of model.items) {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "near-here__item";
      button.setAttribute(
        "aria-label",
        `${row.kindLabel}, ${row.title}, ${row.distanceWords}. Fly there.`
      );
      const kind = document.createElement("span");
      kind.className = "near-here__kind";
      const kindIcon = KIND_ICON[row.kindLabel];
      if (kindIcon) {
        const badge = document.createElement("span");
        badge.className = "near-here__badge";
        badge.dataset.kind = row.kindLabel.toLowerCase();
        badge.append(cuteIconBox(kindIcon, 22));
        kind.append(badge);
      }
      kind.append(document.createTextNode(row.kindLabel));
      const title = document.createElement("span");
      title.className = "near-here__item-title";
      title.textContent = row.title;
      const detail = document.createElement("span");
      detail.className = "near-here__detail";
      detail.textContent = row.detail;
      const distance = document.createElement("span");
      distance.className = "near-here__distance";
      distance.textContent = row.distanceWords;
      button.append(kind, title, detail, distance);
      button.addEventListener("click", () => this.onFly?.(row));
      item.append(button);
      this.listEl.append(item);
    }
    this.emptyEl.hidden = !model.empty;
    this.emptyText.textContent = model.empty ?? "";
    this.renderDelay(true);
    this.applyChip();
    this.place();
    if (opening && !this.root.classList.contains("is-chip")) {
      this.focus.enter({ takeFocus: visitorHasActed() });
    }
  }

  /** City zoom on a phone: a chip, until the reader asks for the list. */
  private applyChip(): void {
    const asChip = this.chipAvailable && !this.expanded;
    setNearHereClass(this.root, "is-chip", asChip);
    this.chipButton.setAttribute("aria-expanded", asChip ? "false" : "true");
    const place = this.placeEl.textContent?.trim() ?? "";
    this.chipLabel.textContent =
      place && place !== "This view" ? `Near here, ${place}` : "Near here";
  }

  private expand(): void {
    if (!this.chipAvailable) return;
    this.expanded = true;
    this.applyChip();
    this.focus.enter({ takeFocus: visitorHasActed() });
  }

  /** Close returns to the chip at city zoom, and hides the card otherwise. */
  private collapseOrDismiss(): void {
    if (this.chipAvailable) {
      this.expanded = false;
      this.applyChip();
      this.focus.leave();
      return;
    }
    this.dismiss();
  }

  setWeather(weather: string, localTime?: string): void {
    this.weatherText.textContent = weather;
    if (localTime) this.timeEl.textContent = localTime;
  }

  /** Timestamp of the Open-Meteo observation, or null when it did not name one. */
  setWeatherUpdatedAt(updatedAt: number | null): void {
    this.weatherUpdatedAt = updatedAt;
    this.renderDelay(!this.root.hidden);
  }

  /** Close button and Escape. The host decides what hiding means. */
  private dismiss(): void {
    this.onClose?.();
    if (!this.root.hidden) this.hide();
  }

  hide(): void {
    if (this.root.hidden) return;
    this.focus.leave();
    this.root.hidden = true;
    this.renderDelay(false);
    setNearHereStyle(this.root, "top", "");
    dropNearHereClass(this.root, "near-here--beside-card");
    dropNearHereClass(this.root, "near-here--with-insights");
    dropNearHereClass(this.root, "is-chip");
    dropNearHereClass(this.root, "is-more");
    this.expanded = false;
    this.chipAvailable = false;
  }

  private renderDelay(visible: boolean): void {
    this.delay.render(
      { feed: "weather", updatedAt: this.weatherUpdatedAt },
      visible
    );
  }

  /**
   * Keep the list off the middle of the globe. A city card owns the top left
   * on a desktop, and the place panel owns the left column, so this list
   * steps aside for whichever of those is open. The welcome card and a
   * story card sit in that same corner, so the list drops below them
   * instead of covering the words.
   */
  place(): void {
    if (this.root.hidden) return;
    const phone = window.matchMedia(
      "(max-width: 540px), (max-height: 460px)"
    ).matches;
    const card = document.querySelector<HTMLElement>(
      ".entity-card:not([hidden])"
    );
    const insights = document.querySelector(".place-insights.is-open");
    const beside = !phone && !!card && !insights;
    const withInsights = !phone && !!insights;
    const yielded = nearHereYieldsOnPhone({
      narrow: phone,
      featureOpen: card !== null,
      chip: this.root.classList.contains("is-chip"),
    });
    setNearHereClass(this.root, "near-here--beside-card", beside);
    setNearHereClass(this.root, "near-here--with-insights", withInsights);
    setNearHereStyle(this.root, "top", "");
    setNearHereStyle(this.root, "bottom", "");
    setNearHereStyle(this.root, "maxHeight", "");
    if (yielded) {
      dropNearHereClass(this.root, "is-more");
      return;
    }
    if (phone) {
      dropNearHereClass(this.root, "is-more");
      if (!this.root.classList.contains("is-chip")) {
        setNearHereStyle(this.root, "maxHeight", phoneListHeight(this.root));
        liftPhoneCardAboveStory(this.root);
      }
      return;
    }
    if (beside && card) {
      const top = Math.round(card.getBoundingClientRect().bottom + 10);
      setNearHereStyle(this.root, "top", `${top}px`);
    } else if (withInsights) {
      dropNearHereClass(this.root, "is-more");
      return;
    } else {
      const blocker = leftColumnBlocker();
      if (blocker) {
        const box = blocker.getBoundingClientRect();
        setNearHereStyle(this.root, "top", `${Math.round(box.bottom + 10)}px`);
      }
    }
    if (this.root.classList.contains("is-chip")) {
      dropNearHereClass(this.root, "is-more");
      return;
    }
    this.fitDesktopRows();
  }

  /**
   * Three whole rows, then a fade when another row is still below. The
   * phone keeps its own snap and does not use this.
   */
  private fitDesktopRows(): void {
    const style = getComputedStyle(this.root);
    const borderTop = parseFloat(style.borderTopWidth) || 0;
    const borderBottom = parseFloat(style.borderBottomWidth) || 0;
    const top = this.root.getBoundingClientRect().top;
    const scroll = this.root.scrollTop;
    const rows = [
      ...this.root.querySelectorAll<HTMLElement>(".near-here__item"),
    ];
    const rowBottoms = rows.map(
      (row) => row.getBoundingClientRect().bottom - top + scroll + borderBottom
    );
    const dock = document.querySelector<HTMLElement>(".tilt-dock");
    const overlay = document.querySelector<HTMLElement>(".overlay--bottom");
    const dockTop = Math.min(
      dock && getComputedStyle(dock).visibility !== "hidden"
        ? dock.getBoundingClientRect().top
        : window.innerHeight,
      overlay?.getBoundingClientRect().top ?? window.innerHeight
    );
    const cap = Math.max(120, Math.round(dockTop - top - 12));
    const fit = fitNearHereRows({
      rowBottoms,
      contentHeight: this.root.scrollHeight + borderTop + borderBottom,
      cap,
    });
    setNearHereStyle(this.root, "maxHeight", `${fit.height}px`);
    this.syncMore();
  }

  /** The fade is only while a row is still below the visible edge. */
  private syncMore(): void {
    const phone = window.matchMedia(
      "(max-width: 540px), (max-height: 460px)"
    ).matches;
    if (phone || this.root.classList.contains("is-chip") || this.root.hidden) {
      dropNearHereClass(this.root, "is-more");
      return;
    }
    const more =
      this.root.scrollHeight - this.root.scrollTop - this.root.clientHeight > 2;
    setNearHereClass(this.root, "is-more", more);
  }
}

/**
 * Tall enough for whole rows, short enough that the map stays on screen.
 * A cut through a row reads as a broken card, so the box stops after the
 * last row that still fits.
 */
function phoneListHeight(root: HTMLElement): string {
  const cap = Math.round(window.innerHeight * 0.42);
  const top = root.getBoundingClientRect().top;
  let fit = 168;
  for (const row of root.querySelectorAll<HTMLElement>(".near-here__item")) {
    const bottom = row.getBoundingClientRect().bottom - top + 2;
    if (bottom > cap) break;
    fit = bottom;
  }
  return `${Math.round(fit)}px`;
}

/**
 * Keep a phone This view card above the Then vs Now caption. Both sit on
 * the dock, so the list rises by the caption height while a story is open.
 */
function liftPhoneCardAboveStory(root: HTMLElement): void {
  const banner = document.querySelector<HTMLElement>(
    ".then-now-banner:not([hidden])"
  );
  if (!banner) return;
  const bannerBox = banner.getBoundingClientRect();
  if (bannerBox.height < 1) return;
  const bottom = Math.round(window.innerHeight - bannerBox.top + 10);
  setNearHereStyle(root, "bottom", `${bottom}px`);
  const explore = document.querySelector<HTMLElement>("#explore");
  const floor =
    explore && !explore.hidden
      ? explore.getBoundingClientRect().bottom + 10
      : 120;
  const room = Math.round(bannerBox.top - 10 - floor);
  if (room > 96) {
    const current = Number.parseFloat(root.style.maxHeight);
    const cap = Number.isFinite(current) ? Math.min(current, room) : room;
    setNearHereStyle(root, "maxHeight", `${Math.max(96, cap)}px`);
  }
}

const NEAR_HERE_PLACE_WATCH =
  ".entity-card, .place-insights, #intro, .stories__card, .then-now-banner, #explore, .near-here";

/** City names flip hidden every frame. Those writes must not remeasure this card. */
function nearHerePlaceMutation(record: MutationRecord): boolean {
  if (record.type === "attributes") {
    return (
      record.target instanceof Element &&
      record.target.matches(NEAR_HERE_PLACE_WATCH)
    );
  }
  for (const node of [...record.addedNodes, ...record.removedNodes]) {
    if (!(node instanceof Element)) continue;
    if (
      node.matches(NEAR_HERE_PLACE_WATCH) ||
      node.querySelector(NEAR_HERE_PLACE_WATCH)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Chromium reports a class write even when the name was already gone.
 * Near here watches class changes, so a bare remove puts the page in a loop.
 */
function setNearHereClass(el: HTMLElement, name: string, on: boolean): void {
  if (el.classList.contains(name) === on) return;
  el.classList.toggle(name, on);
}

function dropNearHereClass(el: HTMLElement, name: string): void {
  if (!el.classList.contains(name)) return;
  el.classList.remove(name);
}

function setNearHereStyle(
  el: HTMLElement,
  prop: "top" | "bottom" | "maxHeight",
  value: string
): void {
  if (el.style[prop] === value) return;
  el.style[prop] = value;
}

/** Welcome, tour, or Then vs Now card, whichever reaches lower. */
function leftColumnBlocker(): HTMLElement | null {
  const nodes = [
    document.querySelector<HTMLElement>("#intro:not([hidden])"),
    document.querySelector<HTMLElement>(".stories__card:not([hidden])"),
    document.querySelector<HTMLElement>(".then-now-banner:not([hidden])"),
  ].filter((node): node is HTMLElement => node !== null);
  if (nodes.length === 0) return null;
  return nodes.reduce((lowest, node) =>
    node.getBoundingClientRect().bottom > lowest.getBoundingClientRect().bottom
      ? node
      : lowest
  );
}

export const NEAR_KIND_LABEL = {
  quake: "Quake",
  volcano: "Volcano",
  fire: "Fire",
  cyclone: "Storm",
  city: "City",
} as const;
