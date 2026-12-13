/**
 * The Trip budget: hotels + journeys + daily spending, added up in code.
 * The model only supplies the hotel and daily ranges as numbers; fares come
 * from data/india-fares.json; distances from our route look-ups. Same input,
 * same answer, and no extra model call. Server-only.
 */
import { type FareMode, type Fare, fareFor } from "@/lib/fares";
import {
  type Itinerary,
  LONG_TRIP_KM,
  type ShownItinerary,
  type TripBudget,
  type TripRequest,
  countTravelers,
} from "@/lib/itinerary";
import { getTravelTime } from "@/lib/travel-times";

type Range = { min: number; max: number };
const ZERO: Range = { min: 0, max: 0 };
const add = (a: Range, b: Range): Range => ({ min: a.min + b.min, max: a.max + b.max });
const round100 = (r: Range): Range => ({ min: Math.round(r.min / 100) * 100, max: Math.round(r.max / 100) * 100 });
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

const asFareLine = (f: Fare) => ({ mode: f.mode, unit: f.unit, units: f.units, perUnit: f.unitINR, total: f.totalINR });

/** How many people, and how many hotel rooms: the card lists these assumptions. */
function party(trip: TripRequest) {
  const { adults, seniors, kids } = countTravelers(trip.travelers);
  const assumptions: string[] = [];
  let grownUps = adults + seniors;
  if (grownUps === 0) {
    grownUps = kids > 0 ? 1 : 2;
    assumptions.push(`Couldn't tell how many adults are travelling, so assumed ${grownUps}.`);
  }
  const people = grownUps + kids;
  const rooms = Math.max(1, Math.ceil(grownUps / 2));
  assumptions.push(
    `${people} traveller${people === 1 ? "" : "s"}; ${rooms} room${rooms === 1 ? "" : "s"} (one per 2 adults or seniors; kids share).`,
  );
  return { people, rooms, assumptions };
}

/**
 * The estimated cost of the whole trip. `longMode` picks the fare for
 * journeys over 400 km (train by default); the other one is shown to compare.
 */
export async function tripBudget(
  trip: TripRequest,
  itinerary: Itinerary | ShownItinerary,
  longMode: "train" | "flight" = "train",
): Promise<TripBudget> {
  const { people, rooms, assumptions } = party(trip);
  const otherLong: FareMode = longMode === "train" ? "flight" : "train";

  // Hotels: the last day is the journey home, so nights = days − 1, grouped by hotel.
  const nights = itinerary.days.slice(0, -1);
  const hotels: TripBudget["hotels"] = [];
  for (const day of nights) {
    const last = hotels.at(-1);
    if (last && same(last.name, day.hotel.name)) {
      last.nights += 1;
      continue;
    }
    const { perNightMinINR: min, perNightMaxINR: max } = day.hotel;
    const perNight = min != null && max != null && max >= min ? { min, max } : null;
    hotels.push({ city: day.city, name: day.hotel.name, nights: 1, perNight, total: null });
  }
  let hotelTotal = ZERO;
  for (const h of hotels) {
    if (!h.perNight) {
      assumptions.push(`No price was given for ${h.name}, so it isn't in the total.`);
      continue;
    }
    h.total = round100({ min: h.perNight.min * rooms * h.nights, max: h.perNight.max * rooms * h.nights });
    hotelTotal = add(hotelTotal, h.total);
  }
  if (nights.length > 0) {
    assumptions.push(`${nights.length} night${nights.length === 1 ? "" : "s"} in hotels: the last day is the journey home.`);
  }

  // Daily spending: food, entry fees and local transport for the group.
  let daily = ZERO;
  const unpriced = itinerary.days.filter((d) => d.costMinINR == null || d.costMaxINR == null);
  for (const d of itinerary.days) {
    if (d.costMinINR != null && d.costMaxINR != null) daily = add(daily, { min: d.costMinINR, max: d.costMaxINR });
  }
  if (unpriced.length > 0) {
    assumptions.push(`No daily spending was given for day ${unpriced.map((d) => d.day).join(", ")}, so it isn't in the total.`);
  }

  // Journeys: there, between cities (from the day cards), and home.
  const trips: { label: string; from: string; to: string; distanceKm: number | null }[] = [];
  const there = itinerary.gettingThere;
  const home = itinerary.gettingHome;
  if (!same(there.from, there.to)) trips.push({ label: "Getting there", from: there.from, to: there.to, distanceKm: there.distanceKm });
  const isEnd = (from: string, to: string) =>
    (same(from, there.from) && same(to, there.to)) || (!!home && same(from, home.from) && same(to, home.to));
  for (const d of itinerary.days) {
    const t = d.travel;
    if (!t || same(t.from, t.to) || isEnd(t.from, t.to)) continue;
    const route = await getTravelTime(t.from, t.to, "car");
    trips.push({ label: `Day ${d.day}`, from: t.from, to: t.to, distanceKm: route.status === "ok" ? route.distanceKm : null });
  }
  if (home && !same(home.from, home.to)) trips.push({ label: "Getting home", from: home.from, to: home.to, distanceKm: home.distanceKm });

  let journeyTotal = ZERO;
  let otherJourneyTotal = ZERO;
  let anyLong = false;
  const journeys: TripBudget["journeys"] = trips.map((j) => {
    if (j.distanceKm == null) {
      assumptions.push(`No distance found for ${j.from} → ${j.to}, so its fare isn't in the total.`);
      return { ...j, chosen: null, other: null };
    }
    const long = j.distanceKm > LONG_TRIP_KM;
    anyLong ||= long;
    const chosen = fareFor(long ? longMode : "car", j.distanceKm, people);
    const other = long ? fareFor(otherLong, j.distanceKm, people) : null;
    journeyTotal = add(journeyTotal, chosen.totalINR);
    otherJourneyTotal = add(otherJourneyTotal, (other ?? chosen).totalINR);
    return { ...j, chosen: asFareLine(chosen), other: other && asFareLine(other) };
  });
  assumptions.push(
    `Fares are typical, not live: car or taxi up to ${LONG_TRIP_KM} km (per vehicle), ${longMode === "train" ? "train (3AC)" : "flight (economy)"} beyond (per person).`,
  );

  const base = add(hotelTotal, daily);
  const total = round100(add(base, journeyTotal));
  const otherTotal = anyLong ? round100(add(base, otherJourneyTotal)) : null;
  const perPerson = round100({ min: total.min / people, max: total.max / people });

  let vsBudget: TripBudget["vsBudget"] = null;
  if (trip.budgetINR) {
    const budget = trip.budgetINR;
    const verdict = total.max <= budget ? "within" : total.min > budget ? "over" : "close";
    vsBudget = { budget, verdict };
    if (verdict === "over") assumptions.push(`Over your ${inr(budget)} budget by about ${inr(total.min - budget)}–${inr(total.max - budget)}.`);
  }

  const complete =
    hotels.every((h) => h.perNight) && unpriced.length === 0 && journeys.every((j) => j.chosen);
  return { travellers: people, rooms, hotels, journeys, daily: round100(daily), total, perPerson, longMode, otherTotal, vsBudget, assumptions, complete };
}
