import { describe, expect, it } from "vitest";
import { GUESS_PLACES } from "./bank";
import { HINT_MAX, ROUND_COUNT, ROUND_MAX } from "./scoring";
import {
  createLobby,
  currentPlace,
  lockGuess,
  nextRound,
  placeGuess,
  playAgain,
  replaySame,
  revealHint,
  startGame,
  totalScore,
} from "./state";

const parisGuess = { lat: 48.8566, lon: 2.3522 };

describe("guess where hints", () => {
  it("starts each round with only the first clue", () => {
    const state = startGame(GUESS_PLACES, "daily", {
      date: new Date(2026, 11, 20),
    });
    expect(state.phase).toBe("guessing");
    expect(state.hintLevel).toBe(0);
    expect(currentPlace(state)?.clue1.length).toBeGreaterThan(0);
  });

  it("reveals the second clue and region once", () => {
    let state = startGame(GUESS_PLACES, "endless", { random: () => 0.2 });
    state = revealHint(state);
    expect(state.hintLevel).toBe(1);
    const again = revealHint(state);
    expect(again.hintLevel).toBe(1);
  });

  it("does not reveal a hint after the guess is locked", () => {
    let state = startGame(GUESS_PLACES, "daily", {
      date: new Date(2026, 11, 20),
    });
    const place = currentPlace(state)!;
    state = placeGuess(state, { lat: place.lat, lon: place.lon });
    state = lockGuess(state);
    expect(state.phase).toBe("result");
    expect(revealHint(state).hintLevel).toBe(0);
  });
});

describe("guess where round transitions", () => {
  it("will not lock until a pin is down", () => {
    const state = startGame(GUESS_PLACES, "daily", {
      date: new Date(2026, 11, 20),
    });
    expect(lockGuess(state).phase).toBe("guessing");
  });

  it("scores a locked guess and moves to the result", () => {
    let state = startGame(GUESS_PLACES, "daily", {
      date: new Date(2026, 11, 20),
    });
    const place = currentPlace(state)!;
    state = placeGuess(state, { lat: place.lat, lon: place.lon });
    state = lockGuess(state);
    expect(state.phase).toBe("result");
    expect(state.results).toHaveLength(1);
    expect(state.results[0].points).toBe(ROUND_MAX);
    expect(state.results[0].km).toBeLessThan(1);
  });

  it("uses the hint ceiling when a hint was taken", () => {
    let state = startGame(GUESS_PLACES, "daily", {
      date: new Date(2026, 11, 20),
    });
    const place = currentPlace(state)!;
    state = revealHint(state);
    state = placeGuess(state, { lat: place.lat, lon: place.lon });
    state = lockGuess(state);
    expect(state.results[0].hinted).toBe(true);
    expect(state.results[0].points).toBe(HINT_MAX);
  });

  it("walks five rounds and then shows the final score", () => {
    let state = startGame(GUESS_PLACES, "daily", {
      date: new Date(2026, 11, 20),
    });
    for (let i = 0; i < ROUND_COUNT; i++) {
      const place = currentPlace(state)!;
      state = placeGuess(state, { lat: place.lat, lon: place.lon });
      state = lockGuess(state);
      expect(state.phase).toBe("result");
      state = nextRound(state);
    }
    expect(state.phase).toBe("done");
    expect(state.results).toHaveLength(ROUND_COUNT);
    expect(totalScore(state)).toBe(ROUND_MAX * ROUND_COUNT);
  });

  it("resets hint and pin when the next round starts", () => {
    let state = startGame(GUESS_PLACES, "daily", {
      date: new Date(2026, 11, 20),
    });
    const place = currentPlace(state)!;
    state = revealHint(state);
    state = placeGuess(state, parisGuess);
    state = lockGuess(state);
    state = nextRound(state);
    expect(state.phase).toBe("guessing");
    expect(state.roundIndex).toBe(1);
    expect(state.hintLevel).toBe(0);
    expect(state.guess).toBeNull();
    expect(currentPlace(state)?.id).not.toBe(place.id);
  });

  it("returns to the lobby on play again", () => {
    expect(playAgain()).toEqual(createLobby());
  });

  it("replays the same places without picking a new mix", () => {
    let state = startGame(GUESS_PLACES, "endless", { random: () => 0.2 });
    const ids = state.places.map((place) => place.id);
    for (let i = 0; i < ROUND_COUNT; i++) {
      const place = currentPlace(state)!;
      state = placeGuess(state, { lat: place.lat, lon: place.lon });
      state = lockGuess(state);
      state = nextRound(state);
    }
    const again = replaySame(state);
    expect(again.phase).toBe("guessing");
    expect(again.places.map((place) => place.id)).toEqual(ids);
    expect(again.results).toHaveLength(0);
  });
});

describe("guess where daily finish", () => {
  it("marks a finished daily game", () => {
    let state = startGame(GUESS_PLACES, "daily", {
      date: new Date(2026, 11, 20),
    });
    for (let i = 0; i < 5; i++) {
      const place = currentPlace(state)!;
      state = placeGuess(state, { lat: place.lat, lon: place.lon });
      state = lockGuess(state);
      state = nextRound(state);
    }
    expect(state.phase).toBe("done");
    expect(state.mode).toBe("daily");
  });
});
