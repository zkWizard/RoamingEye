import { metresAboveEllipsoid } from "../lib/cameraZoom";
import { greatCircleDistance } from "../lib/geo";
import { formatLocalClock, offsetFromLongitude } from "../lib/zoneClock";
import { LAST_GOOD_FEEDS, loadJsonWithLastGood } from "../lib/lastGood";
import { fetchJson, isAbortError } from "../lib/net";
import {
  candidatesFromBundles,
  cityUnderView,
  listNearHere,
  nearHereAsChip,
  nearHereListRadiusKm,
  openMeteoPlaceUrl,
  parsePlaceWeather,
  shouldOfferNearHere,
  type NearFocus,
} from "../lib/nearHere";
import {
  NEAR_KIND_LABEL,
  NearHerePanel,
  type NearHereRow,
} from "../ui/NearHerePanel";

/**
 * Near here loads on the first look, not at boot. It reads catalogs the
 * overlays already know how to load, plus one Open-Meteo call for the
 * temperature, the sky, and the local clock.
 */

export interface NearPin {
  id: string;
  title: string;
  lat: number;
  lon: number;
  /** Stay on a tapped marker until its card closes. */
  lock: boolean;
}

export interface NearHereHost {
  welcomeBlocked(): boolean;
  view(): { lat: number; lon: number; distance: number };
  pinned(): NearPin | null;
  clearPin(): void;
  sources(): readonly object[];
  flyTo(lat: number, lon: number): void;
}

interface ReadableSource {
  ensureLoaded?: () => Promise<void>;
  nearbyBundle?: () => unknown;
}

let panel: NearHerePanel | undefined;
let hostRef: NearHereHost | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
let generation = 0;
let weatherAbort: AbortController | undefined;
let weatherKey = "";
/** The clock line the weather answer named, for the place weatherKey names. */
let weatherClock = "";
let weatherLine = "Checking the local weather…";
let weatherUpdatedAt: number | null = null;
let openKey = "";
let dismissedKey: string | null = null;
let watchingInsights = false;

export function syncNearHere(host: NearHereHost): void {
  hostRef = host;
  panel ??= createPanel();
  watchPlaceInsights();
  watchStudyPhoto();
  clearTimeout(timer);
  timer = setTimeout(() => {
    void refresh(host);
  }, 280);
}

function createPanel(): NearHerePanel {
  const next = new NearHerePanel();
  next.onClose = () => {
    dismissedKey = openKey;
    next.hide();
  };
  next.onFly = (row) => {
    dismissedKey = null;
    hostRef?.clearPin();
    hostRef?.flyTo(row.lat, row.lon);
  };
  return next;
}

function watchPlaceInsights(): void {
  if (watchingInsights) return;
  const insights = document.querySelector("#place-insights");
  if (!insights) return;
  watchingInsights = true;
  new MutationObserver(() => {
    if (hostRef) syncNearHere(hostRef);
  }).observe(insights, { attributes: true, attributeFilter: ["class"] });
}

let watchingStudy = false;

/** The close-up chip is already on the page. A phone list folds while it shows. */
function studyCloseUp(): boolean {
  return (
    document.getElementById("study-chip")?.classList.contains("is-visible") ===
    true
  );
}

function watchStudyPhoto(): void {
  if (watchingStudy) return;
  const chip = document.getElementById("study-chip");
  if (!chip) return;
  watchingStudy = true;
  new MutationObserver(() => {
    if (hostRef) syncNearHere(hostRef);
  }).observe(chip, { attributes: true, attributeFilter: ["class"] });
}

function focusKey(lat: number, lon: number): string {
  return `${lat.toFixed(1)},${lon.toFixed(1)}`;
}

function phone(): boolean {
  return window.matchMedia("(max-width: 540px), (max-height: 460px)").matches;
}

/** The upright phone sheet. A short landscape window keeps the wide list. */
function compactPhone(): boolean {
  return window.matchMedia("(max-width: 540px)").matches;
}

function insightsCoveringPhone(): boolean {
  if (!phone()) return false;
  return document.querySelector(".place-insights.is-open") !== null;
}

async function readBundles(sources: readonly object[]): Promise<unknown[]> {
  const bundles: unknown[] = [];
  await Promise.all(
    sources.map(async (source) => {
      const shell = source as ReadableSource;
      try {
        await shell.ensureLoaded?.();
      } catch (error) {
        console.warn("RoamingEye: nearby data failed", error);
      }
      try {
        bundles.push(shell.nearbyBundle?.() ?? null);
      } catch (error) {
        console.warn("RoamingEye: nearby data failed", error);
        bundles.push(null);
      }
    })
  );
  return bundles;
}

