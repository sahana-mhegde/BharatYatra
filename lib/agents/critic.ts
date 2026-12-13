/**
 * Critic: checks an itinerary before it's shown. Plain code checks first
 * (they never depend on the model), then one model review against the
 * "AI output quality" rules of docs/critic-checklist.md. Returns pass, or
 * fail with a short list of fixes for the composer's one extra round.
 * Server-only.
 */
import { google } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import { z } from "zod";
import type { SpecialistReports } from "@/lib/agents/composer";
import type { Leg } from "@/lib/agents/logistics";
import { tripBrief } from "@/lib/agents/trip-brief";
import { type Itinerary, type TripRequest, tripDays } from "@/lib/itinerary";
import { MAX_TOKENS, MODEL_RETRIES } from "@/lib/limits";
import { GEMINI_MODEL } from "@/lib/model";
import { CRITIC_PROMPT } from "@/lib/prompts";

export const CriticVerdict = z.object({
  pass: z.boolean().describe("True if the itinerary meets every rule"),
  fixes: z
    .array(z.string())
    .describe("If it fails: at most 6 short fixes, each naming the day and what to change. Empty if it passes."),
});

export type Review = { pass: boolean; fixes: string[]; codeFixes: string[]; modelFixes: string[] };

const MAX_FIXES = 6;
/** A day's travel time may differ this much from our route look-up. */
const HOURS_TOLERANCE = 0.25;

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The look-up's hours for a journey and mode, from the logistics report. */
function lookupHours(legs: Leg[], from: string, to: string, mode: string) {
  const leg = legs.find((l) => same(l.from, from) && same(l.to, to));
  const m = mode.toLowerCase();
  const kind = /flight|fly|plane|air/.test(m) ? "flight" : /train|rail/.test(m) ? "train" : /car|taxi|cab|drive|road|bus/.test(m) ? "car" : null;
  return kind ? leg?.options.find((o) => o.mode === kind)?.hours : undefined;
}

/** Problems code can find for certain: these never depend on the model. */
export function codeChecks(trip: TripRequest, itinerary: Itinerary, reports: SpecialistReports): string[] {
  const fixes: string[] = [];
  const days = tripDays(trip.fromDate, trip.toDate);
  if (itinerary.days.length !== days) {
    fixes.push(`The trip is ${days} days long, but the plan has ${itinerary.days.length}: give exactly ${days} days.`);
  }
  const home = trip.fromCity?.trim();
  if (home && !same(itinerary.gettingHome.to, home)) {
    fixes.push(`Getting home must end in ${home}, the starting city, not ${itinerary.gettingHome.to}.`);
  }
  const logistics = reports.logistics;
  if (logistics) {
    const legs = [logistics.gettingThere, ...logistics.legs, logistics.gettingHome].filter((l): l is Leg => l !== null);
    for (const day of itinerary.days) {
      const t = day.travel;
      if (!t) continue;
      const ref = lookupHours(legs, t.from, t.to, t.mode);
      if (ref && Math.abs(t.hours - ref) > ref * HOURS_TOLERANCE) {
        fixes.push(`Day ${day.day}: ${t.from} → ${t.to} by ${t.mode} takes about ${ref} hours (route look-up), not ${t.hours}; adjust the day to fit.`);
      }
    }
  }
  const unpriced = itinerary.days.filter(
    (d) => d.hotel.perNightMinINR == null || d.hotel.perNightMaxINR == null || d.costMinINR == null || d.costMaxINR == null,
  );
  if (unpriced.length > 0) {
    fixes.push(`Day ${unpriced.map((d) => d.day).join(", ")}: fill in the hotel and daily cost number fields.`);
  }
  return fixes;
}

/** The review, or null if the model call fails (the plan is then shown as it is). */
export async function criticAgent(
  trip: TripRequest,
  itinerary: Itinerary,
  reports: SpecialistReports,
  abortSignal?: AbortSignal,
): Promise<Review | null> {
  const codeFixes = codeChecks(trip, itinerary, reports);
  try {
    const facts = {
      logistics: reports.logistics && {
        gettingThere: reports.logistics.gettingThere,
        legs: reports.logistics.legs,
        gettingHome: reports.logistics.gettingHome,
      },
      season: reports.season,
      budget: reports.budget && {
        level: reports.budget.level,
        perDayINR: reports.budget.perDayINR,
        perDayMaxINR: reports.budget.perDayMaxINR,
      },
      accessibility: reports.culture?.accessibility,
    };
    const { output } = await generateText({
      model: google(GEMINI_MODEL),
      maxOutputTokens: MAX_TOKENS.critic,
      maxRetries: MODEL_RETRIES,
      abortSignal,
      output: Output.object({ schema: CriticVerdict }),
      system: CRITIC_PROMPT,
      prompt: [
        tripBrief(trip),
        "",
        `Facts: ${JSON.stringify(facts)}`,
        "",
        `Itinerary: ${JSON.stringify(itinerary)}`,
      ].join("\n"),
    });
    const modelFixes = output.pass ? [] : output.fixes.filter((f) => f.trim()).slice(0, MAX_FIXES);
    const fixes = [...codeFixes, ...modelFixes].slice(0, MAX_FIXES);
    return { pass: fixes.length === 0, fixes, codeFixes, modelFixes };
  } catch {
    // The model review failed: code's own findings still count.
    return codeFixes.length > 0 ? { pass: false, fixes: codeFixes.slice(0, MAX_FIXES), codeFixes, modelFixes: [] } : null;
  }
}
