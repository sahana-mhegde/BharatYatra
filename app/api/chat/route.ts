import { google } from "@ai-sdk/google";
import {
  convertToModelMessages,
  isStepCount,
  safeValidateUIMessages,
  streamText,
  tool,
  type UIMessage,
} from "ai";
import { z } from "zod";
import { findImagesForDays } from "@/lib/day-images";
import {
  MISSING_KEY_MESSAGE,
  describeGeminiError,
  hasGeminiKey,
} from "@/lib/gemini-errors";
import { Itinerary, MAX_CHAT_CHARS, MAX_CHAT_MESSAGES, TripRequest } from "@/lib/itinerary";
import { GEMINI_MODEL } from "@/lib/model";
import { TRIP_CHAT_SYSTEM_PROMPT } from "@/lib/prompts";

/**
 * POST /api/chat
 *
 * Body: { messages, trip, itinerary }: the chat so far (UI messages), the
 * Travel form request, and the itinerary currently on screen.
 * Reply: a streamed answer (AI SDK UI message stream), or { error } with a
 * friendly message. The model may propose a new itinerary with the
 * updateItinerary tool; it only runs after the traveller clicks Yes.
 */
const MAX_ITINERARY_CHARS = 40_000;

const ChatRequest = z.object({
  messages: z.array(z.unknown()).min(1).max(MAX_CHAT_MESSAGES, "This chat is getting long. Plan the trip again to start a new chat."),
  trip: TripRequest,
  itinerary: Itinerary,
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = ChatRequest.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Something went wrong. Please try again." },
      { status: 400 },
    );
  }
  const { trip, itinerary } = parsed.data;
  // A real 7-day plan is well under this; a bigger one would only run up the bill.
  if (JSON.stringify(itinerary).length > MAX_ITINERARY_CHARS) {
    return Response.json({ error: "This itinerary is too long to chat about." }, { status: 413 });
  }
  const tools = itineraryTools(itinerary);

  const checked = await safeValidateUIMessages<UIMessage>({ messages: parsed.data.messages, tools });
  if (!checked.success) {
    return Response.json({ error: "The chat couldn't be read. Please try again." }, { status: 400 });
  }
  const messages = checked.data;
  const tooLong = messages.some(
    (m) =>
      m.role === "user" &&
      m.parts.reduce((n, p) => n + (p.type === "text" ? p.text.length : 0), 0) > MAX_CHAT_CHARS,
  );
  if (tooLong || messages.some((m) => m.role === "system")) {
    return Response.json(
      { error: `Keep each message under ${MAX_CHAT_CHARS} characters.` },
      { status: 400 },
    );
  }

  if (!hasGeminiKey()) {
    return Response.json({ error: MISSING_KEY_MESSAGE }, { status: 503 });
  }

  const result = streamText({
    model: google(GEMINI_MODEL),
    system: [
      TRIP_CHAT_SYSTEM_PROMPT,
      "",
      `The traveller's request: ${JSON.stringify(trip)}`,
      `The current itinerary: ${JSON.stringify(itinerary)}`,
    ].join("\n"),
    messages: await convertToModelMessages(messages, { tools }),
    tools,
    // Room for: answer → (approved) update → a closing line.
    stopWhen: isStepCount(3),
  });
  return result.toUIMessageStreamResponse({
    // Never send the raw error to the browser.
    onError: (error) => describeGeminiError(error),
  });
}

/**
 * The one tool the chat can use. needsApproval: the browser shows
 * Yes / No first, and execute only runs after Yes.
 */
function itineraryTools(current: Itinerary) {
  return {
    updateItinerary: tool({
      description:
        "Replace the traveller's itinerary with an updated version. Call it after describing the change; the traveller must approve it first.",
      inputSchema: z.object({
        changes: z
          .string()
          .describe("One or two short sentences on what changes, e.g. 'Day 2: Mysore Palace instead of the Chamundi Hill climb (wheelchair-friendly)'"),
        itinerary: Itinerary.describe("The full updated itinerary; copy everything that doesn't change"),
      }),
      needsApproval: true,
      execute: async ({ itinerary }) => {
        const problem = checkUpdate(current, itinerary);
        if (problem) throw new Error(problem);
        // New photos only for days whose landmark changed.
        const changed = itinerary.days.filter(
          (d) => current.days.find((c) => c.day === d.day)?.landmark !== d.landmark,
        );
        const images = changed.length > 0 ? await findImagesForDays(changed) : {};
        return { itinerary, images };
      },
      // The model only needs to know it worked, not the whole plan again.
      toModelOutput: () => ({ type: "text", value: "The itinerary was updated on screen." }),
    }),
  };
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Why an update can't be accepted, or null if it's fine. */
function checkUpdate(current: Itinerary, next: Itinerary) {
  if (next.days.length !== current.days.length) {
    return "The number of days can't change in the chat; use the Travel form.";
  }
  if (next.days.some((d, i) => d.day !== i + 1)) {
    return "The days must stay numbered 1, 2, 3 and so on.";
  }
  if (!same(next.gettingThere.from, current.gettingThere.from) || !same(next.gettingHome.to, current.gettingHome.to)) {
    return "The starting and home city can't change in the chat; use the Travel form.";
  }
  if (!same(next.gettingThere.to, current.gettingThere.to)) {
    return "The destination can't change in the chat; use the Travel form.";
  }
  return null;
}
