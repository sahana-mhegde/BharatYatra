import { google } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import {
  MISSING_KEY_MESSAGE,
  describeGeminiError,
  hasGeminiKey,
} from "@/lib/gemini-errors";
import { findImagesForDays } from "@/lib/day-images";
import { Itinerary, TripRequest, countTravelers, tripDays } from "@/lib/itinerary";
import { GEMINI_MODEL } from "@/lib/model";
import { TRIP_PLANNER_SYSTEM_PROMPT } from "@/lib/prompts";

/**
 * POST /api/itinerary
 *
 * Body: a TripRequest (see lib/itinerary.ts).
 * Reply: { itinerary, images } where itinerary is shaped like Itinerary
 * and images maps each day number to a different free photo (or null), or { error } with
 * a friendly message.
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
    // Photos are a nice extra: if the lookup fails, the plan still shows.
    const images = await findImagesForDays(output.days);
    return Response.json({ itinerary: output, images });
  } catch (error) {
    return Response.json(
      { error: describeGeminiError(error) },
      { status: 502 },
    );
  }
}
