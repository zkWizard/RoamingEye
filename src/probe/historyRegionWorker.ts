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
  void runSample(message, controller.signal, mine);
};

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
        if (signal.aborted || isAbortError(err) || mine !== runId) return;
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

async function readMonth(
  blob: Blob,
  message: StartMessage
): Promise<{ value: number | null; validFraction: number }> {
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("History sample canvas unavailable");
    ctx.drawImage(bitmap, 0, 0);
    const image = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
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
