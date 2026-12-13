"use client";

import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithApprovalResponses,
  type UIMessage,
} from "ai";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import {
  DayImages,
  DayWeatherMap,
  Itinerary,
  TripBudget,
  MAX_CHAT_CHARS,
  MAX_CHAT_MESSAGES,
  type TripRequest,
} from "@/lib/itinerary";
// Types only: nothing from these server modules reaches the browser.
import type { Conversion } from "@/lib/currency";
import type { TravelMode, TravelTimeResult } from "@/lib/travel-times";
import type { WeatherResult } from "@/lib/weather";

// The chat's tools, as the browser sees them (see app/api/chat/route.ts).
type ChatMessage = UIMessage<
  never,
  never,
  {
    updateItinerary: {
      input: { changed: boolean; changes: string; itinerary: Itinerary };
      output:
        | { changed: false }
        | { changed: true; itinerary: Itinerary; images: DayImages; weather: DayWeatherMap; budget: TripBudget | null };
    };
    getWeather: { input: { city: string }; output: WeatherResult };
    getTravelTime: { input: { from: string; to: string; mode: TravelMode }; output: TravelTimeResult };
    convertCurrency: { input: { amount: number; from: string; to: string }; output: Conversion };
    estimateTripCost: { input: { longMode: "train" | "flight" }; output: TripBudget };
  }
>;

const TRANSPORT = new DefaultChatTransport<ChatMessage>({ api: "/api/chat" });

const UpdateOutput = z.object({
  changed: z.literal(true),
  itinerary: Itinerary,
  images: DayImages,
  weather: DayWeatherMap.catch({}),
  budget: TripBudget.nullable().catch(null),
});

/**
 * After Yes, send the answer back so the server runs the update. After No,
 * nothing is sent: the chat just says the plan is kept (no model call).
 */
function afterYes({ messages }: { messages: ChatMessage[] }) {
  if (!lastAssistantMessageIsCompleteWithApprovalResponses({ messages })) return false;
  return (messages.at(-1)?.parts ?? []).some(
    (p) => p.type === "tool-updateItinerary" && p.state === "approval-responded" && p.approval.approved === true,
  );
}

/** The server sends { error: "..." }; show that text, or a general one. */
function friendly(error: Error) {
  try {
    const message = JSON.parse(error.message)?.error;
    if (typeof message === "string") return message;
  } catch {
    // not JSON
  }
  return "Something went wrong. Please try again.";
}

/**
 * Follow-up chat under the itinerary. Answers stream in. When the planner
 * suggests a change, nothing happens until the traveller clicks Yes; then
 * the Travel form swaps in the new itinerary (onUpdate).
 */
