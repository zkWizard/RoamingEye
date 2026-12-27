import {
  CLIP_READY_HOLD_MS,
  clipFilename,
  clipLayout,
  clipShouldHold,
  clipSize,
  containFit,
  coverCrop,
  pickClipMime,
  type ClipLayout,
  type ClipSize,
} from "../lib/clipFrame";
import { TOUR_MARK, wrapCaption } from "../lib/tourRecord";
// Deliberately no import of the app's data modules (lib/legend, lib/timeline):
// a lazy chunk that reaches into them moves rolldown's shared-chunk grouping,
// and once pulled 24 probe modules into the entry chunk (60 -> 76 kB). The
// app hands this chunk the few values it needs instead (ClipContext).

interface YearMonth {
  year: number;
  month: number;
}

/**
 * Records a time-lapse as a video file: the globe as it plays, with what a
 * viewer needs to read it once it has left the app: what they are looking at,
 * the month, the colour scale with its values, where the data comes from, and
 * where to find the rest.
 *
 * Loaded only when a clip is asked for, so the entry chunk carries none of it.
 *
 * Each frame is composed right after the globe renders (the host's frame
 * hook): the WebGL drawing buffer is only readable in the task that drew it,
 * the same constraint the PNG export works under. The composite canvas is
 * streamed to a MediaRecorder. The clip records one playback, from a short
 * hold on its first frame to a hold on its last: when the playback stops, at
 * its end or because the reader paused it, the clip ends and is saved.
 */

export interface ClipCaption {
  title: string;
  subtitle: string;
  month: string;
  /**
   * A short caption: place, view, and date. Story clips leave this off and
   * keep the colour scale and the source line.
   */
  plain?: boolean;
  legend?: {
    measures: string;
    stops: { color: string; at: number }[];
    ticks: { min: string; mid: string; max: string } | null;
  };
  /** Where the data comes from, short enough for one line. */
  cite: string;
  /** The shot line, burned in above the colour scale. */
  line?: string;
  /**
   * Corner mark. Tour recordings pass "RoamingEye". Other clips keep the
   * site name.
   */
  mark?: string;
}

export interface ClipHost {
  /** The globe's canvas. */
  source: HTMLCanvasElement;
  /** Run `draw` after each globe frame renders; returns its removal. */
  onFrame(draw: () => void): () => void;
  /** The caption for the frame being drawn (the month moves). */
  caption(): ClipCaption;
  /** Text and scrim colours for the page's theme. */
  theme(): { fg: string; muted: string; scrim: string; bg: string };
  /** Start the playback the clip records. */
  play(): void;
  isPlaying(): boolean;
  /** Resolves once a playback that started after this call has stopped. */
  playbackEnded(): Promise<void>;
  /** False while the picture on the globe is still loading. */
  ready?(): boolean;
  /** True when the visitor is looking at the whole Earth. */
  fitGlobe?(): boolean;
  /** True when the circle could not start, so the save should stop. */
  failed?(): boolean;
}

/** What a clip is of: its caption, its file name, and how to play it. */
export interface ClipSubject {
  title: string;
  /** Under the title; the layer's measure when not given (lib/legend.ts). */
  subtitle?: string;
  /** The file name's subject: a story id, or the layer id. */
  slug: string;
  play: () => void;
  /** Place name for a short caption. Turns the plain caption on. */
  place?: string;
  /** Whole Earth views keep the full globe inside the frame. */
  wholeEarth?: boolean;
}

/** What the app lends a recording (main.ts); the rest is decided here. */
export interface ClipContext {
  source: HTMLCanvasElement;
  onFrame(draw: () => void): () => void;
  /** The layer's id (the file name's fallback subject) and caption parts. */
  layerId: string;
  measures: string;
  legend?: ClipCaption["legend"];
  cite: string;
  month(): YearMonth;
  /** The month as the dock shows it ("Jun 2023", or "2024" for annual). */
  monthLabel(): string;
  isPlaying(): boolean;
  playbackEnded(): Promise<void>;
  ready?(): boolean;
  failed?(): boolean;
  announce(message: string): void;
  toast(message: string): void;
  version: string;
}

/** A tour recording: the same clip, plus the live shot line and a cancel. */
export interface TourRecording extends ClipContext {
  line(): string;
  signal: AbortSignal;
}

