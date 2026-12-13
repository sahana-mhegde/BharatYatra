/**
 * Culture agent: what to see, eat and know in each place, matched to the
 * traveller's interests, ages and needs. Server-only.
 */
import { google } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import { z } from "zod";
import { tripBrief } from "@/lib/agents/trip-brief";
import type { TripRequest } from "@/lib/itinerary";
import { MAX_TOKENS, MODEL_RETRIES } from "@/lib/limits";
import { GEMINI_MODEL } from "@/lib/model";
import { CULTURE_AGENT_PROMPT } from "@/lib/prompts";

export const CultureReport = z.object({
  places: z
    .array(
      z.object({
        city: z.string(),
        landmarks: z
          .array(z.string())
          .describe("Well-known landmarks that match the interests, by their usual names, most important first"),
        food: z.array(z.string()).describe("Local dishes or food experiences worth trying"),
        etiquette: z.array(z.string()).describe("Customs to respect, e.g. dress codes and shoes off at temples"),
      }),
    )
    .describe("One entry per city the traveller is likely to visit"),
  festivals: z
    .array(z.string())
    .describe("Festivals or events usually held around these dates, said as 'usually'; empty if none"),
  accessibility: z
    .array(z.string())
    .describe("Notes for seniors, kids or wheelchair users: steps, long walks, rest stops, easier alternatives"),
});
export type CultureReport = z.infer<typeof CultureReport>;

/** Sights, food, customs and accessibility notes, or null if the call fails. */
export async function cultureAgent(trip: TripRequest): Promise<CultureReport | null> {
  try {
    const { output } = await generateText({
      model: google(GEMINI_MODEL),
      maxOutputTokens: MAX_TOKENS.agent,
      maxRetries: MODEL_RETRIES,
      output: Output.object({ schema: CultureReport }),
      system: CULTURE_AGENT_PROMPT,
      prompt: tripBrief(trip),
    });
    return output;
  } catch {
    return null;
  }
}
