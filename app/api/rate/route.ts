import { connection } from "next/server";
import { CurrencyCode, inrRate } from "@/lib/currency";

/**
 * GET /api/rate?to=USD
 *
 * How many units of a currency one rupee buys, for the Trip budget card:
 * { rate, rateDate }, or { rate: null } if the code is invalid or the rate
 * service is down. Daily European Central Bank rates: always an estimate.
 */
export async function GET(request: Request) {
  await connection();
  const to = CurrencyCode.safeParse(new URL(request.url).searchParams.get("to") ?? "");
  if (!to.success || to.data === "INR") return Response.json({ rate: null });
  return Response.json((await inrRate(to.data)) ?? { rate: null });
}
