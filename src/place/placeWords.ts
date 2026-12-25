/**
 * Weather and clock lines for the place card.
 * Kept apart from Near here so that panel stays in its own chunk.
 */

const WEATHER_WORDS: Record<number, string> = {
  0: "clear",
  1: "mainly clear",
  2: "partly cloudy",
  3: "overcast",
  45: "fog",
  48: "fog",
  51: "light drizzle",
  53: "drizzle",
  55: "heavy drizzle",
  56: "freezing drizzle",
  57: "freezing drizzle",
  61: "light rain",
  63: "rain",
  65: "heavy rain",
  66: "freezing rain",
  67: "freezing rain",
  71: "light snow",
  73: "snow",
  75: "heavy snow",
  77: "snow grains",
  80: "light showers",
  81: "showers",
  82: "heavy showers",
  85: "light snow showers",
  86: "snow showers",
  95: "a thunderstorm",
  96: "a thunderstorm with hail",
  99: "a thunderstorm with hail",
};

function weatherWords(code: number): string | null {
  if (!Number.isFinite(code)) return null;
  return WEATHER_WORDS[code] ?? null;
}

export function weatherPhrase(
  temperatureC: number,
  code: number
): string | null {
  if (!Number.isFinite(temperatureC)) return null;
  const temp = `${Math.round(temperatureC)}°C`;
  const sky = weatherWords(code);
  return sky ? `${temp} and ${sky}` : temp;
}

/** "A morning" and "An afternoon" for fallback weather lines. */
export function indefiniteArticle(word: string): "A" | "An" {
  return /^[aeiou]/i.test(word.trim()) ? "An" : "A";
}

/** "Local time is 7:31 in the morning, 9 hours ahead." */
export function plainPlaceClock(nowMs: number, offsetHours: number): string {
  if (!Number.isFinite(nowMs) || !Number.isFinite(offsetHours)) {
    return "Local time is not available";
  }
  const shifted = new Date(nowMs + offsetHours * 3_600_000);
  const hour24 = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  let hour = hour24 % 12;
  if (hour === 0) hour = 12;
  const clock = `${hour}:${String(minute).padStart(2, "0")}`;
  const when = placeTimeOfDay(hour24, minute, clock);
  const shift = placeOffsetWords(offsetHours);
  return shift ? `Local time is ${when}, ${shift}.` : `Local time is ${when}.`;
}

function placeTimeOfDay(hour24: number, minute: number, clock: string): string {
  if (hour24 === 0 && minute === 0) return "midnight";
  if (hour24 === 12 && minute === 0) return "noon";
  if (hour24 < 12) return `${clock} in the morning`;
  if (hour24 < 17) return `${clock} in the afternoon`;
  if (hour24 < 21) return `${clock} in the evening`;
  return `${clock} at night`;
}

function placeOffsetWords(hours: number): string | null {
  if (hours === 0) return null;
  const direction = hours > 0 ? "ahead" : "behind";
  let whole = Math.trunc(Math.abs(hours));
  let minutes = Math.round((Math.abs(hours) - whole) * 60);
  if (minutes === 60) {
    whole += 1;
    minutes = 0;
  }
  if (minutes === 0) {
    return whole === 1 ? `1 hour ${direction}` : `${whole} hours ${direction}`;
  }
  if (minutes === 30) {
    if (whole === 0) return `half an hour ${direction}`;
    if (whole === 1) return `1 and a half hours ${direction}`;
    return `${whole} and a half hours ${direction}`;
  }
  if (whole === 0) {
    return minutes === 1
      ? `1 minute ${direction}`
      : `${minutes} minutes ${direction}`;
  }
  const hourWord = whole === 1 ? "hour" : "hours";
  const minuteWord = minutes === 1 ? "minute" : "minutes";
  return `${whole} ${hourWord} and ${minutes} ${minuteWord} ${direction}`;
}
