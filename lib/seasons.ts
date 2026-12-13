/**
 * Typical month-by-month conditions from data/india-seasons.json.
 * Server-only. These are patterns, not forecasts.
 */
import { z } from "zod";
import rawSeasons from "@/data/india-seasons.json";

export const Condition = z.enum(["hot", "pleasant", "cold", "monsoon", "mixed"]);
export type Condition = z.infer<typeof Condition>;

const Seasons = z.object({
  regions: z.array(
    z.object({
      name: z.string(),
      matches: z.array(z.string()).min(1),
      months: z.array(Condition).length(12),
      bestMonths: z.string(),
      notes: z.string(),
    }),
  ),
});
// Checked once when the server loads it: a typo in the file fails loudly.
const seasons = Seasons.parse(rawSeasons);

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** The calendar months a trip touches, e.g. 2027-01-30 → 2027-02-02 gives [0, 1]. */
export function tripMonths(fromDate: string, toDate: string) {
  const months: number[] = [];
  const d = new Date(`${fromDate.slice(0, 7)}-01T00:00:00Z`);
  const end = new Date(`${toDate.slice(0, 7)}-01T00:00:00Z`);
  while (d <= end && months.length < 12) {
    months.push(d.getUTCMonth());
    d.setUTCMonth(d.getUTCMonth() + 1);
  }
  return months;
}

/**
 * Season facts for every region the destination mentions, for the trip's
 * months. "Mysuru and Coorg" matches two regions; an unknown place, none.
 */
export function seasonFacts(destination: string, fromDate: string, toDate: string) {
  const text = destination.toLowerCase();
  const months = tripMonths(fromDate, toDate);
  return seasons.regions
    .filter((r) => r.matches.some((m) => new RegExp(`\\b${m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(text)))
    .map((r) => ({
      region: r.name,
      months: months.map((m) => ({ month: MONTHS[m], condition: r.months[m] })),
      bestMonths: r.bestMonths,
      notes: r.notes,
    }));
}
