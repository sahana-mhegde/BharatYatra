"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ItineraryView } from "@/components/itinerary-view";
import { SAVED_TRIP_KEY, SavedTrip } from "@/lib/itinerary";

// localStorage only exists in the browser; the server sees "nothing saved".
const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};
const readSaved = () => localStorage.getItem(SAVED_TRIP_KEY);

/** Checks what was in storage with Zod, since it may be old or edited. */
function parseSaved(raw: string | null): SavedTrip | null {
  if (!raw) return null;
  try {
    const saved = SavedTrip.safeParse(JSON.parse(raw));
    return saved.success ? saved.data : null;
  } catch {
    return null;
  }
}

/** True if the search words appear in the trip's region, title or cities. */
function matches(trip: SavedTrip, query: string) {
  const text = [
    trip.request.region,
    trip.request.fromCity ?? "",
    trip.itinerary.tripTitle,
    ...trip.itinerary.days.map((d) => `${d.city} ${d.landmark}`),
  ]
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => text.includes(word));
}

const buttonClass =
  "mt-5 inline-block rounded-full bg-amber-300 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-200";

/**
 * Search results: the last trip planned in this browser. Shown as a match
 * when the search words fit it; otherwise shown below a "no itinerary" note.
 */
export function LastItinerary({ query }: { query: string }) {
  const raw = useSyncExternalStore(subscribe, readSaved, () => null);
  const trip = parseSaved(raw);
  const found = trip !== null && matches(trip, query);

  return (
    <main className="bg-paper flex-1 px-6 py-10">
      <div className="mx-auto max-w-4xl">
        <section className="rounded-2xl border border-slate-900/10 bg-white/85 p-6 text-center shadow-sm">
          <p className="text-4xl" aria-hidden="true">
            {found ? "🧳" : "🔍"}
          </p>
          <h1 className="mt-3 text-2xl font-bold text-slate-900">
            {found ? `Your itinerary for “${query}”` : "No itinerary yet"}
          </h1>
          {!found && (
            <p className="mt-2 text-slate-700">
              We don&apos;t have an itinerary for &ldquo;{query}&rdquo; yet.
            </p>
          )}
          {!trip && (
            <Link href="/plan" className={buttonClass}>
              Plan one with the Travel form
            </Link>
          )}
        </section>

        {trip && (
          <>
            {!found && (
              <h2 className="mt-10 text-sm font-semibold uppercase tracking-widest text-slate-600">
                Your last planned trip
              </h2>
            )}
            <p className="mt-4 text-sm text-slate-600">
              {trip.request.fromCity ? `${trip.request.fromCity} → ` : ""}
              {trip.request.region} · {trip.request.fromDate} to {trip.request.toDate} · planned{" "}
              {new Date(trip.savedAt).toLocaleString()}
            </p>
            <div className="-mt-6">
              <ItineraryView
                itinerary={trip.itinerary}
                images={trip.images}
                weather={trip.weather}
                weatherStatus={trip.weatherStatus}
                forecastAsOf={trip.weatherFetchedAt}
                budget={trip.budget}
              />
            </div>
          </>
        )}
      </div>
    </main>
  );
}
