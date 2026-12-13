# Spec: Multi-agent trip planner (season, logistics, budget, culture + composer)

**Milestone:** M3 · **Status:** Approved

## 1. Why
As a traveller, I want my itinerary planned by specialists (one for the season and weather, one for getting around, one for costs and hotels, one for culture and food) whose work is then combined into one plan, so that each part of the plan gets proper attention and the result is more realistic than a single all-in-one answer.

## 2. Done when
<!-- Each line is something you can try in the browser. -->
- [ ] When I submit the Travel form, I get the same kind of itinerary as today (Getting there, day cards with landmark, hotel and cost, Getting home, tips, photos and weather), now built from four specialist agents and a composer.
- [ ] When I plan a trip, the plan reflects each specialist: season advice in the tips (heat, monsoon, fog, what to pack); realistic travel legs with Car/Taxi up to 400 km and Train/Flight above; hotels and day costs that fit my budget (or mid-range if I gave none); and landmarks, food and etiquette that match my interests.
- [ ] When one specialist fails, I still get an itinerary from the other three, with a tip saying which part couldn't be checked (e.g. "Costs couldn't be checked this time; treat them as rough").
- [ ] When the composer itself fails, or the key is missing, I see the same friendly error as today, not a crash.
- [ ] Planning takes about as long as two of today's plans at most (the specialists run at the same time).

## 3. Not now
- Showing each agent's raw output on the page, or a "how this was planned" panel
- The chat using the agents (it keeps its own tools)
- Agents calling each other, or more than one round of agents
- Caching agent results
- Changing the Itinerary shape or the UI

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **Files:**
  - `lib/agents/season.ts`, `lib/agents/logistics.ts`, `lib/agents/budget.ts`, `lib/agents/culture.ts` (new, server only): each exports a Zod schema for its output, its TypeScript type, and an async function `xxxAgent(trip)` that makes one `generateText` + `Output.object` call with `GEMINI_MODEL`
  - `lib/agents/composer.ts` (new): `composeItinerary(trip, outputs)` → `Itinerary` (the existing schema, so the UI doesn't change)
  - `lib/prompts.ts`: one short system prompt per agent and one for the composer
  - `app/api/itinerary/route.ts`:
    1. the India check, as today;
    2. the four agents in parallel with `Promise.all`;
    3. the composer;
    4. photos and weather, as today.
  - Docs: changelog, README folder tour
- **What each agent returns (typed, checked with Zod):**
  - **season**: `{ summary, conditions: "hot" | "pleasant" | "cold" | "monsoon" | "mixed", cautions: string[], packing: string[], bestTimesOfDay: string }`. Inputs: the destination and dates. When the trip is within 15 days, it also gets our real Open-Meteo forecast (`forecastForDays`) as facts. Further out, it uses seasonal data (see the decision below).
  - **logistics**: `{ cities: [{ name, nights }], legs: [{ from, to, mode, distanceKm, hours }], gettingThere, gettingHome, notes: string[] }`. Distances and times for the legs come from our `getTravelTime` (an OSRM road route, or `data/india-travel-times.json` for train and flight), not from the model's memory. The 400 km rule stays in code.
  - **budget**: `{ level: "budget" | "mid-range" | "premium", perDayINR: string, hotels: [{ city, name, stars, nearTo, estPerNightINR }], tips: string[] }`. Hotels are 3★+ near an airport, station or bus stand. All amounts are estimated ranges.
  - **culture**: `{ places: [{ city, landmarks: string[], food: string[], etiquette: string[] }], festivals: string[], accessibility: string[] }`. Based on the interests, the travellers (seniors' and kids' ages) and the comments (e.g. wheelchair access).
- **Running them:**
  - All four get the same Travel form request and run at the same time with `Promise.all`, so none waits for another.
  - Each agent catches its own errors and returns `null`, so one failure doesn't sink the plan and `Promise.all` never rejects. The composer is told which parts are missing and adds a tip saying so.
  - The route allows up to 60 seconds on Vercel (`maxDuration`).
- **The composer:** one `generateText` + `Output.object({ schema: Itinerary })` call. Its prompt holds the trip request and the four outputs as JSON, and says to "use the specialists' facts; don't invent new distances, times or prices; resolve conflicts in favour of logistics for routes and budget for costs." The result goes through the same checks as today (the 400 km rule in code, the Getting there and Getting home cards, photos and weather).
- **Cost:** 5 Gemini calls per plan instead of 1, plus 1 for the India check. All use `gemini-3.5-flash-lite`, which is cheap.

## Decision needed: season data
The project rules say seasons must come from `data/india-seasons.json`, not from the model's memory, and that file **doesn't exist yet** (a maintainer TODO in `data/README.md`). The season agent needs it for trips more than 15 days away. **Tick one:**
- [x] **A.** I draft `data/india-seasons.json`: month-by-month conditions for about 20 popular regions (e.g. Goa, Kerala, Rajasthan, Ladakh, Kashmir, Varanasi, Hampi, Northeast), marked `"status": "draft – please verify"`, like the travel-time file. You check it before we ship.
- [ ] **B.** You (or the workshop maintainer) provide the file.
- [ ] **C.** Leave the file for later: the season agent uses the Open-Meteo forecast within 15 days and, beyond that, the model's general knowledge, clearly labelled "typical, not a forecast". (This bends the project rule; the critic checklist would still flag it.)

## 5. Tasks
Each step ends with `npm run build`, as the request asks.
- [x] 1. `lib/agents/season.ts` (schema, prompt, agent; uses the forecast and the season data) → build
- [x] 2. `lib/agents/logistics.ts` (uses `getTravelTime` for legs) → build
- [x] 3. `lib/agents/budget.ts` → build
- [x] 4. `lib/agents/culture.ts` → build
- [x] 5. `lib/agents/composer.ts` → build
- [x] 6. Route: India check → `Promise.all` of the four agents → composer → photos and weather; `maxDuration` → build
- [x] 7. Test:
  - Bengaluru → Hampi (car), Bengaluru → Varanasi (train/flight), a senior with a wheelchair, a small budget
  - one agent made to fail (plan still comes, with the tip)
  - timing compared with today

  Then lint, and build with no key.
- [x] 8. Changelog and README

## 6. Check
- [ ] Every line in "Done when" is true
- [ ] `docs/critic-checklist.md` passes
- [ ] `npm run lint` and `npm run build` pass
