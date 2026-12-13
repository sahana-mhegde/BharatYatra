import { z } from "zod";

/**
 * The agreement between the form, the AI and the UI.
 * TripRequest is what the traveller fills in; Itinerary is what the model
 * must return. Both are checked with Zod on the server.
 */

export const MAX_DAYS = 7;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Number of trip days from one YYYY-MM-DD date to another, both included. */
export function tripDays(fromDate: string, toDate: string) {
  return Math.round((Date.parse(toDate) - Date.parse(fromDate)) / DAY_MS) + 1;
}

/** Today as YYYY-MM-DD in the visitor's (or server's) own time zone. */
export function todayISO() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export const SENIOR_MIN_AGE = 66; // seniors are above 65
export const KID_MAX_AGE = 16; // kids are 0 to 16

/**
 * How many seniors and kids the "Travelers" text mentions, e.g.
 * "2 adults, 1 senior, 2 kids" → { seniors: 1, kids: 2 }. A word without a
 * number ("adults and a senior") counts as one.
 */
export function countTravelers(text: string) {
  function count(pattern: RegExp) {
    let total = 0;
    for (const match of text.matchAll(pattern)) {
      total += match[1] ? Number(match[1]) : 1;
    }
    return Math.min(total, 20);
  }
  return {
    adults: count(/(?:(\d+)\s*)?\b(?:adult|grown-up|person|people)/gi),
    seniors: count(/(?:(\d+)\s*)?\b(?:senior|elder|grandparent)/gi),
    kids: count(/(?:(\d+)\s*)?\b(?:kid|child|children|infant|baby|babies|toddler)/gi),
  };
}

export const TripRequest = z
  .object({
    fromCity: z
      .string()
      .trim()
      .max(80, "Keep the city name under 80 characters.")
      .optional(),
    region: z.string().trim().min(1, "Enter where you're going, e.g. Tirupati or Rajasthan."),
    fromDate: z.string().regex(DATE, "Choose a start date."),
    toDate: z.string().regex(DATE, "Choose an end date."),
    travelers: z.string().trim().min(1, "Describe who is travelling, e.g. 2 adults, 1 senior."),
    seniorAges: z
      .array(
        z
          .number({ error: "Enter each senior's age." })
          .int("Ages must be whole numbers.")
          .min(SENIOR_MIN_AGE, "Seniors must be above 65 years of age.")
          .max(120, "Check this age."),
      )
      .max(20),
    kidAges: z
      .array(
        z
          .number({ error: "Enter each kid's age." })
          .int("Ages must be whole numbers.")
          .min(0, "Kids are between 0 and 16 years of age.")
          .max(KID_MAX_AGE, "Kids are between 0 and 16 years of age."),
      )
      .max(20),
    budgetINR: z
      .number({ error: "Enter the budget as a number." })
      .positive("Budget must be more than ₹0.")
      .optional(),
    interests: z.string().trim().min(1, "Enter at least one interest, e.g. forts, food."),
    comments: z
      .string()
      .trim()
      .max(500, "Keep comments under 500 characters.")
      .optional(),
  })
  .superRefine(({ fromDate, toDate, travelers, seniorAges, kidAges }, ctx) => {
    const { seniors, kids } = countTravelers(travelers);
    if (seniorAges.length !== seniors) {
      ctx.addIssue({ code: "custom", path: ["seniorAges"], message: `Enter the age of each senior (${seniors}).` });
    }
    // Kids' ages are optional; when given, there can't be more than kids.
    if (kidAges.length > kids) {
      ctx.addIssue({ code: "custom", path: ["kidAges"], message: `Enter at most ${kids} kids' ages.` });
    }
    if (!DATE.test(fromDate) || !DATE.test(toDate)) return;
    // One day of slack, so a visitor ahead of the server's time zone isn't rejected.
    if (Date.parse(fromDate) < Date.parse(todayISO()) - DAY_MS) {
      ctx.addIssue({ code: "custom", path: ["fromDate"], message: "The start date can't be in the past." });
    }
    const days = tripDays(fromDate, toDate);
    if (days < 1) {
      ctx.addIssue({ code: "custom", path: ["toDate"], message: "The end date must be on or after the start date." });
    } else if (days > MAX_DAYS) {
      ctx.addIssue({ code: "custom", path: ["toDate"], message: `Trips can be at most ${MAX_DAYS} days long.` });
    }
  });
