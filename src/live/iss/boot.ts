import type { PerspectiveCamera, Scene } from "three";
import { latLngToVector3 } from "../../lib/geo";
import { shareOrCopy, flashShareLabel } from "../../lib/shareLink";
import { record } from "../../analytics";
import { cameraHandoff } from "../../scene/cameraHandoff";
import { AstronautCard } from "./card";
import { SHARE_LABEL } from "./copy";
import { flyingOver, type NamedCity } from "./place";
import { IssMarker } from "./marker";
import { clearIssCardPlace, placeIssCard } from "./layout";
import {
  fallbackPhase,
  upcomingTrack,
  type IssFix,
  type OrbitPhase,
} from "./orbit";
import { fixAt, readIssTelemetry } from "./telemetry";
import { dismissComparePlaces } from "../../ui/comparePlacesBridge";
import {
  claimExperience,
  registerExperience,
} from "../../ui/experienceExclusive";

const FOLLOW_DISTANCE = 2.35;
const POLL_MS = 5000;

export interface IssLiveHost {
  scene: Scene;
  camera: PerspectiveCamera;
  controls: { enabled: boolean };
  canvas: HTMLCanvasElement;
  instant: boolean;
  bindFrame: (hook: (() => void) | undefined) => void;
  releaseStation: () => void;
  flyTo?: (
    lat: number,
    lon: number,
    distance: number,
    onDone?: () => void
  ) => void;
  shareUrl?: () => string;
}

interface PlaceLookup {
  countryAt: (lat: number, lon: number) => string | null;
  cities: NamedCity[];
}

let running: IssLiveSession | null = null;

class IssLiveSession {
  private readonly marker = new IssMarker();
  private readonly card = new AstronautCard();
  private phase: OrbitPhase = fallbackPhase(Date.now());
  private live = false;
  private following = true;
  private finding = true;
  private where = "Flying over Earth";
  private lookup: PlaceLookup = { countryAt: () => null, cities: [] };
  private pollTimer = 0;
  private layoutFrame = 0;
  private closed = false;
  private daylight = true;
  private fetchAbort: AbortController | null = null;
  private openingFlight = false;

  constructor(private readonly host: IssLiveHost) {
    host.scene.add(this.marker.object);
    this.card.onFollow = () => this.toggleFollow();
    this.card.onSnap = () => this.snap();
    this.card.onShare = () => {
      void this.share();
    };
    this.card.onRetry = () => {
      void this.refresh();
    };
    this.card.onClose = () => this.close();
    host.canvas.addEventListener("pointerdown", this.onGlobePress, true);
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("resize", this.onLayout);
  }

  async start(): Promise<void> {
    this.host.releaseStation();
    dismissComparePlaces();
    document
      .querySelector<HTMLButtonElement>(
        ".whats-here:not([hidden]) .searched-place__close"
      )
      ?.click();
    this.finding = true;
    this.paint();
    void this.loadPlaces();
    this.host.bindFrame(() => this.tick());
    this.tick();
    await this.refresh();
    if (this.closed) return;
    this.beginOpenFlight();
    this.pollTimer = window.setInterval(() => {
      void this.refresh();
    }, POLL_MS);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    window.clearInterval(this.pollTimer);
    this.pollTimer = 0;
    this.fetchAbort?.abort();
    this.fetchAbort = null;
    if (this.layoutFrame) window.cancelAnimationFrame(this.layoutFrame);
    this.host.bindFrame(undefined);
    this.host.canvas.removeEventListener(
      "pointerdown",
      this.onGlobePress,
      true
    );
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("resize", this.onLayout);
    this.following = false;
    this.openingFlight = false;
    document.body.classList.remove("iss-live-following");
    document.body.classList.remove("iss-live-open");
    this.host.controls.enabled = true;
    cameraHandoff.followReleased();
    this.card.hide();
    clearIssCardPlace();
    this.marker.hide();
    this.host.scene.remove(this.marker.object);
    this.marker.dispose();
    this.card.root.remove();
    if (running === this) running = null;
  }

  private readonly onGlobePress = (event: PointerEvent): void => {
    if (!this.following || event.target !== this.host.canvas) return;
    this.following = false;
    document.body.classList.remove("iss-live-following");
    this.host.controls.enabled = true;
    cameraHandoff.followReleased();
    this.paint();
  };

