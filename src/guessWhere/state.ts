import type { GuessPlace } from "./bank";
import { distanceKm, ROUND_COUNT, scoreGuess } from "./scoring";
import { pickDailyPlaces, pickEndlessPlaces, type RandomFn } from "./seed";

export type GameMode = "daily" | "endless";
export type GamePhase = "lobby" | "guessing" | "result" | "done";

export interface LatLon {
  lat: number;
  lon: number;
}

export interface RoundResult {
  place: GuessPlace;
  guess: LatLon;
  hinted: boolean;
  km: number;
  points: number;
}

export interface GameState {
  mode: GameMode | null;
  phase: GamePhase;
  roundIndex: number;
  places: GuessPlace[];
  hintLevel: 0 | 1;
  guess: LatLon | null;
  results: RoundResult[];
}

export function createLobby(): GameState {
  return {
    mode: null,
    phase: "lobby",
    roundIndex: 0,
    places: [],
    hintLevel: 0,
    guess: null,
    results: [],
  };
}

export function startGame(
  places: readonly GuessPlace[],
  mode: GameMode,
  options: { date?: Date; random?: RandomFn } = {}
): GameState {
  const picked =
    mode === "daily"
      ? pickDailyPlaces(places, options.date)
      : pickEndlessPlaces(places, options.random);
  return {
    mode,
    phase: "guessing",
    roundIndex: 0,
    places: picked,
    hintLevel: 0,
    guess: null,
    results: [],
  };
}

export function currentPlace(state: GameState): GuessPlace | null {
  return state.places[state.roundIndex] ?? null;
}

export function revealHint(state: GameState): GameState {
  if (state.phase !== "guessing") return state;
  if (state.hintLevel === 1) return state;
  return { ...state, hintLevel: 1 };
}

export function placeGuess(state: GameState, guess: LatLon): GameState {
  if (state.phase !== "guessing") return state;
  if (!Number.isFinite(guess.lat) || !Number.isFinite(guess.lon)) return state;
  return { ...state, guess: { lat: guess.lat, lon: guess.lon } };
}

export function lockGuess(state: GameState): GameState {
  if (state.phase !== "guessing") return state;
  const place = currentPlace(state);
  if (!place || !state.guess) return state;
  const km = distanceKm(state.guess.lat, state.guess.lon, place.lat, place.lon);
  const hinted = state.hintLevel === 1;
  const result: RoundResult = {
    place,
    guess: state.guess,
    hinted,
    km,
    points: scoreGuess(km, hinted),
  };
  return {
    ...state,
    phase: "result",
    results: [...state.results, result],
  };
}

export function nextRound(state: GameState): GameState {
  if (state.phase !== "result") return state;
  if (state.roundIndex + 1 >= ROUND_COUNT) {
    return { ...state, phase: "done" };
  }
  return {
    ...state,
    phase: "guessing",
    roundIndex: state.roundIndex + 1,
    hintLevel: 0,
    guess: null,
  };
}

export function totalScore(state: GameState): number {
  return state.results.reduce((sum, row) => sum + row.points, 0);
}

export function playAgain(): GameState {
  return createLobby();
}

/** Replay the same five places. A new mix is a separate choice. */
export function replaySame(state: GameState): GameState {
  if (!state.mode || state.places.length === 0) return createLobby();
  return {
    mode: state.mode,
    phase: "guessing",
    roundIndex: 0,
    places: state.places,
    hintLevel: 0,
    guess: null,
    results: [],
  };
}

/** True when this finished game is Today's Challenge. */
export function isDailyDone(state: GameState): boolean {
  return state.phase === "done" && state.mode === "daily";
}
