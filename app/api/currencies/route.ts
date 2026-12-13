import { connection } from "next/server";
import { supportedCurrencies } from "@/lib/currency";

/**
 * GET /api/currencies
 *
 * The currencies the exchange-rate service supports, for the chat's
 * "Show costs in" picker: { currencies: { USD: "United States Dollar", ... } }.
 * The list is cached for a day (lib/currency.ts). If the service is down,
 * { currencies: null }: the picker then offers only ₹ INR.
 */
export async function GET() {
  // At request time, not build time: the build makes no outside calls.
  await connection();
  return Response.json({ currencies: await supportedCurrencies() });
}
