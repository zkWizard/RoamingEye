/**
 * Warm the next few visitor playback frames. Loaded with the Play UI so the
 * entry chunk does not carry the queue.
 */

import type { Texture } from "three";
import { rainFetchDate } from "../lib/rainTimeline";
import { loadAbortableTexture } from "../lib/textures";
import {
  gibsWmsUrl,
  type GibsImageOptions,
  type LayerConfig,
  type YearMonth,
} from "../lib/timeline";

const GLOBE_IMAGE = { format: "image/png", transparent: true } as const;

export interface PlayWarmTarget {
  readonly preview: GibsImageOptions;
  readonly prefetchConcurrency: number;
  keyFor(layer: LayerConfig, ym: YearMonth): string;
  previewCached(key: string): boolean;
  previewBusy(key: string): boolean;
  markWarm(key: string, token: object): void;
  clearWarm(key: string, token: object): void;
  keepWarm(
    layer: LayerConfig,
    key: string,
    texture: Texture,
    alive: () => boolean
  ): Promise<void>;
  warmMissed(key: string): void;
  onWarmStop(stop: () => void): void;
}

function pictureDate(layer: LayerConfig, ym: YearMonth): YearMonth {
  return layer.id === "precip" ? rainFetchDate(ym) : ym;
}

interface WarmJob {
  layer: LayerConfig;
  ym: YearMonth;
  key: string;
  url: string;
  abort: AbortController;
  token: object;
}

/**
 * Keep downloads that are still wanted, and add only the new ones. A later
 * frame, a pause, or a layer switch drops what the run no longer needs.
 */
export function createPlayWarmer(target: PlayWarmTarget): {
  warm(layer: LayerConfig, months: YearMonth[]): void;
  stop(): void;
} {
  const inflight = new Map<string, WarmJob>();
  let wanted = new Set<string>();
  let pending: {
    layer: LayerConfig;
    ym: YearMonth;
    key: string;
    url: string;
  }[] = [];
  let active = 0;
  let stopped = false;

  const stop = (): void => {
    stopped = true;
    wanted = new Set();
    pending = [];
    for (const job of inflight.values()) job.abort.abort();
    inflight.clear();
  };

  target.onWarmStop(stop);

  const pump = (): void => {
    if (stopped) return;
    const limit = Math.max(1, target.prefetchConcurrency);
    while (active < limit && pending.length > 0) {
      const next = pending.shift();
      if (!next) return;
      if (!wanted.has(next.key) || inflight.has(next.key)) continue;
      if (target.previewCached(next.key)) continue;
      if (target.previewBusy(next.key)) continue;
      const abort = new AbortController();
      const token = {};
      const job: WarmJob = { ...next, abort, token };
      inflight.set(next.key, job);
      target.markWarm(next.key, token);
      active++;
      loadAbortableTexture(next.url, {
        signal: abort.signal,
        retries: 0,
        priority: "low",
      })
        .then((texture) =>
          target.keepWarm(
            next.layer,
            next.key,
            texture,
            () =>
              !stopped && wanted.has(next.key) && inflight.get(next.key) === job
          )
        )
        .catch(() => {
          target.warmMissed(next.key);
        })
        .finally(() => {
          target.clearWarm(next.key, token);
          if (inflight.get(next.key) === job) inflight.delete(next.key);
          active--;
          pump();
        });
    }
  };

  return {
    warm(layer, months) {
      stopped = false;
      const nextWanted = new Set<string>();
      const nextPending: typeof pending = [];
      for (const ym of months) {
        const picture = pictureDate(layer, ym);
        const key = target.keyFor(layer, picture);
        if (nextWanted.has(key)) continue;
        nextWanted.add(key);
        if (target.previewCached(key)) continue;
        if (inflight.has(key)) continue;
        if (target.previewBusy(key)) continue;
        nextPending.push({
          layer,
          ym,
          key,
          url: gibsWmsUrl(layer, picture, {
            ...target.preview,
            ...GLOBE_IMAGE,
          }),
        });
      }
      for (const [key, job] of inflight) {
        if (nextWanted.has(key)) continue;
        job.abort.abort();
        inflight.delete(key);
        target.clearWarm(key, job.token);
      }
      wanted = nextWanted;
      pending = nextPending;
      pump();
    },
    stop,
  };
}
