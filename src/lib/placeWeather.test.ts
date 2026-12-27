import { afterEach, describe, expect, it, vi } from "vitest";
import {
  abortLivePlaceWeather,
  celsiusToFahrenheit,
  clearLivePlaceWeatherCache,
  fetchLivePlaceWeather,
  formatLivePlaceWeather,
  livePlaceWeatherUrl,
  parseLivePlaceWeather,
  placeWeatherCacheKey,
  weatherLabelFromCode,
  PLACE_WEATHER_TTL_MS,
} from "./placeWeather";

afterEach(() => {
  clearLivePlaceWeatherCache();
  abortLivePlaceWeather();
  vi.useRealTimers();
});

describe("WMO weather labels", () => {
  it("maps everyday sky codes to plain labels", () => {
    expect(weatherLabelFromCode(0)).toBe("Clear sky");
    expect(weatherLabelFromCode(2)).toBe("Partly cloudy");
    expect(weatherLabelFromCode(3)).toBe("Overcast");
    expect(weatherLabelFromCode(61)).toBe("Light rain");
    expect(weatherLabelFromCode(63)).toBe("Rain");
    expect(weatherLabelFromCode(95)).toBe("Thunderstorm");
    expect(weatherLabelFromCode(73)).toBe("Snow");
    expect(weatherLabelFromCode(45)).toBe("Fog");
  });

  it("never returns a raw WMO code or scientific wording", () => {
    for (const code of [0, 1, 2, 3, 45, 51, 61, 71, 80, 95, 99]) {
      const label = weatherLabelFromCode(code);
      expect(label).toBeTruthy();
      expect(label).not.toMatch(/\d/);
      expect(label?.toLowerCase()).not.toMatch(/wmo|cumul|precip/);
    }
    expect(weatherLabelFromCode(1234)).toBeNull();
  });
});

describe("formatLivePlaceWeather", () => {
  it("writes a calm line with Celsius, Fahrenheit, and notable wind", () => {
    expect(
      formatLivePlaceWeather({
        temperatureC: 20.2,
        weatherCode: 0,
        windKmh: 11.4,
        apparentC: 19,
        isDay: true,
      })
    ).toBe("Clear sky, 20°C (68°F), wind 11 km/h");
  });

  it("leaves out a calm wind and still shows both temperature scales", () => {
    expect(
      formatLivePlaceWeather({
        temperatureC: 3.4,
        weatherCode: 3,
        windKmh: 1.1,
        apparentC: 0.4,
        isDay: true,
      })
    ).toBe("Overcast, 3°C (37°F)");
  });

  it("converts freezing air without an em dash", () => {
    expect(celsiusToFahrenheit(0)).toBe(32);
    expect(celsiusToFahrenheit(-5)).toBe(23);
    const line = formatLivePlaceWeather({
      temperatureC: -5.2,
      weatherCode: 71,
      windKmh: 18,
      apparentC: -9,
      isDay: false,
    });
    expect(line).toBe("Light snow, -5°C (23°F), wind 18 km/h");
    expect(line).not.toContain("\u2014");
  });
});

describe("Open-Meteo URL and cache key", () => {
  it("asks for the current fields the card needs", () => {
    expect(livePlaceWeatherUrl(30.2672, -97.7431)).toBe(
      "https://api.open-meteo.com/v1/forecast?latitude=30.267&longitude=-97.743" +
        "&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day" +
        "&temperature_unit=celsius&wind_speed_unit=kmh"
    );
  });

  it("rounds nearby points to about a tenth of a degree", () => {
    expect(placeWeatherCacheKey(30.2672, -97.7431)).toBe("30.3,-97.7");
    expect(placeWeatherCacheKey(30.31, -97.74)).toBe(
      placeWeatherCacheKey(30.34, -97.72)
    );
  });
});

describe("parseLivePlaceWeather", () => {
  it("reads the current block", () => {
    expect(
      parseLivePlaceWeather({
        current: {
          temperature_2m: 15.4,
          weather_code: 0,
          wind_speed_10m: 9.1,
          apparent_temperature: 10.9,
          is_day: 0,
        },
      })
    ).toEqual({
      temperatureC: 15.4,
      weatherCode: 0,
      windKmh: 9.1,
      apparentC: 10.9,
      isDay: false,
    });
  });

  it("returns null when the sky is missing", () => {
    expect(parseLivePlaceWeather({ current: {} })).toBeNull();
    expect(parseLivePlaceWeather(null)).toBeNull();
  });
});

