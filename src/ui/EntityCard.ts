import { PanelFocus } from "./panelFocus";

export interface EntityCardModel {
  title: string;
  fields: { label: string; value: string }[];
  note?: string;
  following: boolean;
  /**
   * Satellites can be followed. Quakes, volcanoes, and cities leave the
   * button off. Omitted means the button stays, which is the satellite card.
   */
  followable?: boolean;
  /**
   * Plain heading and sentence for the station. The catalog rows stay
   * behind Details on a phone, and off the laptop card.
   */
  plainTitle?: string;
  plainTitleShort?: string;
  speech?: string;
  speechShort?: string;
}

/** The phone dock. Same query as the card's bottom placement in CSS. */
const PHONE_CARD = "(max-width: 540px), (max-height: 460px)";

let cardSeq = 0;

/**
 * Altitude and speed are the facts that change while you follow. The
 * catalog number and the group stay behind Details.
 */
export function followFactLine(
  fields: readonly { label: string; value: string }[]
): string {
  const value = (label: string): string =>
    fields.find((field) => field.label === label)?.value ?? "";
  const picked = [value("Altitude"), value("Speed")].filter(
    (item) => item.length > 0
  );
  if (picked.length > 0) return picked.join(" · ");
  return fields
    .map((field) => field.value)
    .filter((item) => item.length > 0)
    .slice(0, 2)
    .join(" · ");
}

/**
 * A small readout for the selected thing. It sits on the left on a desktop
 * and above the bottom dock on a phone, clear of the globe's centre.
 *
 * On a phone the satellite card starts slim: the name, one line of facts,
 * and Follow. The rest opens from Details, so the marker stays in view.
 */
export class EntityCard {
  readonly root: HTMLElement;
  onFollow: (() => void) | null = null;
  onClose: (() => void) | null = null;
  private readonly focus: PanelFocus;
  private readonly titleEl: HTMLElement;
  private readonly fieldsEl: HTMLElement;
  private readonly noteEl: HTMLElement;
  private readonly followBtn: HTMLButtonElement;
  private readonly summaryBtn: HTMLButtonElement;
  private readonly summaryText: HTMLElement;
  private readonly summaryCue: HTMLElement;
  private readonly phoneQuery: MediaQueryList | null;
  private fields: { label: string; value: string }[] = [];
  private detailsOpen = false;
  private modelTitle = "";
  private plainTitle = "";
  private plainTitleShort = "";
  private speechFull = "";
  private speechShort = "";
  private readonly speechEl: HTMLElement;

  constructor(parent: HTMLElement = document.body) {
    const root = document.createElement("aside");
    root.className = "entity-card";
    root.hidden = true;
    root.setAttribute("aria-live", "polite");

    const head = document.createElement("div");
    head.className = "entity-card__head";
    this.titleEl = document.createElement("h2");
    this.titleEl.className = "entity-card__title";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "entity-card__close";
    close.setAttribute("aria-label", "Close");
    close.textContent = "Close";
    close.addEventListener("click", () => this.dismiss());
    head.append(this.titleEl, close);

    this.summaryBtn = document.createElement("button");
    this.summaryBtn.type = "button";
    this.summaryBtn.className = "entity-card__summary";
    this.summaryBtn.hidden = true;
    this.summaryText = document.createElement("span");
    this.summaryText.className = "entity-card__summary-text";
    this.summaryCue = document.createElement("span");
    this.summaryCue.className = "entity-card__summary-cue";
    this.summaryCue.textContent = "Details";
    this.summaryBtn.append(this.summaryText, this.summaryCue);
    this.summaryBtn.addEventListener("click", () => {
      this.detailsOpen = !this.detailsOpen;
      this.applyChrome();
    });

    this.speechEl = document.createElement("p");
    this.speechEl.className = "entity-card__speech";
    this.speechEl.hidden = true;

    this.fieldsEl = document.createElement("dl");
    this.fieldsEl.className = "entity-card__fields";
    this.fieldsEl.id = `entity-fields-${++cardSeq}`;
    this.summaryBtn.setAttribute("aria-controls", this.fieldsEl.id);
    this.noteEl = document.createElement("p");
    this.noteEl.className = "entity-card__note";

    this.followBtn = document.createElement("button");
    this.followBtn.type = "button";
    this.followBtn.className = "entity-card__follow";
    this.followBtn.textContent = "Follow";
    this.followBtn.addEventListener("click", () => this.onFollow?.());

    root.append(
      head,
      this.summaryBtn,
      this.speechEl,
      this.fieldsEl,
      this.noteEl,
      this.followBtn
    );
    parent.append(root);
    this.root = root;
    this.focus = new PanelFocus(root, () => this.dismiss());
    this.phoneQuery = window.matchMedia?.(PHONE_CARD) ?? null;
    this.phoneQuery?.addEventListener("change", () => this.applyChrome());
  }

