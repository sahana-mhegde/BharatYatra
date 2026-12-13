"use client";

import { useState } from "react";
import { ItineraryView } from "@/components/itinerary-view";
import { CityImages, Itinerary, MAX_DAYS, MONTHS, TripRequest } from "@/lib/itinerary";

type Fields = Record<keyof TripRequest, string>;
type FieldErrors = Partial<Record<keyof TripRequest, string>>;

type Result =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; itinerary: Itinerary; images: CityImages }
  | { status: "error"; message: string };

// Pre-filled with the example from the spec, so it's quick to try.
const EXAMPLE: Fields = {
  region: "Rajasthan",
  month: "December",
  days: "7",
  travelers: "2 adults, 1 senior",
  budgetINR: "150000",
  interests: "Forts, food",
  comments: "",
};

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-900/15 bg-white px-3 py-2 text-slate-900 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-200";

/** The Travel form: checks the fields, asks the server, shows the plan. */
export function TripForm() {
  const [fields, setFields] = useState<Fields>(EXAMPLE);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [result, setResult] = useState<Result>({ status: "idle" });

  function update(name: keyof Fields, value: string) {
    setFields({ ...fields, [name]: value });
    setErrors({ ...errors, [name]: undefined });
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = TripRequest.safeParse({
      ...fields,
      days: fields.days === "" ? undefined : Number(fields.days),
      budgetINR: fields.budgetINR === "" ? undefined : Number(fields.budgetINR),
    });
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const name = issue.path[0] as keyof TripRequest;
        next[name] ??= issue.message;
      }
      setErrors(next);
      return;
    }

    setResult({ status: "loading" });
    try {
      const res = await fetch("/api/itinerary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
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
      const images = CityImages.safeParse(data.images);
      setResult({
        status: "done",
        itinerary: itinerary.data,
        images: images.success ? images.data : {},
      });
    } catch {
      setResult({
        status: "error",
        message: "Couldn't reach the server. Check your connection and try again.",
      });
    }
  }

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
        {field("region", "Region or cities", <input {...textProps("region")} placeholder="Rajasthan" />)}
        {field(
          "month",
          "Month",
          <select {...textProps("month")}>
            {MONTHS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>,
        )}
        {field(
          "days",
          `Days (1–${MAX_DAYS})`,
          <input {...textProps("days")} type="number" min={1} max={MAX_DAYS} inputMode="numeric" />,
        )}
        {field("travelers", "Travelers", <input {...textProps("travelers")} placeholder="2 adults, 1 senior" />)}
        {field(
          "budgetINR",
          "Budget (INR, total)",
          <input {...textProps("budgetINR")} type="number" min={1} inputMode="numeric" placeholder="150000" />,
        )}
        {field("interests", "Interests", <input {...textProps("interests")} placeholder="Forts, food" />)}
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
