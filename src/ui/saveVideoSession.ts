/**
 * Save video orchestration. Loaded on the first Save video click, so the
 * entry chunk keeps only the click and the few live values the clip needs.
 */
import {
  clipCiteLabel,
  clipDateLabel,
  clipPlaceLabel,
  clipSearchedName,
  ORBIT_CLIP_MS,
  type ClipChoiceId,
} from "../lib/clipOffer";
import { createOrbitClip, type OrbitClipRun } from "../lib/orbitClip";
import type { ClipViewSnap, SaveVideoHost } from "./ReaderSheets";

export interface SaveVideoApp {
  viewName(): string;
  layerId(): string;
  todayEarthOn(): boolean;
  photoBase(): boolean;
  linkedPhoto(): boolean;
  satelliteDock(): boolean;
  closePhotoOn(): boolean;
  studyClose(): boolean;
  todayEarthDay(): string;
  month(): { year: number; month: number };
  monthLabel(): string;
  plainSource(): string;
  searchedPlace(): { name: string; lat: number; lon: number } | null;
  aim(): { lat: number; lon: number };
  regionName(): string;
  cameraDistance(): number;
  wholeEarth(): boolean;
  length(): number;
  index(): number;
  restartFrom(): number;
  still(): boolean;
  daily(): boolean;
  canOrbit(): boolean;
  labelAt(index: number): string;
  snapshot(): ClipViewSnap;
  centerGlobe(on: boolean): void;
  flattenForTurn(): Promise<void>;
  beginTurn(): boolean;
  stopTurn(): void;
  turnProgress(): number;
  beginOrbit(): void;
  orbitReady(): Promise<boolean>;
  cancelOrbit(): void;
  pause(): void;
  playRange(from: number, to: number): void;
  playing(): boolean;
  playbackEnded(): Promise<void>;
  goTo(index: number): void;
  flyBack(snap: ClipViewSnap, onDone: () => void): void;
  claimClip(): boolean;
  releaseClip(): void;
  canvas(): HTMLCanvasElement;
  onFrame(draw: () => void): () => void;
  imageryReady(): boolean;
  announce(message: string): void;
  toast(message: string): void;
  version(): string;
  setAboutExpanded(open: boolean): void;
}

let orbitClipRun: OrbitClipRun | undefined;
let clipMotion: "none" | "orbit" | "turn" = "none";
let orbitClipToken = 0;

function clipRun(): OrbitClipRun {
  orbitClipRun ??= createOrbitClip(
    {
      now: () => performance.now(),
      schedule: (fn, ms) => window.setTimeout(fn, ms),
      cancel: (id) => window.clearTimeout(id),
    },
    ORBIT_CLIP_MS
  );
  return orbitClipRun;
}

function photoView(app: SaveVideoApp): boolean {
  return (
    app.todayEarthOn() ||
    app.photoBase() ||
    app.linkedPhoto() ||
    app.satelliteDock() ||
    app.closePhotoOn()
  );
}

function photoDate(app: SaveVideoApp): string {
  if (!app.todayEarthOn() || app.closePhotoOn()) return "";
  return app.todayEarthDay().replace(/\s+/g, " ").trim();
}

function clipDate(app: SaveVideoApp): string {
  return clipDateLabel({
    photoDate: photoDate(app),
    monthLabel: app.monthLabel(),
    photoView: photoView(app),
  });
}

function clipCite(app: SaveVideoApp): string {
  return clipCiteLabel({
    todayEarth: app.todayEarthOn(),
    photo: app.photoBase() || app.linkedPhoto() || app.satelliteDock(),
    closePhoto: app.closePhotoOn(),
    studyClose: app.studyClose(),
    layerCite: app.plainSource(),
  });
}

function clipPlace(app: SaveVideoApp): string {
  const place = app.searchedPlace();
  const aim = app.aim();
  const searched = place
    ? clipSearchedName({
        name: place.name,
        placeLat: place.lat,
        placeLon: place.lon,
        aimLat: aim.lat,
        aimLon: aim.lon,
        cameraDistance: app.cameraDistance(),
      })
    : "";
  return clipPlaceLabel({
    searched,
    region: app.regionName(),
    wholeEarth: app.wholeEarth(),
  });
}

