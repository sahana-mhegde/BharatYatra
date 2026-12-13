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
  Itinerary,
  MAX_CHAT_CHARS,
  MAX_CHAT_MESSAGES,
  type TripRequest,
} from "@/lib/itinerary";

// The chat's one tool, as the browser sees it (see app/api/chat/route.ts).
type ChatMessage = UIMessage<
  never,
  never,
  {
    updateItinerary: {
      input: { changed: boolean; changes: string; itinerary: Itinerary };
      output: { changed: false } | { changed: true; itinerary: Itinerary; images: DayImages };
    };
  }
>;

const TRANSPORT = new DefaultChatTransport<ChatMessage>({ api: "/api/chat" });

const UpdateOutput = z.object({ changed: z.literal(true), itinerary: Itinerary, images: DayImages });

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
}: {
  trip: TripRequest;
  itinerary: Itinerary;
  onUpdate: (itinerary: Itinerary, images: DayImages) => void;
  canUndo: boolean;
  onUndo: () => void;
}) {
  // Every request sends the trip and the itinerary that's on screen now.
  const body = { trip, itinerary };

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
            onUpdate(update.data.itinerary, update.data.images);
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
      <h2 id="trip-chat-title" className="text-lg font-bold text-slate-900">
        💬 Ask about your trip
      </h2>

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

function Note({ children }: { children: React.ReactNode }) {
  return <p className="text-center text-sm text-slate-600">{children}</p>;
}