/**
 * Record a playback and download it. Everything a clip needs beyond the frames
 * (the caption, the citation, the theme, the file name, what to say when it
 * cannot) lives here, in the lazily-loaded chunk, so the entry chunk carries
 * only the hook and the signal it lends.
 */
function pageTheme(): { fg: string; muted: string; scrim: string; bg: string } {
  const root = getComputedStyle(document.documentElement);
  const dark = document.documentElement.getAttribute("data-theme") !== "light";
  return {
    fg: root.getPropertyValue("--fg").trim() || "#e8eef7",
    muted: root.getPropertyValue("--muted").trim() || "#8b97ab",
    bg: root.getPropertyValue("--bg").trim() || "#05070d",
    scrim: dark ? "rgba(5, 7, 13, 0.72)" : "rgba(234, 240, 248, 0.78)",
  };
}

function downloadClip(blob: Blob, name: string): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

export type ClipSaveStatus =
  "saved" | "cancelled" | "unsupported" | "nothing" | "failed";

export async function saveClip(
  app: ClipContext,
  subject: ClipSubject,
  options?: { signal?: AbortSignal; quiet?: boolean }
): Promise<ClipSaveStatus> {
  const signal = options?.signal;
  const tell = (message: string): void => {
    if (!options?.quiet) app.toast(message);
  };
  if (signal?.aborted) {
    app.announce("Recording cancelled");
    return "cancelled";
  }
  app.announce(`Recording a video of ${subject.title}`);
  const theme = pageTheme();
  const plain = Boolean(subject.place);
  const base = plain
    ? {
        title: subject.place ?? subject.title,
        subtitle: subject.title,
        cite: app.cite,
        plain: true as const,
      }
    : {
        title: subject.title,
        subtitle: subject.subtitle ?? app.measures,
        legend: app.legend,
        cite: app.cite,
      };
  let from: YearMonth | undefined;
  try {
    const { blob, ext } = await recordClip(
      {
        source: app.source,
        onFrame: app.onFrame,
        caption: () => ({ ...base, month: app.monthLabel() }),
        theme: () => theme,
        play: subject.play,
        isPlaying: () => {
          const playing = app.isPlaying();
          if (playing) from ??= app.month();
          return playing;
        },
        playbackEnded: app.playbackEnded,
        ready: plain ? app.ready : undefined,
        fitGlobe: plain ? () => subject.wholeEarth === true : undefined,
        failed: app.failed,
      },
      { signal }
    );
    if (signal?.aborted) {
      app.announce("Recording cancelled");
      return "cancelled";
    }
    downloadClip(
      blob,
      clipFilename(
        subject.slug,
        from ?? app.month(),
        app.month(),
        app.version,
        ext
      )
    );
    app.announce("Video saved");
    return "saved";
  } catch (err) {
    if (err instanceof ClipCancelledError || signal?.aborted) {
      app.announce("Recording cancelled");
      return "cancelled";
    }
    if (err instanceof ClipUnsupportedError) {
      tell(
        "This browser can't save a video. Chrome, Edge, Firefox, and Safari can."
      );
      return "unsupported";
    }
    if (err instanceof ClipNothingToPlayError) {
      tell("There are no months to play here, so there is nothing to record.");
      return "nothing";
    }
    if (err instanceof ClipOrbitFailedError) {
      tell("The video did not save. Try again.");
      return "failed";
    }
    tell("The video didn't save. Try again.");
    return "failed";
  }
}

export class ClipUnsupportedError extends Error {}
export class ClipNothingToPlayError extends Error {}
export class ClipOrbitFailedError extends Error {}
export class ClipCancelledError extends Error {}

/**
 * Record a tour from its first shot and download it. The shot line and a
 * small RoamingEye mark are burned in. Cancelling (the signal) saves nothing.
 */