async function refresh(host: NearHereHost): Promise<void> {
  const gen = ++generation;
  const view = host.view();
  const altitudeM = metresAboveEllipsoid(view.distance, view.lat);
  let pin = host.pinned();
  if (pin && !pin.lock) {
    const awayKm =
      greatCircleDistance(pin.lat, pin.lon, view.lat, view.lon) / 1000;
    if (awayKm > 120) {
      host.clearPin();
      pin = null;
    }
  }
  const tapped = pin !== null;
  if (
    host.welcomeBlocked() ||
    insightsCoveringPhone() ||
    !shouldOfferNearHere({ welcome: false, altitudeM, tapped })
  ) {
    panel?.hide();
    return;
  }
  const lat = pin?.lat ?? view.lat;
  const lon = pin?.lon ?? view.lon;
  const key = focusKey(lat, lon);
  if (dismissedKey === key) {
    panel?.hide();
    return;
  }
  openKey = key;
  const rounded = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  if (weatherKey !== rounded) {
    weatherUpdatedAt = null;
    panel?.setWeatherUpdatedAt(null);
  }
  const guessedTime = formatLocalClock(Date.now(), offsetFromLongitude(lon));
  // The weather answer names the real time zone. The longitude guess is only
  // good until it arrives (Paris is an hour off it, India half an hour).
  const clockNow = () =>
    `Local time ${weatherKey === rounded && weatherClock ? weatherClock : guessedTime}`;
  const weatherNow = () =>
    weatherKey === rounded ? weatherLine : "Checking the local weather…";
  const closeUp = studyCloseUp();
  const asChip = nearHereAsChip({
    compactPhone: compactPhone(),
    altitudeM,
    studyCloseUp: closeUp,
  });
  const panelKey = asChip && closeUp ? `${key}:study` : key;
  panel?.show({
    place: pin?.title ?? "This view",
    localTime: clockNow(),
    weather: weatherNow(),
    items: [],
    empty: null,
    chip: asChip,
    focusKey: panelKey,
  });
  void loadWeather(lat, lon);

  const stale = () =>
    gen !== generation || dismissedKey === key || host.welcomeBlocked();
  const showList = (bundles: readonly unknown[]) => {
    const candidates = candidatesFromBundles(bundles);
    const named = pin ? null : cityUnderView(lat, lon, candidates);
    const focus: NearFocus = {
      lat,
      lon,
      title: pin?.title ?? named?.title ?? "This view",
      id: pin?.id ?? named?.id,
      kind: pin ? undefined : named ? "city" : undefined,
    };
    const radius = nearHereListRadiusKm(altitudeM, tapped);
    const items =
      radius === null ? [] : listNearHere(focus, radius, candidates);
    const rows: NearHereRow[] = items.map((item) => ({
      id: item.id,
      kindLabel: NEAR_KIND_LABEL[item.kind],
      title: item.title,
      detail: item.detail,
      distanceWords: item.distanceWords,
      lat: item.lat,
      lon: item.lon,
    }));
    panel?.show({
      place: focus.title,
      localTime: clockNow(),
      weather: weatherNow(),
      items: rows,
      empty: rows.length === 0 ? "Nothing else nearby right now." : null,
      chip: asChip,
      focusKey: panelKey,
    });
  };

  const sources = host.sources() as (ReadableSource & { id?: string })[];
  // Active fires are a worldwide tile fetch. Cities, quakes, volcanoes, and
  // storms are one file each, so the list can open before the hot spots land.
  const quick = sources.filter((source) => source.id !== "fires");
  const slow = sources.filter((source) => source.id === "fires");
  let bundles: unknown[] = [];
  try {
    bundles = await readBundles(quick);
  } catch (error) {
    console.warn("RoamingEye: nearby data failed", error);
  }
  if (stale()) return;
  showList(bundles);
  if (slow.length === 0) return;
  try {
    const fires = await readBundles(slow);
    if (stale()) return;
    showList([...bundles, ...fires]);
  } catch (error) {
    console.warn("RoamingEye: nearby data failed", error);
  }
}

async function loadWeather(lat: number, lon: number): Promise<void> {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  if (key === weatherKey) return;
  weatherKey = key;
  weatherClock = "";
  weatherLine = "Checking the local weather…";
  weatherAbort?.abort();
  const abort = new AbortController();
  weatherAbort = abort;
  try {
    const hit = await loadJsonWithLastGood({
      feed: LAST_GOOD_FEEDS.openMeteo,
      cacheKey: `open-meteo:place:${key}`,
      urls: [openMeteoPlaceUrl(lat, lon)],
      fetchJson: (url) =>
        fetchJson<unknown>(url, {
          signal: abort.signal,
          retries: 1,
          timeoutMs: 8000,
        }),
      accept: (body) => parsePlaceWeather(body),
    });
    if (abort.signal.aborted || weatherKey !== key) return;
    const weather = hit.data;
    weatherLine = weather.phrase;
    weatherUpdatedAt = weather.updatedAt;
    weatherClock =
      weather.offsetHours === null
        ? ""
        : formatLocalClock(Date.now(), weather.offsetHours);
    panel?.setWeather(
      weatherLine,
      weatherClock ? `Local time ${weatherClock}` : undefined
    );
    panel?.setWeatherUpdatedAt(weatherUpdatedAt);
  } catch (error) {
    if (isAbortError(error) || abort.signal.aborted) return;
    if (weatherKey !== key) return;
    weatherKey = "";
    weatherLine = "Weather is not available right now.";
    weatherUpdatedAt = null;
    console.warn("RoamingEye: place weather failed", error);
    panel?.setWeather(weatherLine);
    panel?.setWeatherUpdatedAt(null);
  }
}