  private readonly onKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape") this.close();
  };

  private readonly onLayout = (): void => {
    if (this.closed) return;
    if (this.layoutFrame) return;
    this.layoutFrame = window.requestAnimationFrame(() => {
      this.layoutFrame = 0;
      placeIssCard(this.card.root);
    });
  };

  private async loadPlaces(): Promise<void> {
    try {
      const [{ loadCountryIndex }, cities] = await Promise.all([
        import("../../lib/countryIndex"),
        fetch(`${import.meta.env.BASE_URL}data/cities.json`).then((res) =>
          res.ok ? res.json() : []
        ),
      ]);
      const index = await loadCountryIndex();
      const list = Array.isArray(cities)
        ? cities.flatMap((row: unknown) => {
            if (!row || typeof row !== "object") return [];
            const city = row as {
              name?: unknown;
              lat?: unknown;
              lon?: unknown;
              country?: unknown;
            };
            if (typeof city.name !== "string") return [];
            const lat = Number(city.lat);
            const lon = Number(city.lon);
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) return [];
            return [
              {
                name: city.name,
                lat,
                lon,
                country: typeof city.country === "string" ? city.country : null,
              },
            ];
          })
        : [];
      this.lookup = {
        countryAt: (lat, lon) => index.lookup(lat, lon),
        cities: list,
      };
      this.paint();
    } catch {
      /* The card still names the ocean from the coarse boxes. */
    }
  }

  private async refresh(): Promise<void> {
    if (this.closed) return;
    this.fetchAbort?.abort();
    const abort = new AbortController();
    this.fetchAbort = abort;
    const result = await readIssTelemetry(Date.now(), fetch, {
      signal: abort.signal,
    });
    if (this.closed || abort.signal.aborted) return;
    this.phase = result.phase;
    this.live = result.fix.live;
    this.daylight = result.fix.daylight;
    this.finding = false;
    this.paint();
  }

  private tick(): void {
    if (this.closed) return;
    const fix = this.currentFix();
    const track = upcomingTrack(this.phase, Date.now());
    this.marker.show(fix, track);
    if (this.openingFlight || !this.following) return;
    const dest = latLngToVector3(fix.lat, fix.lon, FOLLOW_DISTANCE);
    if (this.host.instant) this.host.camera.position.copy(dest);
    else this.host.camera.position.lerp(dest, 0.12);
    this.host.camera.lookAt(0, 0, 0);
    this.host.controls.enabled = false;
  }

  private currentFix(): IssFix {
    const fix = fixAt(this.phase, Date.now(), this.live);
    this.daylight = fix.daylight;
    return fix;
  }

  private paint(): void {
    const fix = this.currentFix();
    this.where = flyingOver(
      fix.lat,
      fix.lon,
      this.lookup.countryAt,
      this.lookup.cities
    );
    document.body.classList.add("iss-live-open");
    this.card.show({
      where: this.where,
      speedKmh: fix.speedKmh,
      altKm: fix.altKm,
      daylight: this.daylight,
      following: this.following,
      live: this.live,
      finding: this.finding,
    });
    this.onLayout();
  }

  private beginOpenFlight(): void {
    const fix = this.currentFix();
    if (this.host.instant || !this.host.flyTo) {
      this.snap();
      return;
    }
    this.openingFlight = true;
    this.following = true;
    this.host.controls.enabled = false;
    this.paint();
    this.host.flyTo(fix.lat, fix.lon, FOLLOW_DISTANCE, () => {
      if (this.closed) return;
      this.openingFlight = false;
      this.engageFollow();
      this.paint();
    });
  }

  private toggleFollow(): void {
    this.openingFlight = false;
    this.following = !this.following;
    if (this.following) this.engageFollow();
    else {
      document.body.classList.remove("iss-live-following");
      this.host.controls.enabled = true;
      cameraHandoff.followReleased();
    }
    this.paint();
  }

  private snap(): void {
    this.openingFlight = false;
    const fix = this.currentFix();
    const dest = latLngToVector3(fix.lat, fix.lon, FOLLOW_DISTANCE);
    this.host.camera.position.copy(dest);
    this.host.camera.lookAt(0, 0, 0);
    if (!this.following) {
      this.following = true;
      this.engageFollow();
      this.paint();
      return;
    }
    this.engageFollow();
  }

  private async share(): Promise<void> {
    const url = this.host.shareUrl?.() ?? window.location.href;
    const result = await shareOrCopy(url, "Space Station live");
    if (result === "copied" || result === "shared") record("share");
    flashShareLabel(this.card.shareBtn, SHARE_LABEL, result);
  }

  private engageFollow(): void {
    this.following = true;
    document.body.classList.add("iss-live-following");
    cameraHandoff.followEngaged();
    this.host.controls.enabled = false;
  }
}

export async function openIssLive(host: IssLiveHost): Promise<void> {
  registerExperience("station", closeIssLive);
  claimExperience("station");
  if (running) {
    running.close();
  }
  const session = new IssLiveSession(host);
  running = session;
  await session.start();
}

export function closeIssLive(): void {
  running?.close();
}

export function issLiveFollowing(): boolean {
  return running !== null;
}
