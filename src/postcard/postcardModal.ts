/**
 * Postcard preview dialog. Frame, title, and caption stay in the modal;
 * Download and Copy read the last composed PNG.
 */

import { record } from "../analytics";
import { canSharePngFile, pngShareFile, sharePngFile } from "../lib/shareLink";
import { FocusTrap } from "../ui/modal";
import { captureGlobeSnapshotAfterFrame } from "./postcardCapture";
import {
  canvasToPngBlob,
  composePostcard,
  copyPngBlob,
  downloadPngBlob,
} from "./postcardCompose";
import {
  POSTCARD_CAPTION_MAX,
  POSTCARD_FRAMES,
  POSTCARD_TITLE_MAX,
  frameLabel,
  postcardFilename,
  type PostcardFrame,
} from "./postcardMeta";
import {
  initialPostcardState,
  reducePostcard,
  type PostcardState,
} from "./postcardState";

export interface PostcardViewFacts {
  title: string;
  caption: string;
  layerName: string;
  dateLabel: string;
  dateStamp: string;
}

export interface PostcardModalHost {
  captureGlobe: () => HTMLCanvasElement | null;
  facts: () => PostcardViewFacts;
  announce?: (message: string) => void;
  fail?: (message: string) => void;
}

export class PostcardModal {
  private readonly root: HTMLElement;
  private readonly trap = new FocusTrap();
  private state: PostcardState = initialPostcardState();
  private facts: PostcardViewFacts | null = null;
  private blob: Blob | null = null;
  private renderToken = 0;
  private previewUrl: string | null = null;

  constructor(private readonly host: PostcardModalHost) {
    this.root = document.createElement("div");
    this.root.className = "postcard";
    this.root.id = "postcard-page";
    this.root.setAttribute("aria-hidden", "true");
    this.root.innerHTML = modalMarkup();
    document.body.append(this.root);
    this.bind();
  }

  get isOpen(): boolean {
    return this.state.open;
  }

  open(): void {
    const facts = this.host.facts();
    this.facts = facts;
    this.state = reducePostcard(this.state, {
      type: "open",
      title: facts.title,
      caption: facts.caption,
    });
    this.syncForm();
    this.root.classList.add("is-open");
    this.root.setAttribute("aria-hidden", "false");
    const preview =
      this.root.querySelector<HTMLImageElement>(".postcard__preview");
    if (preview) {
      preview.removeAttribute("src");
      preview.hidden = true;
    }
    this.trap.activate(
      this.root.querySelector(".postcard__panel") as HTMLElement
    );
    void this.renderPreview();
  }

  close(): void {
    if (!this.state.open) return;
    this.state = reducePostcard(this.state, { type: "close" });
    this.root.classList.remove("is-open");
    this.root.setAttribute("aria-hidden", "true");
    this.trap.deactivate();
    this.blob = null;
    this.syncShareButton();
    this.revokePreview();
    const preview =
      this.root.querySelector<HTMLImageElement>(".postcard__preview");
    if (preview) {
      preview.removeAttribute("src");
      preview.hidden = true;
    }
  }

  private bind(): void {
    this.root
      .querySelector(".postcard__backdrop")
      ?.addEventListener("click", () => this.close());
    this.root
      .querySelector(".postcard__close")
      ?.addEventListener("click", () => this.close());

    for (const button of this.root.querySelectorAll<HTMLButtonElement>(
      "[data-frame]"
    )) {
      button.addEventListener("click", () => {
        const frame = button.dataset.frame;
        if (frame !== "dark" && frame !== "light" && frame !== "bleed") return;
        this.state = reducePostcard(this.state, { type: "set-frame", frame });
        this.syncForm();
        void this.renderPreview();
      });
    }

    const title = this.root.querySelector<HTMLInputElement>("#postcard-title");
    title?.addEventListener("input", () => {
      this.state = reducePostcard(this.state, {
        type: "set-title",
        title: title.value,
      });
      void this.renderPreview();
    });

    const caption =
      this.root.querySelector<HTMLInputElement>("#postcard-caption");
    caption?.addEventListener("input", () => {
      this.state = reducePostcard(this.state, {
        type: "set-caption",
        caption: caption.value,
      });
      void this.renderPreview();
    });

    this.root
      .querySelector(".postcard__download")
      ?.addEventListener("click", () => {
        void this.download();
      });
    this.root
      .querySelector(".postcard__copy")
      ?.addEventListener("click", () => {
        void this.copy();
      });
    this.root
      .querySelector(".postcard__share")
      ?.addEventListener("click", () => {
        void this.share();
      });

    document.addEventListener("keydown", (event) => {
      if (
        event.key === "Escape" &&
        this.state.open &&
        this.trap.claims(event)
      ) {
        event.preventDefault();
        this.close();
      }
    });
  }

  private syncForm(): void {
    const title = this.root.querySelector<HTMLInputElement>("#postcard-title");
    const caption =
      this.root.querySelector<HTMLInputElement>("#postcard-caption");
    if (title && title.value !== this.state.title)
      title.value = this.state.title;
    if (caption && caption.value !== this.state.caption) {
      caption.value = this.state.caption;
    }
    for (const button of this.root.querySelectorAll<HTMLButtonElement>(
      "[data-frame]"
    )) {
      const on = button.dataset.frame === this.state.frame;
      button.setAttribute("aria-pressed", on ? "true" : "false");
    }
    this.paintStatus();
  }

  private paintStatus(): void {
    const status = this.root.querySelector(".postcard__status");
    if (status) status.textContent = this.state.message;
  }