describe("fetchLivePlaceWeather", () => {
  const austin = {
    current: {
      temperature_2m: 20,
      weather_code: 0,
      wind_speed_10m: 11,
      apparent_temperature: 19,
      is_day: 1,
    },
  };

  it("returns a formatted line from a good response", async () => {
    const line = await fetchLivePlaceWeather(30.27, -97.74, {
      fetchJson: async () => austin,
    });
    expect(line).toBe("Clear sky, 20°C (68°F), wind 11 km/h");
  });

  it("reuses a cached line for a nearby point within 10 minutes", async () => {
    let calls = 0;
    const fetchJson = async () => {
      calls += 1;
      return austin;
    };
    const first = await fetchLivePlaceWeather(30.27, -97.74, {
      now: 1_000,
      fetchJson,
    });
    const second = await fetchLivePlaceWeather(30.31, -97.71, {
      now: 1_000 + PLACE_WEATHER_TTL_MS - 1,
      fetchJson,
    });
    expect(first).toBe(second);
    expect(calls).toBe(1);
  });

  it("asks again after the cache expires", async () => {
    let calls = 0;
    const fetchJson = async () => {
      calls += 1;
      return austin;
    };
    await fetchLivePlaceWeather(30.27, -97.74, { now: 1_000, fetchJson });
    await fetchLivePlaceWeather(30.27, -97.74, {
      now: 1_000 + PLACE_WEATHER_TTL_MS + 1,
      fetchJson,
    });
    expect(calls).toBe(2);
  });

  it("returns null when the lookup fails", async () => {
    const line = await fetchLivePlaceWeather(35.68, 139.69, {
      fetchJson: async () => {
        throw new Error("offline");
      },
    });
    expect(line).toBeNull();
  });

  it("returns null when the caller aborts", async () => {
    const controller = new AbortController();
    const pending = fetchLivePlaceWeather(35.68, 139.69, {
      signal: controller.signal,
      fetchJson: (_url, signal) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        }),
    });
    controller.abort();
    await expect(pending).resolves.toBeNull();
  });

  it("returns null when the lookup times out", async () => {
    vi.useFakeTimers();
    const pending = fetchLivePlaceWeather(35.68, 139.69, {
      timeoutMs: 40,
      fetchJson: (_url, signal) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        }),
    });
    await vi.advanceTimersByTimeAsync(40);
    await Promise.resolve();
    await expect(pending).resolves.toBeNull();
  });

  it("shares one in-flight lookup for the same rounded place", async () => {
    let calls = 0;
    let release: ((value: typeof austin) => void) | undefined;
    const fetchJson = () => {
      calls += 1;
      return new Promise<typeof austin>((resolve) => {
        release = resolve;
      });
    };
    const first = fetchLivePlaceWeather(30.27, -97.74, { fetchJson });
    const second = fetchLivePlaceWeather(30.31, -97.71, { fetchJson });
    expect(calls).toBe(1);
    release?.(austin);
    await expect(first).resolves.toBe("Clear sky, 20°C (68°F), wind 11 km/h");
    await expect(second).resolves.toBe("Clear sky, 20°C (68°F), wind 11 km/h");
  });

  it("aborts the previous place when a new lookup starts", async () => {
    let firstAborted = false;
    const first = fetchLivePlaceWeather(30.27, -97.74, {
      fetchJson: (_url, signal) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => {
            firstAborted = true;
            reject(new DOMException("Aborted", "AbortError"));
          });
        }),
    });
    const second = fetchLivePlaceWeather(35.68, 139.69, {
      fetchJson: async () => ({
        current: {
          temperature_2m: 4,
          weather_code: 2,
          wind_speed_10m: 3,
        },
      }),
    });
    await expect(first).resolves.toBeNull();
    await expect(second).resolves.toBe("Partly cloudy, 4°C (39°F)");
    expect(firstAborted).toBe(true);
  });
});
