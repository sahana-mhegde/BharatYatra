import { google } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import {
  MISSING_KEY_MESSAGE,
  describeGeminiError,
  hasGeminiKey,
} from "@/lib/gemini-errors";
import { findImagesForDays } from "@/lib/day-images";
import { tripBudget } from "@/lib/trip-budget";
import { forecastForDays } from "@/lib/weather";
import { budgetAgent } from "@/lib/agents/budget";
import { composeItinerary } from "@/lib/agents/composer";
import { criticAgent } from "@/lib/agents/critic";
import { cultureAgent } from "@/lib/agents/culture";
import { logisticsAgent } from "@/lib/agents/logistics";
import { seasonAgent } from "@/lib/agents/season";
import { NOT_IN_INDIA_MESSAGE, PlaceCheck, TripRequest } from "@/lib/itinerary";
import { MAX_TOKENS, MODEL_RETRIES, PLAN_TIME } from "@/lib/limits";
import { rateLimit } from "@/lib/rate-limit";
import { GEMINI_MODEL } from "@/lib/model";

/** Up to 60 seconds on Vercel: four specialists, then the composer. */
export const maxDuration = 60;

/**
 * POST /api/itinerary
 *
 * Body: a TripRequest (see lib/itinerary.ts).
 * Planned by four specialist agents run in parallel (season, logistics,
 * budget, culture; see lib/agents/) and a composer that combines them.
 * Reply: { itinerary, images, weather, weatherStatus } where itinerary is
 * shaped like Itinerary, images maps each day number to a different free
 * photo (or null) and weather to that day's forecast (see forecastForDays), or { error } with
 * a friendly message. If "Travelling to" is outside India: 422 with
 * { error: "notInIndia", message, suggestions } and no itinerary.
 */
export async function POST(request: Request) {
  const started = Date.now();
  const body = await request.json().catch(() => null);
  const parsed = TripRequest.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Check the form and try again." },
      { status: 400 },
    );
  }
  const trip = parsed.data;

  // Only real plans count: a form mistake (400 above) doesn't use up a try.
  const limited = rateLimit("itinerary", request);
  if (limited) return limited;

  if (!hasGeminiKey()) {
    return Response.json({ error: MISSING_KEY_MESSAGE }, { status: 503 });
  }

  try {
    const place = await checkPlace(trip.region);
    if (place && !place.inIndia) {
      return Response.json(
        { error: "notInIndia", message: NOT_IN_INDIA_MESSAGE, suggestions: place.suggestions.slice(0, 4) },
        { status: 422 },
      );
    }

    // Four specialists at the same time. Each returns null instead of
    // throwing, and orNull catches anything unexpected, so one failure never
    // sinks the plan.
    const orNull = <T,>(p: Promise<T>) => p.catch(() => null);
    const [season, logistics, budget, culture] = await Promise.all([
      orNull(seasonAgent(trip)),
      orNull(logisticsAgent(trip)),
      orNull(budgetAgent(trip)),
      orNull(cultureAgent(trip)),
    ]);
    const reports = { season, logistics, budget, culture };
    let output = await composeItinerary(trip, reports);

    // The critic checks the plan once; on fail, the composer gets one more
    // try with the fixes, then we stop. Both are skipped if time is short,
    // and if either fails the first plan is shown as it is.
    const elapsed = () => Date.now() - started;
    if (elapsed() < PLAN_TIME.criticBy) {
      const review = await criticAgent(trip, output, reports, AbortSignal.timeout(PLAN_TIME.recomposeBy - elapsed()));
      if (review && !review.pass && elapsed() < PLAN_TIME.recomposeBy) {
        output = await composeItinerary(trip, reports, {
          fixes: review.fixes,
          abortSignal: AbortSignal.timeout(PLAN_TIME.finishBy - elapsed()),
        }).catch(() => output);
      }
    }

    // Photos and forecasts are nice extras, fetched side by side: if either
    // lookup fails, the plan still shows.
    const [images, { weather, weatherStatus }, tripCost] = await Promise.all([
      findImagesForDays(output.days),
      forecastForDays(output.days, trip.fromDate),
      // The Trip budget card: added up in code; if it fails, the plan still shows.
      tripBudget(trip, output).catch(() => null),
    ]);
    return Response.json({ itinerary: output, images, weather, weatherStatus, budget: tripCost });
  } catch (error) {
    return Response.json(
      { error: describeGeminiError(error) },
      { status: 502 },
    );
  }
}

/**
 * One small call before planning: is "Travelling to" in India? Returns null
 * if the check itself fails, so planning goes ahead as before.
 */
async function checkPlace(region: string): Promise<PlaceCheck | null> {
  try {
    const { output } = await generateText({
      model: google(GEMINI_MODEL),
      output: Output.object({ schema: PlaceCheck }),
      maxOutputTokens: MAX_TOKENS.placeCheck,
      maxRetries: MODEL_RETRIES,
      prompt: [
        "A traveller wants to plan a trip to the place below.",
        "Is it in India (a city, town, region, state or landmark in India)?",
        "If not, suggest 3 or 4 places in India that offer a similar experience.",
        `Place: ${JSON.stringify(region)}`,
      ].join("\n"),
    });
    return output;
  } catch {
    return null;
  }
}
