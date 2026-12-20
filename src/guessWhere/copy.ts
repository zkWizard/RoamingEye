/** Everyday words for the Guess Where game. */

export const GUESS_COPY = {
  button: "Guess Where",
  buttonLabel: "Guess Where, a five round globe game",
  title: "Guess Where",
  lobbyLead: "Read a clue, spin the Earth, and tap where you think it is.",
  daily: "Today's Challenge",
  dailyHint: "The same five places for everyone today.",
  endless: "Endless / Random",
  endlessHint: "A fresh mix of places each time you play.",
  close: "Close",
  round: (n: number, total: number) => `Round ${n} of ${total}`,
  clueLabel: "Clue",
  hint: "Need a hint?",
  hintNote: "A hint lowers the most points you can earn this round.",
  regionLabel: "Region",
  tapGlobe: "Spin the globe and tap your guess.",
  lock: "Lock in guess",
  needPin: "Tap the globe first, then lock in your guess.",
  resultTitle: "How close were you?",
  miles: (miles: string) => `${miles} miles`,
  km: (km: string) => `${km} km`,
  points: (pts: number) => `${pts.toLocaleString("en-US")} points`,
  next: "Next round",
  seeScore: "See final score",
  finalTitle: "Your score",
  outOf: (total: number) => `out of ${total.toLocaleString("en-US")}`,
  copyScore: "Copy score",
  copied: "Score copied",
  playAgain: "Play again",
  starsLabel: (stars: number) => `${stars} out of 5 stars`,
  dailyName: "Today's Challenge",
  endlessName: "Endless",
} as const;

export function formatDistance(km: number): { miles: string; km: string } {
  const miles = km / 1.609344;
  const mileText =
    miles >= 100 ? Math.round(miles).toLocaleString("en-US") : miles.toFixed(1);
  const kmText =
    km >= 100 ? Math.round(km).toLocaleString("en-US") : km.toFixed(1);
  return { miles: mileText, km: kmText };
}
