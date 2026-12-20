import { ENTRY_LABEL, ENTRY_LABEL_LONG } from "./copy";
import type { IssLiveHost } from "./boot";

/**
 * One tap controls for the live station. The tracker itself loads
 * only after a tap, so the first script stays small.
 */
export function mountIssLiveEntry(host: IssLiveHost): void {
  const start = (): void => {
    void import("./boot").then(({ openIssLive }) => openIssLive(host));
  };

  wireButton(document.getElementById("iss-live-button"), start);
  wireButton(document.getElementById("iss-live-more"), start);
  mountLiveButton(start);
}

function wireButton(button: HTMLElement | null, start: () => void): void {
  if (!button || button.dataset.issWired === "true") return;
  button.dataset.issWired = "true";
  button.addEventListener("click", (event) => {
    event.preventDefault();
    start();
    const menu = document.getElementById("more-menu");
    if (menu && !menu.hidden) {
      menu.hidden = true;
      document
        .getElementById("more-button")
        ?.setAttribute("aria-expanded", "false");
    }
  });
}

function mountLiveButton(start: () => void): void {
  const list = document.querySelector<HTMLElement>(
    ".toolbar__fold--live .toolbar__list"
  );
  if (!list || list.querySelector("[data-iss-live]")) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "toolbar__item";
  button.dataset.issLive = "true";
  button.title = "See the space station live";
  const text = document.createElement("span");
  text.className = "toolbar__text";
  const label = document.createElement("span");
  label.className = "toolbar__label";
  label.textContent = ENTRY_LABEL_LONG;
  const detail = document.createElement("span");
  detail.className = "toolbar__detail";
  detail.textContent = "Where astronauts are flying now";
  text.append(label, detail);
  button.append(text);
  button.addEventListener("click", start);
  list.prepend(button);
}

export { ENTRY_LABEL };
