/**
 * Featured Discover cards open a ready view. Copy and camera targets stay
 * here so the first globe script does not have to carry them.
 */

import { closeExperiences } from "./experienceExclusive";
import type { DiscoverViewControl } from "./discoverCopy";
import { surfaceWaterView, wholeEarthView } from "../lib/search/topicFly";
import {
  SNOW_WATER_SHOWCASE_DISTANCE,
  SNOW_WATER_SHOWCASE_LAT,
  SNOW_WATER_SHOWCASE_LON,
  snowWaterShowcaseMonth,
} from "../lib/snowWaterTimeline";
import type { LayerId, YearMonth } from "../lib/timeline";
import { WATER_SHOWCASE_MONTH } from "../lib/waterTimeline";

export const DISCOVER_TOUR_ID = "earth-in-a-minute";

export interface DiscoverGaze {
  pitch: number;
  heading: number;
}

export interface DiscoverViewHost {
  dismissWelcome(): void;
  showLayer(id: LayerId): void;
  showDate(ym: YearMonth): void;
  showLatest(): void;
  flyTo(lat: number, lon: number, distance: number, gaze: DiscoverGaze): void;
  openThenNow(presetId: string): void;
  announce(message: string): void;
}

export interface DiscoverLayerView {
  readonly kind: "layer";
  readonly layer: LayerId;
  readonly date?: YearMonth;
  readonly latest?: boolean;
  readonly lat: number;
  readonly lon: number;
  readonly distance: number;
  readonly pitch: number;
  readonly heading: number;
  readonly announce: string;
}

export interface DiscoverTourView {
  readonly kind: "tour";
  readonly tourId: string;
  readonly announce: string;
}

export interface DiscoverChangeView {
  readonly kind: "then-now";
  readonly presetId: string;
  readonly announce: string;
}

export type DiscoverView =
  DiscoverLayerView | DiscoverTourView | DiscoverChangeView;

const europeNight = {
  lat: 48.5,
  lon: 10.5,
  distance: 1.82,
  pitch: 18,
  heading: 0,
} as const;

const rockiesSnow = {
  lat: SNOW_WATER_SHOWCASE_LAT,
  lon: SNOW_WATER_SHOWCASE_LON,
  distance: SNOW_WATER_SHOWCASE_DISTANCE,
  pitch: 22,
  heading: 8,
} as const;

const lakesView = surfaceWaterView();
const rainWorld = wholeEarthView();
const snowMonth = snowWaterShowcaseMonth();

export const DISCOVER_VIEWS: Record<DiscoverViewControl, DiscoverView> = {
  minute: {
    kind: "tour",
    tourId: DISCOVER_TOUR_ID,
    announce: "See Earth in one minute.",
  },
  nightlights: {
    kind: "layer",
    layer: "nightlights",
    date: { year: 2016, month: 1 },
    ...europeNight,
    announce: "Night lights over Europe.",
  },
  lakes: {
    kind: "layer",
    layer: "water",
    date: {
      year: WATER_SHOWCASE_MONTH.year,
      month: WATER_SHOWCASE_MONTH.month,
    },
    lat: lakesView.lat,
    lon: lakesView.lon,
    distance: lakesView.distance,
    pitch: 0,
    heading: 0,
    announce: "Lake Michigan and the nearby lakes.",
  },
  rain: {
    kind: "layer",
    layer: "precip",
    latest: true,
    lat: rainWorld.lat,
    lon: rainWorld.lon,
    distance: rainWorld.distance,
    pitch: 0,
    heading: 0,
    announce: "Rain and snow today around the world.",
  },
  snowpack: {
    kind: "layer",
    layer: "swe",
    date: { year: snowMonth.year, month: snowMonth.month },
    lat: rockiesSnow.lat,
    lon: rockiesSnow.lon,
    distance: rockiesSnow.distance,
    pitch: rockiesSnow.pitch,
    heading: rockiesSnow.heading,
    announce: "Mountain snowpack in the Rockies.",
  },
  change: {
    kind: "then-now",
    presetId: "lake-mead",
    announce: "Lake Mead then and now.",
  },
};

async function pressSelector(selector: string): Promise<void> {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const el = document.querySelector<HTMLElement>(selector);
    if (el) {
      el.click();
      return;
    }
    await new Promise((resolve) => window.setTimeout(resolve, 50));
  }
}

async function startHeadlineTour(tourId: string): Promise<void> {
  const { writeLinkedHash } = await import("../lib/shareLink");
  writeLinkedHash({ tour: tourId }, ["wonder"]);
  await pressSelector("#tours-open");
}

export async function openDiscoverView(
  control: DiscoverViewControl,
  host: DiscoverViewHost
): Promise<void> {
  const view = DISCOVER_VIEWS[control];
  host.dismissWelcome();
  closeExperiences();
  if (view.kind === "tour") {
    host.announce(view.announce);
    await startHeadlineTour(view.tourId);
    return;
  }
  if (view.kind === "then-now") {
    host.announce(view.announce);
    host.openThenNow(view.presetId);
    return;
  }
  host.showLayer(view.layer);
  if (view.latest) host.showLatest();
  else if (view.date) host.showDate(view.date);
  host.flyTo(view.lat, view.lon, view.distance, {
    pitch: view.pitch,
    heading: view.heading,
  });
  host.announce(view.announce);
}
