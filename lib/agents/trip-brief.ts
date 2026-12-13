/**
 * The Travel form request written out for the model, shared by every agent
 * and the composer so they all see the same trip. Server-only.
 */
import { type TripRequest, countTravelers, tripDays } from "@/lib/itinerary";

export function tripBrief(trip: TripRequest) {
  const days = tripDays(trip.fromDate, trip.toDate);
  return [
    "The trip:",
    trip.fromCity
      ? `- Travelling from: ${trip.fromCity}`
      : "- Travelling from: not given; assume the nearest major city and say so",
    `- Travelling to (region or cities): ${trip.region}`,
    `- Dates: ${trip.fromDate} to ${trip.toDate} (${days} day${days === 1 ? "" : "s"})`,
    `- Travelers: ${trip.travelers}`,
    trip.seniorAges.length > 0 ? `- Seniors' ages: ${trip.seniorAges.join(", ")} (a gentle pace)` : "",
    countTravelers(trip.travelers).kids > trip.kidAges.length
      ? `- Kids' ages: ${trip.kidAges.length > 0 ? `${trip.kidAges.join(", ")}; ` : ""}not given for every kid, so assume mixed ages`
      : trip.kidAges.length > 0
        ? `- Kids' ages: ${trip.kidAges.join(", ")}`
        : "",
    trip.budgetINR
      ? `- Budget: ₹${trip.budgetINR.toLocaleString("en-IN")} in total`
      : "- Budget: not given; assume a comfortable mid-range trip",
    `- Interests: ${trip.interests}`,
    trip.comments ? `- Traveller's comments (respect these, e.g. accessibility needs): ${trip.comments}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
