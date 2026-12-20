import type { PerspectiveCamera, Scene } from "three";
import { dismissComparePlaces } from "../ui/comparePlacesBridge";
import { claimExperience, registerExperience } from "../ui/experienceExclusive";
import { globeLatitude, vector3ToLatLng } from "../lib/geo";
import { GUESS_PLACES } from "./bank";
import { GuessCard, shareText } from "./card";
import { GUESS_COPY } from "./copy";
import { GuessOverlay } from "./overlay";
import {
  createLobby,
  currentPlace,
  lockGuess,
  nextRound,
  placeGuess,
  playAgain,
  revealHint,
  startGame,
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
      state = playAgain();
      overlay?.clear();
      paint();
    },
    onClose: () => closeGame(),
  });
  bindCanvas(host.canvas);
  document.getElementById("app")?.classList.add("is-guess-where");
  host.dismissWelcome();
  host.showPhoto();
  state = createLobby();
  overlay.clear();
  card.render(state);
  card.show();
  startLoop();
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
  const frame = frameGuess(last.place, last.km);
  hostRef.flyTo(frame.lat, frame.lon, frame.distance, 1.8);
  await hostRef.whenFlightDone();
  hostRef.announce(
    `${last.place.name}. ${Math.round(last.km)} kilometers away. ${last.points} points.`
  );
}

async function advance(): Promise<void> {
  state = nextRound(state);
  overlay?.clear();
  paint();
  if (state.phase === "guessing") {
    pullBack();
    const place = currentPlace(state);
    if (place) hostRef?.announce(place.clue1);
  }
}

function paint(): void {
  card?.render(state);
}

function closeGame(): void {
  card?.hide();
  overlay?.clear();
  document.getElementById("app")?.classList.remove("is-guess-where");
  stopLoop();
  state = createLobby();
}

export function closeGuessWhere(): void {
  closeGame();
}

function pullBack(): void {
  if (!hostRef) return;
  const aim = vector3ToLatLng(hostRef.camera.position);
  hostRef.flyTo(aim.lat, aim.lon, 3.2, 1.2);
}

function frameGuess(
  answer: { lat: number; lon: number },
  km: number
): { lat: number; lon: number; distance: number } {
  // Fly to the real place. A close miss stays tight. A far miss pulls
  // back so the answer pin and the glowing arc stay on the globe.
  const distance = km < 400 ? 2.25 : km < 2500 ? 2.9 : 3.6;
  let lat = globeLatitude(answer.lat);
  // The phone result card covers the lower globe. Aim south of the
  // answer so the pin and the glowing arc sit in the open band above it.
  if (window.innerWidth <= 540) lat = Math.max(-70, lat - 16);
  return {
    lat,
    lon: answer.lon,
    distance,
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
      if (!isGameOpen() || !hostRef || !overlay) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!isGuessing()) return;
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
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      event.stopImmediatePropagation();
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
