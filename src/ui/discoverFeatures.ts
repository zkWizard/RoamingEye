/**
 * Discover experiences stay off the first globe. Hosts are stored when
 * the globe starts, and each drawer loads on the first open or when
 * Discover opens.
 */

import type { AuroraHost } from "../aurora/boot";
import type { DayNightHost } from "./dayNightPanel";
import type { CountryExplorerHost } from "../features/countries/drawer";
import type { WonderLayerHost } from "../features/wonders/layer";
import type { HappeningNowHost } from "../happeningNow/drawer";
import type { WhereToGoHost } from "../whereToGo/drawer";
import type { WorldClocksHost } from "../worldClocks/panel";
import type { DiscoverControl, DiscoverViewControl } from "./discoverCopy";
import { isDiscoverView } from "./discoverCopy";

export interface DiscoverFeatureHosts {
  happening: HappeningNowHost;
  countries: CountryExplorerHost;
  wonders: WonderLayerHost;
  clocks: WorldClocksHost;
  lights: AuroraHost;
  whereToGo: WhereToGoHost;
  dayNight: DayNightHost;
  openFeatured: (control: DiscoverViewControl) => void;
}

let hosts: DiscoverFeatureHosts | undefined;
let hostsWait: Promise<DiscoverFeatureHosts> | undefined;
let resolveHosts: ((value: DiscoverFeatureHosts) => void) | undefined;
let happeningReady: Promise<void> | undefined;
let countriesReady: Promise<void> | undefined;
let wondersReady: Promise<void> | undefined;
let clocksReady: Promise<void> | undefined;
let lightsReady: Promise<void> | undefined;
let whereToGoReady: Promise<void> | undefined;
let dayNightReady: Promise<void> | undefined;
let armed = false;

export function setDiscoverHosts(next: DiscoverFeatureHosts): void {
  hosts = next;
  resolveHosts?.(next);
}

function requireHosts(): Promise<DiscoverFeatureHosts> {
  if (hosts) return Promise.resolve(hosts);
  hostsWait ??= new Promise((resolve) => {
    resolveHosts = resolve;
  });
  return hostsWait;
}

function armClick(selector: string, open: () => Promise<void>): void {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el || el.dataset.discoverArmed === "true") return;
  el.dataset.discoverArmed = "true";
  el.addEventListener(
    "click",
    (event) => {
      if (el.dataset.discoverReady === "true") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      void open().then(() => {
        el.dataset.discoverReady = "true";
        el.click();
      });
    },
    true
  );
}

function markReady(selector: string): void {
  const el = document.querySelector<HTMLElement>(selector);
  if (el) el.dataset.discoverReady = "true";
}

export function ensureHappeningNow(): Promise<void> {
  happeningReady ??= Promise.all([
    import("../happeningNow/boot"),
    requireHosts(),
  ]).then(([{ mountHappeningNow }, ready]) => {
    mountHappeningNow(ready.happening);
    markReady("#happening-now");
  });
  return happeningReady;
}

export function ensureCountries(): Promise<void> {
  countriesReady ??= Promise.all([
    import("../features/countries/boot"),
    requireHosts(),
  ]).then(([{ mountCountryExplorer }, ready]) => {
    mountCountryExplorer(ready.countries);
    markReady("#countries-button");
  });
  return countriesReady;
}

export function ensureWonders(): Promise<void> {
  wondersReady ??= Promise.all([
    import("../features/wonders/boot"),
    requireHosts(),
  ]).then(([{ mountWondersLayer }, ready]) => {
    mountWondersLayer(ready.wonders);
    markReady("#wonders-toggle");
  });
  return wondersReady;
}

export function ensureWorldClocks(): Promise<void> {
  clocksReady ??= Promise.all([
    import("../worldClocks/boot"),
    requireHosts(),
  ]).then(([{ mountWorldClocks }, ready]) => {
    mountWorldClocks(ready.clocks);
    markReady("#world-clocks-link");
  });
  return clocksReady;
}

export function ensureAurora(): Promise<void> {
  lightsReady ??= Promise.all([import("../aurora/boot"), requireHosts()]).then(
    ([{ mountAuroraView }, ready]) => {
      mountAuroraView(ready.lights);
      markReady("#northern-lights-open");
    }
  );
  return lightsReady;
}

export function ensureWhereToGo(): Promise<void> {
  whereToGoReady ??= Promise.all([
    import("../whereToGo/boot"),
    requireHosts(),
  ]).then(([{ mountWhereToGo }, ready]) => {
    mountWhereToGo(ready.whereToGo);
    markReady("#where-to-go-link");
  });
  return whereToGoReady;
}

export function ensureDayNight(): Promise<void> {
  dayNightReady ??= Promise.all([
    import("./dayNightBoot"),
    requireHosts(),
  ]).then(([{ bootDayNight }, ready]) => {
    bootDayNight(ready.dayNight);
    markReady("#day-night-toggle");
  });
  return dayNightReady;
}

export function ensureDiscoverFeature(control: DiscoverControl): Promise<void> {
  if (isDiscoverView(control)) return requireHosts().then(() => undefined);
  switch (control) {
    case "happening":
      return ensureHappeningNow();
    case "countries":
      return ensureCountries();
    case "wonders":
      return ensureWonders();
    case "clocks":
      return ensureWorldClocks();
    case "lights":
      return ensureAurora();
    case "wheretogo":
      return ensureWhereToGo();
    case "daynight":
      return ensureDayNight();
    default:
      return Promise.resolve();
  }
}

export async function openFeaturedDiscover(
  control: DiscoverViewControl
): Promise<void> {
  const ready = await requireHosts();
  ready.openFeatured(control);
}

/** Load the small boot files so a Discover tap is ready to open. */
export function prefetchDiscoverFeatures(): Promise<void> {
  return Promise.all([
    ensureHappeningNow(),
    ensureCountries(),
    ensureWonders(),
    ensureWorldClocks(),
    ensureAurora(),
    ensureWhereToGo(),
    ensureDayNight(),
  ]).then(() => undefined);
}

/**
 * Wire the parked and More-menu controls. Countries also mounts here so
 * the Explore chip can land with the rest of that row.
 */
export function armDiscoverFeatures(): void {
  if (armed) return;
  armed = true;
  void ensureCountries();
  armClick("#happening-now", ensureHappeningNow);
  armClick("#countries-button", ensureCountries);
  armClick("#wonders-toggle", ensureWonders);
  armClick("#world-clocks-link", ensureWorldClocks);
  armClick("#northern-lights-open", ensureAurora);
  armClick("#where-to-go-link", ensureWhereToGo);
  armClick("#day-night-toggle", ensureDayNight);
  window.addEventListener("aurora-open", () => {
    void ensureAurora();
  });
  const params = new URLSearchParams(window.location.search);
  if (params.get("aurora") === "1" || window.location.hash.includes("aurora")) {
    void ensureAurora();
  }
}