export function TripChat({
  trip,
  itinerary,
  onUpdate,
  canUndo,
  onUndo,
  currency,
  onCurrencyChange,
}: {
  trip: TripRequest;
  itinerary: Itinerary;
  onUpdate: (itinerary: Itinerary, images: DayImages, weather: DayWeatherMap, budget: TripBudget | null) => void;
  canUndo: boolean;
  onUndo: () => void;
  /** "Show costs in": kept by the Travel form, so the Trip budget card can use it too. */
  currency: string;
  onCurrencyChange: (currency: string) => void;
}) {
  const currencies = useCurrencies();

  // Every request sends the trip, the itinerary that's on screen now, and the currency.
  const body = { trip, itinerary, currency };

  const applied = useRef(new Set<string>());
  const [lastUpdateId, setLastUpdateId] = useState<string | null>(null);

  const { messages, sendMessage, addToolApprovalResponse, status, error, stop, regenerate } =
    useChat<ChatMessage>({
      transport: TRANSPORT,
      sendAutomaticallyWhen: afterYes,
      onFinish: ({ message }) => {
        for (const part of message.parts) {
          if (part.type !== "tool-updateItinerary" || part.state !== "output-available") continue;
          if (applied.current.has(part.toolCallId)) continue;
          applied.current.add(part.toolCallId);
          const update = UpdateOutput.safeParse(part.output);
          if (update.success) {
            onUpdate(update.data.itinerary, update.data.images, update.data.weather, update.data.budget);
            setLastUpdateId(part.toolCallId);
          }
        }
      },
    });

  const [input, setInput] = useState("");
  const busy = status === "submitted" || status === "streaming";
  const full = messages.length >= MAX_CHAT_MESSAGES - 1;

  // While a Yes / No is waiting, answer it first: a newer message or change
  // would leave that old suggestion clickable but out of date.
  const awaitingYesNo = messages.some((m) =>
    m.parts.some((p) => p.type === "tool-updateItinerary" && p.state === "approval-requested"),
  );

  // "Change itinerary" needs something to go on: at least one answer.
  const hasAnswer = messages.some(
    (m) => m.role === "assistant" && m.parts.some((p) => p.type === "text" && p.text.trim()),
  );

  /** Update the plan from the chat so far; the click counts as the yes. */
  function changeItinerary() {
    if (!hasAnswer || busy || full || awaitingYesNo) return;
    void sendMessage(
      { text: "✏️ Change my itinerary based on our chat" },
      { body: { ...body, mode: "change" } },
    );
  }

  function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy || full || awaitingYesNo) return;
    void sendMessage({ text }, { body });
    setInput("");
  }

  // Keep the newest message in view inside the chat box.
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, status]);

  return (
    <section
      aria-labelledby="trip-chat-title"
      className="mt-8 rounded-2xl border border-slate-900/10 bg-white/90 p-5 shadow-sm lg:mt-0 lg:flex lg:max-h-[calc(100vh-2rem)] lg:flex-col"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="trip-chat-title" className="text-lg font-bold text-slate-900">
          💬 Ask about your trip
        </h2>
        <label className="flex items-center gap-1.5 text-xs text-slate-600">
          Show costs in
          <select
            value={currency}
            onChange={(e) => onCurrencyChange(e.target.value)}
            className="max-w-[9rem] rounded-full border border-slate-900/15 bg-white px-2 py-1 text-xs text-slate-900 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-200"
          >
            <option value="INR">₹ INR</option>
            {Object.entries(currencies)
              .filter(([code]) => code !== "INR")
              .map(([code, name]) => (
                <option key={code} value={code}>
                  {code} · {name}
                </option>
              ))}
          </select>
        </label>
      </div>

      <div ref={listRef} aria-live="polite" className="mt-4 max-h-[28rem] space-y-3 overflow-y-auto pr-1 lg:max-h-none lg:min-h-0 lg:flex-1">
        {/* Written here, not by the model: no call needed to say hello. */}
        <Bubble from="planner">
          Does this itinerary look good to you? Any follow-up questions? For example, is a
          place wheelchair accessible, or is there an entry fee to visit?
        </Bubble>

        {messages.map((message) =>
          message.parts.map((part, i) => {
            const key = `${message.id}-${i}`;
            if (part.type === "text") {
              return part.text.trim() ? (
                <Bubble key={key} from={message.role === "user" ? "you" : "planner"}>
                  {part.text}
                </Bubble>
              ) : null;
            }
            if (part.type === "tool-getWeather") {
              if (part.state === "input-streaming") return <Note key={key}>🌦️ Checking the weather…</Note>;
              if (part.state === "input-available")
                return <Note key={key}>🌦️ Checking the weather for {part.input.city}…</Note>;
              if (part.state === "output-available" && part.output.status === "ok")
                return <WeatherTable key={key} weather={part.output} />;
              if (part.state === "output-error")
                return <Note key={key}>⚠️ Couldn&apos;t get the forecast.</Note>;
              return null; // tooFar, notFound, unavailable: the answer explains
            }
            if (part.type === "tool-getTravelTime") {
              if (part.state === "input-streaming") return <Note key={key}>🛣️ Checking travel time…</Note>;
              if (part.state === "input-available")
                return (
                  <Note key={key}>
                    🛣️ Checking travel time {part.input.from} → {part.input.to}…
                  </Note>
                );
              if (part.state === "output-available" && part.output.status === "ok")
                return <TravelCard key={key} travel={part.output} />;
              if (part.state === "output-error")
                return <Note key={key}>⚠️ Couldn&apos;t get the travel time.</Note>;
              return null; // unknown, notFound: the answer explains
            }
            if (part.type === "tool-convertCurrency") {
              if (part.state === "input-streaming" || part.state === "input-available")
                return <Note key={key}>💱 Checking the exchange rate…</Note>;
              if (part.state === "output-available" && part.output.status === "ok")
                return <CurrencyCard key={key} conversion={part.output} />;
              if (part.state === "output-error")
                return <Note key={key}>⚠️ Couldn&apos;t get the exchange rate.</Note>;
              return null; // unsupported, unavailable: the answer explains
            }
            if (part.type === "tool-estimateTripCost") {
              if (part.state === "input-streaming" || part.state === "input-available")
                return <Note key={key}>💰 Adding up the trip cost…</Note>;
              if (part.state === "output-available") return <CostCard key={key} budget={part.output} />;
              if (part.state === "output-error")
                return <Note key={key}>⚠️ Couldn&apos;t add up the trip cost.</Note>;
              return null;
            }
            if (part.type !== "tool-updateItinerary") return null;
            switch (part.state) {
              case "input-streaming":
              case "input-available":
                return <Note key={key}>✏️ Preparing a change to your itinerary…</Note>;
              case "approval-requested":
                return (
                  <div key={key} className="rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-slate-800">
                    <p>
                      <strong>Suggested change:</strong> {part.input.changes}
                    </p>
                    <p className="mt-2 font-medium">Shall I update your itinerary?</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => addToolApprovalResponse({ id: part.approval.id, approved: true, options: { body } })}
                        className="rounded-full bg-orange-600 px-4 py-1.5 font-semibold text-white hover:bg-orange-700"
                      >
                        Yes, update
                      </button>
                      <button
                        type="button"
                        onClick={() => addToolApprovalResponse({ id: part.approval.id, approved: false, options: { body } })}
                        className="rounded-full border border-slate-300 bg-white px-4 py-1.5 font-semibold text-slate-800 hover:bg-slate-100"
                      >
                        No, keep it
                      </button>
                    </div>
                  </div>
                );
              case "approval-responded":
                return (
                  <Note key={key}>
                    {part.approval.approved ? "✏️ Updating your itinerary…" : "👍 Keeping your current itinerary."}
                  </Note>
                );
              case "output-available":
                if (!part.output.changed) {
                  return <Note key={key}>👍 Nothing in our chat calls for a change, so your itinerary stays the same.</Note>;
                }
                return (
                  <Note key={key}>
                    ✏️ Itinerary updated: {part.input.changes}{" "}
                    {canUndo && lastUpdateId === part.toolCallId && (
                      <button
                        type="button"
                        onClick={() => {
                          onUndo();
                          setLastUpdateId(null);
                        }}
                        className="ml-1 font-semibold text-orange-700 underline"
                      >
                        Undo
                      </button>
                    )}
                  </Note>
                );
              case "output-denied":
                return <Note key={key}>👍 Keeping your current itinerary.</Note>;
              case "output-error":
                return <Note key={key}>⚠️ Couldn&apos;t make that change: {part.errorText}</Note>;
              default:
                return null;
            }
          }),
        )}

        {status === "submitted" && <Note>Thinking…</Note>}
      </div>

      {error && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800">
          <span>{friendly(error)}</span>
          <button
            type="button"
            onClick={() => void regenerate({ body })}
            className="rounded-full border border-rose-300 bg-white px-3 py-1 font-semibold hover:bg-rose-100"
          >
            Try again
          </button>
        </div>
      )}

      {!full && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={changeItinerary}
            disabled={!hasAnswer || busy || awaitingYesNo}
            className="rounded-full border border-orange-300 bg-orange-50 px-4 py-1.5 text-sm font-semibold text-orange-800 transition hover:bg-orange-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            ✏️ Change itinerary
          </button>
          <span className="text-xs text-slate-500">
            {awaitingYesNo
              ? "Answer Yes or No above first"
              : hasAnswer
                ? "Updates the plan from this chat (you can undo)"
                : "Ask a question first"}
          </span>
        </div>
      )}

      {full ? (
        <p className="mt-4 text-sm text-slate-600">
          This chat is full. Press &ldquo;Plan my trip&rdquo; to start a new plan and chat.
        </p>
      ) : (
        <form onSubmit={send} className="mt-4 flex gap-2">
          <label htmlFor="trip-chat-input" className="sr-only">
            Your question
          </label>
          <input
            id="trip-chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={MAX_CHAT_CHARS}
            disabled={awaitingYesNo}
            placeholder={awaitingYesNo ? "Answer Yes or No above first" : "e.g. Is the temple wheelchair accessible?"}
            autoComplete="off"
            className="min-w-0 flex-1 rounded-full border border-slate-900/15 bg-white px-4 py-2 text-slate-900 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-200 disabled:bg-slate-100"
          />
          {busy ? (
            <button
              type="button"
              onClick={() => void stop()}
              className="rounded-full border border-slate-300 bg-white px-5 py-2 font-semibold text-slate-800 hover:bg-slate-100"
            >
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="rounded-full bg-orange-600 px-5 py-2 font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
            >
              Send
            </button>
          )}
        </form>
      )}
    </section>
  );
}

