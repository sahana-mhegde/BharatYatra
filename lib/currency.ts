/**
 * Currency conversion with the Frankfurter API (free, no key needed).
 * Server-only. Rates are European Central Bank reference rates, published
 * once per working day: we always show them as estimates, with their date.
 * Only the amount and the two currency codes are sent.
 */
import { z } from "zod";
import { TIMEOUT_MS } from "@/lib/geocode";

const API = "https://api.frankfurter.dev/v1";
/** The supported-currency list barely changes: fetch it at most once a day. */
const LIST_CACHE_SECONDS = 24 * 60 * 60;

export const CurrencyCode = z
  .string()
  .trim()
  .regex(/^[A-Za-z]{3}$/, "Use a 3-letter currency code, e.g. USD.")
  .transform((code) => code.toUpperCase());

const RatesReply = z.object({
  amount: z.number(),
  base: z.string(),
  date: z.string(),
  rates: z.record(z.string(), z.number()),
});

export type Conversion =
  | { status: "ok"; amount: number; from: string; to: string; converted: number; rateDate: string; estimate: true }
  | { status: "unsupported"; currency: string }
  | { status: "unavailable" };

/** Whole units, or 2 decimals for small amounts (e.g. $0.85). */
export function roundMoney(value: number) {
  return value < 10 ? Math.round(value * 100) / 100 : Math.round(value);
}

/** Supported codes and names, e.g. { USD: "United States Dollar", ... }; null if the service fails. */
export async function supportedCurrencies(): Promise<Record<string, string> | null> {
  try {
    const res = await fetch(`${API}/currencies`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: LIST_CACHE_SECONDS },
    });
    if (!res.ok) return null;
    const list = z.record(z.string(), z.string()).safeParse(await res.json());
    return list.success ? list.data : null;
  } catch {
    return null;
  }
}

/** `amount` in `from`, converted to `to`. Never throws. */
export async function convertCurrency(amount: number, from: string, to: string): Promise<Conversion> {
  const base = from.toUpperCase();
  const target = to.toUpperCase();
  if (base === target) {
    // Nothing to look up; today's date stands in for the rate date.
    return { status: "ok", amount, from: base, to: target, converted: roundMoney(amount), rateDate: new Date().toISOString().slice(0, 10), estimate: true };
  }
  try {
    const url = new URL(`${API}/latest`);
    url.search = new URLSearchParams({ amount: String(amount), base, symbols: target }).toString();
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status === 404) {
      // The service says "not found" for any code it doesn't support; work out which.
      const list = await supportedCurrencies();
      return { status: "unsupported", currency: list && base in list ? target : base };
    }
    if (!res.ok) return { status: "unavailable" };
    const reply = RatesReply.safeParse(await res.json());
    const value = reply.success ? reply.data.rates[target] : undefined;
    if (!reply.success || value === undefined) return { status: "unavailable" };
    return {
      status: "ok",
      amount,
      from: base,
      to: target,
      converted: roundMoney(value),
      rateDate: reply.data.date,
      estimate: true,
    };
  } catch {
    return { status: "unavailable" };
  }
}

/**
 * How many units of `to` one rupee buys, unrounded (for the Trip budget
 * card), and the rate's date. Cached for an hour. Null if unavailable.
 */
export async function inrRate(to: string): Promise<{ rate: number; rateDate: string } | null> {
  try {
    const url = new URL(`${API}/latest`);
    url.search = new URLSearchParams({ base: "INR", symbols: to.toUpperCase() }).toString();
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), next: { revalidate: 60 * 60 } });
    if (!res.ok) return null;
    const reply = RatesReply.safeParse(await res.json());
    const rate = reply.success ? reply.data.rates[to.toUpperCase()] : undefined;
    return reply.success && rate !== undefined ? { rate, rateDate: reply.data.date } : null;
  } catch {
    return null;
  }
}