  private async renderPreview(): Promise<void> {
    if (!this.state.open || !this.facts) return;
    const token = ++this.renderToken;
    this.state = reducePostcard(this.state, { type: "render-start" });
    this.paintStatus();
    const source = await captureGlobeSnapshotAfterFrame(() =>
      this.host.captureGlobe()
    );
    if (token !== this.renderToken || !this.state.open) return;
    if (!source) {
      this.state = reducePostcard(this.state, {
        type: "fail",
        message: "Couldn't read the globe. Try again.",
      });
      this.paintStatus();
      this.host.fail?.("Couldn't make the postcard. Try again.");
      return;
    }
    const canvas = composePostcard({
      source,
      sourceWidth: source.width,
      sourceHeight: source.height,
      frame: this.state.frame,
      title: this.state.title || this.facts.title,
      layerName: this.facts.layerName,
      dateLabel: this.facts.dateLabel,
      caption: this.state.caption,
    });
    const blob = await canvasToPngBlob(canvas);
    if (token !== this.renderToken || !this.state.open) return;
    if (!blob) {
      this.state = reducePostcard(this.state, {
        type: "fail",
        message: "Couldn't make the postcard. Try again.",
      });
      this.paintStatus();
      return;
    }
    this.blob = blob;
    this.syncShareButton();
    const preview =
      this.root.querySelector<HTMLImageElement>(".postcard__preview");
    if (preview) {
      this.revokePreview();
      this.previewUrl = URL.createObjectURL(blob);
      preview.src = this.previewUrl;
      preview.hidden = false;
      preview.alt = `${this.state.title || "Earth"} postcard`;
    }
    this.state = reducePostcard(this.state, { type: "render-ready" });
    this.paintStatus();
  }

  private async download(): Promise<void> {
    if (!this.blob || !this.facts) {
      await this.renderPreview();
    }
    if (!this.blob || !this.facts) {
      this.host.fail?.("Couldn't save the PNG. Try again.");
      return;
    }
    downloadPngBlob(
      this.blob,
      postcardFilename(
        this.state.title || this.facts.title,
        this.facts.dateStamp
      )
    );
    record("share");
    this.host.announce?.("Postcard downloaded");
  }

  private syncShareButton(): void {
    const button =
      this.root.querySelector<HTMLButtonElement>(".postcard__share");
    if (!button) return;
    if (!this.blob || !this.facts) {
      button.hidden = true;
      return;
    }
    const file = pngShareFile(
      this.blob,
      postcardFilename(
        this.state.title || this.facts.title,
        this.facts.dateStamp
      )
    );
    button.hidden = !canSharePngFile(file);
  }

  private async share(): Promise<void> {
    if (!this.blob || !this.facts) await this.renderPreview();
    if (!this.blob || !this.facts) {
      this.host.fail?.("Couldn't share the postcard. Try Download PNG.");
      return;
    }
    const filename = postcardFilename(
      this.state.title || this.facts.title,
      this.facts.dateStamp
    );
    const result = await sharePngFile(
      this.blob,
      filename,
      this.state.title || this.facts.title
    );
    if (result === "cancelled") return;
    if (result === "shared") {
      record("share");
      this.host.announce?.("Postcard shared");
      return;
    }
    await this.download();
  }

  private async copy(): Promise<void> {
    if (!this.blob) await this.renderPreview();
    if (!this.blob) {
      this.state = reducePostcard(this.state, {
        type: "fail",
        message: "Couldn't copy the image. Download the PNG instead.",
      });
      this.paintStatus();
      return;
    }
    const result = await copyPngBlob(this.blob);
    if (result === "copied") record("share");
    this.state = reducePostcard(
      this.state,
      result === "copied" ? { type: "copied" } : { type: "copy-blocked" }
    );
    this.paintStatus();
    this.host.announce?.(this.state.message);
  }

  private revokePreview(): void {
    if (!this.previewUrl) return;
    URL.revokeObjectURL(this.previewUrl);
    this.previewUrl = null;
  }
}

function modalMarkup(): string {
  const frames = POSTCARD_FRAMES.map(
    (frame: PostcardFrame) =>
      `<button type="button" class="postcard__frame" data-frame="${frame}" aria-pressed="${frame === "dark" ? "true" : "false"}">${frameLabel(frame)}</button>`
  ).join("");
  return `
    <div class="postcard__backdrop"></div>
    <div class="postcard__panel" role="dialog" aria-modal="true" aria-labelledby="postcard-heading">
      <header class="postcard__header">
        <h2 id="postcard-heading" class="postcard__heading">Save postcard</h2>
        <button class="postcard__close" type="button" aria-label="Close">Close</button>
      </header>
      <div class="postcard__body">
        <div class="postcard__stage">
          <img class="postcard__preview" alt="Postcard preview" />
        </div>
        <div class="postcard__controls">
          <div class="postcard__frames" role="group" aria-label="Frame">${frames}</div>
          <label class="postcard__field">
            <span>Title</span>
            <input id="postcard-title" type="text" maxlength="${POSTCARD_TITLE_MAX}" />
          </label>
          <label class="postcard__field">
            <span>Caption</span>
            <input id="postcard-caption" type="text" maxlength="${POSTCARD_CAPTION_MAX}" placeholder="Add a short note" />
          </label>
          <p class="postcard__status" role="status"></p>
          <div class="postcard__actions">
            <button type="button" class="postcard__download">Download PNG</button>
            <button type="button" class="postcard__copy">Copy image</button>
            <button type="button" class="postcard__share" hidden>Share</button>
          </div>
        </div>
      </div>
    </div>`;
}