export type TripRequest = z.infer<typeof TripRequest>;

/** Above this road distance we suggest train or flight; up to it, car or taxi. */
export const LONG_TRIP_KM = 400;

/** The transport suggestion, decided by our rule rather than by the model. */
export function suggestedModes(distanceKm: number) {
  return distanceKm > LONG_TRIP_KM
    ? { modes: ["Train", "Flight"], icon: "🚆✈️" }
    : { modes: ["Car", "Taxi"], icon: "🚗🚕" };
}

/** A journey between the home city and the trip (there, or back home). */
const Journey = z.object({
  from: z.string(),
  to: z.string(),
  distanceKm: z.number().describe("Approximate road distance in km between the two cities"),
  note: z
    .string()
    .describe(
      "One practical tip for this journey, e.g. the airport, station or highway to use; don't restate the distance rule",
    ),
});
export type Journey = z.infer<typeof Journey>;

export const Itinerary = z.object({
  tripTitle: z.string().describe("Short, friendly title for the trip"),
  gettingThere: Journey.describe(
    "The journey before Day 1: from the starting city (the one given, or the nearest major city if none was) to the first destination city",
  ),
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
        hotel: z
          .object({
            name: z.string().describe("A real, well-known hotel"),
            // No min/max here: an out-of-range rating shouldn't fail the whole plan;
            // the card shows 2 to 5 stars.
            stars: z.number().describe("Star rating: 3 to 5, or 2 to 3 for budget-friendly hotels"),
            nearTo: z
              .string()
              .describe("The airport, railway station or bus stand it is close to, by name"),
            estPerNightINR: z
              .string()
              .describe("Estimated range for one room per night in INR, e.g. ₹4,000–6,000"),
            // Optional so trips saved before the Trip budget still load; the prompt asks for them.
            perNightMinINR: z.number().optional().describe("The bottom of estPerNightINR as a plain number, e.g. 4000. Always fill it."),
            perNightMaxINR: z.number().optional().describe("The top of estPerNightINR as a plain number, e.g. 6000. Always fill it."),
          })
          .describe("Where to stay that night: 3 stars or more (2 or 3 for budget-friendly), close to the airport, railway station or bus stand"),
        estCostINR: z
          .string()
          .describe(
            "Estimated spend for the whole group that day on food, entry fees and local transport, as a range in INR, e.g. ₹3,000–5,000. Not the hotel and not journeys between cities: those are counted separately.",
          ),
        costMinINR: z.number().optional().describe("The bottom of estCostINR as a plain number. Always fill it."),
        costMaxINR: z.number().optional().describe("The top of estCostINR as a plain number. Always fill it."),
      }),
    )
    .describe("One entry per day, in order"),
  gettingHome: Journey.describe(
    "The journey back at the end of the last day: from the last day's city to the same starting city as gettingThere.from",
  ),
  tips: z.array(z.string()).describe("Practical tips, including any assumptions made"),
});
export type Itinerary = z.infer<typeof Itinerary>;

/**
 * An itinerary as shown and saved. Trips saved before "Getting home" was
 * added have no gettingHome, and still load.
 */
export const ShownItinerary = Itinerary.extend({ gettingHome: Journey.optional() });
export type ShownItinerary = z.infer<typeof ShownItinerary>;

/** A cost range in rupees. */
const INRRange = z.object({ min: z.number(), max: z.number() });

/**
 * The Trip budget card: worked out in code (lib/trip-budget.ts) from the
 * itinerary's numbers and data/india-fares.json. Every amount is an estimate.
 */
