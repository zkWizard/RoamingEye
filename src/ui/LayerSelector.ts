import {
  layerAdvancedLine,
  layerMethodNote,
  layerSections,
  plainLayerName,
  plainLayerSubtitle,
} from "../lib/plainLanguage";
import {
  LAYERS,
  layersByCategory,
  type LayerCategory,
  type LayerId,
} from "../lib/timeline";
import { cuteIconBox, type CuteIconId } from "./cuteIcon";

/** A picture beside each group name, so the list can be scanned by topic. */
const CATEGORY_ICON: Record<LayerCategory, CuteIconId> = {
  Vegetation: "leaf",
  Temperature: "thermometer",
  Water: "droplet",
  Cryosphere: "snowflake",
  Atmosphere: "cloud",
  Land: "map",
  Terrain: "mountain-peak",
};

/**
 * A grouped dropdown for choosing the active data layer. A trigger button shows
 * the current layer; clicking opens a panel listing every layer under a plain
 * section name. A small info icon on each row opens that layer's source page.
 */
export class LayerSelector {
  private readonly container: HTMLElement;
  private readonly trigger: HTMLButtonElement;
  private readonly current: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly options = new Map<LayerId, HTMLButtonElement>();
  /** Option buttons in visual order, for arrow-key navigation. */
  private readonly optionOrder: HTMLButtonElement[] = [];
  private selected: LayerId;
  /** Temporary pill name, such as Satellite photo. Null shows the layer. */
  private standIn: string | null = null;

  constructor(
    container: HTMLElement,
    initial: LayerId,
    onChange: (id: LayerId) => void
  ) {
    this.container = container;
    this.selected = initial;
    container.classList.add("layer-selector");

    this.trigger = document.createElement("button");
    this.trigger.type = "button";
    this.trigger.className = "layer-selector__trigger";
    this.trigger.setAttribute("aria-haspopup", "listbox");
    this.trigger.setAttribute("aria-expanded", "false");
    this.current = document.createElement("span");
    this.current.className = "layer-selector__current";
    const chevron = document.createElement("span");
    chevron.className = "layer-selector__chevron";
    chevron.setAttribute("aria-hidden", "true");
    chevron.textContent = "▾";
    this.trigger.append(this.current, chevron);
    container.appendChild(this.trigger);

    this.panel = document.createElement("div");
    this.panel.className = "layer-selector__panel";
    // The listbox is only the choices. The Advanced fold sits beside it in
    // the same dropdown, and a listbox may not contain a disclosure.
    const list = document.createElement("div");
    list.className = "layer-selector__list";
    list.setAttribute("role", "listbox");
    list.id = "layer-selector-list";
    this.trigger.setAttribute("aria-controls", list.id);
    // A role=listbox is an ARIA input and must carry an accessible name
    // (WCAG 4.1.2): the first violation the axe gate caught.
    list.setAttribute("aria-label", "Data layer");
    for (const { category, title: sectionTitle, ids } of layerSections()) {
      const group = document.createElement("div");
      group.className = "layer-selector__group";
      const title = document.createElement("div");
      title.className = "layer-selector__group-title";
      title.append(
        cuteIconBox(CATEGORY_ICON[category], 18),
        document.createTextNode(sectionTitle)
      );
      group.appendChild(title);
      for (const id of ids) {
        const row = document.createElement("div");
        row.className = "layer-selector__row";
        const option = document.createElement("button");
        option.type = "button";
        option.className = "layer-selector__option";
        option.setAttribute("role", "option");
        const name = document.createElement("span");
        name.className = "layer-selector__option-name";
        name.textContent = plainLayerName(id);
        // One plain sentence, the same string the desktop menu and the view
        // cards use. The dataset, model, and composite method stay behind
        // the info icon (the source page) and in the Advanced fold below,
        // so a phone can still read them without a hover. The sentence stays
        // inside the button rather than moving to aria-describedby, so it is
        // announced with the choice and the visible text matches the name.
        const description = document.createElement("span");
        description.className = "layer-selector__option-desc";
        description.textContent = plainLayerSubtitle(id);
        option.append(name, description);
        option.title = plainLayerSubtitle(id);
        option.addEventListener("click", () => {
          this.select(id);
          this.close({ restoreFocus: true });
          onChange(id);
        });
        this.options.set(id, option);
        this.optionOrder.push(option);
        const about = document.createElement("a");
        about.className = "layer-selector__about";
        about.href = `#sources/${id}`;
        about.setAttribute("aria-label", `About ${plainLayerName(id)}`);
        about.innerHTML =
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';
        about.addEventListener("click", () => {
          this.close({ restoreFocus: false });
        });
        row.append(option, about);
        group.appendChild(row);
      }
      list.appendChild(group);
    }
    this.panel.appendChild(list);
    this.panel.appendChild(this.buildAdvanced());
    container.appendChild(this.panel);

    this.trigger.addEventListener("click", () => this.toggle());
    // Listbox keyboard support: arrows move focus (wrapping), Home/End jump;
    // Enter/Space activate natively (the options are buttons), Esc closes.
    list.addEventListener("keydown", (e) => {
      const current = this.optionOrder.indexOf(
        document.activeElement as HTMLButtonElement
      );
      let next: number;
      switch (e.key) {
        case "ArrowDown":
          next = (current + 1) % this.optionOrder.length;
          break;
        case "ArrowUp":
          next =
            (current - 1 + this.optionOrder.length) % this.optionOrder.length;
          break;
        case "Home":
          next = 0;
          break;
        case "End":
          next = this.optionOrder.length - 1;
          break;
        default:
          return;
      }
      e.preventDefault();
      this.optionOrder[next]?.focus();
    });
    // A pointer press outside closes, but must NOT claim focus: the press is
    // on its way to focusing whatever was clicked.
    document.addEventListener("pointerdown", (e) => {
      if (!container.contains(e.target as Node)) this.close();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.close({ restoreFocus: true });
    });

    this.select(initial);
  }

