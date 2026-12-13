"use client";

import { useState } from "react";

type FactState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; fact: string; model: string }
  | { status: "error"; message: string };

/**
 * "Facts about India" button: checks the Gemini connection end to end.
 * The browser only talks to our own /api/fact route; the API key stays
 * on the server.
 */
export function FactButton() {
  const [state, setState] = useState<FactState>({ status: "idle" });
  // Facts already shown, sent to the server so it picks a new one.
  const [seen, setSeen] = useState<string[]>([]);

  async function getFact() {
    setState({ status: "loading" });
    try {
      const res = await fetch("/api/fact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seen: seen.slice(-10) }),
      });
      const data = await res.json();
      if (!res.ok || typeof data.fact !== "string") {
        setState({
          status: "error",
          message: data.error ?? "Something went wrong. Try again.",
        });
        return;
      }
      setState({ status: "done", fact: data.fact, model: data.model });
      setSeen([...seen, data.fact]);
    } catch {
      setState({
        status: "error",
        message: "Couldn't reach the server. Is it running?",
      });
    }
  }

  return (
    <div className="mt-8 flex flex-col items-center gap-4">
      <button
        type="button"
        onClick={getFact}
        disabled={state.status === "loading"}
        className="rounded-full bg-amber-300 px-6 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 disabled:cursor-wait disabled:opacity-70"
      >
        {state.status === "loading"
          ? "Thinking…"
          : state.status === "done"
            ? "🇮🇳 Another fact"
            : "🇮🇳 Facts about India"}
      </button>

      <div aria-live="polite" className="w-full">
        {state.status === "done" && (
          <figure className="rounded-xl border border-slate-900/10 bg-white/85 p-4 text-left shadow-sm backdrop-blur-sm">
            <blockquote className="text-slate-800">{state.fact}</blockquote>
            <figcaption className="mt-2 text-xs text-emerald-700">
              ✓ Gemini is connected · {state.model}
            </figcaption>
          </figure>
        )}
        {state.status === "error" && (
          <p className="rounded-xl border border-rose-300 bg-rose-50/90 p-4 text-left text-sm text-rose-800 backdrop-blur-sm">
            {state.message}
          </p>
        )}
      </div>
    </div>
  );
}
