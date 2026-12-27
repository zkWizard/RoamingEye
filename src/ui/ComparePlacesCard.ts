import {
  renderComparePlacesCard,
  type ComparePlacesModel,
} from "./comparePlacesMarkup";

export interface ComparePlacesCardHost {
  onClose(): void;
  onFly(side: "left" | "right"): void;
  onShowBoth(): void;
  onSwap(): void;
  onPick(side: "left" | "right", query: string): void;
  onChoose(placeA: string, placeB: string): void;
  onPreset(id: string): void;
}

/**
 * Everyday two-place card. Desktop is side by side. A phone stacks the
 * two cities. The globe stays usable around it.
 */
export class ComparePlacesCard {
  readonly root: HTMLElement;

  constructor(
    parent: HTMLElement,
    private readonly host: ComparePlacesCardHost
  ) {
    this.root = document.createElement("aside");
    this.root.className = "compare-places";
    this.root.hidden = true;
    this.root.setAttribute("role", "region");
    this.root.setAttribute("aria-label", "Compare places");
    this.root.addEventListener("click", (event) => this.onClick(event));
    this.root.addEventListener("submit", (event) => this.onSubmit(event));
    this.root.addEventListener("keydown", (event) => this.onKey(event));
    parent.appendChild(this.root);
  }

  show(model: ComparePlacesModel): void {
    const focused = this.focusedPick();
    this.root.innerHTML = renderComparePlacesCard(model);
    this.root.hidden = false;
    this.root.classList.add("is-open");
    document.body.classList.add("compare-places-open");
    if (focused) {
      const input = this.root.querySelector<HTMLInputElement>(
        `[data-pick="${focused.side}"]`
      );
      if (input) {
        input.value = focused.value;
        input.focus();
      }
    }
  }

  hide(): void {
    this.root.hidden = true;
    this.root.classList.remove("is-open");
    this.root.innerHTML = "";
    document.body.classList.remove("compare-places-open");
  }

  isOpen(): boolean {
    return !this.root.hidden;
  }

  private focusedPick(): { side: string; value: string } | null {
    const active = document.activeElement;
    if (!(active instanceof HTMLInputElement)) return null;
    if (!this.root.contains(active)) return null;
    const side = active.dataset.pick;
    if (!side) return null;
    return { side, value: active.value };
  }

  private onClick(event: Event): void {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest("[data-close]")) {
      this.host.onClose();
      return;
    }
    const fly = target.closest<HTMLElement>("[data-fly]");
    if (fly?.dataset.fly === "left" || fly?.dataset.fly === "right") {
      this.host.onFly(fly.dataset.fly);
      return;
    }
    if (target.closest("[data-show-both]")) {
      this.host.onShowBoth();
      return;
    }
    if (target.closest("[data-swap]")) {
      this.host.onSwap();
      return;
    }
    const preset = target.closest<HTMLElement>("[data-preset]");
    const id = preset?.dataset.preset;
    if (id) this.host.onPreset(id);
  }

  private onSubmit(event: Event): void {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.matches("[data-chooser]")) {
      return;
    }
    event.preventDefault();
    const data = new FormData(form);
    const placeA = String(data.get("placeA") ?? "").trim();
    const placeB = String(data.get("placeB") ?? "").trim();
    if (placeA.length < 2 || placeB.length < 2) return;
    this.host.onChoose(placeA, placeB);
  }

  private onKey(event: KeyboardEvent): void {
    if (event.key !== "Enter") return;
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const side = target.dataset.pick;
    if (side !== "left" && side !== "right") return;
    event.preventDefault();
    const query = target.value.trim();
    if (query.length < 2) return;
    this.host.onPick(side, query);
  }
}
