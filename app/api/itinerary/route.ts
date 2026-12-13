import { google } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import {
  MISSING_KEY_MESSAGE,
  describeGeminiError,
  hasGeminiKey,
} from "@/lib/gemini-errors";
import { findImagesForDays } from "@/lib/day-images";
import { forecastForDays } from "@/lib/weather";
import {
  Itinerary,
  NOT_IN_INDIA_MESSAGE,
  PlaceCheck,
  TripRequest,
  countTravelers,
  tripDays,
} from "@/lib/itinerary";
import { GEMINI_MODEL } from "@/lib/model";
import { TRIP_PLANNER_SYSTEM_PROMPT } from "@/lib/prompts";

/**
 * POST /api/itinerary
 *
 * Body: a TripRequest (see lib/itinerary.ts).
 * Reply: { itinerary, images, weather, weatherStatus } where itinerary is
 * shaped like Itinerary, images maps each day number to a different free
 * photo (or null) and weather to that day's forecast (see forecastForDays), or { error } with
 * a friendly message. If "Travelling to" is outside India: 422 with
 * { error: "notInIndia", message, suggestions } and no itinerary.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = TripRequest.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Check the form and try again." },
      { status: 400 },
    );
  }
  const trip = parsed.data;
  const days = tripDays(trip.fromDate, trip.toDate);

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

    const { output } = await generateText({
      model: google(GEMINI_MODEL),
      output: Output.object({ schema: Itinerary }),
      system: TRIP_PLANNER_SYSTEM_PROMPT,
      prompt: [
        "Plan this trip:",
        trip.fromCity
          ? `- Travelling from: ${trip.fromCity}`
          : "- Travelling from: not given; assume the nearest major city and say so in tips",
        `- Travelling to (region or cities): ${trip.region}`,
        `- Dates: ${trip.fromDate} to ${trip.toDate} (use these for the season)`,
        `- Getting home: end the last day with the journey back to ${trip.fromCity || "the starting city"}`,
        `- Days: ${days} (return exactly ${days} days)`,
        `- Travelers: ${trip.travelers}`,
        trip.seniorAges.length > 0
          ? `- Seniors' ages: ${trip.seniorAges.join(", ")} (plan a gentle pace)`
          : "",
        countTravelers(trip.travelers).kids > trip.kidAges.length
          ? `- Kids' ages: ${trip.kidAges.length > 0 ? `${trip.kidAges.join(", ")}; ` : ""}not given for every kid, so plan for kids of mixed ages and say so in tips`
          : trip.kidAges.length > 0
            ? `- Kids' ages: ${trip.kidAges.join(", ")}`
            : "",
        trip.budgetINR
          ? `- Budget: ₹${trip.budgetINR.toLocaleString("en-IN")} in total`
          : "- Budget: not given; plan a comfortable mid-range trip",
        `- Interests: ${trip.interests}`,
        trip.comments
          ? `- Traveller's comments (respect these, e.g. accessibility needs): ${trip.comments}`
          : "",
      ]
        .filter(Boolean)
        .join("\n"),
    });
    // Photos and forecasts are nice extras, fetched side by side: if either
    // lookup fails, the plan still shows.
    const [images, { weather, weatherStatus }] = await Promise.all([
      findImagesForDays(output.days),
      forecastForDays(output.days, trip.fromDate),
    ]);
    return Response.json({ itinerary: output, images, weather, weatherStatus });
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
