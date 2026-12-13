# Spec: Itinerary Form

**Milestone:** M1 · **Status:** Approved

## 1. Why
As a traveller planning a trip in India, I want to enter where, when and how I'm travelling and get a short day-by-day plan shown as cards, so that I can see a realistic trip at a glance.

## 2. Done when
<!-- Each line is something you can try in the browser. -->
- [ ] When I open any page, I see a collapsed menu on the left (☰ opens it) with Home, Login, Create account, Travel form and Contact us (behind a ☰ button on phones).
- [ ] When I click Login or Create account, I see a friendly "coming soon" message; when I click Contact us, I see "KSS AI workshop".
- [ ] When I search with the bar at the top of the page, I see my last planned trip (saved in this browser) if it matches, or a friendly "No itinerary yet" message with my last trip below it.
- [ ] When I fill in the Travel form (region or cities, from date, to date for a 1–7 day trip, travelers, budget in INR, interests; all empty with examples as placeholders) and submit, I see the trip title, summary, one card per day and a list of tips.
- [x] When I open the Travel form on a laptop (about 900 px tall) and plan a trip, the itinerary title and the top of the plan show without scrolling; on a phone, the page scrolls to the itinerary when it's ready.
- [ ] When a field is missing, or days is outside 1–7, I see which field needs fixing; when Gemini fails, I see a friendly message, not a crash.

## 3. Not now
- Real login or accounts (no auth, no database)
- Saving itineraries on a server (only the last trip is kept, in the browser's localStorage)
- Travel times and seasons from `data/*.json` (the files don't exist yet); until then the model's travel times and costs are shown as estimates

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **Files:**
  - Menu and search: `components/side-menu.tsx`, `components/search-bar.tsx`, both added to `app/layout.tsx`
  - Pages: `app/login/page.tsx`, `app/signup/page.tsx`, `app/contact/page.tsx`, `app/search/page.tsx`, `app/plan/page.tsx`
  - AI: `lib/prompts.ts` (system prompt), `lib/itinerary.ts` (Zod schemas), `app/api/itinerary/route.ts`
  - Form and results: `components/trip-form.tsx`, `components/itinerary-view.tsx`
- **Data shapes:**
  - `TripRequest` = { fromCity (optional), region, fromDate, toDate (YYYY-MM-DD; trip of 1–7 days, start not in the past), travelers, seniorAges[] (each above 65, one per senior mentioned in travelers) and kidAges[] (each 0–16, optional, at most one per kid), budgetINR (optional, > 0), interests, comments (optional, up to 500 characters) }; all but comments required
  - `Itinerary` = { tripTitle, gettingThere: { from, to, distanceKm, note }, summary, days[]: { day, city, theme, landmark, morning, afternoon, evening, hotel: { name, stars (3–5), nearTo, estPerNightINR }, travel: { mode, from, to, hours } or null on days without travel, estCostINR }, tips[] }
- **Model call:** `POST /api/itinerary` checks the body with `TripRequest` (bad input → 400 with a friendly message), checks the key, then calls `generateText` with `Output.object({ schema: Itinerary })`, the system prompt from `lib/prompts.ts`, and the trip details. Model: `GEMINI_MODEL` from `lib/model.ts` (`gemini-3.5-flash-lite`). The prompt is the user's text plus one line: if something is still missing, make a sensible assumption and state it in tips. Errors go through `describeGeminiError`.

## 5. Tasks
- [x] 1. Side menu (Home, Login, Create account, Travel form, Contact us) in the layout, with a ☰ toggle on phones; "coming soon" Login and Create account pages; Contact us page showing "KSS AI workshop"
- [x] 2. Search bar at the top of every page; `/search` page with the "No itinerary yet" message and a link to the Travel form
- [x] 3. System prompt in `lib/prompts.ts`
- [x] 4. `TripRequest` and `Itinerary` Zod schemas in `lib/itinerary.ts`
- [x] 5. Travel form page at `/plan`, pre-filled with the Rajasthan example, with an error under each invalid field
- [x] 6. `POST /api/itinerary` route with structured output
- [x] 7. Day cards and tips; "Planning your trip…" loading state and friendly error; M1 changelog entry and README folder tour

- [x] 15. Compact Travel form: four columns on wide screens, smaller labels and boxes, one-line Comments with the Plan button beside it, smaller page heading, so the itinerary shows without scrolling on a laptop; on phones, scroll to the itinerary when it's ready
- [x] 14. "Travelling from" city (optional) and "Travelling to"; a "Getting there" card first in the itinerary: train or flight above 400 km, car or taxi up to 400 km (rule applied in code; distance is the model's estimate)
- [x] 13. Home page: no "AI Developers Workshop", new tagline; empty search shows a Travel form link; an age box per senior (above 65) and kid (0–16) mentioned in Travelers; budget optional; a 3-star-plus hotel near the airport, railway station or bus stand for each day, with an estimated room rate per night
- [x] 12. No default values (examples as placeholders); From date and To date calendars replace Month and Days; the last trip is saved in the browser and shown on the search page
- [x] 11. Each day names its main landmark; the photo shows that landmark (rated, clean photos only; no garbage, slums, accidents and similar)
- [x] 10. A different photo of the city on each day card: landmarks (temples, museums, forts, palaces, monuments) alternating with beaches, parks and lakes
- [x] 9. Optional Comments field (e.g. "senior needs wheelchair access"), passed to the model
- [x] 8. Menu on the left, collapsed by default; free beach, park, garden or lake photo from Wikimedia Commons on each day card, with its credit (no photo if none is found)

Run `npm run build` after each task.

## 6. Check
- [ ] Every line in "Done when" is true
- [ ] `docs/critic-checklist.md` passes
- [ ] `npm run lint` and `npm run build` pass
