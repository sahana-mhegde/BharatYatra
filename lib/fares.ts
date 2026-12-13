/**
 * Typical fares from data/india-fares.json (a draft to verify). Plain code,
 * no model: the same journey always gets the same estimate.
 */
import { z } from "zod";
import rawFares from "@/data/india-fares.json";

const Range = z.object({ min: z.number().nonnegative(), max: z.number().nonnegative() });
export type Range = z.infer<typeof Range>;

const Fares = z.object({
  car: z.object({
    perKmINR: Range,
    driverAllowancePerJourneyINR: Range,
    seatsPerVehicle: z.number().int().positive(),
  }),
  train: z.object({ perKmINR: Range, minimumINR: z.number().nonnegative() }),
  flight: z.object({
    bands: z.array(z.object({ upToKm: z.number().positive().nullable(), fareINR: Range })).min(1),
  }),
});
// Checked once when the server loads it: a typo in the file fails loudly.
const fares = Fares.parse(rawFares);

export type FareMode = "car" | "train" | "flight";

export type Fare = {
  mode: FareMode;
  /** What one unit costs: per vehicle for car, per person for train and flight. */
  unitINR: Range;
  units: number;
  unit: "vehicle" | "person";
  totalINR: Range;
};

const round100 = (n: number) => Math.round(n / 100) * 100;
const times = (r: Range, n: number): Range => ({ min: round100(r.min * n), max: round100(r.max * n) });

/**
 * The estimated fare for `people` travelling `distanceKm` by `mode`.
 * Kids pay too here: it's an estimate, and erring high is safer.
 */
export function fareFor(mode: FareMode, distanceKm: number, people: number): Fare {
  const km = Math.max(0, distanceKm);
  if (mode === "car") {
    const vehicles = Math.max(1, Math.ceil(people / fares.car.seatsPerVehicle));
    const unit = {
      min: round100(km * fares.car.perKmINR.min + fares.car.driverAllowancePerJourneyINR.min),
      max: round100(km * fares.car.perKmINR.max + fares.car.driverAllowancePerJourneyINR.max),
    };
    return { mode, unitINR: unit, units: vehicles, unit: "vehicle", totalINR: times(unit, vehicles) };
  }
  if (mode === "train") {
    const unit = {
      min: round100(Math.max(fares.train.minimumINR, km * fares.train.perKmINR.min)),
      max: round100(Math.max(fares.train.minimumINR, km * fares.train.perKmINR.max)),
    };
    return { mode, unitINR: unit, units: people, unit: "person", totalINR: times(unit, people) };
  }
  const band = fares.flight.bands.find((b) => b.upToKm === null || km <= b.upToKm) ?? fares.flight.bands.at(-1)!;
  return { mode, unitINR: band.fareINR, units: people, unit: "person", totalINR: times(band.fareINR, people) };
}
