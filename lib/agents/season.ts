/**
 * Season agent: what the weather and season mean for this trip.
 * Grounded in facts we look up (never the model's memory alone):
 * the Open-Meteo forecast when the trip is within the forecast window,
 * and data/india-seasons.json otherwise. Server-only.
 */
import { google } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import { z } from "zod";
import { tripBrief } from "@/lib/agents/trip-brief";
import type { TripRequest } from "@/lib/itinerary";
import { MAX_TOKENS, MODEL_RETRIES } from "@/lib/limits";
import { GEMINI_MODEL } from "@/lib/model";
import { SEASON_AGENT_PROMPT } from "@/lib/prompts";
import { Condition, seasonFacts } from "@/lib/seasons";
import { getTripWeather } from "@/lib/weather";

export const SeasonAdvice = z.object({
  summary: z.string().describe("Two sentences on what the weather and season mean for this trip"),
  conditions: Condition.describe("The overall conditions during the trip"),
  cautions: z.array(z.string()).describe("Weather or season risks to plan around, e.g. midday heat, fog delays, monsoon closures"),
  packing: z.array(z.string()).describe("A few things to pack for these conditions"),
  bestTimesOfDay: z.string().describe("When to do outdoor sightseeing, e.g. 'before 11am and after 4pm'"),
});

export type SeasonReport = z.infer<typeof SeasonAdvice> & {
  /** Which facts the advice rests on (set in code, not by the model). */
  sources: ("forecast" | "seasonData")[];
};

/** The first place named in the destination: "Mysuru and Coorg" → "Mysuru". */
function firstPlace(destination: string) {
  return destination.split(/,|\band\b|&|→|->|\//i)[0].trim();
}

/** Season advice for the trip, or null if there are no facts to base it on or the call fails. */
export async function seasonAgent(trip: TripRequest): Promise<SeasonReport | null> {
  try {
    const typical = seasonFacts(trip.region, trip.fromDate, trip.toDate);
    const weather = await getTripWeather(firstPlace(trip.region), trip.fromDate, trip.toDate);
    const forecast = weather.status === "ok" ? weather : null;
    if (typical.length === 0 && !forecast) return null; // nothing to go on: don't guess

    const { output } = await generateText({
      model: google(GEMINI_MODEL),
      maxOutputTokens: MAX_TOKENS.agent,
      maxRetries: MODEL_RETRIES,
      output: Output.object({ schema: SeasonAdvice }),
      system: SEASON_AGENT_PROMPT,
      prompt: [
        tripBrief(trip),
        "",
        forecast
          ? `Forecast from Open-Meteo (real, for these dates): ${JSON.stringify(forecast)}`
          : "Forecast: not available (the trip is beyond the forecast window, or the place wasn't found).",
        typical.length > 0
          ? `Typical seasons (data/india-seasons.json, patterns not forecasts): ${JSON.stringify(typical)}`
          : "Typical seasons: no data for this destination.",
      ].join("\n"),
    });
    const sources: SeasonReport["sources"] = [];
    if (forecast) sources.push("forecast");
    if (typical.length > 0) sources.push("seasonData");
    return { ...output, sources };
  } catch {
    return null;
  }
}
