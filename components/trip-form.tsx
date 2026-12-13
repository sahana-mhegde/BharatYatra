"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { z } from "zod";
import { ItineraryView } from "@/components/itinerary-view";
import { TripChat } from "@/components/trip-chat";
import {
  DayImages,
  DayWeatherMap,
  Itinerary,
  TripBudget,
  WeatherStatus,
  MAX_DAYS,
  SAVED_TRIP_KEY,
  type SavedTrip,
  KID_MAX_AGE,
  SENIOR_MIN_AGE,
  TripRequest,
  countTravelers,
  todayISO,
  tripDays,
} from "@/lib/itinerary";

type AgeField = "seniorAges" | "kidAges";
type Fields = Record<Exclude<keyof TripRequest, AgeField>, string>;
// Keyed by field name, or "seniorAges.0" etc. for a single age box.
type FieldErrors = Partial<Record<string, string>>;

type Result =
  | { status: "idle" }
  | { status: "loading" }
  | {
      status: "done";
      request: TripRequest;
      itinerary: Itinerary;
      images: DayImages;
      weather: DayWeatherMap;
      weatherStatus: WeatherStatus;
      weatherFetchedAt: string;
      budget: TripBudget | null;
    }
  | { status: "error"; message: string }
  // "Travelling to" is outside India; suggestions show after a click.
  | { status: "notInIndia"; message: string; suggestions: string[]; showSuggestions: boolean };

const NotInIndiaReply = z.object({
  error: z.literal("notInIndia"),
  message: z.string(),
  suggestions: z.array(z.string()),
});

// Every field starts empty; examples are shown as placeholders only.
const EMPTY: Fields = {
  fromCity: "",
  region: "",
  fromDate: "",
  toDate: "",
  travelers: "",
  budgetINR: "",
  interests: "",
  comments: "",
};

const noSubscribe = () => () => {};

const inputClass =
  "mt-0.5 w-full rounded-lg border border-slate-900/15 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-200";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A family trip to `place` from a homepage photo: 4 days starting one month
 * from today, 2 adults and 2 kids (ages optional), interests = what the
 * place is famous for.
 */
function placeTrip(place: string, interests: string) {
  const [y, m, d] = todayISO().split("-").map(Number);
  const start = Date.UTC(y, m, d); // month is 0-based, so `m` is next month
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const fields: Fields = {
    ...EMPTY,
    region: place,
    fromDate: iso(start),
    toDate: iso(start + 3 * DAY_MS),
    travelers: "2 adults, 2 kids",
    interests: interests || "Sightseeing, culture, family-friendly activities",
  };
  const request = TripRequest.safeParse({ ...fields, seniorAges: [], kidAges: [], budgetINR: undefined });
  return request.success ? { fields, request: request.data } : null;
}

