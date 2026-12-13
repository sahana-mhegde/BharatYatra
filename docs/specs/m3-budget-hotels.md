# Spec: Hotels that fit the budget, and budget-friendly options on request

**Milestone:** M3 · **Status:** Approved

## 1. Why
As a traveller on a budget, I want the hotels in my plan to match the budget level the plan states, and to be able to ask for cheaper (2-star or budget-friendly) hotels, so that I'm not shown a ₹20,000-a-night palace when my whole day's budget is ₹9,000.

## 2. Done when
<!-- Each line is something you can try in the browser. -->
- [ ] When I plan a trip, each hotel's price per night fits inside the day's estimated cost, and its stars match the level: budget 2–3★, mid-range 3–4★, premium 4–5★.
- [ ] When I write "2 star hotels" or "budget-friendly hotels" in the Travel form's comments, the plan uses 2★ or 3★ hotels.
- [ ] When I ask the chat "suggest 2 star hotels" or "show me budget friendly hotels", it lists 2–3 cheaper options per city (name, stars, what it's near, estimated price), then offers to put them in my itinerary with Yes or No.
- [ ] When I say Yes, the day cards show the new hotels, including 2★ (★★).
- [ ] When a hotel still looks over budget, I see a tip saying so, rather than it being hidden.

## 3. Not now
- Live prices, availability or booking links
- Hostels, homestays or 1★ hotels
- Showing more than one hotel per day on the day cards (alternatives appear only in the chat)
- Checking hotel names against a real hotel database

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **Files:**
  - `lib/agents/budget.ts`: adds number fields to the schema so code can compare prices
  - `lib/agents/composer.ts`: adds the over-budget check and tip
  - `lib/prompts.ts`: updates the budget, planner, composer and chat prompts
  - `lib/itinerary.ts`: hotel `stars` description becomes 2 to 5
  - `components/itinerary-view.tsx`: shows 2 to 5 stars (today it shows at least 3)
- **Data shapes (budget agent):**
  - `perDayINR` stays as text for display, plus `perDayMaxINR: number`
  - each hotel gets `perNightMaxINR: number` beside its text range
  - Numbers come from the schema, not from reading the text with regex (project rule).
- **Stars rule, one place:** a small `STARS_FOR_LEVEL` map in code (budget 2–3, mid-range 3–4, premium 4–5). The prompt states it. 3★ stays the minimum unless the budget is "budget" or the traveller asks for cheaper hotels.
- **Consistency check, in code:** after the budget agent answers, any hotel whose `perNightMaxINR` is above `perDayMaxINR`, or whose stars are outside the level's range, is flagged, and the budget agent is asked once more with the problems listed (option B). If a hotel still doesn't fit after that, code adds a tip: "<Hotel> may be above your budget; ask the chat for budget-friendly options."
- **Chat:** the chat prompt gains a rule. When asked for cheaper or 2★ hotels, it lists 2–3 options per city as an answer, then calls `updateItinerary` with the first option, using the existing Yes/No step. Hotels at 2★ are allowed in updates only when the traveller asked.
- **Cost and speed:** the check is code; one extra budget call only when a hotel doesn't fit (about 2–4 s more on those plans).

## Decision needed: what happens to an over-budget hotel
**Tick one:**
- [ ] **A.** (Recommended) The composer is told which hotels don't fit and picks cheaper ones; if one still doesn't fit, a tip says so. No extra time.
- [x] **B.** The budget agent is asked once more with the problem explained. More reliable, but adds about 2–4 seconds to plans where it happens.

## 5. Tasks
- [x] 1. Budget agent: number fields, `STARS_FOR_LEVEL`, prompt with the stars and price rules → build
- [x] 2. Consistency check plus tip (option A or B) → build
- [x] 3. Travel form comments: planner and composer prompts honour "2 star" or "budget-friendly"; schema and day card allow 2★ → build
- [x] 4. Chat: cheaper-hotel rule in the prompt; 2★ allowed in updates when asked → build
- [x] 5. Test:
  - Hampi with no budget (mid-range), with ₹15,000 for a family of four (budget), and with "2 star hotels" in comments
  - chat: "show me budget friendly hotels", then Yes, so the cards show ★★

  Then lint, and build with no key.
- [x] 6. Changelog line

## 6. Check
- [ ] Every line in "Done when" is true
- [ ] `docs/critic-checklist.md` passes
- [ ] `npm run lint` and `npm run build` pass
