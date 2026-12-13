/**
 * Distance and travel time between two cities. Server-only.
 * - By car: a real road route from OSRM, falling back to our reference data.
 * - By train or flight: our reference data only (data/india-travel-times.json).
 * Never guesses: if neither has an answer, it says so.
 */
import { z } from "zod";
import rawTravelTimes from "@/data/india-travel-times.json";
import { TIMEOUT_MS, geocodeCity } from "@/lib/geocode";
import { suggestedModes } from "@/lib/itinerary";

export const TravelMode = z.enum(["car", "train", "flight"]);
export type TravelMode = z.infer<typeof TravelMode>;

const TravelTimes = z.object({
  aliases: z.record(z.string(), z.string()),
  routes: z.array(
    z.object({
      from: z.string(),
      to: z.string(),
      roadKm: z.number().positive(),
      hours: z.object({
        car: z.number().positive().nullable(),
        train: z.number().positive().nullable(),
        flight: z.number().positive().nullable(),
      }),
      note: z.string().optional(),
    }),
  ),
});
// Checked once when the server loads it: a typo in the file fails loudly.
const travelTimes = TravelTimes.parse(rawTravelTimes);

export type TravelTimeResult =
  | {
      status: "ok";
      from: string;
      to: string;
      mode: TravelMode;
      distanceKm: number;
      hours: number;
      source: "osrm" | "reference";
      suggested: string[];
      note?: string;
    }
  | { status: "notFound"; city: string }
  | { status: "unknown"; from: string; to: string; mode: TravelMode };

/** "Bangalore", " bengaluru " and "Bengaluru, Karnataka" all become "bengaluru". */
function canonical(city: string) {
  const key = city.split(",")[0].trim().toLowerCase();
  return (travelTimes.aliases[key] ?? key).toLowerCase();
}

/** The reference entry for a pair of cities, in either direction. */
function findRoute(from: string, to: string) {
  const a = canonical(from);
  const b = canonical(to);
  return travelTimes.routes.find((r) => {
    const x = r.from.toLowerCase();
    const y = r.to.toLowerCase();
    return (x === a && y === b) || (x === b && y === a);
  });
}

const OsrmReply = z.object({
  code: z.string(),
  routes: z.array(z.object({ distance: z.number(), duration: z.number() })).optional(),
});

type RoadRoute = { distanceKm: number; hours: number } | "notFound" | null;

/** Driving route via OSRM; null if the service fails, "notFound" if a city doesn't exist. */
async function roadRoute(from: string, to: string): Promise<{ route: RoadRoute; missing?: string }> {
  try {
    const [a, b] = await Promise.all([geocodeCity(from), geocodeCity(to)]);
    if (!a) return { route: "notFound", missing: from };
    if (!b) return { route: "notFound", missing: to };
    // OSRM wants longitude first, then latitude.
    const coords = `${a.longitude},${a.latitude};${b.longitude},${b.latitude}`;
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=false`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return { route: null };
    const reply = OsrmReply.parse(await res.json());
    const best = reply.routes?.[0];
    if (reply.code !== "Ok" || !best) return { route: null };
    return {
      route: {
        distanceKm: Math.round(best.distance / 1000),
        hours: Math.round((best.duration / 3600) * 10) / 10,
      },
    };
  } catch {
    // Timeout, network error or an unexpected reply: fall back to reference data.
    return { route: null };
  }
}

export async function getTravelTime(from: string, to: string, mode: TravelMode): Promise<TravelTimeResult> {
  const reference = findRoute(from, to);

  if (mode === "car") {
    const { route, missing } = await roadRoute(from, to);
    if (route && route !== "notFound") {
      return {
        status: "ok",
        from,
        to,
        mode,
        ...route,
        source: "osrm",
        suggested: suggestedModes(route.distanceKm).modes,
      };
    }
    // A city that doesn't exist anywhere: say so, unless our data knows it.
    if (route === "notFound" && !reference) return { status: "notFound", city: missing ?? from };
  }

  const hours = reference?.hours[mode];
  if (!reference || hours == null) return { status: "unknown", from, to, mode };
  return {
    status: "ok",
    from,
    to,
    mode,
    distanceKm: reference.roadKm,
    hours,
    source: "reference",
    suggested: suggestedModes(reference.roadKm).modes,
    note: reference.note,
  };
}
