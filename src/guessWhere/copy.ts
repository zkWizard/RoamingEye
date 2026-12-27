/** Everyday words for the Guess Where game. */

export const GUESS_COPY = {
  button: "Guess Where",
  buttonLabel: "Guess Where, a five round globe game",
  title: "Guess Where",
  lobbyLead:
    "Five rounds. Read a clue, tap the Earth, and see how close you got.",
  stepRead: "Read the clue.",
  stepTap: "Spin the Earth and tap where you think it is.",
  stepLock: "Lock in your guess and see the answer.",
  daily: "Today's Challenge",
  dailyHint: "Five places, the same for everyone today.",
  dailyDone: (score: string) => `You scored ${score} today.`,
  endless: "New mix",
  endlessHint: "Five new places each time you play.",
  close: "Close",
  round: (n: number, total: number) => `Round ${n} of ${total}`,
  scoreSoFar: (pts: number) => `Score so far: ${formatPoints(pts)}`,
  clueLabel: "Clue",
  hint: "Need a hint?",
  hintNote: "A hint makes this round worth a little less.",
  regionLabel: "Region",
  tapGlobe: "Spin the Earth and tap your guess.",
  pinDown: "Your pin is down. Tap again to move it, or lock it in.",
  lock: "Lock in guess",
  needPin: "Tap the Earth first, then lock in your guess.",
  resultTitle: "How close were you?",
  pinLegend: "Yellow is you. Green is the answer.",
  miles: (miles: string) => `${miles} miles`,
  km: (km: string) => `${km} km`,
  points: (pts: number) =>
    pts === 1 ? "1 point" : `${formatPoints(pts)} points`,
  next: "Next round",
  seeScore: "See final score",
  finalTitle: "Your score",
  outOf: (total: number) => `out of ${formatPoints(total)}`,
  copyScore: "Copy score",
  copied: "Score copied",
  playAgain: "Play again",
  playMix: "Play a new mix",
  starsLabel: (stars: number) => `${stars} out of 5 stars`,
  dailyName: "Today's Challenge",
  endlessName: "New mix",
  youPin: "You",
  answerPin: "Here",
  cheer: (stars: number) => {
    if (stars >= 5) return "You really know this Earth.";
    if (stars === 4) return "Sharp guessing.";
    if (stars === 3) return "Nice work. Want another go?";
    if (stars === 2) return "Good start. Play again.";
    return "Every round is a new clue. Play again.";
  },
} as const;

export function formatPoints(pts: number): string {
  return pts.toLocaleString("en-US");
}

export function formatDistance(km: number): { miles: string; km: string } {
  const miles = km / 1.609344;
  const mileText =
    miles >= 100 ? Math.round(miles).toLocaleString("en-US") : miles.toFixed(1);
  const kmText =
    km >= 100 ? Math.round(km).toLocaleString("en-US") : km.toFixed(1);
  return { miles: mileText, km: kmText };
}
