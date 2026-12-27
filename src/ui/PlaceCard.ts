import type { NearbyEvent, PlaceBrief } from "../place/placeBrief";
import { hideWelcomeIfOpen } from "./hideWelcome";
import { PanelFocus, visitorHasActed } from "./panelFocus";

export interface PlaceCardHost {
  showOnGlobe(kind: NearbyEvent["kind"], lat: number, lon: number): void;
  seeOverTime(): void;
  shareSpot(): void;
  savePostcard(): void;
}

export const PLACE_CARD_COPY = {
  seeOverTime: "See it over time",
  share: "Share this spot",
  postcard: "Save postcard",
  close: "Close",
} as const;

/**
 * The card for a place someone just searched. It paints the name at once
 * and fills the rest as each line arrives. It does not fetch.
 */
export class PlaceCard {
  readonly root: HTMLElement;
  private readonly nameEl: HTMLElement;
  private readonly descriptionEl: HTMLElement;
  private readonly photoEl: HTMLImageElement;
  private readonly timeEl: HTMLElement;
  private readonly weatherEl: HTMLElement;
  private readonly todayEl: HTMLElement;
  private readonly sunEl: HTMLElement;
  private readonly factsEl: HTMLElement;
  private readonly nearbyTitle: HTMLElement;
  private readonly nearbyList: HTMLUListElement;
  private readonly nearbyEmpty: HTMLElement;
  private readonly shareBtn: HTMLButtonElement;
  private readonly focus: PanelFocus;

  constructor(private readonly host: PlaceCardHost) {
    const root = document.createElement("aside");
    root.className = "searched-place";
    root.hidden = true;
    root.setAttribute("role", "region");
    root.setAttribute("aria-label", "About this place");

    const head = document.createElement("div");
    head.className = "searched-place__head";
    this.photoEl = document.createElement("img");
    this.photoEl.className = "searched-place__photo";
    this.photoEl.hidden = true;
    this.photoEl.alt = "";
    this.photoEl.addEventListener("error", () => {
      this.photoEl.hidden = true;
    });
    const titles = document.createElement("div");
    titles.className = "searched-place__titles";
    this.nameEl = document.createElement("h2");
    this.nameEl.className = "searched-place__name";
    this.descriptionEl = document.createElement("p");
    this.descriptionEl.className = "searched-place__description";
    this.descriptionEl.hidden = true;
    titles.append(this.nameEl, this.descriptionEl);
    const close = document.createElement("button");
    close.type = "button";
    close.className = "searched-place__close";
    close.textContent = PLACE_CARD_COPY.close;
    close.setAttribute("aria-label", "Close place card");
    close.addEventListener("click", () => this.close());
    head.append(this.photoEl, titles, close);

    this.timeEl = line("searched-place__time");
    this.weatherEl = line("searched-place__weather");
    this.todayEl = line("searched-place__today");
    this.sunEl = line("searched-place__sun");
    this.factsEl = line("searched-place__facts");

    const actions = document.createElement("div");
    actions.className = "searched-place__actions";
    const overTime = actionButton(PLACE_CARD_COPY.seeOverTime, () =>
      this.host.seeOverTime()
    );
    this.shareBtn = actionButton(PLACE_CARD_COPY.share, () =>
      this.host.shareSpot()
    );
    this.shareBtn.dataset.share = "1";
    const postcard = actionButton(PLACE_CARD_COPY.postcard, () =>
      this.host.savePostcard()
    );
    actions.append(overTime, this.shareBtn, postcard);

    this.nearbyTitle = document.createElement("h3");
    this.nearbyTitle.className = "searched-place__nearby-title";
    this.nearbyTitle.textContent = "Nearby right now";
    this.nearbyTitle.hidden = true;
    this.nearbyList = document.createElement("ul");
    this.nearbyList.className = "searched-place__nearby";
    this.nearbyEmpty = line("searched-place__quiet");

    root.append(
      head,
      this.timeEl,
      this.weatherEl,
      this.todayEl,
      this.sunEl,
      this.factsEl,
      actions,
      this.nearbyTitle,
      this.nearbyList,
      this.nearbyEmpty
    );
    document.body.append(root);
    window.dispatchEvent(new Event("roamingeye:left-rail"));
    this.root = root;
    this.focus = new PanelFocus(root, () => this.close());
  }

