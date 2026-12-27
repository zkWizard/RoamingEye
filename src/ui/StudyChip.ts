import { ICONS } from "./icons";
import { placeStudyChip } from "./studyChipPlace";

/**
 * A small indicator shown while a high-resolution study region is active. Shows
 * the place and the resolved scene (instrument · date), with an exit control.
 * The timeline drives the region's month.
 */
export class StudyChip {
  private readonly nameEl: HTMLElement;
  private readonly detailEl: HTMLElement;
  private readonly noteEl: HTMLElement;

  constructor(
    private readonly container: HTMLElement,
    onClose: () => void
  ) {
    container.classList.add("study-chip");
    container.setAttribute("role", "status");
    container.innerHTML =
      `<span class="study-chip__dot" aria-hidden="true"></span>` +
      `<span class="study-chip__text">Close-up of ` +
      `<strong class="study-chip__name"></strong> · ` +
      `<span class="study-chip__detail"></span></span>` +
      `<span class="study-chip__note" hidden>Cloud or no photo for part of this area on this day</span>` +
      `<button class="study-chip__close" type="button" aria-label="Close the close-up">${ICONS.close}</button>`;

    this.nameEl = container.querySelector(".study-chip__name") as HTMLElement;
    this.detailEl = container.querySelector(
      ".study-chip__detail"
    ) as HTMLElement;
    this.noteEl = container.querySelector(".study-chip__note") as HTMLElement;
    const close = container.querySelector(
      ".study-chip__close"
    ) as HTMLButtonElement;
    close.addEventListener("click", () => {
      onClose();
      this.hide();
    });
    this.hide();
    window.addEventListener("resize", () => placeStudyChip(this.container));
    const probe = document.querySelector("#probe-panel");
    if (probe) {
      new MutationObserver(() => placeStudyChip(this.container)).observe(
        probe,
        {
          attributes: true,
          attributeFilter: ["class"],
        }
      );
    }
  }

  show(name: string): void {
    this.container.classList.add("is-visible");
    this.nameEl.textContent = name;
    this.detailEl.textContent = "looking for a clear photo";
    placeStudyChip(this.container);
    requestAnimationFrame(() => placeStudyChip(this.container));
  }

  /** Update the trailing detail (e.g. resolved instrument + date). */
  setDetail(text: string): void {
    this.detailEl.textContent = text;
    placeStudyChip(this.container);
  }

  /** A short line under the day. Null hides it. */
  setNote(text: string | null): void {
    const show = text !== null && text.length > 0;
    if (show) this.noteEl.textContent = text;
    this.noteEl.hidden = !show;
    this.container.classList.toggle("has-gap", show);
  }

  /** A short line when the framed photo still has a hole. */
  setGap(gap: boolean): void {
    this.setNote(
      gap ? "Cloud or no photo for part of this area on this day" : null
    );
  }

  hide(): void {
    this.container.classList.remove("is-visible");
    this.container.style.top = "";
    this.setGap(false);
  }
}
