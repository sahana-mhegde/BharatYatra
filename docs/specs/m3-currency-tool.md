# Spec: convertCurrency tool and currency picker for the trip chat

**Milestone:** M3 · **Status:** Approved

## 1. Why
As an international traveller (or someone helping one), I want to ask the chat "How much is ₹25,000 in US dollars?" and get a conversion from published exchange rates, so that I can understand the trip's costs in my own currency without leaving the page.

## 2. Done when
<!-- Each line is something you can try in the browser. -->
- [ ] Above the chat box I see "Show costs in: ₹ INR ▾". I can pick any supported currency (USD, EUR, GBP, JPY, SGD, AUD, CAD and others); the list comes from the rate service, so it only offers currencies that work.
- [ ] When I've picked a currency (e.g. USD) and ask "How much is the hotel?", the answer gives the ₹ amount and its USD estimate, without my naming the currency. Naming a currency in the question ("…in euros?") overrides the picker for that answer.
- [ ] When I ask the chat "What is ₹25,000 in dollars?" or "How much is the hotel in euros?", I get an answer like "about $290", plus a small card: "₹25,000 ≈ $290 · rate of 11 Dec 2026 · estimate".
- [ ] Every converted amount is labelled an estimate and shows the date of the rate, because these are daily European Central Bank reference rates, not live prices.
- [ ] When I ask about a cost in the itinerary (e.g. "the hotel on day 2"), the chat converts the top of the range it shows (e.g. ₹6,000–10,000), or both ends of the range.
- [ ] When I ask for a currency the service doesn't support, the chat says so and lists a few it does support (USD, EUR, GBP, SGD, AUD, JPY).
- [ ] When the rate service doesn't answer, the chat says it couldn't get the rate, and the rest of the chat keeps working.
- [ ] While the rate is being fetched, the chat shows "💱 Checking the exchange rate…".

## 3. Not now
- Converting the whole itinerary, or showing prices in another currency on the day cards
- Live or bank or card rates, fees or commissions
- Remembering the chosen currency between visits, or a currency field in the Travel form
- Caching rates

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **Files:**
  - `lib/currency.ts` (new, server only): `convertCurrency(amount, from, to)` calls the Frankfurter API and checks the reply with Zod
  - `app/api/chat/route.ts`: add the `convertCurrency` tool next to `getWeather` and `getTravelTime` (no approval needed: it only reads)
  - `lib/prompts.ts`: one rule in the chat prompt
  - `components/trip-chat.tsx`: the currency picker, the "Checking…" note and the small result card
  - `app/api/currencies/route.ts` (new): `GET` returns the supported currency list, fetched once from `https://api.frankfurter.dev/v1/currencies` and kept for a day (Next.js fetch cache), so the picker never offers a currency that fails
  - Docs: changelog line, README folder tour, the new command in CLAUDE.md, AGENTS.md and GEMINI.md (all three together)
- **External service (free, no API key, server only):**
  - `GET https://api.frankfurter.dev/v1/latest?amount=25000&base=INR&symbols=USD`
  - It supports about 30 currencies (USD, EUR, GBP, JPY, SGD, AUD, CAD and others). Not AED or other Gulf currencies; an unknown code returns 404 `{ "message": "not found" }`.
  - Reply: `{ amount, base, date, rates: { USD: 290.6 } }`
  - Only the amount and the two currency codes are sent, nothing about the traveller. The call times out after 8 seconds.
- **Data shapes (Zod):**
  - Tool input: `{ amount: number (positive), from: string, to: string }`. The currencies are 3-letter codes (e.g. INR, USD), upper-cased in code, and `from` defaults to INR.
  - Tool output, one of:
    - `{ status: "ok", amount, from, to, converted, rateDate, estimate: true }`
      - `converted` is rounded in code: whole units, or 2 decimals under 10.
    - `{ status: "unsupported", currency }`, from the service's "not found" reply
    - `{ status: "unavailable" }`, when the service fails, times out or replies with something unexpected
- **The picker:** the chosen code (default INR) is sent with each chat request (`currency` in the body, checked with Zod against the supported list). The system prompt gets one line: "The traveller wants costs shown in USD as well as ₹; convert with convertCurrency." When INR is chosen, nothing changes.
- **Prompt rule:** "For money in another currency, call convertCurrency. Use only its number, say it is an estimate, and give the rate's date. For a cost range from the itinerary, convert the ends of the range. If unsupported, say so; if unavailable, say you couldn't get the rate."
- **UI:** the card shows the result straight from the tool output (the model never retypes the number): "₹25,000 ≈ $290 · rate of 11 Dec 2026 · estimate". Symbols are shown for common currencies (₹ $ € £); other currencies show the code (e.g. "SGD 350").

## 5. Tasks
- [x] 1. `lib/currency.ts`: the call, Zod check, rounding, timeout and the three results → build
- [x] 2. `convertCurrency` tool in the chat route, plus the prompt rule → build
- [x] 3. Currency list route and picker; `currency` in the chat request → build
- [x] 4. Chat UI: "Checking…" note and result card → build
- [ ] 5. Test:
  - ₹25,000 to USD; a day's cost range to EUR; the picker set to GBP with no currency named; an unsupported currency; the service unreachable (mocked)
  - check that existing questions (weather, travel time, change requests) still behave

  Then lint, and build with no key.

  Done so far: real conversions, unsupported codes, outage and garbage replies, the currency list, the picker, the currency sent with each message, the result card (with a scripted chat reply), and a bad code rejected. **Waiting:** the chat's own answers (calling the tool, the picker as default, the unsupported message, the existing questions), because the laptop's Gemini key reached its daily free limit (500 requests).
- [x] 6. Changelog, README, and the command lists in CLAUDE.md, AGENTS.md and GEMINI.md

## 6. Check
- [ ] Every line in "Done when" is true
- [ ] `docs/critic-checklist.md` passes
- [ ] `npm run lint` and `npm run build` pass
