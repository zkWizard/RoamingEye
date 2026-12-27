/**
 * Discover menu. Extra top-bar pills park here so the globe stays clear,
 * and each experience stays one tap from this list.
 */

import { track } from "../analytics";
import {
  DISCOVER_COPY,
  discoverItemsFor,
  discoverSelector,
  isDiscoverView,
  type DiscoverControl,
} from "./discoverCopy";

const PHONE_QUERY = "(max-width: 540px)";

const PARK_ALWAYS = [
  "#wonders-toggle",
  "#northern-lights-open",
  "#guess-where",
  "#day-night-toggle",
] as const;

const PARK_PHONE = ["#tours-open", "#happening-now"] as const;

function phoneLayout(): boolean {
  return window.matchMedia(PHONE_QUERY).matches;
}

function park(selector: string, on: boolean): void {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return;
  el.classList.toggle("is-parked", on);
  if (on) {
    el.setAttribute("aria-hidden", "true");
    el.tabIndex = -1;
  } else {
    el.removeAttribute("aria-hidden");
    el.removeAttribute("tabindex");
  }
}

function syncParked(): void {
  const phone = phoneLayout();
  for (const selector of PARK_ALWAYS) park(selector, true);
  for (const selector of PARK_PHONE) park(selector, phone);
}

async function pressSelector(selector: string): Promise<void> {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const el = document.querySelector<HTMLElement>(selector);
    if (el) {
      el.click();
      return;
    }
    await new Promise((resolve) => window.setTimeout(resolve, 50));
  }
}

export async function openDiscoverControl(
  control: DiscoverControl
): Promise<void> {
  const { ensureDiscoverFeature, openFeaturedDiscover } =
    await import("./discoverFeatures");
  if (isDiscoverView(control)) {
    await ensureDiscoverFeature(control);
    await openFeaturedDiscover(control);
    return;
  }
  const selector = discoverSelector(control);
  if (!selector) return;
  await ensureDiscoverFeature(control);
  await pressSelector(selector);
}

function itemPressed(itemSelector: string | undefined): boolean {
  if (!itemSelector) return false;
  const el = document.querySelector(itemSelector);
  if (!el) return false;
  return (
    el.getAttribute("aria-pressed") === "true" ||
    el.getAttribute("aria-expanded") === "true" ||
    el.classList.contains("is-on")
  );
}

function sectionLabel(text: string): HTMLParagraphElement {
  const label = document.createElement("p");
  label.className = "discover-panel__section";
  label.textContent = text;
  return label;
}

function paintMenu(menu: HTMLElement): void {
  const phone = phoneLayout();
  menu.replaceChildren();
  let sawMore = false;
  let sawStart = false;
  for (const item of discoverItemsFor(phone)) {
    if (item.featured && !sawStart) {
      sawStart = true;
      menu.append(sectionLabel(DISCOVER_COPY.start));
    }
    if (!item.featured && !sawMore) {
      sawMore = true;
      menu.append(sectionLabel(DISCOVER_COPY.more));
    }
    const button = document.createElement("button");
    button.type = "button";
    button.className = item.featured
      ? "discover-panel__item is-featured"
      : "discover-panel__item";
    button.dataset.discover = item.control;
    button.setAttribute(
      "aria-pressed",
      itemPressed(item.selector) ? "true" : "false"
    );
    button.setAttribute("aria-label", `${item.label}. ${item.hint}`);
    const label = document.createElement("span");
    label.className = "discover-panel__label";
    label.textContent = item.label;
    const hint = document.createElement("span");
    hint.className = "discover-panel__hint";
    hint.textContent = item.hint;
    button.append(label, hint);
    menu.append(button);
  }
}

let discoverBooted = false;

export function bootDiscover(): void {
  void import("./deepLinkBoot").then(({ openLinkedExperience }) => {
    openLinkedExperience();
  });
  if (discoverBooted) return;
  const trigger = document.querySelector<HTMLButtonElement>("#discover-open");
  const panel = document.querySelector<HTMLElement>("#discover-panel");
  const menu = document.querySelector<HTMLElement>("#discover-menu");
  const close = document.querySelector<HTMLButtonElement>("#discover-close");
  if (!trigger || !panel || !menu) return;
  discoverBooted = true;

  const syncScrollCue = (): void => {
    const more =
      menu.scrollHeight > menu.clientHeight + 4 &&
      menu.scrollTop + menu.clientHeight < menu.scrollHeight - 4;
    panel.classList.toggle("is-more", more);
  };

  const setOpen = (open: boolean): void => {
    panel.hidden = !open;
    trigger.setAttribute("aria-expanded", open ? "true" : "false");
    document.body.classList.toggle("is-discover-open", open);
    if (open) {
      track("discover_open");
      paintMenu(menu);
      menu.scrollTop = 0;
      void import("./discoverFeatures").then(({ prefetchDiscoverFeatures }) =>
        prefetchDiscoverFeatures()
      );
      requestAnimationFrame(syncScrollCue);
    } else {
      panel.classList.remove("is-more");
    }
  };

  trigger.addEventListener("click", () => {
    setOpen(panel.hasAttribute("hidden"));
  });
  menu.addEventListener("scroll", syncScrollCue, { passive: true });
  window.addEventListener("resize", () => {
    if (!panel.hidden) syncScrollCue();
  });
  close?.addEventListener("click", () => setOpen(false));

  menu.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>(
      "[data-discover]"
    );
    const control = button?.dataset.discover as DiscoverControl | undefined;
    if (!control) return;
    track("discover_pick", { control });
    setOpen(false);
    void openDiscoverControl(control);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      setOpen(false);
      trigger.focus();
    }
  });

  document.addEventListener("pointerdown", (event) => {
    if (panel.hidden) return;
    const target = event.target as Node | null;
    if (!target) return;
    if (panel.contains(target) || trigger.contains(target)) return;
    setOpen(false);
  });

  const sync = (): void => {
    syncParked();
    if (!panel.hidden) paintMenu(menu);
  };
  sync();
  window.matchMedia(PHONE_QUERY).addEventListener("change", sync);

  const app = document.getElementById("app");
  if (app) {
    const observer = new MutationObserver(() => syncParked());
    observer.observe(app, { childList: true });
  }

  trigger.setAttribute("aria-label", DISCOVER_COPY.buttonLabel);
  const title = document.querySelector("#discover-title");
  if (title) title.textContent = DISCOVER_COPY.title;
  const lead = document.querySelector("#discover-lead");
  if (lead) lead.textContent = DISCOVER_COPY.lead;
  if (close) close.textContent = DISCOVER_COPY.close;
}