/** The Travel form: checks the fields, asks the server, shows the plan. */
export function TripForm() {
  // Clicking a homepage photo opens /plan?place=Hampi: fill in and plan at once.
  const params = useSearchParams();
  const router = useRouter();
  const place = params.get("place")?.trim().slice(0, 80);
  const interests = params.get("interests")?.trim().slice(0, 200) ?? "";
  const [auto] = useState(() => (place ? placeTrip(place, interests) : null));
  const [fields, setFields] = useState<Fields>(auto?.fields ?? EMPTY);
  const [ages, setAges] = useState<Record<AgeField, string[]>>({ seniorAges: [], kidAges: [] });
  const [errors, setErrors] = useState<FieldErrors>({});

  // One age box per senior and per kid mentioned in "Travelers".
  const counts = countTravelers(fields.travelers);
  const ageCount: Record<AgeField, number> = { seniorAges: counts.seniors, kidAges: counts.kids };

  function updateAge(kind: AgeField, index: number, value: string) {
    const next = Array.from({ length: ageCount[kind] }, (_, i) => ages[kind][i] ?? "");
    next[index] = value;
    setAges({ ...ages, [kind]: next });
    setErrors({ ...errors, [kind]: undefined, [`${kind}.${index}`]: undefined });
  }

  function ageValues(kind: AgeField) {
    return Array.from({ length: ageCount[kind] }, (_, i) => {
      const value = ages[kind][i] ?? "";
      return value === "" ? undefined : Number(value);
    }).filter((age) => kind === "seniorAges" || age !== undefined); // kids' ages are optional
  }
  const [result, setResult] = useState<Result>(auto ? { status: "loading" } : { status: "idle" });


  function update(name: keyof Fields, value: string) {
    setFields({ ...fields, [name]: value });
    setErrors({ ...errors, [name]: undefined });
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = TripRequest.safeParse({
      ...fields,
      seniorAges: ageValues("seniorAges"),
      kidAges: ageValues("kidAges"),
      budgetINR: fields.budgetINR.trim() === "" ? undefined : Number(fields.budgetINR),
    });
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        next[issue.path.join(".")] ??= issue.message;
      }
      setErrors(next);
      return;
    }

    setResult({ status: "loading" });
    await plan(parsed.data);
  }

  /** Asks the server for the itinerary, then saves and shows it. */
  async function plan(request: TripRequest) {
    try {
      const res = await fetch("/api/itinerary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      const data = await res.json();
      const notInIndia = NotInIndiaReply.safeParse(data);
      if (res.status === 422 && notInIndia.success) {
        setResult({
          status: "notInIndia",
          message: notInIndia.data.message,
          suggestions: notInIndia.data.suggestions,
          showSuggestions: false,
        });
        return;
      }
      const itinerary = Itinerary.safeParse(data.itinerary);
      if (!res.ok || !itinerary.success) {
        setResult({
          status: "error",
          message: data.error ?? "The plan came back incomplete. Please try again.",
        });
        return;
      }
      const images = DayImages.safeParse(data.images);
      const weather = DayWeatherMap.safeParse(data.weather);
      const weatherStatus = WeatherStatus.safeParse(data.weatherStatus);
      const budget = TripBudget.safeParse(data.budget);
      const done = {
        status: "done",
        request,
        itinerary: itinerary.data,
        images: images.success ? images.data : {},
        weather: weather.success ? weather.data : {},
        weatherStatus: weatherStatus.success ? weatherStatus.data : "none",
        weatherFetchedAt: new Date().toISOString(),
        budget: budget.success ? budget.data : null,
      } as const;
      save(done);
      setPlanId((id) => id + 1); // a new plan starts a new, empty chat
      setPrevious(null);
      setResult(done);
    } catch {
      setResult({
        status: "error",
        message: "Couldn't reach the server. Check your connection and try again.",
      });
    }
  }

  /** Keep the latest trip in this browser, so the search page can find it. */
  function save(trip: Extract<Result, { status: "done" }>) {
    const saved: SavedTrip = {
      request: trip.request,
      itinerary: trip.itinerary,
      images: trip.images,
      weather: trip.weather,
      weatherStatus: trip.weatherStatus,
      weatherFetchedAt: trip.weatherFetchedAt,
      budget: trip.budget,
      savedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(SAVED_TRIP_KEY, JSON.stringify(saved));
    } catch {
      // Storage full or blocked: the plan still shows, it just isn't saved.
    }
  }

  // The chat can change the itinerary (after the traveller says Yes);
  // the version before the last change is kept for one Undo.
  const [planId, setPlanId] = useState(0);
  // The chat's "Show costs in" currency; the Trip budget card uses it too.
  const [currency, setCurrency] = useState("INR");
  const [previous, setPrevious] = useState<Extract<Result, { status: "done" }> | null>(null);

  function applyUpdate(itinerary: Itinerary, newImages: DayImages, newWeather: DayWeatherMap, budget: TripBudget | null) {
    if (result.status !== "done") return;
    // Days whose landmark changed get new photos, and days whose city
    // changed get a new forecast; the rest keep theirs.
    const next = {
      ...result,
      itinerary,
      images: { ...result.images, ...newImages },
      weather: { ...result.weather, ...newWeather },
      // Keep the old budget only if the new one couldn't be worked out.
      budget: budget ?? result.budget,
    };
    setPrevious(result);
    setResult(next);
    save(next);
  }

  function undo() {
    if (!previous) return;
    setResult(previous);
    save(previous);
    setPrevious(null);
  }

  /**
   * Reset: empty form, no itinerary or chat. The saved last trip stays, so
   * search still finds it. A form filled from a homepage photo also drops
   * ?place= from the address, so a refresh doesn't plan that trip again.
   */
  function reset() {
    setFields(EMPTY);
    setAges({ seniorAges: [], kidAges: [] });
    setErrors({});
    setResult({ status: "idle" });
    setPrevious(null);
    if (params.size > 0) router.replace("/plan");
    document.getElementById("fromCity")?.focus();
  }

  // On phones the form fills the screen: scroll to each new plan when it's ready.
  useEffect(() => {
    if (planId > 0 && window.matchMedia("(max-width: 1023px)").matches) {
      document.getElementById("trip-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [planId]);

  // Plan at once when the form was filled in from a homepage photo.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (auto && !autoStarted.current) {
      autoStarted.current = true; // run once, even when React mounts twice in development
      void plan(auto.request);
    }
  });

  function field(
    name: keyof Fields,
    label: string,
    input: React.ReactNode,
    className = "",
  ) {
    return (
      <div className={className}>
        <label htmlFor={name} title={label} className="block truncate text-xs font-medium text-slate-800">
          {label}
        </label>
        {input}
        {errors[name] && (
          <p id={`${name}-error`} className="mt-0.5 text-xs text-rose-700">
            {errors[name]}
          </p>
        )}
      </div>
    );
  }

  // Today's date, read in the browser only (the page itself is prebuilt).
  const today = useSyncExternalStore(noSubscribe, todayISO, () => "");
  const days =
    fields.fromDate && fields.toDate ? tripDays(fields.fromDate, fields.toDate) : 0;

  const textProps = (name: keyof Fields) => ({
    id: name,
    name,
    value: fields[name],
    onChange: (
      e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
    ) =>
      update(name, e.target.value),
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
    className: inputClass,
  });

  return (
    // Wide screens: form and itinerary on the left, chat panel on the right.
    // Phones: one column, so the chat comes after the itinerary.
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6">
      <div className="min-w-0">
        <form
          onSubmit={submit}
          noValidate
          // Compact: 4 columns on wide screens, so the itinerary shows without scrolling.
          className="grid gap-x-3 gap-y-2.5 rounded-2xl border border-slate-900/10 bg-white/85 p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
        >
          {field("fromCity", "Travelling from (optional)", <input {...textProps("fromCity")} placeholder="e.g. Bengaluru" />)}
          {field("region", "Travelling to", <input {...textProps("region")} placeholder="e.g. Tirupati or Rajasthan" />)}
          {field(
            "fromDate",
            "From date",
            <input {...textProps("fromDate")} type="date" min={today || undefined} />,
          )}
          {field(
            "toDate",
            days >= 1 && days <= MAX_DAYS
              ? `To date · 🗓️ ${days} day${days === 1 ? "" : "s"}`
              : `To date (1–${MAX_DAYS} days)`,
            <input {...textProps("toDate")} type="date" min={fields.fromDate || today || undefined} />,
          )}
          {field("travelers", "Travelers", <input {...textProps("travelers")} placeholder="e.g. 2 adults, 1 senior, 1 kid" />)}
          {(["seniorAges", "kidAges"] as const).map((kind) =>
            ageCount[kind] > 0 ? (
              <fieldset key={kind} className="sm:col-span-2 lg:order-1 lg:col-span-4">
                <legend className="text-xs font-medium text-slate-800">
                  {kind === "seniorAges"
                    ? `Age of each senior (above ${SENIOR_MIN_AGE - 1})`
                    : `Age of each kid (0–${KID_MAX_AGE}, optional)`}
                </legend>
                <div className="mt-0.5 flex flex-wrap gap-3">
                  {Array.from({ length: ageCount[kind] }, (_, i) => {
                    const key = `${kind}.${i}`;
                    const label = `${kind === "seniorAges" ? "Senior" : "Kid"} ${i + 1}`;
                    return (
                      <div key={key} className="w-24">
                        <label htmlFor={key} className="text-xs text-slate-600">
                          {label}
                        </label>
                        <input
                          id={key}
                          type="number"
                          inputMode="numeric"
                          min={kind === "seniorAges" ? SENIOR_MIN_AGE : 0}
                          max={kind === "seniorAges" ? 120 : KID_MAX_AGE}
                          placeholder={kind === "seniorAges" ? "e.g. 70" : "e.g. 8"}
                          value={ages[kind][i] ?? ""}
                          onChange={(e) => updateAge(kind, i, e.target.value)}
                          aria-invalid={Boolean(errors[key])}
                          className={inputClass}
                        />
                        {errors[key] && <p className="mt-1 text-xs text-rose-700">{errors[key]}</p>}
                      </div>
                    );
                  })}
                </div>
                {errors[kind] && <p className="mt-0.5 text-xs text-rose-700">{errors[kind]}</p>}
              </fieldset>
            ) : null,
          )}
          {field(
            "budgetINR",
            "Budget ₹ (optional)",
            <input {...textProps("budgetINR")} type="number" min={1} inputMode="numeric" placeholder="Total, e.g. 150000" />,
          )}
          {field(
            "interests",
            "Interests",
            <input {...textProps("interests")} placeholder="e.g. Forts, food" />,
            "sm:col-span-2",
          )}
          {field(
            "comments",
            "Comments (optional)",
            <input
              {...textProps("comments")}
              maxLength={500}
              placeholder="Anything we should know, e.g. senior needs wheelchair access"
            />,
            "sm:col-span-2 lg:order-2 lg:col-span-2",
          )}

          <div className="flex gap-2 sm:col-span-2 lg:order-2 lg:col-span-2 lg:self-end">
            <button
              type="submit"
              disabled={result.status === "loading"}
              className="flex-1 whitespace-nowrap rounded-full bg-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-orange-600/20 transition hover:bg-orange-700 disabled:cursor-wait disabled:opacity-70"
            >
              {result.status === "loading" ? "Planning…" : "✨ Plan my trip"}
            </button>
            <button
              type="button"
              onClick={reset}
              disabled={result.status === "loading"}
              title="Clear the form to plan a different trip"
              className="whitespace-nowrap rounded-full border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              ↺ Reset
            </button>
          </div>
        </form>

        <div aria-live="polite">
          {result.status === "loading" && (
            <p className="mt-8 text-center text-slate-700">
              Planning your trip… this can take a few seconds.
            </p>
          )}
          {result.status === "error" && (
            <p className="mt-8 rounded-xl border border-rose-300 bg-rose-50/90 p-4 text-sm text-rose-800">
              {result.message}
            </p>
          )}
          {result.status === "notInIndia" && (
            <div className="mt-8 rounded-xl border border-amber-300 bg-amber-50/90 p-4 text-amber-950">
              <p>🇮🇳 {result.message}</p>
              {result.showSuggestions ? (
                result.suggestions.length > 0 ? (
                  <div className="mt-3">
                    <p className="text-sm text-amber-900">Tap a place to use it as &ldquo;Travelling to&rdquo;:</p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {result.suggestions.map((suggestion) => (
                        <li key={suggestion}>
                          <button
                            type="button"
                            onClick={() => {
                              update("region", suggestion);
                              setResult({ status: "idle" });
                              document.getElementById("region")?.focus();
                            }}
                            className="rounded-full border border-orange-300 bg-white px-4 py-1.5 text-sm font-medium text-orange-800 hover:bg-orange-100"
                          >
                            {suggestion}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="mt-3 text-sm">Try Goa, Jaipur, Kerala or Varanasi.</p>
                )
              ) : (
                <button
                  type="button"
                  onClick={() => setResult({ ...result, showSuggestions: true })}
                  className="mt-3 rounded-full bg-orange-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-orange-700"
                >
                  Show me suggestions
                </button>
              )}
            </div>
          )}
          {result.status === "done" && (
            <ItineraryView
              itinerary={result.itinerary}
              images={result.images}
              weather={result.weather}
              weatherStatus={result.weatherStatus}
              oneColumn
              budget={result.budget}
              currency={currency}
            />
          )}
        </div>
      </div>

      {/* Stays in view while the day cards scroll past. */}
      <aside aria-label="Chat about your trip" className="lg:sticky lg:top-4">
        {result.status === "done" ? (
          <TripChat
            key={planId}
            trip={result.request}
            itinerary={result.itinerary}
            onUpdate={applyUpdate}
            canUndo={previous !== null}
            onUndo={undo}
            currency={currency}
            onCurrencyChange={setCurrency}
          />
        ) : (
          // Only on wide screens: on a phone it would just sit under the form.
          <div className="hidden rounded-2xl border border-dashed border-slate-900/20 bg-white/60 p-5 text-sm text-slate-600 lg:block">
            <p className="font-semibold text-slate-800">💬 Ask about your trip</p>
            <p className="mt-2">
              {result.status === "loading"
                ? "Planning your trip… I'll be ready for your questions in a moment."
                : "Plan your trip and I'll answer your questions about it here."}
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
