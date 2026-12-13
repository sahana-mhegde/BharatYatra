# Spec: Trip budget from hotels and travel fares

**Milestone:** M3 · **Status:** Approved

## 1. Why
As a traveller, I want one estimated total for the whole trip (hotels, getting there and back by flight, train or car, and daily spending), with a per-person figure and in my chosen currency, so that I know what the trip will roughly cost and whether it fits my budget before I book anything.

## 2. Done when
<!-- Each line is something you can try in the browser. -->
- [ ] Every itinerary ends with a **Trip budget** card that adds up:
  - hotels: price range × rooms × nights, per city
  - journeys: getting there, between cities, and getting home, by the suggested mode (flight or train above 400 km, car or taxi up to 400 km)
  - daily spending: food, entry fees, local transport

  It gives a total range, a per-person range, and a list of the assumptions (rooms, nights, fare class).
- [ ] Each journey shows its mode and estimated fare, e.g. "Bengaluru → Varanasi · Flight · ₹6,000–11,000 per person × 2". For long journeys, both train and flight are shown, so I can compare.
- [ ] When I gave a budget in the Travel form, the card says whether the estimate is within it, close to it, or over it (and by roughly how much).
- [ ] When I've picked a currency in the chat (see `m3-currency-tool.md`), the card also shows the totals in that currency, with the rate's date.
- [ ] When I ask the chat "What will this trip cost?" or "How much if we take the train instead?", it answers from the same numbers, and can recompute with a different mode.
- [ ] Every amount says "estimate"; fares come from our reference data, which is clearly marked as typical, not live prices.
- [ ] When the chat changes the itinerary (new hotel or city), the Trip budget card updates.

## 3. Not now
- Live flight, train or hotel prices, or booking links
- Splitting costs between travellers
- Saving several budget versions to compare
- Taxes, tips and insurance as separate lines

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **The sum is done in code, not by the model.** The model only supplies the hotel and daily-cost ranges as numbers; the fares come from reference data; code multiplies and adds. This means no extra model call, and the total is always consistent.
- **Files:**
  - `data/india-fares.json` (new, see the decision below)
  - `lib/fares.ts` (new): reads and checks the fares file with Zod; `fareFor(mode, distanceKm)`
  - `lib/trip-budget.ts` (new): `tripBudget(trip, itinerary)`, which returns `{ hotels[], journeys[], daily, total, perPerson, vsBudget, assumptions[] }`
  - `lib/itinerary.ts`:
    - hotel gains `perNightMinINR`/`perNightMaxINR`, and each day gains `costMinINR`/`costMaxINR`, as numbers beside the existing text
    - the day cost is defined as "food, entry fees and local transport, not the hotel or journeys between cities", so nothing is counted twice
    - `countTravelers` also counts adults
  - `lib/prompts.ts`: planner, composer and chat prompts get the cost definition; the chat gets one rule for cost questions
  - `app/api/itinerary/route.ts` and `app/api/chat/route.ts`: add `budget` to the response, and to the result of updateItinerary
  - `app/api/chat/route.ts`: new read-only tool `estimateTripCost({ mode? })` that recomputes with another mode (e.g. train instead of flight)
  - `components/itinerary-view.tsx` and `components/trip-budget-card.tsx`: the Trip budget card after Getting home
  - `app/api/rate/route.ts` (added while building): today's rupee rate, so the card can show totals in the chat's currency; the currency picker moved up to the Travel form so the chat and the card share it
  - Docs: changelog, README, `data/README.md`
- **Assumptions (in code, and listed on the card):**
  - **Rooms:** one room per 2 adults or seniors, rounded up; kids share.
  - **Nights:** days − 1 (the last day is the journey home), counted per city.
  - **Fares:** train is 3AC, flight is economy, and car/taxi is per vehicle (one vehicle for up to 4 people, otherwise two). Flight and train fares are per person; infants are ignored.
- **Mode for each journey:** our 400 km rule, as today. The chat's `estimateTripCost` can swap the mode for every long journey.

## Decision needed: where fares come from
The project rules say travel data comes from `data/*.json`, not the model's memory. There is no fare data yet. **Tick one:**
- [x] **A.** (Recommended) I draft `data/india-fares.json` with simple, typical rates, marked "draft – please verify":
  - car or taxi: ₹ per km per vehicle, plus a driver allowance per day
  - train 3AC: ₹ per km per person
  - flight economy: a per-person range by distance band (under 800 km, 800–1,500 km, over 1,500 km)

  This is one small table you can check.
- [ ] **B.** I add a fare range for each of the 41 routes in `india-travel-times.json`. This is more precise for those routes, but it's 41 rows to verify, and any route not in the file gets no fare.
- [ ] **C.** The model estimates fares, labelled "estimate". This is quickest, but it bends the project rule, and fares could be inconsistent between plans.

## Decision needed: where the budget appears
- [x] **A.** (Recommended) A Trip budget card at the end of every itinerary, and the chat can explain or recompute it.
- [ ] **B.** Only in the chat, when asked.

## 5. Tasks
- [x] 1. Fare data (per the decision) and `lib/fares.ts` → build
- [x] 2. Number fields on hotel and day cost; adults in `countTravelers`; prompt definitions → build
- [x] 3. `lib/trip-budget.ts`: rooms, nights, journeys, total, per person, vs budget → build
- [x] 4. `budget` in the itinerary and chat responses, and the Trip budget card → build
- [x] 5. Chat: `estimateTripCost` tool and the cost rule; currency from the picker → build
- [x] 6. Test:
  - Bengaluru → Hampi (car), Bengaluru → Varanasi (flight vs train)
  - a family of 4 with ₹15,000 (over budget), and a two-city trip
  - chat: "how much by train?"; a hotel change updates the card; USD picked in the chat

  Then lint, and build with no key.

  Done so far: the sums on four sample trips (Hampi car, Varanasi train vs flight, two cities, an older trip with no prices), the card in a browser (including USD and over budget), and the chat's cost card with a scripted reply. **Then tested on the live site** (13 Dec), once deployed: Gemini filled every number field, and the chat used the cost and currency tools on its own, including an unsupported currency.
- [x] 7. Changelog and README

## 6. Check
- [ ] Every line in "Done when" is true
- [ ] `docs/critic-checklist.md` passes
- [ ] `npm run lint` and `npm run build` pass
