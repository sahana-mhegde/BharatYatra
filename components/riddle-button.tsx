"use client";

import { useState } from "react";

type RiddleState =
  | { status: "idle" }
  | { status: "loading" }
  | {
      status: "done";
      riddle: string;
      answer: string;
      model: string;
      revealed: boolean;
    }
  | { status: "error"; message: string };

/**
 * "Ask me a riddle" button: checks the Gemini connection end to end.
 * The browser only talks to our own /api/riddle route; the API key stays
 * on the server.
 */
export function RiddleButton() {
  const [state, setState] = useState<RiddleState>({ status: "idle" });

  async function askRiddle() {
    setState({ status: "loading" });
    try {
      const res = await fetch("/api/riddle", { method: "POST" });
      const data = await res.json();
      if (
        !res.ok ||
        typeof data.riddle !== "string" ||
        typeof data.answer !== "string"
      ) {
        setState({
          status: "error",
          message: data.error ?? "Something went wrong. Try again.",
        });
        return;
      }
      setState({
        status: "done",
        riddle: data.riddle,
        answer: data.answer,
        model: data.model,
        revealed: false,
      });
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
        onClick={askRiddle}
        disabled={state.status === "loading"}
        className="rounded-full bg-amber-300 px-6 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 disabled:cursor-wait disabled:opacity-70"
      >
        {state.status === "loading" ? "Thinking…" : "🧩 Ask me a riddle"}
      </button>

      <div aria-live="polite" className="w-full">
        {state.status === "done" && (
          <figure className="rounded-xl border border-white/15 bg-slate-950/40 p-4 text-left backdrop-blur-sm">
            <blockquote className="text-white/90">{state.riddle}</blockquote>
            {state.revealed ? (
              <p className="mt-3 font-semibold text-amber-200">
                Answer: {state.answer}
              </p>
            ) : (
              <button
                type="button"
                onClick={() => setState({ ...state, revealed: true })}
                className="mt-3 text-sm font-medium text-amber-300 underline underline-offset-4 hover:text-amber-200"
              >
                Reveal the answer
              </button>
            )}
            <figcaption className="mt-2 text-xs text-emerald-300">
              ✓ Gemini is connected · {state.model}
            </figcaption>
          </figure>
        )}
        {state.status === "error" && (
          <p className="rounded-xl border border-rose-300/30 bg-rose-950/50 p-4 text-left text-sm text-rose-100 backdrop-blur-sm">
            {state.message}
          </p>
        )}
      </div>
    </div>
  );
}
