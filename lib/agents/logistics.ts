/**
 * Logistics agent: where to stay, in what order, and how to get between
 * places. The model only proposes the stops; every distance and time comes
 * from getTravelTime (an OSRM road route, or data/india-travel-times.json for
 * train and flight), and the 400 km rule is applied here in code.
 * Server-only.
 */
import { google } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import { z } from "zod";
import { tripBrief } from "@/lib/agents/trip-brief";
import { type TripRequest, suggestedModes } from "@/lib/itinerary";
import { MAX_TOKENS, MODEL_RETRIES } from "@/lib/limits";
import { GEMINI_MODEL } from "@/lib/model";
import { LOGISTICS_AGENT_PROMPT } from "@/lib/prompts";
import { type TravelMode, getTravelTime } from "@/lib/travel-times";

/** What the model decides: the stops, not the numbers. */
export const RoutePlan = z.object({
  startCity: z.string().describe("The Travelling from city, or the nearest major city if none was given"),
  stops: z
    .array(
      z.object({
        city: z.string().describe("A town or city to sleep in, by its common name"),
        nights: z.number().int().describe("Nights spent there (0 for the last stop if the traveller leaves that day)"),
      }),
    )
    .describe("Where to stay, in travel order"),
  notes: z.array(z.string()).describe("Short practical notes on getting around, e.g. book trains early"),
});

export type Leg = {
  from: string;
  to: string;
  /** Road distance; null when no route or reference data was found. */
  distanceKm: number | null;
  /** Our 400 km rule: Car/Taxi up to 400 km, Train/Flight above. */
  suggested: string[];
  options: { mode: TravelMode; hours: number; source: "osrm" | "reference" }[];
};

export type LogisticsReport = z.infer<typeof RoutePlan> & {
  gettingThere: Leg | null;
  legs: Leg[];
  gettingHome: Leg | null;
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Distance and travel options between two places, all from our tools. */
async function leg(from: string, to: string): Promise<Leg> {
  const car = await getTravelTime(from, to, "car");
  const distanceKm = car.status === "ok" ? car.distanceKm : null;
  const options: Leg["options"] = [];
  if (car.status === "ok") options.push({ mode: "car", hours: car.hours, source: car.source });
  // Long journeys: add train and flight times from the reference data.
  if (distanceKm === null || distanceKm > 400) {
    for (const mode of ["train", "flight"] as const) {
      const r = await getTravelTime(from, to, mode);
      if (r.status === "ok") options.push({ mode, hours: r.hours, source: r.source });
    }
  }
  return {
    from,
    to,
    distanceKm,
    suggested: distanceKm === null ? [] : suggestedModes(distanceKm).modes,
    options,
  };
}

/** The route with real distances and times, or null if the call fails. */
export async function logisticsAgent(trip: TripRequest): Promise<LogisticsReport | null> {
  try {
    const { output: plan } = await generateText({
      model: google(GEMINI_MODEL),
      maxOutputTokens: MAX_TOKENS.agent,
      maxRetries: MODEL_RETRIES,
      output: Output.object({ schema: RoutePlan }),
      system: LOGISTICS_AGENT_PROMPT,
      prompt: tripBrief(trip),
    });
    const stops = plan.stops.filter((s, i, all) => i === 0 || !same(s.city, all[i - 1].city));
    // The trip home is its own journey, not a stop: drop a last stop at the start city.
    while (stops.length > 1 && same(stops[stops.length - 1].city, plan.startCity)) stops.pop();
    if (stops.length === 0) return null;

    const first = stops[0].city;
    const last = stops[stops.length - 1].city;
    const [gettingThere, legs, gettingHome] = await Promise.all([
      same(plan.startCity, first) ? null : leg(plan.startCity, first),
      Promise.all(stops.slice(1).map((s, i) => leg(stops[i].city, s.city))),
      same(plan.startCity, last) ? null : leg(last, plan.startCity),
    ]);
    return { ...plan, stops, gettingThere, legs, gettingHome };
  } catch {
    return null;
  }
}
