import {
  FRONT_LAYERS,
  layerAdvancedLine,
  layerMethodNote,
  MORE_LAYERS,
  PHOTO_VIEW_BLURB,
  PHOTO_VIEW_TITLE,
  plainLayerName,
  plainLayerSubtitle,
} from "../lib/plainLanguage";
import { LAYERS, layersByCategory, type LayerId } from "../lib/timeline";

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
  private photoOption: HTMLButtonElement | null = null;
  private selected: LayerId;
  /** Temporary pill name, such as Satellite photo. Null shows the layer. */
  private standIn: string | null = null;
  /** Phone sheet body. Desktop still scrolls the panel itself. */
  private readonly scroll: HTMLElement;

  constructor(
    container: HTMLElement,
    initial: LayerId,
    onChange: (id: LayerId) => void,
    onPhoto?: () => void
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
    // The visible rows keep the About links beside each choice, so Tab still
    // reaches About right after that layer. A listbox may not contain those
    // links, so the listbox itself owns only the option buttons.
    const listbox = document.createElement("div");
    listbox.setAttribute("role", "listbox");
    listbox.id = "layer-selector-list";
    this.trigger.setAttribute("aria-controls", listbox.id);
    // A role=listbox is an ARIA input and must carry an accessible name
    // (WCAG 4.1.2): the first violation the axe gate caught.
    listbox.setAttribute("aria-label", "Data layer");
    const owned: string[] = [];
    const close = document.createElement("button");
    close.type = "button";
    close.className = "layer-selector__close";
    close.textContent = "Close";
    close.addEventListener("click", () => this.close({ restoreFocus: true }));
    const head = document.createElement("div");
    head.className = "layer-selector__head";
    head.appendChild(close);
    this.panel.appendChild(head);
    this.scroll = document.createElement("div");
    this.scroll.className = "layer-selector__scroll";
    const addOption = (parent: HTMLElement, id: LayerId): void => {
      const row = document.createElement("div");
      row.className = "layer-selector__row";
      const option = document.createElement("button");
      option.type = "button";
      option.className = "layer-selector__option";
      if (parent === list) {
        option.id = `layer-option-${id}`;
        option.setAttribute("role", "option");
        owned.push(option.id);
      }
      const name = document.createElement("span");
      name.className = "layer-selector__option-name";
      name.textContent = plainLayerName(id);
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
      parent.appendChild(row);
    };
    if (onPhoto) {
      const photoId = this.addPhotoOption(list, onPhoto);
      owned.push(photoId);
    }
    for (const id of FRONT_LAYERS) addOption(list, id);
    listbox.setAttribute("aria-owns", owned.join(" "));
    this.scroll.appendChild(listbox);
    this.scroll.appendChild(list);
    const more = document.createElement("details");
    more.className = "layer-selector__more";
    const moreSummary = document.createElement("summary");
    moreSummary.textContent = "More";
    more.appendChild(moreSummary);
    for (const id of MORE_LAYERS) addOption(more, id);
    this.scroll.appendChild(more);
    const advanced = this.buildAdvanced();
    this.scroll.appendChild(advanced);
    this.panel.appendChild(this.scroll);
    const moreCue = document.createElement("p");
    moreCue.className = "layer-selector__more-cue";
    moreCue.textContent = "More views";
    moreCue.setAttribute("aria-hidden", "true");
    this.panel.appendChild(moreCue);
    container.appendChild(this.panel);
    this.panel.addEventListener("scroll", () => this.syncMoreCue(), {
      passive: true,
    });
    this.scroll.addEventListener("scroll", () => this.syncMoreCue(), {
      passive: true,
    });
    more.addEventListener("toggle", () => this.syncMoreCue());
    advanced.addEventListener("toggle", () => this.syncMoreCue());
    window.addEventListener("resize", () => this.syncMoreCue());

    this.trigger.addEventListener("click", () => this.toggle());
    // Listbox keyboard support: arrows move focus (wrapping), Home/End jump;
    // Enter/Space activate natively (the options are buttons), Esc closes.
    this.panel.addEventListener("keydown", (e) => {
      const choices = this.focusableOptions();
      if (choices.length === 0) return;
      const current = choices.indexOf(
        document.activeElement as HTMLButtonElement
      );
      let next: number;
      switch (e.key) {
        case "ArrowDown":
          next = (current + 1) % choices.length;
          break;
        case "ArrowUp":
          next = (current - 1 + choices.length) % choices.length;
          break;
        case "Home":
          next = 0;
          break;
        case "End":
          next = choices.length - 1;
          break;
        default:
          return;
      }
      e.preventDefault();
      choices[next]?.focus();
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

  /** Satellite photo sits above the colour maps, with the same plain line. */
  private addPhotoOption(list: HTMLElement, onPhoto: () => void): string {
    const row = document.createElement("div");
    row.className = "layer-selector__row";
    const option = document.createElement("button");
    option.type = "button";
    option.className = "layer-selector__option";
    option.id = "layer-option-photo";
    option.setAttribute("role", "option");
    option.dataset.photo = "true";
    const name = document.createElement("span");
    name.className = "layer-selector__option-name";
    name.textContent = PHOTO_VIEW_TITLE;
    const description = document.createElement("span");
    description.className = "layer-selector__option-desc";
    description.textContent = PHOTO_VIEW_BLURB;
    option.append(name, description);
    option.title = PHOTO_VIEW_BLURB;
    option.addEventListener("click", () => {
      this.close({ restoreFocus: true });
      onPhoto();
    });
    this.photoOption = option;
    this.optionOrder.push(option);
    row.append(option);
    list.appendChild(row);
    return option.id;
  }

  private toggle(): void {
    if (this.panel.classList.contains("is-open")) this.close();
    else this.open();
  }

  /** Rows inside a closed More fold are not choices until it is opened. */
  private focusableOptions(): HTMLButtonElement[] {
    return this.optionOrder.filter((button) => {
      const fold = button.closest("details");
      return !(fold instanceof HTMLDetailsElement) || fold.open;
    });
  }

  private open(): void {
    const selected = this.standIn
      ? this.photoOption
      : this.options.get(this.selected);
    const fold = selected?.closest("details");
    if (fold instanceof HTMLDetailsElement) fold.open = true;
    this.panel.classList.add("is-open");
    this.trigger.setAttribute("aria-expanded", "true");
    selected?.focus();
    this.syncMoreCue();
    requestAnimationFrame(() => this.syncMoreCue());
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
    this.panel.classList.remove("is-more");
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
    this.paintChoices();
  }

  /** True while the pill says Satellite photo instead of a colour layer. */
  showsSatellitePhoto(): boolean {
    return this.standIn?.startsWith("Satellite photo") === true;
  }

  /** Show a layer as chosen without firing onChange (the app switched it). */
  select(id: LayerId): void {
    this.standIn = null;
    this.selected = id;
    const visible = plainLayerName(this.selected);
    this.current.textContent = visible;
    this.syncName(visible);
    this.paintChoices();
    this.container.dataset.category = LAYERS[id].category;
  }

  /** The photo row is chosen while a stand-in covers the colour layer. */
  private paintChoices(): void {
    const photoOn = this.standIn !== null;
    if (this.photoOption) {
      this.photoOption.classList.toggle("is-selected", photoOn);
      this.photoOption.setAttribute("aria-selected", String(photoOn));
    }
    for (const [optionId, button] of this.options) {
      const on = !photoOn && optionId === this.selected;
      button.classList.toggle("is-selected", on);
      if (button.getAttribute("role") === "option") {
        button.setAttribute("aria-selected", String(on));
      }
    }
  }

  /**
   * The spoken name leads with what the button is, then the words on it.
   * The visible label stays the plain name, and the name has to contain
   * those words (WCAG 2.5.3), including a temporary stand-in.
   */
  private syncName(visible: string): void {
    this.trigger.setAttribute("aria-label", `Data layer: ${visible}`);
  }

  /** Phone sheet: say when more views sit below the fold. */
  private syncMoreCue(): void {
    if (!this.panel.classList.contains("is-open")) {
      this.panel.classList.remove("is-more");
      return;
    }
    this.panel.classList.toggle("is-more", this.viewsSitBelow());
  }

  /**
   * True when a view row, or the More fold that holds extra views, is still
   * below the visible list. Advanced notes alone do not count.
   */
  private viewsSitBelow(): boolean {
    const scroller =
      this.scroll.scrollHeight > this.scroll.clientHeight + 1
        ? this.scroll
        : this.panel;
    const box = scroller.getBoundingClientRect();
    const marks: Element[] = [
      ...scroller.querySelectorAll(".layer-selector__option"),
    ];
    const more = scroller.querySelector(".layer-selector__more > summary");
    if (more) marks.push(more);
    return marks.some((el) => {
      if (
        el.closest("details:not([open])") &&
        !(el instanceof HTMLElement && el.tagName === "SUMMARY")
      ) {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.bottom > box.bottom + 1;
    });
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
