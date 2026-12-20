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
  const icon = document.createElement("span");
  icon.className = "toolbar__icon";
  icon.setAttribute("aria-hidden", "true");
  icon.append(stationIcon());
  const text = document.createElement("span");
  text.className = "toolbar__text";
  const label = document.createElement("span");
  label.className = "toolbar__label";
  label.textContent = ENTRY_LABEL_LONG;
  const detail = document.createElement("span");
  detail.className = "toolbar__detail";
  detail.textContent = "Where astronauts are flying now";
  text.append(label, detail);
  button.append(icon, text);
  button.addEventListener("click", start);
  list.prepend(button);
}

function stationIcon(): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  const body = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  body.setAttribute("x", "10.2");
  body.setAttribute("y", "8.2");
  body.setAttribute("width", "3.6");
  body.setAttribute("height", "7.6");
  body.setAttribute("rx", "0.8");
  const left = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  left.setAttribute("x", "2.4");
  left.setAttribute("y", "9.4");
  left.setAttribute("width", "6.6");
  left.setAttribute("height", "5.2");
  left.setAttribute("rx", "0.7");
  const right = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  right.setAttribute("x", "15");
  right.setAttribute("y", "9.4");
  right.setAttribute("width", "6.6");
  right.setAttribute("height", "5.2");
  right.setAttribute("rx", "0.7");
  const mast = document.createElementNS("http://www.w3.org/2000/svg", "path");
  mast.setAttribute("d", "M12 8.2V5.4");
  svg.append(body, left, right, mast);
  return svg;
}

export { ENTRY_LABEL };
