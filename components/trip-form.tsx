"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ItineraryView } from "@/components/itinerary-view";
import {
  DayImages,
  Itinerary,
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
  | { status: "done"; itinerary: Itinerary; images: DayImages }
  | { status: "error"; message: string };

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
  "mt-1 w-full rounded-lg border border-slate-900/15 bg-white px-3 py-2 text-slate-900 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-200";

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
      const itinerary = Itinerary.safeParse(data.itinerary);
      if (!res.ok || !itinerary.success) {
        setResult({
          status: "error",
          message: data.error ?? "The plan came back incomplete. Please try again.",
        });
        return;
      }
      const images = DayImages.safeParse(data.images);
      const saved: SavedTrip = {
        request,
        itinerary: itinerary.data,
        images: images.success ? images.data : {},
        savedAt: new Date().toISOString(),
      };
      // Keep the latest trip in this browser, so the search page can find it.
      try {
        localStorage.setItem(SAVED_TRIP_KEY, JSON.stringify(saved));
      } catch {
        // Storage full or blocked: the plan still shows, it just isn't saved.
      }
      setResult({ status: "done", itinerary: saved.itinerary, images: saved.images });
    } catch {
      setResult({
        status: "error",
        message: "Couldn't reach the server. Check your connection and try again.",
      });
    }
  }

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
  ) {
    return (
      <div>
        <label htmlFor={name} className="text-sm font-medium text-slate-900">
          {label}
        </label>
        {input}
        {errors[name] && (
          <p id={`${name}-error`} className="mt-1 text-sm text-rose-700">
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
    <>
      <form
        onSubmit={submit}
        noValidate
        className="grid gap-4 rounded-2xl border border-slate-900/10 bg-white/85 p-6 shadow-sm sm:grid-cols-2"
      >
        {field("fromCity", "Travelling from (optional)", <input {...textProps("fromCity")} placeholder="e.g. Bengaluru" />)}
        {field("region", "Travelling to (region or cities)", <input {...textProps("region")} placeholder="e.g. Tirupati" />)}
        {field(
          "fromDate",
          "From date",
          <input {...textProps("fromDate")} type="date" min={today || undefined} />,
        )}
        {field(
          "toDate",
          `To date (up to ${MAX_DAYS} days)`,
          <input {...textProps("toDate")} type="date" min={fields.fromDate || today || undefined} />,
        )}
        <p className="text-sm text-slate-600 sm:col-span-2 sm:-mt-2">
          {days >= 1 && days <= MAX_DAYS
            ? `🗓️ ${days} day${days === 1 ? "" : "s"}`
            : `Pick dates for a trip of 1 to ${MAX_DAYS} days.`}
        </p>
        {field("travelers", "Travelers", <input {...textProps("travelers")} placeholder="e.g. 2 adults, 1 senior, 1 kid" />)}
        {(["seniorAges", "kidAges"] as const).map((kind) =>
          ageCount[kind] > 0 ? (
            <fieldset key={kind} className="sm:col-span-2">
              <legend className="text-sm font-medium text-slate-900">
                {kind === "seniorAges"
                  ? `Age of each senior (above ${SENIOR_MIN_AGE - 1})`
                  : `Age of each kid (0–${KID_MAX_AGE}, optional)`}
              </legend>
              <div className="mt-1 flex flex-wrap gap-3">
                {Array.from({ length: ageCount[kind] }, (_, i) => {
                  const key = `${kind}.${i}`;
                  const label = `${kind === "seniorAges" ? "Senior" : "Kid"} ${i + 1}`;
                  return (
                    <div key={key} className="w-28">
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
              {errors[kind] && <p className="mt-1 text-sm text-rose-700">{errors[kind]}</p>}
            </fieldset>
          ) : null,
        )}
        {field(
          "budgetINR",
          "Budget (INR, total, optional)",
          <input {...textProps("budgetINR")} type="number" min={1} inputMode="numeric" placeholder="e.g. 150000" />,
        )}
        {field("interests", "Interests", <input {...textProps("interests")} placeholder="e.g. Forts, food" />)}
        <div className="sm:col-span-2">
          {field(
            "comments",
            "Comments (optional)",
            <textarea
              {...textProps("comments")}
              rows={3}
              maxLength={500}
              placeholder="Anything we should know, e.g. senior needs wheelchair access"
            />,
          )}
        </div>

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={result.status === "loading"}
            className="w-full rounded-full bg-orange-600 px-6 py-3 font-semibold text-white shadow-lg shadow-orange-600/20 transition hover:bg-orange-700 disabled:cursor-wait disabled:opacity-70"
          >
            {result.status === "loading" ? "Planning your trip…" : "✨ Plan my trip"}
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
        {result.status === "done" && <ItineraryView itinerary={result.itinerary} images={result.images} />}
      </div>
    </>
  );
}
