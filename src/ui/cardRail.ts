/**
 * Picture cards and the laptop row arrows. Loaded apart from the first
 * script so the app chunk stays under its size cap. A phone grid does not
 * overflow sideways, so the arrows stay hidden there.
 */
import { afterResize } from "../lib/resizeFrame";
import type { ViewCard } from "./viewCards";
import {
  initialThumb,
  thumbOnError,
  thumbOnLoad,
  type ThumbDecision,
} from "./thumbnailFallback";

const SHARP_WAIT_MS = 8000;
const PHONE_QUERY = "(max-width: 540px), (max-height: 460px)";

function globeQuality(): string | undefined {
  return (globalThis as { __Q__?: string }).__Q__;
}

/** Same wait as the freshness probe: the card pictures stay off that download. */
function afterSharpPicture(limitMs = SHARP_WAIT_MS): Promise<void> {
  // Quality is still unset when this chunk arrives, which is before the
  // small photo. Waiting only for "prime" let the eight pictures start early.
  if (globeQuality() === "sharp") return Promise.resolve();
  return new Promise((resolve) => {
    const started = Date.now();
    const tick = (): void => {
      const quality = globeQuality();
      if (quality === "sharp" || Date.now() - started >= limitMs) {
        resolve();
        return;
      }
      setTimeout(tick, 200);
    };
    tick();
  });
}

export interface PictureCardHandlers {
  onView?: (card: ViewCard) => void;
  onThenNow?: (card: ViewCard) => void;
  onShare?: (card: ViewCard) => void;
  onClip?: (card: ViewCard) => void;
}

export async function mountPictureCards(
  grid: HTMLElement,
  handlers: PictureCardHandlers,
  section?: HTMLElement
): Promise<Map<string, HTMLElement>> {
  attachCardRail(grid);
  const { FRONT_VIEW_COUNT, VIEW_CARDS, viewCardById, viewCardPreview } =
    await import("./viewCards");
  const cards = new Map<string, HTMLElement>();
  for (const [index, card] of VIEW_CARDS.entries()) {
    const article = mountCard(grid, card, viewCardPreview, handlers);
    if (index >= FRONT_VIEW_COUNT) article.classList.add("view-card--extra");
    cards.set(card.id, article);
  }
  if (section) {
    mountViewActions(section, handlers, viewCardById);
    mountMoreViews(grid, section);
  }
  return cards;
}

function attachCardRail(rail: HTMLElement): void {
  const scroller = rail.parentElement;
  if (!scroller) return;
  scroller.append(cardStep(rail, "prev"), cardStep(rail, "next"));
  const update = (): void => syncCardRail(rail, scroller);
  rail.addEventListener("scroll", update, { passive: true });
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(afterResize(update)).observe(rail);
  }
  if (typeof MutationObserver !== "undefined") {
    new MutationObserver(update).observe(rail, { childList: true });
  }
  update();
}

