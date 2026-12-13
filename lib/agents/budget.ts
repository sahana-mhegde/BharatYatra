/**
 * Budget agent: how the money should be spent, and where to stay.
 * Every amount is an estimated range, never a price quoted as fact.
 * Server-only.
 */
import { google } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import { z } from "zod";
import { tripBrief } from "@/lib/agents/trip-brief";
import { type TripRequest, tripDays } from "@/lib/itinerary";
import { MAX_TOKENS, MODEL_RETRIES } from "@/lib/limits";
import { GEMINI_MODEL } from "@/lib/model";
import { BUDGET_AGENT_PROMPT } from "@/lib/prompts";

/** Hotel stars allowed for each spending level: the one place this rule lives. */
export const STARS_FOR_LEVEL = {
  budget: { min: 2, max: 3 },
  "mid-range": { min: 3, max: 4 },
  premium: { min: 4, max: 5 },
} as const;

export const BudgetReport = z.object({
  level: z
    .enum(["budget", "mid-range", "premium"])
    .describe("The style of trip the budget allows; budget if the traveller asks for 2-star or budget-friendly hotels"),
  perDayINR: z.string().describe("Estimated spend per day for the whole group, as a range, e.g. ₹8,000–12,000"),
  perDayMaxINR: z.number().describe("The top of perDayINR as a plain number, e.g. 12000"),
  hotels: z
    .array(
      z.object({
        city: z.string(),
        name: z.string().describe("A real, well-known hotel"),
        stars: z.number().describe("Star rating, 2 to 5, within the range allowed for the level"),
        nearTo: z.string().describe("The airport, railway station or bus stand it is close to, by name"),
        estPerNightINR: z.string().describe("Estimated range for one room per night, e.g. ₹4,000–6,000"),
        perNightMaxINR: z.number().describe("The top of estPerNightINR as a plain number, e.g. 6000"),
      }),
    )
    .describe("One hotel per city the traveller is likely to sleep in"),
  tips: z.array(z.string()).describe("Short money tips: where to save, what's worth paying for, entry fees to expect"),
});
export type BudgetReport = z.infer<typeof BudgetReport>;

const levelRules = () =>
  Object.entries(STARS_FOR_LEVEL)
    .map(([level, { min, max }]) => `${level} ${min}–${max} stars`)
    .join(", ");

/** Hotels that don't fit the plan's own budget: too expensive, or the wrong stars for the level. */
export function budgetProblems(report: z.infer<typeof BudgetReport>): { hotel: string; problem: string }[] {
  const { min, max } = STARS_FOR_LEVEL[report.level];
  return report.hotels.flatMap((h) => {
    const problems: string[] = [];
    if (h.perNightMaxINR > report.perDayMaxINR) {
      problems.push(`up to ₹${h.perNightMaxINR} a night is more than the whole day's ₹${report.perDayMaxINR}`);
    }
    if (h.stars < min || h.stars > max) problems.push(`${h.stars} stars is outside ${min}–${max} for ${report.level}`);
    return problems.map((problem) => ({ hotel: h.name, problem }));
  });
}

/** The agent's report plus any hotel that still didn't fit after one retry. */
export type BudgetResult = BudgetReport & { overBudget: string[] };

/** Spending guidance and hotels, or null if the call fails. */
export async function budgetAgent(trip: TripRequest): Promise<BudgetResult | null> {
  try {
    const days = tripDays(trip.fromDate, trip.toDate);
    const prompt = [
      tripBrief(trip),
      trip.budgetINR
        ? `- That is about ₹${Math.round(trip.budgetINR / days).toLocaleString("en-IN")} per day for the group.`
        : "",
      `- Hotel stars by level: ${levelRules()}.`,
    ]
      .filter(Boolean)
      .join("\n");
    const ask = async (extra = "") =>
      (
        await generateText({
          model: google(GEMINI_MODEL),
          maxOutputTokens: MAX_TOKENS.agent,
          maxRetries: MODEL_RETRIES,
          output: Output.object({ schema: BudgetReport }),
          system: BUDGET_AGENT_PROMPT,
          prompt: prompt + extra,
        })
      ).output;

    let report = await ask();
    let problems = budgetProblems(report);
    if (problems.length > 0) {
      // Option B in the spec: ask once more, saying exactly what didn't fit.
      report = await ask(
        "\n\nYour last answer had hotels that don't fit; choose different hotels or a different level:\n" +
          problems.map((p) => `- ${p.hotel}: ${p.problem}`).join("\n"),
      );
      problems = budgetProblems(report);
    }
    return { ...report, overBudget: [...new Set(problems.map((p) => p.hotel))] };
  } catch {
    return null;
  }
}
