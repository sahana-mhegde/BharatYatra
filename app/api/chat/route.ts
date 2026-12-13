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
import { CurrencyCode, convertCurrency, supportedCurrencies } from "@/lib/currency";
import { findImagesForDays } from "@/lib/day-images";
import { TravelMode, getTravelTime } from "@/lib/travel-times";
import { tripBudget } from "@/lib/trip-budget";
import { forecastForDays, getTripWeather } from "@/lib/weather";
import {
  MISSING_KEY_MESSAGE,
  describeGeminiError,
  hasGeminiKey,
} from "@/lib/gemini-errors";
import { Itinerary, MAX_CHAT_CHARS, MAX_CHAT_MESSAGES, TripRequest } from "@/lib/itinerary";
import { CHAT_MAX_STEPS, MAX_TOKENS, MODEL_RETRIES } from "@/lib/limits";
import { rateLimit } from "@/lib/rate-limit";
import { GEMINI_MODEL } from "@/lib/model";
import { CHANGE_ITINERARY_PROMPT, TRIP_CHAT_SYSTEM_PROMPT } from "@/lib/prompts";


/** Longest this route may run on Vercel (seconds); see lib/limits.ts. */
export const maxDuration = 30;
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
  // "change": the traveller clicked "Change itinerary", which counts as their yes.
  mode: z.enum(["chat", "change"]).default("chat"),
  itinerary: Itinerary,
  // The chat's "Show costs in" picker; INR means no conversion.
  currency: CurrencyCode.default("INR"),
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
  const { trip, itinerary, mode } = parsed.data;
  const limited = rateLimit("chat", request);
  if (limited) return limited;
  // Only a currency the rate service supports (if the list can't be fetched, the tool reports it).
  const list = parsed.data.currency === "INR" ? null : await supportedCurrencies();
  const currency = list && !(parsed.data.currency in list) ? "INR" : parsed.data.currency;
  // A real 7-day plan is well under this; a bigger one would only run up the bill.
  if (JSON.stringify(itinerary).length > MAX_ITINERARY_CHARS) {
    return Response.json({ error: "This itinerary is too long to chat about." }, { status: 413 });
  }
  const tools = chatTools(trip, itinerary, mode === "chat");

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
      mode === "change" ? `\n${CHANGE_ITINERARY_PROMPT}` : "",
      currency === "INR"
        ? ""
        : `\nThe traveller wants costs in ${currency} as well as ₹. Whenever you mention a cost, call convertCurrency to ${currency} (unless they name another currency) and give both.`,
      "",
      `The traveller's request: ${JSON.stringify(trip)}`,
      `The current itinerary: ${JSON.stringify(itinerary)}`,
    ].join("\n"),
    messages: await convertToModelMessages(messages, { tools }),
    tools,
    // Room for: weather / travel-time look-ups or an (approved) update, then the answer.
    stopWhen: isStepCount(CHAT_MAX_STEPS),
    maxOutputTokens: MAX_TOKENS.chatStep,
    maxRetries: MODEL_RETRIES,
    // After the button, the first step must be the update tool, so the model
    // can't just *say* it changed the plan without changing it.
    prepareStep: ({ stepNumber }) =>
      mode === "change" && stepNumber === 0
        ? { toolChoice: { type: "tool", toolName: "updateItinerary" } }
        : {},
  });
  return result.toUIMessageStreamResponse({
    // Never send the raw error to the browser.
    onError: (error) => describeGeminiError(error),
  });
}

/**
 * The chat's tools. getWeather and getTravelTime only read, so they run at
 * once. updateItinerary changes the plan: with needsApproval the browser
 * shows Yes / No first, and execute only runs after Yes. After the "Change
 * itinerary" button, no approval is asked: the click was the yes.
 */
function chatTools(trip: TripRequest, current: Itinerary, needsApproval: boolean) {
  return {
    getWeather: tool({
      description:
        "Daily max temperature and chance of rain for a city on this trip, for the trip's own dates (from Open-Meteo). Only forecasts the next 16 days.",
      inputSchema: z.object({
        city: z.string().min(1).max(80).describe("One city or town in India on this trip, e.g. Hampi"),
      }),
      execute: ({ city }) => getTripWeather(city, trip.fromDate, trip.toDate),
    }),
    getTravelTime: tool({
      description:
        "Distance (km) and travel time (hours) between two places in India: by car from a real road route, by train or flight from reference data.",
      inputSchema: z.object({
        from: z.string().min(1).max(80),
        to: z.string().min(1).max(80),
        mode: TravelMode.describe("car (also for taxi), train or flight"),
      }),
      execute: ({ from, to, mode }) => getTravelTime(from, to, mode),
    }),
    convertCurrency: tool({
      description:
        "Convert an amount between currencies with the European Central Bank's daily reference rate (from Frankfurter). The result is an estimate, with the rate's date.",
      inputSchema: z.object({
        amount: z.number().positive().max(1e9).describe("The amount to convert, e.g. 25000"),
        from: CurrencyCode.describe("3-letter code of the amount's currency, usually INR"),
        to: CurrencyCode.describe("3-letter code to convert to, e.g. USD, EUR, GBP"),
      }),
      execute: ({ amount, from, to }) => convertCurrency(amount, from, to),
    }),
    estimateTripCost: tool({
      description:
        "The estimated cost of the whole trip, added up in code: hotels × rooms × nights, journeys (car or taxi up to 400 km; train or flight beyond, from reference fares) and daily spending. Same numbers as the Trip budget card.",
      inputSchema: z.object({
        longMode: z
          .enum(["train", "flight"])
          .describe("How to travel journeys over 400 km: train (default) or flight"),
      }),
      execute: ({ longMode }) => tripBudget(trip, current, longMode),
    }),
    updateItinerary: tool({
      description:
        "Replace the traveller's itinerary with an updated version. Call it after describing the change; the traveller must approve it first.",
      inputSchema: z.object({
        changed: z
          .boolean()
          .describe("false if nothing discussed calls for a change (then copy the itinerary as it is)"),
        changes: z
          .string()
          .describe("One or two short sentences on what changes, e.g. 'Day 2: Mysore Palace instead of the Chamundi Hill climb (wheelchair-friendly)'"),
        itinerary: Itinerary.describe("The full updated itinerary; copy everything that doesn't change"),
      }),
      needsApproval,
      execute: async ({ changed, itinerary }) => {
        // Nothing actually changed: tell the browser, so it doesn't say "updated".
        if (!changed || JSON.stringify(itinerary) === JSON.stringify(current)) {
          return { changed: false as const };
        }
        const problem = checkUpdate(current, itinerary);
        if (problem) throw new Error(problem);
        // New photos only for days whose landmark changed.
        const changedDays = itinerary.days.filter(
          (d) => current.days.find((c) => c.day === d.day)?.landmark !== d.landmark,
        );
        // New forecasts only for days whose city changed.
        const movedDays = itinerary.days.filter(
          (d) => current.days.find((c) => c.day === d.day)?.city !== d.city,
        );
        const [images, { weather }, budget] = await Promise.all([
          changedDays.length > 0 ? findImagesForDays(changedDays) : {},
          movedDays.length > 0 ? forecastForDays(movedDays, trip.fromDate) : { weather: {} },
          tripBudget(trip, itinerary).catch(() => null),
        ]);
        return { changed: true as const, itinerary, images, weather, budget };
      },
      // The model only needs to know it worked, not the whole plan again.
      toModelOutput: ({ output }) => ({
        type: "text",
        value: output.changed
          ? "The itinerary was updated on screen."
          : "Nothing changed: the new itinerary was the same as the current one.",
      }),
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
