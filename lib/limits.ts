/**
 * Every limit on AI use, in one place, so they're easy to see and change.
 * (Each route's maxDuration must be written in the route file itself, as a
 * plain number, for Next.js to read it: itinerary 60, chat 30, fact and
 * health 15 seconds.)
 */

/**
 * The longest answer each kind of call may give, in tokens. Generous on
 * purpose: a structured answer that's cut off fails to parse.
 * ON HOLD (13 Dec 2026): not applied to the model calls yet. They went live
 * on the day Gemini's quota ran out, so they couldn't be tested; switch them
 * back on (maxOutputTokens: MAX_TOKENS.x) once a real plan can be checked.
 */
export const MAX_TOKENS = {
  placeCheck: 500,
  agent: 3000,
  composer: 8000,
  critic: 1500,
  chatStep: 2000,
} as const;

/**
 * Retries per model call when Gemini says "too many requests". Kept at the
 * AI SDK's default of 2: a plan fires several calls at once, and with only
 * 1 retry the free tier's per-minute limit made live plans fail.
 */
export const MODEL_RETRIES = 2;

/** Model steps for one chat message: look-ups or an update, then the answer. */
export const CHAT_MAX_STEPS = 4;

/** Planning time guard (ms since the request started): skip extras rather than time out at 60 s. */
export const PLAN_TIME = {
  /** Start the critic only before this. */
  criticBy: 30_000,
  /** Re-compose with the critic's fixes only before this. */
  recomposeBy: 40_000,
  /** Give up on the re-compose by this, keeping the first plan (photos and weather still need time). */
  finishBy: 52_000,
} as const;

/** Requests per visitor (by IP address) per window, for each AI route. */
export const RATE_LIMITS = {
  itinerary: { max: 6, windowMs: 10 * 60_000 },
  chat: { max: 30, windowMs: 10 * 60_000 },
  fact: { max: 10, windowMs: 60_000 },
  health: { max: 6, windowMs: 60_000 },
} as const;

/**
 * Plans per server per day, for everyone together: protects the daily
 * Gemini quota. The free tier allows about 500 calls a day for our model,
 * and a plan uses 6–8, so 60 plans leaves room for chat and facts.
 */
export const DAILY_PLAN_CAP = 60;
