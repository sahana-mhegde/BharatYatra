import { z } from "zod";

/**
 * The agreement between the form, the AI and the UI.
 * TripRequest is what the traveller fills in; Itinerary is what the model
 * must return. Both are checked with Zod on the server.
 */

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

export const MAX_DAYS = 7;

export const TripRequest = z.object({
  region: z.string().trim().min(1, "Enter a region or cities, e.g. Rajasthan."),
  month: z.enum(MONTHS, { error: "Choose a travel month." }),
  days: z
    .number({ error: "Enter the number of days." })
    .int("Days must be a whole number.")
    .min(1, `Days must be between 1 and ${MAX_DAYS}.`)
    .max(MAX_DAYS, `Days must be between 1 and ${MAX_DAYS}.`),
  travelers: z.string().trim().min(1, "Describe who is travelling, e.g. 2 adults, 1 senior."),
  budgetINR: z
    .number({ error: "Enter a budget in INR." })
    .positive("Budget must be more than ₹0."),
  interests: z.string().trim().min(1, "Enter at least one interest, e.g. forts, food."),
  comments: z
    .string()
    .trim()
    .max(500, "Keep comments under 500 characters.")
    .optional(),
});
export type TripRequest = z.infer<typeof TripRequest>;

export const Itinerary = z.object({
  tripTitle: z.string().describe("Short, friendly title for the trip"),
  summary: z.string().describe("Two or three sentences on the trip as a whole"),
  days: z
    .array(
      z.object({
        day: z.number().int().describe("Day number, starting at 1"),
        city: z.string().describe("Where the traveller sleeps that night"),
        theme: z.string().describe("A few words on what the day is about"),
        landmark: z
          .string()
          .describe(
            "The day's main tourist landmark that the traveller visits, by its well-known name, e.g. Vidhana Soudha, Amber Fort, Hawa Mahal",
          ),
        morning: z.string(),
        afternoon: z.string(),
        evening: z.string(),
        travel: z
          .object({
            mode: z.string().describe("e.g. car, train, flight"),
            from: z.string(),
            to: z.string(),
            hours: z.number().describe("Estimated door-to-door hours"),
          })
          .nullable()
          .describe("The day's move between cities, or null if none"),
        estCostINR: z
          .string()
          .describe("Estimated cost range for the day in INR, e.g. ₹8,000–12,000"),
      }),
    )
    .describe("One entry per day, in order"),
  tips: z.array(z.string()).describe("Practical tips, including any assumptions made"),
});
export type Itinerary = z.infer<typeof Itinerary>;

/** A free photo for a day card, with the credit its licence requires. */
export const DayImage = z.object({
  url: z.string().url(),
  title: z.string(),
  source: z.string().url(),
  author: z.string(),
  license: z.string(),
});
export type DayImage = z.infer<typeof DayImage>;

/** Photos keyed by day number ("1", "2", ...); null when none was found. */
export const DayImages = z.record(z.string(), DayImage.nullable());
export type DayImages = z.infer<typeof DayImages>;
