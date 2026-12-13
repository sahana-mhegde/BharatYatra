import Image from "next/image";
import { TripBudgetCard } from "@/components/trip-budget-card";
import {
  type DayImages,
  type DayWeatherMap,
  type Journey,
  type ShownItinerary,
  type TripBudget,
  type Condition,
  type WeatherStatus,
  LONG_TRIP_KM,
  suggestedModes,
} from "@/lib/itinerary";

const TRAVEL_ICONS: Record<string, string> = {
  car: "🚗",
  taxi: "🚕",
  bus: "🚌",
  train: "🚆",
  flight: "✈️",
  plane: "✈️",
  boat: "⛴️",
};

/** Hotels are 2 to 5 stars; keep odd values from the model in range. */
function stars(value: number) {
  return Math.min(5, Math.max(2, Math.round(value)));
}

function travelIcon(mode: string) {
  const key = Object.keys(TRAVEL_ICONS).find((k) =>
    mode.toLowerCase().includes(k),
  );
  return key ? TRAVEL_ICONS[key] : "🧭";
}

/** The generated trip: title, getting there, summary, one card per day, getting home, then tips. */
export function ItineraryView({
  itinerary,
  images = {},
  weather = {},
  weatherStatus,
  forecastAsOf,
  oneColumn = false,
  budget,
  currency,
}: {
  itinerary: ShownItinerary;
  images?: DayImages;
  /** Forecasts by day number, from Open-Meteo (see lib/weather.ts). */
  weather?: DayWeatherMap;
  weatherStatus?: WeatherStatus;
  /** When the forecast was fetched; shown for saved trips so it isn't mistaken for fresh. */
  forecastAsOf?: string;
  /** One day card per row on wide screens (when the chat panel sits beside it). */
  oneColumn?: boolean;
  /** The Trip budget card (lib/trip-budget.ts); missing for older saved trips. */
  budget?: TripBudget | null;
  /** The chat's "Show costs in" currency, for the budget card. */
  currency?: string;
}) {
  return (
    <section aria-labelledby="trip-title" className="mt-10">
      <h2 id="trip-title" className="text-2xl font-bold text-slate-900">
        {itinerary.tripTitle}
      </h2>
      <JourneyCard label="Getting there" journey={itinerary.gettingThere} />
      <p className="mt-4 text-slate-700">{itinerary.summary}</p>
      {weatherStatus === "tooFar" && (
        <p className="mt-2 text-sm text-slate-600">
          🌦️ Forecasts appear when your trip is within 15 days; until then each day shows the typical weather for the month.
        </p>
      )}
      {weatherStatus === "ok" && forecastAsOf && (
        <p className="mt-2 text-sm text-slate-600">
          🌦️ Forecast from{" "}
          {new Date(forecastAsOf).toLocaleDateString("en-IN", {
            weekday: "short",
            day: "numeric",
            month: "short",
            timeZone: "Asia/Kolkata",
          })}
          : it may have changed since.
        </p>
      )}

      <ol className={`mt-6 grid gap-4 sm:grid-cols-2 ${oneColumn ? "lg:grid-cols-1" : ""}`}>
        {itinerary.days.map((day) => {
          const photo = images[String(day.day)];
          return (
            <li
              key={day.day}
              className="overflow-hidden rounded-2xl border border-slate-900/10 bg-white/90 shadow-sm"
            >
              {photo && (
                <figure>
                  <div className="relative aspect-[16/9] bg-slate-100">
                    <Image
                      src={photo.url}
                      alt={photo.title}
                      fill
                      sizes="(min-width: 640px) 50vw, 100vw"
                      className="object-cover"
                    />
                  </div>
                  <figcaption className="truncate px-5 pt-2 text-[11px] text-slate-500">
                    Photo:{" "}
                    <a
                      href={photo.source}
                      target="_blank"
                      rel="noreferrer"
                      className="underline"
                    >
                      {photo.author}
                    </a>{" "}
                    · {photo.license} · Wikimedia Commons
                  </figcaption>
                </figure>
              )}
              <div className="p-5">
                <p className="text-xs font-semibold uppercase tracking-widest text-orange-700">
                  Day {day.day} · {day.city}
                </p>
                <h3 className="mt-1 font-semibold text-slate-900">
                  {day.theme}
                </h3>
                <p className="mt-1 text-sm text-slate-600">📍 {day.landmark}</p>
                <DayForecast forecast={weather[String(day.day)]} />

                {day.travel && (
                  <p className="mt-3 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-900">
                    <span aria-hidden="true">
                      {travelIcon(day.travel.mode)}{" "}
                    </span>
                    {day.travel.from} → {day.travel.to} by {day.travel.mode} · ~
                    {day.travel.hours} h (estimate)
                  </p>
                )}

                <dl className="mt-3 space-y-2 text-sm text-slate-700">
                  {(
                    [
                      ["🌅 Morning", day.morning],
                      ["☀️ Afternoon", day.afternoon],
                      ["🌙 Evening", day.evening],
                    ] as const
                  ).map(([label, text]) => (
                    <div key={label}>
                      <dt className="font-medium text-slate-900">{label}</dt>
                      <dd>{text}</dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-4 rounded-lg bg-violet-50 px-3 py-2 text-sm text-violet-950">
                  <p className="font-medium">
                    🏨 {day.hotel.name}{" "}
                    <span aria-label={`${stars(day.hotel.stars)} stars`} className="text-amber-500">
                      {"★".repeat(stars(day.hotel.stars))}
                    </span>
                  </p>
                  <p className="text-violet-900/80">
                    Near {day.hotel.nearTo} · {day.hotel.estPerNightINR} per room per night
                    (estimate)
                  </p>
                </div>

                <p className="mt-4 text-sm font-medium text-emerald-800">
                  Food, sights and local travel: {day.estCostINR}{" "}
                  <span className="font-normal text-slate-500">(estimate)</span>
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      {itinerary.gettingHome && (
        <JourneyCard label="🏠 Getting home" journey={itinerary.gettingHome} />
      )}

      {budget && <TripBudgetCard budget={budget} currency={currency} />}

      {itinerary.tips.length > 0 && (
        <div className="mt-6 rounded-2xl border border-amber-300/60 bg-amber-50/90 p-5">
          <h3 className="font-semibold text-slate-900">💡 Tips</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
            {itinerary.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** "2026-12-17" → "Thu 17 Dec" (the date itself, whatever the viewer's time zone). */
function shortDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** One day's forecast line; nothing when there's no forecast to show. */
const TYPICAL_ICONS: Record<Condition, string> = {
  hot: "☀️",
  pleasant: "🌤️",
  cold: "❄️",
  monsoon: "🌧️",
  mixed: "⛅",
};

function DayForecast({ forecast }: { forecast: DayWeatherMap[string] | undefined }) {
  if (forecast === "notYet") {
    return <p className="mt-1 text-sm text-slate-500">🌦️ Forecast not available yet</p>;
  }
  if (!forecast) return null;
  if ("typical" in forecast) {
    // From our season data: always labelled "Typical", never passed off as a forecast.
    return (
      <p className="mt-1 text-sm text-slate-600">
        {TYPICAL_ICONS[forecast.typical]} Typical for {forecast.month}: {forecast.typical}
      </p>
    );
  }
  const temp = forecast.maxTempC == null ? "–" : `${Math.round(forecast.maxTempC)}°C`;
  const rain = forecast.rainChancePercent == null ? "–" : `${forecast.rainChancePercent}%`;
  return (
    <p className="mt-1 text-sm text-sky-800">
      🌦️ {shortDate(forecast.date)} · {temp} · {rain} rain
    </p>
  );
}

/**
 * The journey to the destination (first card) or back home (after the last
 * day). The mode follows our 400 km rule (lib/itinerary.ts); the distance and
 * note are the model's estimates.
 */
function JourneyCard({ label, journey }: { label: string; journey: Journey }) {
  const { modes, icon } = suggestedModes(journey.distanceKm);
  const km = Math.round(journey.distanceKm).toLocaleString("en-IN");
  return (
    <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50/90 p-5">
      <p className="text-xs font-semibold uppercase tracking-widest text-sky-800">
        {label}
      </p>
      <p className="mt-1 text-lg font-semibold text-slate-900">
        {journey.from} → {journey.to}
      </p>
      <p className="mt-1 text-slate-800">
        <span aria-hidden="true">{icon} </span>
        Suggested: <strong>{modes.join(" or ")}</strong> · about {km} km by road (estimate)
      </p>
      <p className="mt-1 text-sm text-slate-600">
        {journey.distanceKm > LONG_TRIP_KM
          ? `More than ${LONG_TRIP_KM} km, so a train or flight saves a long day on the road.`
          : `${LONG_TRIP_KM} km or less, so a car or taxi is easiest.`}{" "}
        {journey.note}
      </p>
    </div>
  );
}
