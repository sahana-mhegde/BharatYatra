/**
 * A simple in-memory rate limiter for the AI routes. Server-only.
 *
 * Counts requests per visitor (IP address) in a sliding window. Honest
 * limitation: Vercel can run several copies of the server, each with its
 * own counts, and counts reset when a copy restarts. So limits are
 * approximate: enough to stop one heavy user or a simple bot from using up
 * the Gemini quota, not a determined attacker.
 */
import { DAILY_PLAN_CAP, RATE_LIMITS } from "@/lib/limits";

type Route = keyof typeof RATE_LIMITS;

/** Request times per "route:ip", newest last. */
const hits = new Map<string, number[]>();
/** Plans started today on this server, for the daily cap. */
const today = { date: "", plans: 0 };

const MESSAGES: Record<Route, string> = {
  itinerary: "You've planned a lot of trips in a short time.",
  chat: "You've sent a lot of chat messages in a short time.",
  fact: "That's a lot of facts in a short time.",
  health: "The health check was run a lot in a short time.",
};

/** The visitor's IP address, as Vercel reports it; "local" when there's none. */
export function visitorId(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

function tooMany(message: string, retryAfterSeconds: number) {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  return Response.json(
    { error: `${message} Please try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.` },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
  );
}

/**
 * Counts this request. Returns a 429 response to send back if the visitor
 * is over the limit, or null if the request may go ahead.
 */
export function rateLimit(route: Route, request: Request, now = Date.now()): Response | null {
  const { max, windowMs } = RATE_LIMITS[route];
  const key = `${route}:${visitorId(request)}`;
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);

  if (recent.length >= max) {
    hits.set(key, recent);
    return tooMany(MESSAGES[route], Math.ceil((recent[0] + windowMs - now) / 1000));
  }

  if (route === "itinerary") {
    const date = new Date(now).toISOString().slice(0, 10);
    if (today.date !== date) Object.assign(today, { date, plans: 0 });
    if (today.plans >= DAILY_PLAN_CAP) {
      const midnight = Date.parse(`${date}T00:00:00Z`) + 24 * 60 * 60_000;
      return tooMany("The trip planner has reached its limit for today.", Math.ceil((midnight - now) / 1000));
    }
    today.plans += 1;
  }

  recent.push(now);
  hits.set(key, recent);
  // Keep memory small: forget visitors with no recent requests now and then.
  if (hits.size > 5000) {
    for (const [k, times] of hits) if (times.every((t) => now - t >= windowMs)) hits.delete(k);
  }
  return null;
}