  /** Close button and Escape. The host clears the selection. */
  private dismiss(): void {
    this.onClose?.();
    if (!this.root.hidden) this.hide();
  }

  /** Satellites follow. A hidden button, or the no-follow class, does not. */
  private allowsFollow(): boolean {
    return (
      !this.followBtn.hidden &&
      !this.root.classList.contains("entity-card--no-follow")
    );
  }

  private applyChrome(): void {
    const line = this.speechShort || followFactLine(this.fields);
    const compact =
      (this.phoneQuery?.matches ?? false) &&
      this.allowsFollow() &&
      line.length > 0;
    if (compact) this.root.dataset.compact = "true";
    else delete this.root.dataset.compact;
    const speaking = this.speechFull.length > 0;
    if (speaking) this.root.dataset.speech = "true";
    else delete this.root.dataset.speech;
    if (this.plainTitle) {
      this.titleEl.textContent =
        compact && this.plainTitleShort
          ? this.plainTitleShort
          : this.plainTitle;
    }
    const open = compact && this.detailsOpen;
    this.root.dataset.details = open ? "open" : "closed";
    this.summaryText.textContent = line;
    this.summaryCue.textContent = open ? "Hide" : "Details";
    this.summaryBtn.hidden = !compact;
    this.summaryBtn.setAttribute("aria-expanded", String(open));
    this.speechEl.hidden = !speaking || compact;
    this.fieldsEl.hidden = compact && !this.detailsOpen;
    const note = this.noteEl.textContent ?? "";
    this.noteEl.hidden = note === "" || (compact && !this.detailsOpen);
  }

  show(model: EntityCardModel, options?: { takeFocus?: boolean }): void {
    const opening = this.root.hidden;
    if (opening || this.modelTitle !== model.title) {
      this.detailsOpen = false;
    }
    this.modelTitle = model.title;
    this.plainTitle = model.plainTitle ?? "";
    this.plainTitleShort = model.plainTitleShort ?? "";
    this.speechFull = model.speech ?? "";
    this.speechShort = model.speechShort ?? "";
    this.speechEl.textContent = this.speechFull;
    this.root.hidden = false;
    this.root.dataset.following = String(model.following);
    this.titleEl.textContent = model.title;
    this.fields = model.fields;
    this.fieldsEl.replaceChildren();
    for (const field of model.fields) {
      const row = document.createElement("div");
      const label = document.createElement("dt");
      label.textContent = field.label;
      const value = document.createElement("dd");
      value.textContent = field.value;
      row.append(label, value);
      this.fieldsEl.append(row);
    }
    this.noteEl.textContent = model.note ?? "";
    this.followBtn.hidden = model.followable === false;
    this.followBtn.setAttribute("aria-pressed", String(model.following));
    this.followBtn.textContent = model.following ? "Following" : "Follow";
    if (options?.takeFocus === false) {
      this.root.classList.add("entity-card--marker");
    } else {
      this.root.classList.remove("entity-card--marker");
    }
    this.applyChrome();
    if (opening) {
      this.focus.enter(
        options?.takeFocus === false ? { takeFocus: false } : undefined
      );
    }
  }

  setNote(note: string): void {
    this.noteEl.textContent = note;
    this.applyChrome();
  }

  hide(): void {
    if (this.root.hidden) return;
    this.focus.leave();
    this.root.hidden = true;
    this.detailsOpen = false;
    delete this.root.dataset.following;
    delete this.root.dataset.compact;
    delete this.root.dataset.speech;
    this.modelTitle = "";
    this.plainTitle = "";
    this.speechFull = "";
    this.speechShort = "";
  }
}