export async function saveTour(
  app: TourRecording,
  subject: ClipSubject
): Promise<void> {
  if (app.signal.aborted) return;
  app.announce(`Recording ${subject.title}`);
  const theme = pageTheme();
  const base = {
    title: subject.title,
    subtitle: subject.subtitle ?? app.measures,
    legend: app.legend,
    cite: app.cite,
    mark: TOUR_MARK,
  };
  let from: YearMonth | undefined;
  try {
    const { blob, ext } = await recordClip(
      {
        source: app.source,
        onFrame: app.onFrame,
        caption: () => ({ ...base, month: app.monthLabel(), line: app.line() }),
        theme: () => theme,
        play: subject.play,
        isPlaying: () => {
          const playing = app.isPlaying();
          if (playing) from ??= app.month();
          return playing;
        },
        playbackEnded: app.playbackEnded,
      },
      { playFirst: true, holdStartMs: 0, holdEndMs: 1000, signal: app.signal }
    );
    if (app.signal.aborted) {
      app.announce("Recording cancelled");
      return;
    }
    downloadClip(
      blob,
      clipFilename(
        subject.slug,
        from ?? app.month(),
        app.month(),
        app.version,
        ext
      )
    );
    app.announce("Video saved");
  } catch (err) {
    if (err instanceof ClipCancelledError || app.signal.aborted) {
      app.announce("Recording cancelled");
      return;
    }
    app.toast(
      err instanceof ClipUnsupportedError
        ? "This browser can't record video. Try a current Chrome, Edge, Firefox or Safari."
        : err instanceof ClipNothingToPlayError
          ? "There is nothing to record in this tour."
          : "Couldn't record the video. Try again."
    );
  }
}

export interface ClipResult {
  blob: Blob;
  ext: "mp4" | "webm";
}

export interface RecordClipOptions {
  holdStartMs?: number;
  holdEndMs?: number;
  /**
   * Start the playback before the file opens, so the first frame is the
   * tour and not whatever was on screen. A time-lapse leaves this off and
   * holds the opening month first.
   */
  playFirst?: boolean;
  signal?: AbortSignal;
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(new ClipCancelledError());
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new ClipCancelledError());
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function untilEnded(ended: Promise<void>, signal?: AbortSignal): Promise<void> {
  if (!signal) return ended;
  if (signal.aborted) return Promise.reject(new ClipCancelledError());
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      signal.removeEventListener("abort", onAbort);
      reject(new ClipCancelledError());
    };
    signal.addEventListener("abort", onAbort);
    ended.then(
      () => {
        signal.removeEventListener("abort", onAbort);
        resolve();
      },
      (err: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(err instanceof Error ? err : new Error("Playback failed"));
      }
    );
  });
}

export async function recordClip(
  host: ClipHost,
  {
    holdStartMs = 800,
    holdEndMs = 1600,
    playFirst = false,
    signal,
  }: RecordClipOptions = {}
): Promise<ClipResult> {
  if (signal?.aborted) throw new ClipCancelledError();
  const choice =
    typeof MediaRecorder === "undefined"
      ? null
      : pickClipMime((mime) => MediaRecorder.isTypeSupported(mime));
  if (
    !choice ||
    typeof HTMLCanvasElement.prototype.captureStream !== "function"
  ) {
    throw new ClipUnsupportedError();
  }

  // The caption is set in the app's own faces; make sure they are loaded
  // before the first frame, or it would be drawn in a fallback.
  await Promise.all([
    document.fonts?.load('600 34px "Geist Variable"'),
    document.fonts?.load('500 56px "Geist Mono Variable"'),
    document.fonts?.load('500 18px "Geist Variable"'),
  ]).catch(() => undefined);
  if (signal?.aborted) throw new ClipCancelledError();

  if (host.ready) {
    await waitFor(() => host.ready?.() !== false, 2000, signal);
  }
  if (signal?.aborted) throw new ClipCancelledError();

  // A tour starts before the file opens, so the recording is the flight
  // itself. Fonts are already in, or the first caption would be a fallback.
  let ended: Promise<void> | undefined;
  if (playFirst) {
    ended = host.playbackEnded();
    host.play();
    const started = await waitFor(() => host.isPlaying(), 5000, signal);
    if (signal?.aborted) throw new ClipCancelledError();
    if (!started) throw new ClipNothingToPlayError();
  }

  const size = clipSize(window.innerWidth, window.innerHeight);
  const out = document.createElement("canvas");
  out.width = size.width;
  out.height = size.height;
  const ctx = out.getContext("2d");
  if (!ctx) throw new ClipUnsupportedError();
  const layout = clipLayout(size);
  let heldSince = 0;
  let painted = false;
  const draw = () => {
    const ready = !host.ready || host.ready();
    if (!ready) {
      if (!heldSince) heldSince = performance.now();
      if (
        clipShouldHold(false, performance.now() - heldSince, CLIP_READY_HOLD_MS)
      ) {
        return;
      }
    } else {
      heldSince = 0;
    }
    paintFrame(
      ctx,
      host.source,
      size,
      layout,
      host.caption(),
      host.theme(),
      host.fitGlobe?.() === true
    );
    painted = true;
  };

  // The WebGL buffer is only readable in the frame that drew it. Painting
  // here, outside that frame, records a blank opening picture.
  const unhook = host.onFrame(draw);
  let pictured: boolean;
  try {
    pictured = await waitFor(() => painted, 4000, signal);
  } catch (err) {
    unhook();
    throw err;
  }
  if (!pictured) {
    unhook();
    throw new ClipNothingToPlayError();
  }
  const stream = out.captureStream(30);
  const recorder = new MediaRecorder(stream, {
    mimeType: choice.mime,
    videoBitsPerSecond: 8_000_000,
  });
  const chunks: Blob[] = [];
  recorder.addEventListener("dataavailable", (e) => {
    if (e.data.size) chunks.push(e.data);
  });
  const stopped = new Promise<void>((resolve) =>
    recorder.addEventListener("stop", () => resolve(), { once: true })
  );

  let startedRecording = false;
  try {
    recorder.start(250);
    startedRecording = true;
    if (!playFirst) {
      await wait(holdStartMs, signal);
      ended = host.playbackEnded();
      host.play();
      // A story starts its playback once the camera has arrived (~1.5 s); a
      // layer with nothing to play (a static one) never starts at all.
      const started = await waitFor(
        () => host.isPlaying() || host.failed?.() === true,
        6000,
        signal
      );
      if (host.failed?.()) throw new ClipOrbitFailedError();
      if (!started) throw new ClipNothingToPlayError();
    }
    if (!ended) throw new ClipNothingToPlayError();
    await untilEnded(ended, signal);
    await wait(holdEndMs, signal);
  } finally {
    if (startedRecording && recorder.state !== "inactive") {
      recorder.stop();
      await stopped;
    }
    unhook();
    for (const track of stream.getTracks()) track.stop();
  }
  if (signal?.aborted) throw new ClipCancelledError();
  return {
    blob: new Blob(chunks, { type: choice.mime.split(";")[0] }),
    ext: choice.ext,
  };
}

