/**
 * Composer: turns the four specialists' reports into one Itinerary (the
 * same shape the page already shows). Code, not the model, has the last
 * word on distances and on saying which parts couldn't be checked.
 * Server-only.
 */
import { google } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import type { BudgetResult } from "@/lib/agents/budget";
import type { CultureReport } from "@/lib/agents/culture";
import type { LogisticsReport } from "@/lib/agents/logistics";
import type { SeasonReport } from "@/lib/agents/season";
import { tripBrief } from "@/lib/agents/trip-brief";
import { Itinerary, type TripRequest, tripDays } from "@/lib/itinerary";
import { MAX_TOKENS, MODEL_RETRIES } from "@/lib/limits";
import { GEMINI_MODEL } from "@/lib/model";
import { COMPOSER_PROMPT, TRIP_PLANNER_SYSTEM_PROMPT } from "@/lib/prompts";

export type SpecialistReports = {
  season: SeasonReport | null;
  logistics: LogisticsReport | null;
  budget: BudgetResult | null;
  culture: CultureReport | null;
};

/** Shown as a tip when a specialist couldn't help, so the gap is never hidden. */
const MISSING_TIPS: Record<keyof SpecialistReports, string> = {
  season: "Season and weather advice couldn't be checked this time; check the forecast before you go.",
  logistics: "Travel distances and times couldn't be checked this time; treat them as rough estimates.",
  budget: "Costs and hotels couldn't be checked this time; treat them as rough estimates.",
  culture: "Local sights and customs couldn't be checked this time; confirm opening days before you go.",
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * One Itinerary from the specialists' reports. Throws if the model call
 * fails. `fixes` (from the critic) asks for one improved version.
 */
export async function composeItinerary(
  trip: TripRequest,
  reports: SpecialistReports,
  { fixes = [], abortSignal }: { fixes?: string[]; abortSignal?: AbortSignal } = {},
): Promise<Itinerary> {
  const days = tripDays(trip.fromDate, trip.toDate);
  const report = (name: keyof SpecialistReports) =>
    reports[name] ? `${name}: ${JSON.stringify(reports[name])}` : `${name}: missing (this specialist couldn't help)`;

  const { output } = await generateText({
    model: google(GEMINI_MODEL),
    maxOutputTokens: MAX_TOKENS.composer,
    maxRetries: MODEL_RETRIES,
    abortSignal,
    output: Output.object({ schema: Itinerary }),
    system: `${TRIP_PLANNER_SYSTEM_PROMPT}\n\n${COMPOSER_PROMPT}`,
    prompt: [
      tripBrief(trip),
      `- Days: return exactly ${days} days`,
      `- Getting home: end the last day with the journey back to ${trip.fromCity || "the starting city"}; that day's city is still the last stop, not the home city`,
      "",
      "Specialists' reports:",
      report("season"),
      report("logistics"),
      report("budget"),
      report("culture"),
      ...(fixes.length > 0
        ? ["", "A reviewer found these problems in your last version. Fix them all, and keep everything else:", ...fixes.map((f) => `- ${f}`)]
        : []),
    ].join("\n"),
  });

  // Distances come from our route look-ups, not the model, whenever we have them.
  const there = reports.logistics?.gettingThere;
  if (there?.distanceKm != null) output.gettingThere.distanceKm = there.distanceKm;
  const home = reports.logistics?.gettingHome;
  if (home?.distanceKm != null) output.gettingHome.distanceKm = home.distanceKm;

  // The last day is spent at the last stop before heading home, so it must not
  // be labelled with the home city (that would also fetch the wrong weather).
  const last = output.days.at(-1);
  if (home && last && output.days.length > 1 && same(last.city, home.to)) {
    last.city = output.days.at(-2)!.city;
  }

  // Hotels that still didn't fit the budget after the retry: say so, don't hide it.
  for (const hotel of reports.budget?.overBudget ?? []) {
    if (output.days.some((d) => same(d.hotel.name, hotel))) {
      output.tips.push(`${hotel} may be above your budget; ask the chat for budget-friendly options.`);
    }
  }

  for (const name of Object.keys(MISSING_TIPS) as (keyof SpecialistReports)[]) {
    if (!reports[name]) output.tips.push(MISSING_TIPS[name]);
  }
  return output;
}
