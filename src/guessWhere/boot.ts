import type { PerspectiveCamera, Scene } from "three";
import { dismissComparePlaces } from "../ui/comparePlacesBridge";
import { claimExperience, registerExperience } from "../ui/experienceExclusive";
import { vector3ToLatLng } from "../lib/geo";
import { GUESS_PLACES } from "./bank";
import { GuessCard, shareText } from "./card";
import { GUESS_COPY } from "./copy";
import { writeDailyScore } from "./dailyScore";
import { frameReveal, guessPullbackDistance } from "./frame";
import { GuessOverlay } from "./overlay";
import {
  createLobby,
  currentPlace,
  isDailyDone,
  lockGuess,
  nextRound,
  placeGuess,
  playAgain,
  revealHint,
  startGame,
  totalScore,
  type GameMode,
  type GameState,
} from "./state";

export interface GuessWhereHost {
  canvas: HTMLCanvasElement;
  scene: Scene;
  camera: PerspectiveCamera;
  pick: (ndcX: number, ndcY: number) => { lat: number; lon: number } | null;
  flyTo: (
    lat: number,
    lon: number,
    distance: number,
    duration?: number
  ) => void;
  releaseZoom?: () => void;
  syncGlobe?: () => void;
  whenFlightDone: () => Promise<void>;
  dismissWelcome: () => void;
  showPhoto: () => void;
  announce: (message: string) => void;
}

interface CameraPose {
  lat: number;
  lon: number;
  distance: number;
}

let hostRef: GuessWhereHost | undefined;
let card: GuessCard | undefined;
let overlay: GuessOverlay | undefined;
let state: GameState = createLobby();
let frame = 0;
let downX = 0;
let downY = 0;
let listening = false;
let savedPose: CameraPose | null = null;
let guessAim: { lat: number; lon: number } | null = null;
let leaveWatch: MutationObserver | undefined;
let leaveArmed = false;
let leaveWasOpen = false;

/**
 * Load point for the Guess Where button. Bank, scoring, and UI stay out
 * of the first script until someone opens the game.
 */
export async function openGuessWhere(host: GuessWhereHost): Promise<void> {
  hostRef = host;
  registerExperience("guess", closeGuessWhere);
  claimExperience("guess");
  dismissComparePlaces();
  overlay ??= new GuessOverlay();
  if (!overlay.object.parent) host.scene.add(overlay.object);
  card ??= new GuessCard({
    onDaily: () => begin("daily"),
    onEndless: () => begin("endless"),
    onHint: () => {
      state = revealHint(state);
      paint();
      hostRef?.announce("Hint revealed");
    },
    onLock: () => {
      void lock();
    },
    onNext: () => {
      void advance();
    },
    onCopy: () => {
      void copyScore();
    },
    onAgain: () => {
      const mode = state.mode;
      if (mode) begin(mode);
      else {
        state = playAgain();
        overlay?.clear();
        paint();
        pullBack();
      }
    },
    onMix: () => begin("endless"),
    onClose: () => closeGame({ restoreCamera: true }),
  });
  bindCanvas(host.canvas);
  bindLeaveKeys();
  document.getElementById("app")?.classList.add("is-guess-where");
  savedPose = readPose(host);
  guessAim = { lat: savedPose.lat, lon: savedPose.lon };
  closeOpenPlaceCards();
  host.dismissWelcome();
  host.showPhoto();
  state = createLobby();
  overlay.clear();
  card.render(state);
  card.show();
  startLoop();
  armLeaveWatch();
  host.syncGlobe?.();
  pullBack();
  host.announce(GUESS_COPY.title);
}

function begin(mode: GameMode): void {
  state = startGame(GUESS_PLACES, mode);
  overlay?.clear();
  paint();
  pullBack();
  const place = currentPlace(state);
  if (place) hostRef?.announce(place.clue1);
}

async function lock(): Promise<void> {
  if (!hostRef || !overlay) return;
  if (!state.guess) {
    hostRef.announce(GUESS_COPY.needPin);
    return;
  }
  state = lockGuess(state);
  const last = state.results[state.results.length - 1];
  if (!last) return;
  overlay.showAnswer(last.guess, last.place);
  paint();
  const phone = window.innerWidth <= 540;
  const aim = frameReveal(last.guess, last.place, last.km, phone);
  hostRef.flyTo(aim.lat, aim.lon, aim.distance, 0.85);
  await hostRef.whenFlightDone();
  hostRef.announce(
    `${last.place.name}. ${Math.round(last.km)} kilometers away. ${GUESS_COPY.points(last.points)}.`
  );
}

async function advance(): Promise<void> {
  state = nextRound(state);
  overlay?.clear();
  if (isDailyDone(state)) writeDailyScore(totalScore(state));
  paint();
  if (state.phase === "guessing") {
    pullBack();
    const place = currentPlace(state);
    if (place) hostRef?.announce(place.clue1);
  } else if (state.phase === "done") {
    pullBack();
  }
}

function paint(): void {
  card?.render(state);
  hostRef?.syncGlobe?.();
}

function closeGame(options: { restoreCamera: boolean }): void {
  card?.hide();
  overlay?.clear();
  document.getElementById("app")?.classList.remove("is-guess-where");
  stopLoop();
  disarmLeaveWatch();
  hostRef?.releaseZoom?.();
  hostRef?.syncGlobe?.();
  if (options.restoreCamera && savedPose && hostRef) {
    hostRef.flyTo(savedPose.lat, savedPose.lon, savedPose.distance, 0.7);
  }
  savedPose = null;
  guessAim = null;
  state = createLobby();
}

export function closeGuessWhere(): void {
  closeGame({ restoreCamera: false });
}

