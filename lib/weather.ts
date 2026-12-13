/**
 * Daily forecast for a trip, from Open-Meteo (free, no key needed).
 * Server-only. The 16-day limit is decided here, not by the model.
 */
import { typicalFor } from "@/lib/seasons";
import { z } from "zod";
import { TIMEOUT_MS, type Place, geocodeCity } from "@/lib/geocode";
import type { DayWeather, DayWeatherMap, WeatherStatus } from "@/lib/itinerary";

/** Open-Meteo forecasts today plus the next 15 days: 16 days in all. */
export const FORECAST_DAYS = 16;

const DAY_MS = 24 * 60 * 60 * 1000;

export type WeatherDay = DayWeather;

export type WeatherResult =
  | { status: "ok"; city: string; state: string | null; days: WeatherDay[]; missingFrom: string | null }
  | { status: "tooFar"; city: string; daysAway: number }
  | { status: "notFound"; city: string }
  | { status: "unavailable"; city: string };

const ForecastReply = z.object({
  daily: z.object({
    time: z.array(z.string()),
    temperature_2m_max: z.array(z.number().nullable()),
    precipitation_probability_max: z.array(z.number().nullable()),
  }),
});

/** Today's date in India, as YYYY-MM-DD. */
export function todayInIndia(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

const addDays = (iso: string, days: number) =>
  new Date(Date.parse(iso) + days * DAY_MS).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

/**
 * The last date Open-Meteo will forecast. It counts its 16 days from
 * today's UTC date; late in the evening India is already on the next day,
 * so the window is counted the same way the service counts it.
 */
function lastForecastDay() {
  return addDays(new Date().toISOString().slice(0, 10), FORECAST_DAYS - 1);
}

/** Daily max temperature and chance of rain at a place, start to end inclusive. Throws on failure. */
async function fetchDaily(place: Place, start: string, end: string): Promise<DayWeather[]> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    daily: "temperature_2m_max,precipitation_probability_max",
    timezone: "Asia/Kolkata",
    start_date: start,
    end_date: end,
  }).toString();
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`Forecast failed (HTTP ${res.status})`);
  const { daily } = ForecastReply.parse(await res.json());
  return daily.time.map((date, i) => ({
    date,
    maxTempC: daily.temperature_2m_max[i] ?? null,
    rainChancePercent: daily.precipitation_probability_max[i] ?? null,
  }));
}

/**
 * Max temperature and chance of rain for each trip day in `city`.
 * Trips starting beyond the forecast window get "tooFar" (no call made);
 * a trip that runs past it gets the days that exist plus missingFrom.
 */
export async function getTripWeather(city: string, fromDate: string, toDate: string): Promise<WeatherResult> {
  const today = todayInIndia();
  const last = lastForecastDay();
  const start = fromDate < today ? today : fromDate;
  if (start > last) {
    return { status: "tooFar", city, daysAway: daysBetween(today, fromDate) };
  }
  const end = toDate > last ? last : toDate;

  try {
    const place = await geocodeCity(city);
    if (!place) return { status: "notFound", city };
    return {
      status: "ok",
      city: place.name,
      state: place.state,
      days: await fetchDaily(place, start, end),
      missingFrom: toDate > last ? addDays(last, 1) : null,
    };
  } catch {
    // Timeout, network error or an unexpected reply: say so, don't guess.
    return { status: "unavailable", city };
  }
}

/**
 * Forecasts for itinerary days: day N is fromDate + (N - 1), in that day's
 * city. One lookup per city, all in parallel. Never throws: a failed city
 * just gives null for its days, so the plan always shows.
 */
export async function forecastForDays(
  days: { day: number; city: string }[],
  fromDate: string,
): Promise<{ weather: DayWeatherMap; weatherStatus: WeatherStatus }> {
  const today = todayInIndia();
  const last = lastForecastDay();
  // Beyond the window: the usual weather for that month, or "notYet" if the
  // city isn't in our season data (we show nothing rather than guess).
  const typical = (city: string, date: string): DayWeatherMap[string] => {
    const t = typicalFor(city, date);
    return t ? { typical: t.condition, month: t.month } : "notYet";
  };
  if (fromDate > last) {
    const weather: DayWeatherMap = {};
    for (const d of days) {
      const t = typical(d.city, addDays(fromDate, d.day - 1));
      // No season data: leave the day out, so its card shows no weather line.
      if (t !== "notYet") weather[String(d.day)] = t;
    }
    return { weather, weatherStatus: "tooFar" };
  }

  const weather: DayWeatherMap = {};
  // Keyed by lower-case name, so "Hampi" and "hampi" share one lookup.
  const byCity = new Map<string, { name: string; days: { day: number; date: string }[] }>();
  for (const d of days) {
    const date = addDays(fromDate, d.day - 1);
    if (date > last) weather[String(d.day)] = typical(d.city, date);
    else if (date < today) weather[String(d.day)] = null;
    else {
      const key = d.city.trim().toLowerCase();
      const entry = byCity.get(key) ?? { name: d.city.trim(), days: [] };
      entry.days.push({ day: d.day, date });
      byCity.set(key, entry);
    }
  }

  await Promise.all(
    [...byCity.values()].map(async ({ name: city, days: cityDays }) => {
      const dates = cityDays.map((d) => d.date).sort();
      try {
        const place = await geocodeCity(city);
        const forecast = place ? await fetchDaily(place, dates[0], dates[dates.length - 1]) : [];
        for (const d of cityDays) {
          weather[String(d.day)] = forecast.find((f) => f.date === d.date) ?? null;
        }
      } catch {
        for (const d of cityDays) weather[String(d.day)] = null;
      }
    }),
  );

  const anyForecast = Object.values(weather).some((w) => w !== null && typeof w === "object" && "date" in w);
  return { weather, weatherStatus: anyForecast ? "ok" : "none" };
}