/** Currencies the rate service supports, from /api/currencies; empty until loaded or if it fails. */
function useCurrencies() {
  const [currencies, setCurrencies] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    fetch("/api/currencies")
      .then((res) => res.json())
      .then((data) => {
        const list = z.object({ currencies: z.record(z.string(), z.string()).nullable() }).safeParse(data);
        if (live && list.success && list.data.currencies) setCurrencies(list.data.currencies);
      })
      .catch(() => {
        // Offline or service down: the picker offers only ₹ INR.
      });
    return () => {
      live = false;
    };
  }, []);
  return currencies;
}

function Bubble({ from, children }: { from: "you" | "planner"; children: React.ReactNode }) {
  return (
    <div className={from === "you" ? "flex justify-end" : "flex justify-start"}>
      <p
        className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm ${
          from === "you" ? "bg-orange-600 text-white" : "bg-slate-100 text-slate-900"
        }`}
      >
        {children}
      </p>
    </div>
  );
}

/** "2026-12-26" → "Sat 26 Dec" (the date itself, whatever the viewer's time zone). */
function shortDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** Open-Meteo's numbers, shown as they came: the model never retypes them. */
function WeatherTable({ weather }: { weather: Extract<WeatherResult, { status: "ok" }> }) {
  return (
    <figure className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-slate-800">
      <figcaption className="font-semibold">
        🌦️ Forecast for {weather.city}
        {weather.state ? `, ${weather.state}` : ""}
      </figcaption>
      <table className="mt-2 w-full text-left">
        <thead className="text-xs text-slate-500">
          <tr>
            <th className="font-medium">Day</th>
            <th className="font-medium">Max</th>
            <th className="font-medium">Rain</th>
          </tr>
        </thead>
        <tbody>
          {weather.days.map((d) => (
            <tr key={d.date}>
              <td>{shortDate(d.date)}</td>
              <td>{d.maxTempC == null ? "–" : `${Math.round(d.maxTempC)}°C`}</td>
              <td>{d.rainChancePercent == null ? "–" : `${d.rainChancePercent}%`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {weather.missingFrom && (
        <p className="mt-2 text-xs text-slate-600">
          No forecast yet from {shortDate(weather.missingFrom)}: forecasts cover the next 16 days.
        </p>
      )}
      <p className="mt-1 text-[11px] text-slate-500">Source: Open-Meteo</p>
    </figure>
  );
}

const MODE_LABEL: Record<TravelMode, string> = { car: "🚗 By car", train: "🚆 By train", flight: "✈️ By flight" };

function TravelCard({ travel }: { travel: Extract<TravelTimeResult, { status: "ok" }> }) {
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-slate-800">
      <p className="font-semibold">
        {travel.from} → {travel.to}
      </p>
      <p className="mt-1">
        {MODE_LABEL[travel.mode]}: about {travel.hours} h · {travel.distanceKm.toLocaleString("en-IN")} km by road
      </p>
      <p className="mt-1 text-xs text-slate-600">
        Suggested for this distance: {travel.suggested.join(" or ")}
        {travel.note ? ` · ${travel.note}` : ""}
      </p>
      <p className="mt-1 text-[11px] text-slate-500">
        Source: {travel.source === "osrm" ? "Road route (OSRM)" : "Reference data"} · estimate
      </p>
    </div>
  );
}

const SYMBOLS: Record<string, string> = { INR: "₹", USD: "$", EUR: "€", GBP: "£" };

/** ₹25,000 / $270 / €0.85 / SGD 350: a symbol for common currencies, else the code. */
function money(code: string, value: number) {
  const digits = value < 10 && !Number.isInteger(value) ? 2 : 0;
  const n = value.toLocaleString(code === "INR" ? "en-IN" : "en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return SYMBOLS[code] ? `${SYMBOLS[code]}${n}` : `${code} ${n}`;
}

/** The rate service's numbers, shown as they came: the model never retypes them. */
function CurrencyCard({ conversion }: { conversion: Extract<Conversion, { status: "ok" }> }) {
  return (
    <div className="rounded-xl border border-violet-200 bg-violet-50 p-3 text-sm text-slate-800">
      <p className="font-semibold">
        💱 {money(conversion.from, conversion.amount)} ≈ {money(conversion.to, conversion.converted)}
      </p>
      <p className="mt-1 text-[11px] text-slate-500">
        Rate of {shortDate(conversion.rateDate)} (European Central Bank, via Frankfurter) · estimate
      </p>
    </div>
  );
}

/** The chat's short version of the Trip budget: the code's numbers, never retyped by the model. */
function CostCard({ budget }: { budget: TripBudget }) {
  const range = (r: { min: number; max: number }) => `${money("INR", r.min)}–${r.max.toLocaleString("en-IN")}`;
  const long = budget.journeys.some((j) => j.other);
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-slate-800">
      <p className="font-semibold">
        💰 Trip total{long ? (budget.longMode === "train" ? " by train" : " by flight") : ""}: {range(budget.total)}
      </p>
      <p className="mt-1">
        {budget.travellers} traveller{budget.travellers === 1 ? "" : "s"} · about {range(budget.perPerson)} per person
      </p>
      {budget.vsBudget && (
        <p className="mt-1">
          {budget.vsBudget.verdict === "within" ? "✅ Within" : budget.vsBudget.verdict === "close" ? "⚠️ Close to" : "❌ Over"}{" "}
          your budget of {money("INR", budget.vsBudget.budget)}
        </p>
      )}
      {!budget.complete && <p className="mt-1 text-xs text-amber-800">Some prices are missing, so this is incomplete.</p>}
      <p className="mt-1 text-[11px] text-slate-500">Typical prices from our reference data · estimate</p>
    </div>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="text-center text-sm text-slate-600">{children}</p>;
}