  open(name: string): void {
    hideWelcomeIfOpen();
    const opening = this.root.hidden;
    this.root.hidden = false;
    this.root.classList.toggle(
      "is-compare-folded",
      document.getElementById("app")?.classList.contains("is-comparing") ===
        true
    );
    document.body.classList.add("searched-place-open");
    this.nameEl.textContent = name;
    this.setLine(this.descriptionEl, null);
    this.photoEl.hidden = true;
    this.photoEl.removeAttribute("src");
    this.setLine(this.timeEl, null);
    this.setLine(this.weatherEl, null);
    this.setLine(this.todayEl, null);
    this.setLine(this.sunEl, null);
    this.setLine(this.factsEl, null);
    this.shareBtn.textContent = PLACE_CARD_COPY.share;
    this.nearbyTitle.hidden = true;
    this.nearbyList.replaceChildren();
    this.setLine(this.nearbyEmpty, null);
    // A search pick is a visitor action, so Close takes the keyboard.
    // A shared link opens before anyone has acted, and focus stays put.
    if (opening) {
      // A search that also opens the place numbers keeps the keyboard there.
      // A city search leaves that panel shut, so Close takes the keyboard.
      const insightsOpen =
        document
          .getElementById("place-insights")
          ?.classList.contains("is-open") === true;
      this.focus.enter(
        visitorHasActed() && !insightsOpen ? undefined : { takeFocus: false }
      );
    }
  }

  apply(brief: PlaceBrief): void {
    if (this.root.hidden) return;
    this.nameEl.textContent = brief.name;
    this.setLine(this.descriptionEl, brief.description);
    if (brief.photo) {
      this.photoEl.alt = brief.name;
      if (this.photoEl.getAttribute("src") !== brief.photo) {
        this.photoEl.src = brief.photo;
      }
      this.photoEl.hidden = false;
    }
    this.setLine(this.timeEl, brief.localTime);
    this.setLine(this.weatherEl, brief.weather);
    this.setLine(this.todayEl, brief.today);
    this.setLine(this.sunEl, brief.sun);
    this.setLine(this.factsEl, brief.facts);
    this.nearbyList.replaceChildren();
    for (const item of brief.nearby) {
      this.nearbyList.append(this.nearbyButton(item));
    }
    const showNearby = brief.nearbyReady || brief.nearby.length > 0;
    this.nearbyTitle.hidden = !showNearby;
    this.setLine(
      this.nearbyEmpty,
      brief.nearbyReady && brief.nearby.length === 0
        ? "Nothing major nearby right now."
        : null
    );
  }

  shareButton(): HTMLButtonElement {
    return this.shareBtn;
  }

  close(): void {
    this.focus.leave();
    this.root.hidden = true;
    document.body.classList.remove("searched-place-open");
  }

  private nearbyButton(item: NearbyEvent): HTMLLIElement {
    const row = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "searched-place__event";
    button.dataset.kind = item.kind;
    const kind = document.createElement("span");
    kind.className = "searched-place__kind";
    kind.textContent = kindLabel(item.kind);
    const text = document.createElement("span");
    text.className = "searched-place__event-text";
    const title = document.createElement("span");
    title.className = "searched-place__event-title";
    title.textContent = item.title;
    const detail = document.createElement("span");
    detail.className = "searched-place__event-detail";
    detail.textContent = item.detail;
    text.append(title, detail);
    button.append(kind, text);
    button.setAttribute(
      "aria-label",
      `${kindLabel(item.kind)}. ${item.title}. ${item.detail}. Show it on the globe.`
    );
    button.addEventListener("click", () => {
      this.host.showOnGlobe(item.kind, item.lat, item.lon);
    });
    row.append(button);
    return row;
  }

  private setLine(el: HTMLElement, text: string | null): void {
    el.hidden = !text;
    el.textContent = text ?? "";
  }
}

function line(className: string): HTMLParagraphElement {
  const el = document.createElement("p");
  el.className = className;
  el.hidden = true;
  return el;
}

function actionButton(label: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "searched-place__action";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function kindLabel(kind: NearbyEvent["kind"]): string {
  if (kind === "quake") return "Quake";
  if (kind === "fire") return "Fire";
  return "Storm";
}
