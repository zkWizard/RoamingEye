/**
 * Picture cards and the laptop row arrows. Loaded apart from the first
 * script so the app chunk stays under its size cap. A phone grid does not
 * overflow sideways, so the arrows stay hidden there.
 */
import { afterResize } from "../lib/resizeFrame";
import type { LayerId } from "../lib/timeline";
import type { ViewCard } from "./viewCards";
import {
  initialThumb,
  thumbOnError,
  thumbOnLoad,
  type ThumbDecision,
} from "./thumbnailFallback";

const SHARP_WAIT_MS = 8000;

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
  handlers: PictureCardHandlers
): Promise<Map<string, HTMLElement>> {
  attachCardRail(grid);
  const { VIEW_CARDS, viewCardThumbnail } = await import("./viewCards");
  const cards = new Map<string, HTMLElement>();
  for (const card of VIEW_CARDS) {
    cards.set(card.id, mountCard(grid, card, viewCardThumbnail, handlers));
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
  thumbnail: (layerId: LayerId) => string,
  handlers: PictureCardHandlers
): HTMLElement {
  const article = document.createElement("article");
  article.className = "view-card";
  article.dataset.card = card.id;
  if (card.layer) article.dataset.layer = card.layer;

  const open = document.createElement("button");
  open.type = "button";
  open.className = "view-card__open";
  const box = document.createElement("span");
  box.className = "view-card__thumbbox";
  box.dataset.layer = card.thumbnailLayer;
  const img = document.createElement("img");
  img.className = "view-card__thumb";
  img.alt = "";
  img.width = 280;
  img.height = 150;
  img.decoding = "async";
  box.appendChild(img);
  const title = document.createElement("span");
  title.className = "view-card__title";
  title.textContent = card.title;
  const blurb = document.createElement("span");
  blurb.className = "view-card__blurb";
  blurb.textContent = card.blurb;
  open.append(box, title, blurb);
  open.addEventListener("click", () => handlers.onView?.(card));

  const actions = document.createElement("div");
  actions.className = "view-card__actions";
  actions.append(
    cardAction("Then & now", card.title, () => handlers.onThenNow?.(card)),
    cardAction("Share", card.title, () => handlers.onShare?.(card)),
    cardAction("Save video", card.title, () => handlers.onClip?.(card))
  );

  article.append(open, actions);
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
    paintThumbnail(box, img, thumbnail(card.thumbnailLayer));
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
          return URL.createObjectURL(await paintWaterBlob(blob));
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

function cardAction(
  label: string,
  cardTitle: string,
  onClick: () => void
): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "view-card__action";
  button.textContent = label;
  // Eight cards would otherwise share one accessible name.
  button.setAttribute("aria-label", `${label}, ${cardTitle}`);
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    onClick();
  });
  return button;
}
