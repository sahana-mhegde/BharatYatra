"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { TripForm } from "@/components/trip-form";

/**
 * The Travel form, started fresh on every visit.
 *
 * Next.js keeps pages you leave alive in the background, so without this the
 * form would come back with whatever it showed last time. A new `key` makes
 * React throw the old form away and build a new one:
 * - the address changes (another homepage photo) → new key;
 * - you leave the page → the count goes up, so the next visit is blank
 *   (or filled from the photo you clicked).
 */
export function PlanForm() {
  const params = useSearchParams().toString();
  const [visit, setVisit] = useState(0);
  // The clean-up runs when you leave the page.
  useEffect(() => () => setVisit((v) => v + 1), []);
  return <TripForm key={`${visit}?${params}`} />;
}