function pullBack(): void {
  if (!hostRef) return;
  // Each new round starts from the opening whole-Earth view. Keeping the
  // last reveal aim leaves the next clue sitting on a pole or a close-up.
  const aim = guessAim ?? vector3ToLatLng(hostRef.camera.position);
  const phone = window.innerWidth <= 540;
  hostRef.flyTo(aim.lat, aim.lon, guessPullbackDistance(phone), 0.7);
}

function readPose(host: GuessWhereHost): CameraPose {
  const aim = vector3ToLatLng(host.camera.position);
  return {
    lat: aim.lat,
    lon: aim.lon,
    distance: host.camera.position.length(),
  };
}

function bindCanvas(canvas: HTMLCanvasElement): void {
  if (listening) return;
  listening = true;
  canvas.addEventListener(
    "pointerdown",
    (event) => {
      if (!isGuessing()) return;
      downX = event.clientX;
      downY = event.clientY;
    },
    { capture: true }
  );
  canvas.addEventListener(
    "pointerup",
    (event) => {
      if (!isGuessing() || !hostRef || !overlay) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (Math.hypot(event.clientX - downX, event.clientY - downY) > 6) return;
      const rect = canvas.getBoundingClientRect();
      const hit = hostRef.pick(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1
      );
      if (!hit) return;
      state = placeGuess(state, hit);
      overlay.showGuess(hit);
      paint();
    },
    { capture: true }
  );
  canvas.addEventListener(
    "keydown",
    (event) => {
      if (!isGameOpen()) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeGame({ restoreCamera: true });
        return;
      }
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (isGuessing() && state.guess) void lock();
      else if (state.phase === "result") void advance();
    },
    { capture: true }
  );
}

let keysBound = false;

function bindLeaveKeys(): void {
  if (keysBound) return;
  keysBound = true;
  document.addEventListener(
    "keydown",
    (event) => {
      if (!isGameOpen()) return;
      const target = event.target as HTMLElement | null;
      if (event.key === "Enter" && target?.closest(".search")) {
        closeGame({ restoreCamera: false });
        return;
      }
      if (event.key !== "Escape") return;
      if (target?.closest(".search")) return;
      event.preventDefault();
      closeGame({ restoreCamera: true });
    },
    { capture: true }
  );
  document.addEventListener(
    "click",
    (event) => {
      if (!isGameOpen()) return;
      const target = event.target as Element | null;
      if (!target) return;
      if (
        target.closest(".search__result") ||
        target.closest(".search__chip")
      ) {
        closeGame({ restoreCamera: false });
      }
    },
    { capture: true }
  );
}

function isGameOpen(): boolean {
  return (
    document.getElementById("app")?.classList.contains("is-guess-where") ===
    true
  );
}

function isGuessing(): boolean {
  return isGameOpen() && state.phase === "guessing";
}

function startLoop(): void {
  stopLoop();
  const tick = (): void => {
    if (!hostRef || !overlay) return;
    overlay.update(
      hostRef.camera,
      hostRef.canvas,
      hostRef.canvas.clientHeight || window.innerHeight
    );
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}

function stopLoop(): void {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
}

async function copyScore(): Promise<void> {
  const text = shareText(state);
  try {
    await navigator.clipboard.writeText(text);
    card?.flashCopied();
    hostRef?.announce(GUESS_COPY.copied);
  } catch {
    window.prompt("Copy this score:", text);
  }
}

function armLeaveWatch(): void {
  disarmLeaveWatch();
  leaveArmed = false;
  leaveWasOpen = shouldLeaveGame();
  const app = document.getElementById("app");
  leaveWatch = new MutationObserver(() => {
    if (!leaveArmed || !isGameOpen()) return;
    if (placeCardOpen()) {
      closeGame({ restoreCamera: false });
      return;
    }
    const leaving = shouldLeaveGame();
    if (leaving && !leaveWasOpen) closeGame({ restoreCamera: false });
    leaveWasOpen = leaving;
  });
  leaveWatch.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["hidden", "class"],
  });
  if (app) {
    leaveWatch.observe(app, { attributes: true, attributeFilter: ["class"] });
  }
  requestAnimationFrame(() => {
    if (placeCardOpen()) closeOpenPlaceCards();
    leaveWasOpen = shouldLeaveGame();
    leaveArmed = true;
  });
}

function disarmLeaveWatch(): void {
  leaveArmed = false;
  leaveWatch?.disconnect();
  leaveWatch = undefined;
}

function shouldLeaveGame(): boolean {
  const app = document.getElementById("app");
  if (app?.classList.contains("is-draw-card")) return true;
  if (app?.classList.contains("is-comparing")) return true;
  if (placeCardOpen()) return true;
  return Boolean(
    document.querySelector(
      [
        ".then-now-picker:not([hidden])",
        ".then-now-banner:not([hidden])",
        ".stories__card:not([hidden])",
        ".place-insights.is-open",
        "#country-explorer:not([hidden])",
        ".country-explorer:not([hidden])",
        "#happening-now-drawer:not([hidden])",
        ".happening-now-drawer:not([hidden])",
        "#aurora-panel:not([hidden])",
        "#world-clocks:not([hidden])",
        "#wonders-panel:not([hidden])",
        ".where-to-go:not([hidden])",
        ".extremes:not([hidden])",
        "#my-places:not([hidden])",
        ".guided-tours:not([hidden])",
        ".astronaut-card:not([hidden])",
      ].join(",")
    )
  );
}

function placeCardOpen(): boolean {
  return Boolean(document.querySelector(".searched-place:not([hidden])"));
}

function closeOpenPlaceCards(): void {
  const cards = document.querySelectorAll<HTMLElement>(
    ".searched-place:not([hidden])"
  );
  for (const cardEl of cards) {
    cardEl.querySelector<HTMLButtonElement>(".searched-place__close")?.click();
  }
}
