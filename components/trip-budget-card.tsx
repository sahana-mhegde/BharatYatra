"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import type { TripBudget } from "@/lib/itinerary";

type Range = { min: number; max: number };

const MODE: Record<"car" | "train" | "flight", string> = {
  car: "🚗 Car or taxi",
  train: "🚆 Train (3AC)",
  flight: "✈️ Flight (economy)",
};

const VERDICT = {
  within: { icon: "✅", text: "Within your budget of" },
  close: { icon: "⚠️", text: "Close to your budget of" },
  over: { icon: "❌", text: "Over your budget of" },
} as const;

const SYMBOLS: Record<string, string> = { USD: "$", EUR: "€", GBP: "£" };

function inr(n: number) {
  return `₹${n.toLocaleString("en-IN")}`;
}
function inrRange(r: Range) {
  return r.min === r.max ? inr(r.min) : `${inr(r.min)}–${r.max.toLocaleString("en-IN")}`;
}
function foreignRange(r: Range, code: string, rate: number) {
  const fmt = (n: number) => Math.round(n * rate).toLocaleString("en-US");
  const sym = SYMBOLS[code];
  const text = `${fmt(r.min)}–${fmt(r.max)}`;
  return sym ? `${sym}${text}` : `${code} ${text}`;
}
function shortDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
}

const RateReply = z.object({ rate: z.number(), rateDate: z.string() });

/** The rupee rate for the chat's "Show costs in" currency; null for INR or if unavailable. */
function useRate(currency: string) {
  const [rate, setRate] = useState<{ code: string; rate: number; rateDate: string } | null>(null);
  useEffect(() => {
    if (currency === "INR") return;
    let live = true;
    fetch(`/api/rate?to=${encodeURIComponent(currency)}`)
      .then((res) => res.json())
      .then((data) => {
        const reply = RateReply.safeParse(data);
        if (live) setRate(reply.success ? { code: currency, ...reply.data } : null);
      })
      .catch(() => {
        if (live) setRate(null);
      });
    return () => {
      live = false;
    };
  }, [currency]);
  // A rate for an earlier choice doesn't count once the currency changes.
  return rate && rate.code === currency ? rate : null;
}

/**
 * The whole trip's estimated cost, added up in code (lib/trip-budget.ts):
 * hotels, journeys and daily spending, with the assumptions behind it.
 */
export function TripBudgetCard({ budget, currency = "INR" }: { budget: TripBudget; currency?: string }) {
  const rate = useRate(currency);
  const otherMode = budget.longMode === "train" ? "fly" : "take the train";

  return (
    <section aria-labelledby="trip-budget-title" className="mt-6 rounded-2xl border border-emerald-300/70 bg-emerald-50/90 p-5">
      <h3 id="trip-budget-title" className="text-xs font-semibold uppercase tracking-widest text-emerald-800">
        💰 Trip budget (estimate)
      </h3>
      <p className="mt-2 text-xl font-bold text-slate-900">{inrRange(budget.total)}</p>
      <p className="text-sm text-slate-700">
        for {budget.travellers} traveller{budget.travellers === 1 ? "" : "s"} · about {inrRange(budget.perPerson)} per person
      </p>
      {rate && (
        <p className="mt-1 text-sm text-slate-700">
          ≈ {foreignRange(budget.total, rate.code, rate.rate)} · per person{" "}
          {foreignRange(budget.perPerson, rate.code, rate.rate)}{" "}
          <span className="text-xs text-slate-500">(rate of {shortDate(rate.rateDate)}, estimate)</span>
        </p>
      )}
      {budget.vsBudget && (
        <p className="mt-2 text-sm font-medium text-slate-800">
          {VERDICT[budget.vsBudget.verdict].icon} {VERDICT[budget.vsBudget.verdict].text} {inr(budget.vsBudget.budget)}
        </p>
      )}
      {budget.otherTotal && (
        <p className="mt-1 text-sm text-slate-700">
          If you {otherMode} for the long journeys instead: {inrRange(budget.otherTotal)}
        </p>
      )}
      {!budget.complete && (
        <p className="mt-2 text-sm text-amber-800">
          ⚠️ Some prices are missing, so this total is incomplete. Plan the trip again for a full budget.
        </p>
      )}

      <dl className="mt-4 space-y-3 text-sm text-slate-800">
        {budget.hotels.length > 0 && (
          <div>
            <dt className="font-semibold">🏨 Hotels</dt>
            {budget.hotels.map((h) => (
              <dd key={`${h.city}-${h.name}`} className="ml-6">
                {h.name}, {h.city} · {h.nights} night{h.nights === 1 ? "" : "s"} × {budget.rooms} room
                {budget.rooms === 1 ? "" : "s"} · {h.total ? inrRange(h.total) : "no price"}
              </dd>
            ))}
          </div>
        )}
        {budget.journeys.length > 0 && (
          <div>
            <dt className="font-semibold">🧭 Journeys</dt>
            {budget.journeys.map((j) => (
              <dd key={`${j.label}-${j.from}-${j.to}`} className="ml-6">
                {j.label}: {j.from} → {j.to}
                {j.distanceKm != null ? ` (${Math.round(j.distanceKm).toLocaleString("en-IN")} km)` : ""} ·{" "}
                {j.chosen ? (
                  <>
                    {MODE[j.chosen.mode]} {inrRange(j.chosen.total)}
                    {j.chosen.units > 1 &&
                      ` (${inrRange(j.chosen.perUnit)} per ${j.chosen.unit} × ${j.chosen.units})`}
                    {j.other && (
                      <span className="text-slate-600">
                        {" "}
                        · or {MODE[j.other.mode]} {inrRange(j.other.total)}
                      </span>
                    )}
                  </>
                ) : (
                  "no fare"
                )}
              </dd>
            ))}
          </div>
        )}
        <div>
          <dt className="font-semibold">🍽️ Food, sights and local travel</dt>
          <dd className="ml-6">{inrRange(budget.daily)} for the whole trip</dd>
        </div>
      </dl>

      <ul className="mt-4 list-disc space-y-0.5 pl-5 text-xs text-slate-600">
        {budget.assumptions.map((a) => (
          <li key={a}>{a}</li>
        ))}
        <li>Typical prices, not quotes: check real fares and hotel rates before you book.</li>
      </ul>
    </section>
  );
}
