/**
 * City → coordinates, using Open-Meteo's free geocoding (no key needed).
 * Server-only: import from app/api/** (or lib modules they use) only.
 * Only the city name is sent; nothing about the traveller.
 */
import { z } from "zod";

export const TIMEOUT_MS = 8000;

export type Place = { name: string; state: string | null; latitude: number; longitude: number };

const GeocodeReply = z.object({
  results: z
    .array(
      z.object({
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        admin1: z.string().optional(),
      }),
    )
    .optional(),
});

/**
 * The best match in India for `city`, or null if there's none.
 * Throws if the service can't be reached, so callers can tell
 * "not found" apart from "unavailable".
 */
export async function geocodeCity(city: string): Promise<Place | null> {
  // "Hampi, Karnataka" → "Hampi": the service matches place names only.
  const name = city.split(",")[0].trim();
  if (!name) return null;
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.search = new URLSearchParams({ name, count: "1", countryCode: "IN", language: "en" }).toString();
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`Geocoding failed (HTTP ${res.status})`);
  const reply = GeocodeReply.parse(await res.json());
  const top = reply.results?.[0];
  return top ? { name: top.name, state: top.admin1 ?? null, latitude: top.latitude, longitude: top.longitude } : null;
}