async function waitFor(
  test: () => boolean,
  ms: number,
  signal?: AbortSignal
): Promise<boolean> {
  const until = performance.now() + ms;
  while (!test()) {
    if (signal?.aborted) throw new ClipCancelledError();
    if (performance.now() > until) return false;
    await wait(100, signal);
  }
  return true;
}

/** Light type and a soft dark shade, so a plain clip reads on any page theme. */
const PLAIN_CLIP_THEME = {
  fg: "#f4f7fb",
  muted: "#d5deea",
  scrim: "rgba(5, 7, 13, 0.62)",
  bg: "#05070d",
};

function paintFrame(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  size: ClipSize,
  l: ClipLayout,
  cap: ClipCaption,
  theme: { fg: string; muted: string; scrim: string; bg: string },
  fitGlobe = false
): void {
  const { width: W, height: H } = size;
  const u = l.unit;
  const ink = cap.plain ? PLAIN_CLIP_THEME : theme;
  ctx.fillStyle = ink.bg;
  ctx.fillRect(0, 0, W, H);
  if (fitGlobe) {
    const fit = containFit(source.width, source.height, size);
    ctx.drawImage(source, fit.dx, fit.dy, fit.dw, fit.dh);
  } else {
    const crop = coverCrop(source.width, source.height, size);
    ctx.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, W, H);
  }

  // Scrims under the text at the top and bottom, so it reads over any
  // imagery; the middle, where the globe is, stays untouched.
  const topH = l.month.y + 40 * u;
  const top = ctx.createLinearGradient(0, 0, 0, topH);
  top.addColorStop(0, ink.scrim);
  top.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, topH);
  const botY = cap.plain
    ? H - Math.round(88 * u)
    : cap.line
      ? l.caption.y - 36 * u
      : l.legend.y - 70 * u;
  const bot = ctx.createLinearGradient(0, botY, 0, H);
  bot.addColorStop(0, "rgba(0,0,0,0)");
  bot.addColorStop(1, ink.scrim);
  ctx.fillStyle = bot;
  ctx.fillRect(0, botY, W, H - botY);

  const sans = '"Geist Variable", system-ui, sans-serif';
  const mono = '"Geist Mono Variable", ui-monospace, monospace';
  ctx.textBaseline = "alphabetic";

  // Title and subtitle, top left.
  ctx.textAlign = "left";
  const titleRoom =
    l.month.align === "right" ? W - 2 * l.margin - 260 * u : W - 2 * l.margin;
  ctx.fillStyle = ink.fg;
  ctx.font = `600 ${l.title.size}px ${sans}`;
  ctx.fillText(fit(ctx, cap.title, titleRoom), l.title.x, l.title.y);
  ctx.fillStyle = ink.muted;
  ctx.font = `400 ${l.title.subtitleSize}px ${sans}`;
  ctx.fillText(
    fit(ctx, cap.subtitle, titleRoom),
    l.title.x,
    l.title.y + l.title.subtitleSize * 1.6
  );

  // The month.
  ctx.textAlign = l.month.align;
  ctx.fillStyle = ink.fg;
  ctx.font = `500 ${l.month.size}px ${mono}`;
  ctx.fillText(cap.month, l.month.x, l.month.y);

  // The shot line, when this frame is part of a tour.
  if (cap.line) {
    ctx.textAlign = "left";
    ctx.fillStyle = ink.fg;
    ctx.font = `500 ${l.caption.size}px ${sans}`;
    const lines = wrapCaption(
      cap.line,
      (sample) => ctx.measureText(sample).width,
      l.caption.room,
      2
    );
    lines.forEach((line, i) => {
      ctx.fillText(line, l.caption.x, l.caption.y + i * l.caption.size * 1.35);
    });
  }

  if (cap.plain) {
    const mark = cap.mark ?? "roamingeye.org";
    ctx.textAlign = "right";
    ctx.fillStyle = ink.fg;
    ctx.font = `600 ${l.credit.size}px ${sans}`;
    ctx.fillText(mark, l.credit.x, l.credit.y);
    ctx.fillStyle = ink.muted;
    ctx.font = `400 ${l.cite.size}px ${mono}`;
    ctx.textAlign = l.cite.align;
    ctx.fillText(fit(ctx, cap.cite, l.cite.room), l.cite.x, l.cite.y);
    return;
  }

  // The colour scale, bottom left: what it measures, the bar, the values.
  if (cap.legend) {
    const { x, y, width, height } = l.legend;
    ctx.textAlign = "left";
    ctx.fillStyle = theme.muted;
    ctx.font = `400 ${Math.round(14 * u)}px ${sans}`;
    ctx.fillText(fit(ctx, cap.legend.measures, width * 1.6), x, y - 10 * u);
    const bar = ctx.createLinearGradient(x, 0, x + width, 0);
    for (const stop of cap.legend.stops) bar.addColorStop(stop.at, stop.color);
    ctx.fillStyle = bar;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, height / 2);
    ctx.fill();
    const ticks = cap.legend.ticks;
    if (ticks) {
      ctx.fillStyle = theme.fg;
      ctx.font = `400 ${Math.round(13 * u)}px ${mono}`;
      const ty = y + height + 18 * u;
      ctx.textAlign = "left";
      ctx.fillText(ticks.min, x, ty);
      ctx.textAlign = "center";
      ctx.fillText(ticks.mid, x + width / 2, ty);
      ctx.textAlign = "right";
      ctx.fillText(ticks.max, x + width, ty);
    }
  }

  // The watermark and the citation, bottom right. A tour passes its own
  // small mark; every other clip keeps the site name.
  const mark = cap.mark ?? "roamingeye.org";
  const markSize = cap.mark ? Math.round(l.credit.size * 0.8) : l.credit.size;
  ctx.textAlign = "right";
  ctx.fillStyle = theme.fg;
  ctx.font = `600 ${markSize}px ${sans}`;
  ctx.fillText(mark, l.credit.x, l.credit.y);
  ctx.fillStyle = theme.muted;
  ctx.font = `400 ${l.cite.size}px ${mono}`;
  ctx.textAlign = l.cite.align;
  ctx.fillText(fit(ctx, cap.cite, l.cite.room), l.cite.x, l.cite.y);
}

/** The text, shortened with an ellipsis until it fits `room` pixels. */
function fit(
  ctx: CanvasRenderingContext2D,
  text: string,
  room: number
): string {
  if (ctx.measureText(text).width <= room) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > room) {
    cut = cut.slice(0, -1);
  }
  return `${cut.trimEnd()}…`;
}
