import type { PerspectiveCamera, Scene } from "three";
import { dismissComparePlaces } from "../ui/comparePlacesBridge";
import { claimExperience, registerExperience } from "../ui/experienceExclusive";
import { GUESS_PLACES } from "./bank";
import { GuessCard, shareText } from "./card";
import { GUESS_COPY } from "./copy";
import { writeDailyScore } from "./dailyScore";
import { frameReveal, guessPullbackDistance } from "./frame";
import { GuessOverlay } from "./overlay";
import {
  desktopGuessPan,
  guessGlobeRadiusPx,
  phoneGuessAim,
  phoneGuessPan,
} from "./seat";
import {
  createLobby,
  currentPlace,
  isDailyDone,
  lockGuess,
  nextRound,
  placeGuess,
  playAgain,
  replaySame,
  revealHint,
  startGame,
  totalScore,
  type GameMode,
  type GameState,
} from "./state";
import { ROUND_COUNT } from "./scoring";

export interface GuessGaze {
  pitch: number;
  heading: number;
}

export interface GuessPose {
  lat: number;
  lon: number;
  distance: number;
  pitch: number;
  heading: number;
}

export interface GuessWhereHost {
  canvas: HTMLCanvasElement;
  scene: Scene;
  camera: PerspectiveCamera;
  pick: (ndcX: number, ndcY: number) => { lat: number; lon: number } | null;
  flyTo: (
    lat: number,
    lon: number,
    distance: number,
    duration?: number,
    gaze?: GuessGaze
  ) => void;
  readPose: () => GuessPose;
  setSeat: (x: number, y: number) => void;
  clearSeat: () => void;
  whenFlightDone: () => Promise<void>;
  dismissWelcome: () => void;
  showPhoto: () => void;
  announce: (message: string) => void;
}

let hostRef: GuessWhereHost | undefined;
let card: GuessCard | undefined;
let overlay: GuessOverlay | undefined;
let state: GameState = createLobby();
let frame = 0;
let downX = 0;
let downY = 0;
let listening = false;
let savedPose: GuessPose | null = null;
let guessAim: { lat: number; lon: number } | null = null;
let seatDistance = 3.25;
let leaveWatch: MutationObserver | undefined;
let leaveArmed = false;
let leaveWasOpen = false;
let resizeBound = false;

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
      if (state.mode === "endless" && state.places.length === ROUND_COUNT) {
        state = replaySame(state);
        overlay?.clear();
        paint();
        void pullBack();
        return;
      }
      const mode = state.mode;
      if (mode) begin(mode);
      else {
        state = playAgain();
        overlay?.clear();
        paint();
        void pullBack();
      }
    },
    onMix: () => begin("endless"),
    onClose: () => closeGame({ restoreCamera: true }),
  });
  bindCanvas(host.canvas);
  bindLeaveKeys();
  bindResize();
  document.getElementById("app")?.classList.add("is-guess-where");
  savedPose = host.readPose();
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
  host.announce(GUESS_COPY.title);
  void pullBack();
}

function begin(mode: GameMode): void {
  state = startGame(GUESS_PLACES, mode);
  overlay?.clear();
  paint();
  void pullBack();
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
  await flyAndSeat(aim.lat, aim.lon, aim.distance, 0.85);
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
    await pullBack();
    const place = currentPlace(state);
    if (place) hostRef?.announce(place.clue1);
  } else if (state.phase === "done") {
    await pullBack();
  }
}

function paint(): void {
  card?.render(state);
  seatGlobe();
}

function closeGame(options: { restoreCamera: boolean }): void {
  if (!isGameOpen()) return;
  card?.hide();
  overlay?.clear();
  document.getElementById("app")?.classList.remove("is-guess-where");
  stopLoop();
  disarmLeaveWatch();
  hostRef?.clearSeat();
  if (options.restoreCamera && savedPose && hostRef) {
    hostRef.flyTo(savedPose.lat, savedPose.lon, savedPose.distance, 0.7, {
      pitch: savedPose.pitch,
      heading: savedPose.heading,
    });
  }
  savedPose = null;
  guessAim = null;
  state = createLobby();
}

export function closeGuessWhere(): void {
  closeGame({ restoreCamera: false });
}

async function pullBack(): Promise<void> {
  if (!hostRef) return;
  // Each new round starts from the opening whole-Earth view. Keeping the
  // last reveal aim leaves the next clue sitting on a pole or a close-up.
  const aim = guessAim ?? hostRef.readPose();
  const phone = window.innerWidth <= 540;
  await flyAndSeat(aim.lat, aim.lon, guessPullbackDistance(phone), 0.7);
}

async function flyAndSeat(
  lat: number,
  lon: number,
  distance: number,
  duration: number
): Promise<void> {
  if (!hostRef) return;
  seatDistance = distance;
  hostRef.flyTo(lat, lon, distance, duration, { pitch: 0, heading: 0 });
  seatGlobe();
  await hostRef.whenFlightDone();
  seatGlobe();
}

/** Seat the Earth for the round's landing distance. Zoom does not reseat. */
function seatGlobe(): void {
  if (!hostRef || !card || card.root.hidden) return;
  const canvas = hostRef.canvas;
  const width = canvas.clientWidth || window.innerWidth;
  const height = canvas.clientHeight || window.innerHeight;
  const radiusPx = guessGlobeRadiusPx(hostRef.camera.fov, height, seatDistance);
  const phone = window.innerWidth <= 540;
  if (phone) {
    const header = document.querySelector<HTMLElement>(".overlay--top");
    const search = document.querySelector<HTMLElement>(".search");
    const top = Math.max(
      header?.getBoundingClientRect().bottom ?? 0,
      search?.getBoundingClientRect().bottom ?? 0
    );
    const cardTop = card.root.getBoundingClientRect().top;
    const bottom = Math.max(top + 48, cardTop - 8);
    const aim = phoneGuessAim(top, bottom, radiusPx);
    hostRef.setSeat(0, phoneGuessPan(height, aim));
    return;
  }
  const cardRight = card.root.getBoundingClientRect().right;
  hostRef.setSeat(desktopGuessPan(cardRight, width, height, radiusPx), 0);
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
      if (event.key !== "Escape") return;
      const target = event.target as HTMLElement | null;
      if (target?.closest(".search")) return;
      event.preventDefault();
      closeGame({ restoreCamera: true });
    },
    { capture: true }
  );
}

function bindResize(): void {
  if (resizeBound) return;
  resizeBound = true;
  const reseat = (): void => {
    if (!isGameOpen()) return;
    requestAnimationFrame(() => {
      if (isGameOpen()) seatGlobe();
    });
  };
  window.addEventListener("resize", reseat);
  window.visualViewport?.addEventListener("resize", reseat);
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