export const TripBudget = z.object({
  travellers: z.number(),
  rooms: z.number(),
  hotels: z.array(
    z.object({ city: z.string(), name: z.string(), nights: z.number(), perNight: INRRange.nullable(), total: INRRange.nullable() }),
  ),
  journeys: z.array(
    z.object({
      label: z.string(),
      from: z.string(),
      to: z.string(),
      distanceKm: z.number().nullable(),
      /** The fare counted in the total. */
      chosen: z.object({ mode: z.enum(["car", "train", "flight"]), unit: z.enum(["vehicle", "person"]), units: z.number(), perUnit: INRRange, total: INRRange }).nullable(),
      /** For long journeys: the other option, to compare (train vs flight). */
      other: z.object({ mode: z.enum(["car", "train", "flight"]), unit: z.enum(["vehicle", "person"]), units: z.number(), perUnit: INRRange, total: INRRange }).nullable(),
    }),
  ),
  daily: INRRange,
  total: INRRange,
  perPerson: INRRange,
  /** For long journeys: "train" unless the traveller asked for flights. */
  longMode: z.enum(["train", "flight"]),
  /** The same trip with the other long-distance mode, when there's a long journey. */
  otherTotal: INRRange.nullable(),
  vsBudget: z
    .object({ budget: z.number(), verdict: z.enum(["within", "close", "over"]) })
    .nullable(),
  assumptions: z.array(z.string()),
  /** False when some hotel, day or journey had no number: the total leaves it out. */
  complete: z.boolean(),
});
export type TripBudget = z.infer<typeof TripBudget>;

/** Limits for the follow-up chat (POST /api/chat). */
export const MAX_CHAT_MESSAGES = 20;
export const MAX_CHAT_CHARS = 500;

/** The answer to "is this place in India?", asked before planning. */
export const PlaceCheck = z.object({
  inIndia: z.boolean().describe("True if every place named is in India"),
  suggestions: z
    .array(z.string())
    .describe("If not in India: 3 or 4 similar places in India (city or region names); otherwise empty"),
});
export type PlaceCheck = z.infer<typeof PlaceCheck>;

export const NOT_IN_INDIA_MESSAGE =
  "This app is restricted to places in India. Please try a city from India, or I can give you a few suggestions.";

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

/** One day's forecast from Open-Meteo (null when a number is missing). */
export const DayWeather = z.object({
  date: z.string(),
  maxTempC: z.number().nullable(),
  rainChancePercent: z.number().nullable(),
});
export type DayWeather = z.infer<typeof DayWeather>;

/** A month's usual weather in a region (data/india-seasons.json). */
export const Condition = z.enum(["hot", "pleasant", "cold", "monsoon", "mixed"]);
export type Condition = z.infer<typeof Condition>;

/** Beyond the forecast window: the usual condition for that month, from data/india-seasons.json. */
export const TypicalWeather = z.object({
  typical: Condition,
  month: z.string(),
});
export type TypicalWeather = z.infer<typeof TypicalWeather>;

/**
 * Weather keyed by day number ("1", "2", ...): a forecast; the typical
 * weather when the day is beyond the forecast window; "notYet" when it is
 * beyond the window and the city has no season data; or null when it
 * couldn't be fetched.
 */
export const DayWeatherMap = z.record(
  z.string(),
  z.union([DayWeather, TypicalWeather, z.literal("notYet"), z.null()]),
);
export type DayWeatherMap = z.infer<typeof DayWeatherMap>;

/** ok: some days have a forecast; tooFar: the trip starts beyond the window; none: nothing fetched. */
export const WeatherStatus = z.enum(["ok", "tooFar", "none"]);
export type WeatherStatus = z.infer<typeof WeatherStatus>;

/** The last planned trip, kept in the browser (localStorage) for the search page. */
export const SavedTrip = z.object({
  request: TripRequest,
  itinerary: ShownItinerary,
  images: DayImages,
  // Optional: trips saved before forecasts were added still load.
  weather: DayWeatherMap.optional(),
  weatherStatus: WeatherStatus.optional(),
  weatherFetchedAt: z.string().optional(),
  // Optional: trips saved before the Trip budget still load.
  budget: TripBudget.nullable().optional(),
  savedAt: z.string(),
});
export type SavedTrip = z.infer<typeof SavedTrip>;
export const SAVED_TRIP_KEY = "india-trip-planner:last-itinerary";
