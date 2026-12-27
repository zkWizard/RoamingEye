/**
 * Share this view sheet. Copy link is the main action. Save postcard
 * reuses the live globe capture, and a missed picture never throws.
 */

import { record } from "../analytics";
import { canNativeShare, shareOrCopy } from "../lib/shareLink";
import { FocusTrap } from "../ui/modal";
import { captureGlobeSnapshotAfterFrame } from "../postcard/postcardCapture";
import {
  canvasToPngBlob,
  composePostcard,
  cropGlobeFromSnapshot,
  cropCloseViewFromSnapshot,
  cropWideViewFromSnapshot,
  downloadPngBlob,
} from "../postcard/postcardCompose";
import { postcardFilename } from "../postcard/postcardMeta";
import {
  COPY_BLOCKED_LABEL,
  COPY_LINK_LABEL,
  LINK_COPIED_LABEL,
  PREVIEW_FALLBACK_LABEL,
  PREVIEW_WAIT_LABEL,
  SAVE_FAILED_LABEL,
  publicViewShareUrl,
  SHARE_REFRESH_MS,
  SHARE_SETTLE_MS,
  sharePreviewUsesCloseCrop,
  sharePreviewUsesWideCrop,
  shareViewCaption,
  xShareIntentUrl,
} from "./shareCopy";
import { placeShareSheet } from "./shareSheetLayout";
import { renderShareSheet } from "./shareSheetMarkup";
import {
  initialShareSheetState,
  reduceShareSheet,
  type ShareSheetState,
} from "./shareSheetState";

export interface ShareSheetFacts {
  place: string;
  layerName: string;
  dateLabel: string;
  dateStamp: string;
  shareUrl: string;
}

export interface ShareSheetHost {
  captureGlobe: () => HTMLCanvasElement | null;
  cameraDistance: () => number;
  facts: () => ShareSheetFacts;
  viewReady?: () => boolean;
  photoSharpening?: () => boolean;
  announce?: (message: string) => void;
  fail?: (message: string) => void;
}

export class ShareSheet {
  private readonly root: HTMLElement;
  private readonly trap = new FocusTrap();
  private state: ShareSheetState = initialShareSheetState();
  private facts: ShareSheetFacts | null = null;
  private blob: Blob | null = null;
  private snapshot: HTMLCanvasElement | null = null;
  private previewUrl: string | null = null;
  private renderToken = 0;
  private refreshedPreview = false;
  private copyTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly onResize = (): void => {
    if (this.state.open) placeShareSheet(this.root);
  };

  constructor(private readonly host: ShareSheetHost) {
    this.root = document.createElement("div");
    this.root.className = "share-sheet";
    this.root.id = "share-sheet";
    this.root.setAttribute("aria-hidden", "true");
    document.body.append(this.root);
    this.bindChrome();
  }

  get isOpen(): boolean {
    return this.state.open;
  }

  open(): void {
    if (this.state.open) this.close();
    this.facts = this.host.facts();
    this.refreshedPreview = false;
    this.state = reduceShareSheet(this.state, { type: "open" });
    this.paint();
    this.root.classList.add("is-open");
    this.root.classList.toggle("has-native-share", canNativeShare());
    this.root.setAttribute("aria-hidden", "false");
    placeShareSheet(this.root);
    const panel = this.root.querySelector<HTMLElement>(".share-sheet__panel");
    if (panel) this.trap.activate(panel);
    const copy =
      this.root.querySelector<HTMLButtonElement>(".share-sheet__copy");
    copy?.focus({ preventScroll: true });
    window.addEventListener("resize", this.onResize);
    void this.renderPreview();
  }