  private toggle(): void {
    if (this.panel.classList.contains("is-open")) this.close();
    else this.open();
  }

  private open(): void {
    this.panel.classList.add("is-open");
    this.trigger.setAttribute("aria-expanded", "true");
    this.options.get(this.selected)?.focus();
  }

  /**
   * Close the panel. The panel is `display: none` when closed, so focus left
   * inside it falls to `<body>` and the tab ring restarts from the top of the
   * document: 28 Tabs back to this trigger, measured at 1280x900. Any close
   * the keyboard drove (Esc, or activating an option) therefore hands focus
   * back to the trigger that opened the panel; a pointer press outside does
   * not, because that press is already on its way to focusing its own target.
   */
  private close({ restoreFocus = false } = {}): void {
    if (!this.panel.classList.contains("is-open")) return;
    const hadFocusInside = this.panel.contains(document.activeElement);
    this.panel.classList.remove("is-open");
    this.trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus && hadFocusInside) this.trigger.focus();
  }

  /**
   * Show a stand-in name on the pill without changing the chosen layer.
   * Pass null to put the chosen layer's name back.
   */
  setStandIn(label: string | null): void {
    this.standIn = label;
    const visible = label ?? plainLayerName(this.selected);
    this.current.textContent = visible;
    this.syncName(visible);
    if (label) this.trigger.title = label;
    else this.trigger.removeAttribute("title");
  }

  /** True while the pill says Satellite photo instead of a colour layer. */
  showsSatellitePhoto(): boolean {
    return this.standIn === "Satellite photo";
  }

  /** Show a layer as chosen without firing onChange (the app switched it). */
  select(id: LayerId): void {
    this.standIn = null;
    this.selected = id;
    const visible = plainLayerName(this.selected);
    this.current.textContent = visible;
    this.syncName(visible);
    for (const [optionId, button] of this.options) {
      button.setAttribute("aria-selected", String(optionId === id));
    }
    this.container.dataset.category = LAYERS[id].category;
  }

  /**
   * The spoken name leads with what the button is, then the words on it.
   * The visible label stays the plain name, and the name has to contain
   * those words (WCAG 2.5.3), including a temporary stand-in.
   */
  private syncName(visible: string): void {
    this.trigger.setAttribute("aria-label", `Data layer: ${visible}`);
  }

  /** Scientific names and dataset ids, folded away from the choice itself. */
  private buildAdvanced(): HTMLElement {
    const fold = document.createElement("details");
    fold.className = "layer-selector__advanced";
    const summary = document.createElement("summary");
    summary.textContent = "Advanced";
    fold.appendChild(summary);
    for (const { ids } of layersByCategory()) {
      for (const id of ids) {
        const line = document.createElement("p");
        line.className = "layer-selector__advanced-line";
        const plain = document.createElement("span");
        plain.className = "layer-selector__advanced-plain";
        plain.textContent = plainLayerName(id);
        const layer = LAYERS[id];
        line.append(
          plain,
          `: ${layerAdvancedLine(layer)}. ${layerMethodNote(layer.description)}`
        );
        fold.appendChild(line);
      }
    }
    return fold;
  }
}
