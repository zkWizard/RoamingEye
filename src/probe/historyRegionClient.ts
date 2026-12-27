import type { Rgb } from "../lib/probe";
import type { ProbeMonthLoadFailure } from "../lib/probeRetrievalFailure";
import type { RegionSamplePixel } from "./regionMonthSample";

export interface HistoryRegionJob {
  index: number;
  url: string;
}

export interface HistoryRegionValue {
  index: number;
  value: number | null;
  validFraction: number;
  loadFailure?: ProbeMonthLoadFailure;
}

/**
 * Read a drawn history off the globe thread. The globe can keep flying
 * while each month's small picture is fetched and averaged.
 */
export function sampleHistoryRegionInWorker(input: {
  jobs: HistoryRegionJob[];
  pixels: RegionSamplePixel[];
  lut: Rgb[];
  snowWater: boolean;
  concurrency: number;
  signal?: AbortSignal;
  onValue: (result: HistoryRegionValue) => void;
}): Promise<void> {
  if (typeof Worker === "undefined") {
    return Promise.reject(new Error("History worker unavailable"));
  }
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL("./historyRegionWorker.ts", import.meta.url),
      { type: "module" }
    );
    let settled = false;
    const finish = (error?: unknown): void => {
      if (settled) return;
      settled = true;
      input.signal?.removeEventListener("abort", onAbort);
      worker.terminate();
      if (error) reject(error);
      else resolve();
    };
    const onAbort = (): void => {
      worker.postMessage({ type: "abort" });
      finish(new DOMException("aborted", "AbortError"));
    };
    if (input.signal?.aborted) {
      finish(new DOMException("aborted", "AbortError"));
      return;
    }
    input.signal?.addEventListener("abort", onAbort);
    worker.onmessage = (event: MessageEvent) => {
      const message = event.data as
        | {
            type: "value";
            index: number;
            value: number | null;
            validFraction: number;
            loadFailure?: ProbeMonthLoadFailure;
          }
        | { type: "values"; results: HistoryRegionValue[] }
        | { type: "done" }
        | { type: "error"; message: string };
      if (message.type === "value") {
        input.onValue(message);
        return;
      }
      if (message.type === "values") {
        for (const result of message.results) input.onValue(result);
        return;
      }
      if (message.type === "done") {
        finish();
        return;
      }
      if (message.type === "error") {
        finish(new Error(message.message));
      }
    };
    worker.onerror = () => {
      finish(new Error("History worker failed"));
    };
    worker.postMessage({
      type: "start",
      jobs: input.jobs,
      pixels: input.pixels,
      lut: input.lut,
      snowWater: input.snowWater,
      concurrency: input.concurrency,
    });
  });
}
