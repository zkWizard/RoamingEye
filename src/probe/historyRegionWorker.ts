import {
  fetchHistoryImage,
  HISTORY_ATTEMPT_MS,
  HISTORY_RATE_LIMIT_WAIT_MS,
  HISTORY_RETRY_WAIT_MS,
} from "../lib/historyPace";
import {
  fetchBlob,
  HttpError,
  isAbortError,
  isDefinitiveStatus,
} from "../lib/net";
import { classifyProbeLoadFailure } from "../lib/probeRetrievalFailure";
import type { Rgb } from "../lib/probe";
import { sampleRegionMonth, type RegionSamplePixel } from "./regionMonthSample";

interface StartMessage {
  type: "start";
  jobs: { index: number; url: string }[];
  pixels: RegionSamplePixel[];
  lut: Rgb[];
  snowWater: boolean;
  concurrency: number;
}

interface AbortMessage {
  type: "abort";
}

type WorkerRequest = StartMessage | AbortMessage;

let runId = 0;
let abortRun: AbortController | null = null;

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const message = event.data;
  if (message.type === "abort") {
    abortRun?.abort();
    return;
  }
  if (message.type !== "start") return;
  abortRun?.abort();
  const mine = ++runId;
  const controller = new AbortController();
  abortRun = controller;
  if (!canDecodeHistory()) {
    self.postMessage({
      type: "error",
      message: "History sample canvas unavailable",
    });
    return;
  }
  void runSample(message, controller.signal, mine);
};

function canDecodeHistory(): boolean {
  if (typeof OffscreenCanvas === "undefined") return false;
  try {
    const canvas = new OffscreenCanvas(1, 1);
    return canvas.getContext("2d") !== null;
  } catch {
    return false;
  }
}

interface HistoryValuePost {
  type: "value";
  index: number;
  value: number | null;
  validFraction: number;
  loadFailure?: ReturnType<typeof classifyProbeLoadFailure>;
}

async function runSample(
  message: StartMessage,
  signal: AbortSignal,
  mine: number
): Promise<void> {
  let cursor = 0;
  const workerCount = Math.max(
    1,
    Math.min(message.concurrency, message.jobs.length)
  );
  const batch: HistoryValuePost[] = [];
  let posted = 0;
  let flushTimer: ReturnType<typeof setTimeout> | undefined;
  const flush = (): void => {
    if (flushTimer !== undefined) {
      clearTimeout(flushTimer);
      flushTimer = undefined;
    }
    if (batch.length === 0 || signal.aborted || mine !== runId) {
      batch.length = 0;
      return;
    }
    const results = batch.splice(0, batch.length);
    self.postMessage({ type: "values", results });
  };
  const queue = (result: HistoryValuePost): void => {
    if (signal.aborted || mine !== runId) return;
    batch.push(result);
    posted += 1;
    // The first month can name the area right away. Later months travel
    // together so the card is not waiting on one message per month.
    if (posted === 1 || batch.length >= 10) {
      flush();
      return;
    }
    flushTimer ??= setTimeout(flush, 32);
  };
  const load = (url: string): Promise<Blob> =>
    fetchHistoryImage(
      url,
      signal,
      () =>
        fetchBlob(url, {
          signal,
          retries: 0,
          timeoutMs: HISTORY_ATTEMPT_MS,
          priority: "high",
        }),
      {
        isAborted: (err) => signal.aborted || isAbortError(err),
        isDefinitive: (err) =>
          err instanceof HttpError && isDefinitiveStatus(err.status),
        retryDelay: (err) =>
          err instanceof HttpError && err.status === 429
            ? HISTORY_RATE_LIMIT_WAIT_MS
            : HISTORY_RETRY_WAIT_MS,
      }
    );

  const worker = async (): Promise<void> => {
    while (cursor < message.jobs.length) {
      if (signal.aborted || mine !== runId) return;
      const job = message.jobs[cursor++];
      if (!job) return;
      try {
        const blob = await load(job.url);
        const sampled = await readMonth(blob, message);
        if (signal.aborted || mine !== runId) return;
        queue({
          type: "value",
          index: job.index,
          value: sampled.value,
          validFraction: sampled.validFraction,
        });
      } catch (err) {
        if (signal.aborted || mine !== runId) return;
        // A timeout or a dropped picture can reject as an abort even when
        // the visitor did not close the chart. That month is a gap, and
        // this lane keeps going.
        if (isAbortError(err) && !signal.aborted) {
          queue({
            type: "value",
            index: job.index,
            value: null,
            validFraction: 0,
            loadFailure: "transport-failed",
          });
          continue;
        }
        if (isDecodeFailure(err)) throw err;
        queue({
          type: "value",
          index: job.index,
          value: null,
          validFraction: 0,
          loadFailure: classifyProbeLoadFailure(err),
        });
      }
    }
  };

  try {
    await Promise.all(Array.from({ length: workerCount }, worker));
    if (signal.aborted || mine !== runId) return;
    flush();
    self.postMessage({ type: "done" });
  } catch (err) {
    if (signal.aborted || mine !== runId) return;
    flush();
    self.postMessage({
      type: "error",
      message: err instanceof Error ? err.message : "History sample failed",
    });
  }
}

class DecodeError extends Error {
  override name = "DecodeError";
}

function isDecodeFailure(err: unknown): boolean {
  return err instanceof DecodeError;
}

async function readMonth(
  blob: Blob,
  message: StartMessage
): Promise<{ value: number | null; validFraction: number }> {
  const bitmap = await createImageBitmap(blob);
  try {
    let canvas: OffscreenCanvas;
    try {
      canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    } catch {
      throw new DecodeError("History sample canvas unavailable");
    }
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new DecodeError("History sample canvas unavailable");
    ctx.drawImage(bitmap, 0, 0);
    let image: ImageData;
    try {
      image = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    } catch {
      throw new DecodeError("History sample canvas unavailable");
    }
    return sampleRegionMonth({
      data: image.data,
      width: bitmap.width,
      pixels: message.pixels,
      lut: message.lut,
      snowWater: message.snowWater,
    });
  } finally {
    bitmap.close();
  }
}