/** Stop only a circle or turn this clip started. */
export function finishClipMotion(app: SaveVideoApp): void {
  orbitClipToken += 1;
  const motion = clipMotion;
  clipMotion = "none";
  if (motion === "turn") {
    orbitClipRun?.finish(() => app.stopTurn());
    app.stopTurn();
    return;
  }
  if (motion === "orbit") {
    orbitClipRun?.finish(() => app.cancelOrbit());
    app.cancelOrbit();
    return;
  }
  orbitClipRun?.finish(() => undefined);
}

async function startTurn(app: SaveVideoApp): Promise<void> {
  const run = clipRun();
  const token = ++orbitClipToken;
  run.arm();
  if (!app.beginTurn()) {
    run.fail();
    return;
  }
  clipMotion = "turn";
  run.begin(
    () => true,
    () => app.stopTurn()
  );
  if (token !== orbitClipToken) finishClipMotion(app);
}

async function startOrbit(app: SaveVideoApp): Promise<void> {
  const run = clipRun();
  const token = ++orbitClipToken;
  run.arm();
  app.beginOrbit();
  const started = await app.orbitReady();
  if (token !== orbitClipToken) return;
  if (!started) {
    app.cancelOrbit();
    run.fail();
    return;
  }
  clipMotion = "orbit";
  run.begin(
    () => true,
    () => app.cancelOrbit()
  );
}

function restoreView(app: SaveVideoApp, snap: ClipViewSnap): void {
  app.pause();
  finishClipMotion(app);
  app.goTo(snap.index);
  app.centerGlobe(false);
  app.flyBack(snap, () => {
    if (snap.orbit) app.beginOrbit();
  });
}

export async function openSaveVideoSession(app: SaveVideoApp): Promise<void> {
  const sheets = await import("./ReaderSheets");
  const host: SaveVideoHost = {
    facts: () => ({
      title: app.viewName(),
      searched: "",
      region: clipPlace(app),
      wholeEarth: app.wholeEarth(),
      date: clipDate(app),
      length: app.length(),
      index: app.index(),
      restartFrom: app.restartFrom(),
      still: app.still(),
      daily: app.daily(),
      canOrbit: app.canOrbit(),
      labelAt: (index) => app.labelAt(index),
    }),
    index: () => app.index(),
    record: async (choice: ClipChoiceId, range, signal) => {
      const view = app.viewName();
      const place = clipPlace(app);
      const wholeEarth = app.wholeEarth();
      if (signal.aborted) return "cancelled";
      if (!app.claimClip()) return "failed";
      if (wholeEarth) app.centerGlobe(true);
      try {
        if (choice === "orbit" && wholeEarth) await app.flattenForTurn();
        if (signal.aborted) return "cancelled";
        const clip = await import("./ClipRecorder");
        const orbit = choice === "orbit";
        if (orbit) clipRun().arm();
        const status = await clip.saveClip(
          {
            source: app.canvas(),
            onFrame: (draw) => app.onFrame(draw),
            layerId: app.layerId(),
            measures: view,
            cite: clipCite(app),
            month: () => app.month(),
            monthLabel: () => clipDate(app),
            isPlaying: () =>
              orbit ? orbitClipRun?.playing() === true : app.playing(),
            playbackEnded: orbit
              ? () => orbitClipRun?.ended() ?? Promise.resolve()
              : () => app.playbackEnded(),
            ready: () => app.imageryReady(),
            failed: orbit ? () => orbitClipRun?.failed() === true : undefined,
            announce: (message) => app.announce(message),
            toast: (message) => app.toast(message),
            version: app.version(),
          },
          {
            title: view,
            slug: orbit ? `${app.layerId()}-orbit` : app.layerId(),
            place,
            wholeEarth,
            play: () => {
              if (choice === "orbit" && wholeEarth) {
                void startTurn(app).catch(() => orbitClipRun?.fail());
                return;
              }
              if (choice === "orbit") {
                void startOrbit(app).catch(() => orbitClipRun?.fail());
                return;
              }
              app.pause();
              app.playRange(range.from, range.to);
            },
          },
          { signal, quiet: true }
        );
        return status;
      } catch {
        return "failed";
      } finally {
        finishClipMotion(app);
        app.releaseClip();
      }
    },
    stop: () => {
      app.pause();
      finishClipMotion(app);
    },
    snapshot: () => app.snapshot(),
    restore: (snap) => restoreView(app, snap),
    orbitProgress: () =>
      clipMotion === "turn"
        ? app.turnProgress()
        : (orbitClipRun?.progress() ?? 0),
    announce: (message) => app.announce(message),
    setAboutExpanded: (open) => app.setAboutExpanded(open),
  };
  sheets.openSaveVideo(host);
}
