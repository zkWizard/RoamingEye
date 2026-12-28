import { localDateKey } from "./seed";

const KEY = "roamingeye:guess-where-daily";

interface DailyRecord {
  day: string;
  score: number;
}

/** Best Today's Challenge score for this local day, if the player finished one. */
export function readDailyScore(date: Date = new Date()): number | null {
  const record = readRecord();
  if (!record || record.day !== localDateKey(date)) return null;
  return record.score;
}

/** Keep the best finished daily score for this local day. */
export function writeDailyScore(score: number, date: Date = new Date()): void {
  if (!Number.isFinite(score) || score < 0) return;
  const day = localDateKey(date);
  const previous = readDailyScore(date);
  const next =
    previous === null ? score : Math.max(previous, Math.round(score));
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ day, score: next } satisfies DailyRecord)
    );
  } catch {
    // Private mode. The round still plays.
  }
}

function readRecord(): DailyRecord | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DailyRecord>;
    if (typeof parsed.day !== "string" || typeof parsed.score !== "number") {
      return null;
    }
    if (!Number.isFinite(parsed.score)) return null;
    return { day: parsed.day, score: parsed.score };
  } catch {
    return null;
  }
}