function cardStep(
  rail: HTMLElement,
  direction: "prev" | "next"
): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `view-cards__step view-cards__step--${direction}`;
  button.setAttribute(
    "aria-label",
    direction === "next" ? "More pictures" : "Earlier pictures"
  );
  button.innerHTML =
    direction === "next"
      ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      : `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  button.addEventListener("click", () =>
    scrollCards(rail, direction === "next" ? 1 : -1)
  );
  return button;
}

function scrollCards(rail: HTMLElement, direction: 1 | -1): void {
  const card = rail.querySelector<HTMLElement>(".view-card");
  const gap = parseFloat(getComputedStyle(rail).columnGap) || 0;
  const step =
    (card?.getBoundingClientRect().width ?? rail.clientWidth * 0.8) + gap;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  rail.scrollBy({
    left: direction * step,
    behavior: reduce ? "auto" : "smooth",
  });
}

function syncCardRail(rail: HTMLElement, scroller: HTMLElement): void {
  const hidden = rail.scrollWidth - rail.clientWidth;
  if (hidden <= 2) {
    delete scroller.dataset.overflow;
    return;
  }
  const pos = rail.scrollLeft;
  const atStart = pos <= 2;
  const atEnd = pos >= hidden - 2;
  scroller.dataset.overflow = atStart ? "end" : atEnd ? "start" : "both";
}

function mountCard(
  grid: HTMLElement,
  card: ViewCard,
  preview: (card: ViewCard) => string,
  handlers: PictureCardHandlers
): HTMLElement {
  const article = document.createElement("article");
  article.className = "view-card";
  article.dataset.card = card.id;
  if (card.layer) article.dataset.layer = card.layer;
  if (card.photo) article.dataset.photo = "true";

  const open = document.createElement("button");
  open.type = "button";
  open.className = "view-card__open";
  open.setAttribute("aria-label", `${card.title} ${card.blurb}`);
  const box = document.createElement("span");
  box.className = "view-card__thumbbox";
  box.dataset.layer = card.photo ? "photo" : card.thumbnailLayer;
  const img = document.createElement("img");
  img.className = "view-card__thumb";
  img.alt = "";
  img.width = 280;
  img.height = 150;
  img.decoding = "async";
  box.appendChild(img);
  const copy = document.createElement("span");
  copy.className = "view-card__copy";
  const titleRow = document.createElement("span");
  titleRow.className = "view-card__title-row";
  const title = document.createElement("span");
  title.className = "view-card__title";
  title.textContent = card.title;
  const on = document.createElement("span");
  on.className = "view-card__on";
  on.setAttribute("aria-hidden", "true");
  on.hidden = true;
  titleRow.append(title, document.createTextNode(" "), on);
  const blurb = document.createElement("span");
  blurb.className = "view-card__blurb";
  blurb.textContent = card.blurb;
  copy.append(titleRow, document.createTextNode(" "), blurb);
  open.append(box, copy);
  open.addEventListener("click", () => handlers.onView?.(card));

  article.append(open);
  grid.appendChild(article);
  // Src goes on only after the card is in the document, and without
  // loading=lazy. A lazy image created detached (or clipped by this
  // scrollport, or by the phone sheet's display:none) has its GetMap
  // aborted, and the abort is a permanent error: a different card each
  // time, depending on which request was still in flight. The pictures
  // also wait until the first sharp globe photo is up, so eight previews
  // do not share that download.
  void afterSharpPicture().then(() => {
    if (!box.isConnected) return;
    paintThumbnail(box, img, preview(card));
  });
  return article;
}

/**
 * Keep the bitmap invisible until it decodes. The gradient on the box is
 * the same size either way, so a failure cannot show the broken-image icon
 * or move the card.
 */
function paintThumbnail(
  box: HTMLElement,
  img: HTMLImageElement,
  url: string
): void {
  let failures = 0;
  const apply = (decision: ThumbDecision): void => {
    img.classList.toggle("is-ready", decision.showImage);
    box.classList.toggle("is-fallback", decision.fallback);
    if (decision.src === null) img.removeAttribute("src");
    else if (decision.src && img.getAttribute("src") !== decision.src) {
      const next = decision.src;
      if (decision.delayMs) {
        window.setTimeout(() => {
          if (!box.classList.contains("is-fallback")) img.src = next;
        }, decision.delayMs);
      } else img.src = next;
    }
  };
  img.addEventListener("load", () => {
    if (box.classList.contains("is-fallback")) return;
    if (box.dataset.layer === "precip" && img.dataset.rain !== "1") {
      img.dataset.rain = "1";
      const src = img.currentSrc || img.src;
      void fetch(src)
        .then((response) => (response.ok ? response.blob() : null))
        .then(async (blob) => {
          if (!blob) return null;
          const { recolorRainBlob } = await import("../lib/rainRecolor");
          return URL.createObjectURL(await recolorRainBlob(blob, true));
        })
        .then((next) => {
          if (next) img.src = next;
          else apply(thumbOnLoad(img.naturalWidth));
        })
        .catch(() => apply(thumbOnLoad(img.naturalWidth)));
      return;
    }
    if (box.dataset.layer === "water" && img.dataset.water !== "1") {
      img.dataset.water = "1";
      const src = img.currentSrc || img.src;
      void fetch(src)
        .then((response) => (response.ok ? response.blob() : null))
        .then(async (blob) => {
          if (!blob) return null;
          const { paintWaterBlob } = await import("../lib/waterPaint");
          const { WATER_CARD_BBOX } = await import("../lib/waterTimeline");
          const parts = WATER_CARD_BBOX.split(",").map(Number);
          const south = parts[0] ?? 0;
          const west = parts[1] ?? 0;
          const north = parts[2] ?? 0;
          const east = parts[3] ?? 0;
          return URL.createObjectURL(
            await paintWaterBlob(blob, { south, west, north, east })
          );
        })
        .then((next) => {
          if (next) img.src = next;
          else apply(thumbOnLoad(img.naturalWidth));
        })
        .catch(() => apply(thumbOnLoad(img.naturalWidth)));
      return;
    }
    if (box.dataset.layer === "aerosol" && img.dataset.haze !== "1") {
      img.dataset.haze = "1";
      const src = img.currentSrc || img.src;
      void fetch(src)
        .then((response) => (response.ok ? response.blob() : null))
        .then(async (blob) => {
          if (!blob) return null;
          const { paintAerosolBlob } = await import("../lib/aerosolPaint");
          return URL.createObjectURL(
            await paintAerosolBlob(blob, undefined, true)
          );
        })
        .then((next) => {
          if (next) img.src = next;
          else apply(thumbOnLoad(img.naturalWidth));
        })
        .catch(() => apply(thumbOnLoad(img.naturalWidth)));
      return;
    }
    apply(thumbOnLoad(img.naturalWidth));
  });
  img.addEventListener("error", () => {
    if (box.classList.contains("is-fallback")) return;
    const decision = thumbOnError(url, failures);
    failures += 1;
    apply(decision);
  });
  apply(initialThumb(url));
}

function currentCard(
  section: HTMLElement,
  byId: (id: string) => ViewCard | undefined
): ViewCard | undefined {
  const current = section.querySelector<HTMLElement>(".view-card.is-current");
  const id = current?.dataset.card;
  return id ? byId(id) : byId("green");
}

function mountViewActions(
  section: HTMLElement,
  handlers: PictureCardHandlers,
  byId: (id: string) => ViewCard | undefined
): void {
  const row = document.createElement("div");
  row.className = "view-cards__actions";
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", "This view");
  const lead = document.createElement("span");
  lead.className = "view-cards__actions-lead";
  lead.textContent = "This view";
  row.append(
    lead,
    viewAction("Then & now", () => {
      const card = currentCard(section, byId);
      if (card) handlers.onThenNow?.(card);
    }),
    viewAction("Share", () => {
      const card = currentCard(section, byId);
      if (card) handlers.onShare?.(card);
    }),
    viewAction("Save video", () => {
      const card = currentCard(section, byId);
      if (card) handlers.onClip?.(card);
    })
  );
  placeViewActions(section, row);
  window.matchMedia(PHONE_QUERY).addEventListener("change", () => {
    placeViewActions(section, row);
  });
}

function placeViewActions(section: HTMLElement, row: HTMLElement): void {
  const scroller = section.querySelector(".view-cards-scroller");
  const phone = window.matchMedia(PHONE_QUERY).matches;
  if (phone) {
    if (scroller) section.insertBefore(row, scroller);
    else section.appendChild(row);
    return;
  }
  if (scroller) scroller.after(row);
  else section.appendChild(row);
}

function mountMoreViews(grid: HTMLElement, section: HTMLElement): void {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "view-cards__more";
  button.textContent = "More views";
  button.setAttribute("aria-expanded", "false");
  button.addEventListener("click", () => {
    const open = !grid.classList.contains("is-expanded");
    setMoreViews(grid, button, open);
  });
  const head = section.querySelector(".toolbar__views-head");
  if (head) head.appendChild(button);
  else section.appendChild(button);
}

function setMoreViews(
  grid: HTMLElement,
  button: HTMLButtonElement,
  open: boolean
): void {
  grid.classList.toggle("is-expanded", open);
  button.setAttribute("aria-expanded", String(open));
  button.textContent = open ? "Fewer views" : "More views";
}

function viewAction(label: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "view-cards__action";
  button.dataset.action = label;
  button.textContent = label;
  button.setAttribute("aria-label", label);
  button.addEventListener("click", onClick);
  return button;
}