  private async waitForView(
    token: number,
    limitMs: number,
    waitForPhoto: boolean
  ): Promise<void> {
    const ready = this.host.viewReady;
    if (!ready && !waitForPhoto) return;
    const deadline = Date.now() + limitMs;
    while (Date.now() < deadline) {
      if (token !== this.renderToken || !this.state.open) return;
      const cameraReady = ready ? ready() : true;
      const photoReady = !waitForPhoto || !this.host.photoSharpening?.();
      if (cameraReady && photoReady) return;
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 120);
      });
    }
  }

  close(): void {
    if (!this.state.open) return;
    this.state = reduceShareSheet(this.state, { type: "close" });
    this.root.classList.remove("is-open");
    this.root.classList.remove("has-native-share");
    this.root.classList.remove("is-place-preview");
    this.root.setAttribute("aria-hidden", "true");
    this.trap.deactivate();
    this.blob = null;
    this.snapshot = null;
    this.revokePreview();
    window.removeEventListener("resize", this.onResize);
    clearTimeout(this.copyTimer);
  }

  private bindChrome(): void {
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

  private paint(): void {
    if (!this.facts) return;
    const shareUrl = publicViewShareUrl(this.facts.shareUrl);
    this.root.innerHTML = renderShareSheet({
      place: this.facts.place,
      layerName: this.facts.layerName,
      dateLabel: this.facts.dateLabel,
      shareUrl,
      nativeShare: canNativeShare(),
      copyLabel: this.state.copyLabel,
      previewReady: Boolean(this.previewUrl),
    });
    this.bindSheet();
    this.syncPreview();
    this.paintStatus();
    if (this.state.open) placeShareSheet(this.root);
  }

  private bindSheet(): void {
    this.root
      .querySelector(".share-sheet__backdrop")
      ?.addEventListener("click", () => this.close());
    this.root
      .querySelector(".share-sheet__close")
      ?.addEventListener("click", () => this.close());
    this.root
      .querySelector(".share-sheet__copy")
      ?.addEventListener("click", () => {
        void this.copyLink();
      });
    this.root
      .querySelector(".share-sheet__save")
      ?.addEventListener("click", () => {
        void this.savePostcard();
      });
    this.root
      .querySelector(".share-sheet__x")
      ?.addEventListener("click", () => this.shareOnX());
    this.root
      .querySelector(".share-sheet__native")
      ?.addEventListener("click", () => {
        void this.nativeShare();
      });
  }

  private paintStatus(): void {
    const status = this.root.querySelector(".share-sheet__status");
    if (status) status.textContent = this.state.message;
    const wait = this.root.querySelector<HTMLElement>(
      ".share-sheet__preview-wait"
    );
    if (wait) {
      if (this.state.status === "preview-failed") {
        wait.hidden = false;
        wait.textContent = PREVIEW_FALLBACK_LABEL;
      } else {
        wait.hidden = Boolean(this.previewUrl);
        wait.textContent = PREVIEW_WAIT_LABEL;
      }
    }
  }

  private syncPreview(): void {
    const preview = this.root.querySelector<HTMLImageElement>(
      ".share-sheet__preview"
    );
    if (!preview) return;
    if (this.previewUrl) {
      preview.src = this.previewUrl;
      preview.hidden = false;
    } else {
      preview.removeAttribute("src");
      preview.hidden = true;
    }
  }

  private async renderPreview(): Promise<void> {
    if (!this.state.open || !this.facts) return;
    const token = ++this.renderToken;
    this.state = reduceShareSheet(this.state, { type: "preview-start" });
    this.paintStatus();
    try {
      await this.waitForView(token, SHARE_SETTLE_MS, false);
      if (token !== this.renderToken || !this.state.open) return;
      // The camera may still have been flying when the sheet opened. Read
      // the place, caption, and link again now that the view has landed.
      this.facts = this.host.facts();
      this.paint();
      const source = await captureGlobeSnapshotAfterFrame(() =>
        this.host.captureGlobe()
      );
      if (token !== this.renderToken || !this.state.open) return;
      if (!source) {
        this.failPreview();
        return;
      }
      this.snapshot = source;
      const distance = this.host.cameraDistance();
      const wide = sharePreviewUsesWideCrop(distance);
      const close = sharePreviewUsesCloseCrop(distance);
      this.root.classList.toggle("is-place-preview", wide);
      const wrap = this.root.querySelector(".share-sheet__preview-wrap");
      const box =
        wrap instanceof HTMLElement ? wrap.getBoundingClientRect() : null;
      const previewCanvas = close
        ? cropCloseViewFromSnapshot(
            source,
            box?.width || 320,
            box?.height || 140
          )
        : wide
          ? cropWideViewFromSnapshot(
              source,
              box?.width || 320,
              box?.height || 140
            )
          : cropGlobeFromSnapshot(source);
      const previewBlob = await canvasToPngBlob(previewCanvas);
      if (token !== this.renderToken || !this.state.open) return;
      if (!previewBlob) {
        this.failPreview();
        return;
      }
      this.revokePreview();
      this.previewUrl = URL.createObjectURL(previewBlob);
      void this.composePostcardBlob();
      this.state = reduceShareSheet(this.state, { type: "preview-ready" });
      this.syncPreview();
      this.paintStatus();
      if (!this.refreshedPreview && this.host.photoSharpening?.()) {
        this.refreshedPreview = true;
        void this.refreshPreviewWhenReady(token);
      }
    } catch {
      if (token !== this.renderToken || !this.state.open) return;
      this.failPreview();
    }
  }

  private async refreshPreviewWhenReady(token: number): Promise<void> {
    await this.waitForView(token, SHARE_REFRESH_MS, true);
    if (token !== this.renderToken || !this.state.open) return;
    if (this.host.photoSharpening?.()) return;
    if (this.host.viewReady && !this.host.viewReady()) return;
    void this.renderPreview();
  }

  private failPreview(): void {
    this.state = reduceShareSheet(this.state, {
      type: "preview-failed",
      message: PREVIEW_FALLBACK_LABEL,
    });
    this.paintStatus();
  }

  private async copyLink(): Promise<void> {
    if (!this.facts) return;
    const url = publicViewShareUrl(this.facts.shareUrl);
    try {
      await navigator.clipboard.writeText(url);
      this.state = reduceShareSheet(this.state, { type: "copied" });
      this.paintCopyLabel();
      this.paintStatus();
      this.host.announce?.("Link copied");
      record("share");
      clearTimeout(this.copyTimer);
      this.copyTimer = setTimeout(() => {
        this.state = reduceShareSheet(this.state, { type: "copy-reset" });
        this.paintCopyLabel();
        this.paintStatus();
      }, 1600);
    } catch {
      this.state = reduceShareSheet(this.state, {
        type: "copy-blocked",
        message: COPY_BLOCKED_LABEL,
      });
      this.paintStatus();
      this.paintCopyLabel();
      const field =
        this.root.querySelector<HTMLInputElement>(".share-sheet__url");
      field?.focus();
      field?.select();
    }
  }

  private paintCopyLabel(): void {
    const button = this.root.querySelector(".share-sheet__copy");
    if (button) button.textContent = this.state.copyLabel || COPY_LINK_LABEL;
    button?.classList.toggle(
      "share-sheet__copy--copied",
      this.state.copyLabel === LINK_COPIED_LABEL
    );
    this.root.classList.toggle(
      "is-copy-blocked",
      this.state.status === "copy-blocked"
    );
  }

  private async composePostcardBlob(): Promise<Blob | null> {
    if (!this.facts || !this.snapshot) return null;
    try {
      const close = sharePreviewUsesCloseCrop(this.host.cameraDistance());
      const framed = close
        ? cropCloseViewFromSnapshot(
            this.snapshot,
            this.snapshot.width,
            Math.round(this.snapshot.width * 0.62)
          )
        : this.snapshot;
      const canvas = composePostcard({
        source: framed,
        sourceWidth: framed.width,
        sourceHeight: framed.height,
        frame: "dark",
        title: this.facts.place,
        layerName: this.facts.layerName,
        dateLabel: this.facts.dateLabel,
        caption: "",
      });
      const blob = await canvasToPngBlob(canvas);
      this.blob = blob;
      return blob;
    } catch {
      return null;
    }
  }

  private async savePostcard(): Promise<void> {
    if (!this.facts) return;
    try {
      if (!this.snapshot) await this.renderPreview();
      if (!this.blob) await this.composePostcardBlob();
      if (!this.blob) {
        this.state = reduceShareSheet(this.state, {
          type: "save-failed",
          message: SAVE_FAILED_LABEL,
        });
        this.paintStatus();
        this.host.fail?.(SAVE_FAILED_LABEL);
        return;
      }
      downloadPngBlob(
        this.blob,
        postcardFilename(this.facts.place, this.facts.dateStamp)
      );
      this.state = reduceShareSheet(this.state, { type: "saved" });
      this.paintStatus();
      this.host.announce?.("Postcard saved");
      record("share");
    } catch {
      this.state = reduceShareSheet(this.state, {
        type: "save-failed",
        message: SAVE_FAILED_LABEL,
      });
      this.paintStatus();
      this.host.fail?.(SAVE_FAILED_LABEL);
    }
  }

  private shareOnX(): void {
    if (!this.facts) return;
    const caption = shareViewCaption({
      place: this.facts.place,
      layerName: this.facts.layerName,
      dateLabel: this.facts.dateLabel,
    });
    const href = xShareIntentUrl(caption, this.facts.shareUrl);
    window.open(href, "_blank", "noopener,noreferrer");
    record("share");
  }

  private async nativeShare(): Promise<void> {
    if (!this.facts) return;
    const url = publicViewShareUrl(this.facts.shareUrl);
    const title = shareViewCaption({
      place: this.facts.place,
      layerName: this.facts.layerName,
      dateLabel: this.facts.dateLabel,
    });
    const result = await shareOrCopy(url, title);
    if (result === "cancelled" || result === "prompted") return;
    record("share");
    this.host.announce?.(result === "shared" ? "Shared" : "Link copied");
  }

  private revokePreview(): void {
    if (!this.previewUrl) return;
    URL.revokeObjectURL(this.previewUrl);
    this.previewUrl = null;
  }
}
