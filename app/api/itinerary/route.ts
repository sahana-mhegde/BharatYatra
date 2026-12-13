import { google } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import {
  MISSING_KEY_MESSAGE,
  describeGeminiError,
  hasGeminiKey,
} from "@/lib/gemini-errors";
import { findImagesForCities } from "@/lib/day-images";
import { Itinerary, TripRequest } from "@/lib/itinerary";
import { GEMINI_MODEL } from "@/lib/model";
import { TRIP_PLANNER_SYSTEM_PROMPT } from "@/lib/prompts";

/**
 * POST /api/itinerary
 *
 * Body: a TripRequest (see lib/itinerary.ts).
 * Reply: { itinerary, images } where itinerary is shaped like Itinerary
 * and images maps each city to a free photo (or null), or { error } with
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
        `- Region or cities: ${trip.region}`,
        `- Month: ${trip.month}`,
        `- Days: ${trip.days} (return exactly ${trip.days} days)`,
        `- Travelers: ${trip.travelers}`,
        `- Budget: ₹${trip.budgetINR.toLocaleString("en-IN")} in total`,
        `- Interests: ${trip.interests}`,
        trip.comments
          ? `- Traveller's comments (respect these, e.g. accessibility needs): ${trip.comments}`
          : "",
      ]
        .filter(Boolean)
        .join("\n"),
    });
    // Photos are a nice extra: if the lookup fails, the plan still shows.
    const images = await findImagesForCities(output.days.map((d) => d.city));
    return Response.json({ itinerary: output, images });
  } catch (error) {
    return Response.json(
      { error: describeGeminiError(error) },
      { status: 502 },
    );
  }
}
