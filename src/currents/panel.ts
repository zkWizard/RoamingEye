import { currentKindLabel, type OceanCurrent } from "./dataset";
import {
  filterLabel,
  visibleCurrents,
  type CurrentFilter,
  type CurrentsViewState,
} from "./state";
import "./panel.css";

export interface CurrentsPanelHandlers {
  onFilter: (filter: CurrentFilter) => void;
  onSelect: (id: string) => void;
  onCloseCard: () => void;
}

export interface CurrentsPanel {
  root: HTMLElement;
  setVisible(on: boolean): void;
  render(state: CurrentsViewState, selected: OceanCurrent | null): void;
}

const FILTERS: readonly CurrentFilter[] = ["all", "warm", "cool"];

export function mountCurrentsPanel(
  handlers: CurrentsPanelHandlers,
  parent: HTMLElement = document.querySelector("#app") ?? document.body
): CurrentsPanel {
  const root = document.createElement("aside");
  root.className = "ocean-currents";
  root.hidden = true;
  root.setAttribute("aria-label", "Ocean currents");

  const legend = document.createElement("div");
  legend.className = "ocean-currents__legend";
  legend.setAttribute(
    "aria-label",
    "Warm currents are orange. Cool currents are blue."
  );
  legend.innerHTML =
    `<span class="ocean-currents__swatch"><span class="ocean-currents__dot ocean-currents__dot--warm" aria-hidden="true"></span>Warm</span>` +
    `<span class="ocean-currents__swatch"><span class="ocean-currents__dot ocean-currents__dot--cool" aria-hidden="true"></span>Cool</span>`;

  const panel = document.createElement("div");
  panel.className = "ocean-currents__panel";

  const filters = document.createElement("div");
  filters.className = "ocean-currents__filters";
  filters.setAttribute("role", "group");
  filters.setAttribute("aria-label", "Show warm or cool currents");
  const filterButtons = new Map<CurrentFilter, HTMLButtonElement>();
  for (const filter of FILTERS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ocean-currents__filter";
    button.textContent = filterLabel(filter);
    button.addEventListener("click", () => handlers.onFilter(filter));
    filters.appendChild(button);
    filterButtons.set(filter, button);
  }

  const list = document.createElement("ul");
  list.className = "ocean-currents__list";

  panel.append(filters, list);

  const card = document.createElement("article");
  card.className = "ocean-currents__card";
  card.hidden = true;
  const cardHead = document.createElement("div");
  cardHead.className = "ocean-currents__card-head";
  const cardTitle = document.createElement("h2");
  cardTitle.className = "ocean-currents__card-title";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "ocean-currents__close";
  close.textContent = "Close";
  close.addEventListener("click", () => handlers.onCloseCard());
  cardHead.append(cardTitle, close);
  const badge = document.createElement("span");
  badge.className = "ocean-currents__badge";
  const weather = document.createElement("p");
  weather.className = "ocean-currents__weather";
  const fact = document.createElement("p");
  fact.className = "ocean-currents__fact";
  card.append(cardHead, badge, weather, fact);

  root.append(legend, panel, card);
  parent.append(root);

  return {
    root,
    setVisible(on: boolean) {
      root.hidden = !on;
    },
    render(state, selected) {
      for (const [filter, button] of filterButtons) {
        button.setAttribute("aria-pressed", String(state.filter === filter));
      }
      const rows = visibleCurrents(state.filter);
      list.replaceChildren();
      for (const current of rows) {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "ocean-currents__item";
        button.setAttribute(
          "aria-current",
          state.selectedId === current.id ? "true" : "false"
        );
        const dot = document.createElement("span");
        dot.className = `ocean-currents__dot ocean-currents__dot--${current.kind}`;
        dot.setAttribute("aria-hidden", "true");
        const name = document.createElement("span");
        name.textContent = current.name;
        button.append(dot, name);
        button.addEventListener("click", () => handlers.onSelect(current.id));
        item.appendChild(button);
        list.appendChild(item);
      }
      panel.hidden = selected !== null;
      if (!selected) {
        card.hidden = true;
        return;
      }
      card.hidden = false;
      cardTitle.textContent = selected.name;
      const kind = currentKindLabel(selected.kind);
      badge.textContent = kind;
      badge.className = `ocean-currents__badge ocean-currents__badge--${selected.kind}`;
      weather.textContent = selected.weather;
      fact.textContent = selected.fact;
    },
  };
}
