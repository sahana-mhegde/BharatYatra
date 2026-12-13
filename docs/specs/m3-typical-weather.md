# Spec: Typical weather on day cards beyond the forecast

**Milestone:** M3 · **Status:** Approved

## 1. Why
As a traveller planning more than 15 days ahead, I want each day card to show the typical weather for that month and place, so that I can see what to expect (pleasant, hot, monsoon, cold) even before a real forecast is available.

## 2. Done when
<!-- Each line is something you can try in the browser. -->
- [ ] When I plan a trip more than 15 days away, each day card shows a line like "🌤️ Typical for March: hot", taken from `data/india-seasons.json`.
- [ ] When my trip is within 15 days, day cards still show the real forecast (°C and chance of rain), exactly as today.
- [ ] When a trip starts inside the window and ends beyond it, the early days show the forecast and the later days show the typical line (instead of "Forecast not available yet").
- [ ] The line always says "Typical", so it can't be mistaken for a forecast. The note under the summary says: "Forecasts appear when your trip is within 15 days; until then each day shows the typical weather for the month."
- [ ] When a day's city isn't in the season data (e.g. Shillong), that card shows no weather line, rather than a guess.
- [ ] When the chat changes a day's city, that day's typical line updates too.
- [ ] Trips saved before this change still open on the search page.

## 3. Not now
- Typical temperatures or rainfall numbers (the season data has conditions only, not numbers)
- Showing the region's notes or best months on the card (the planner's tips already use them)
- Adding more regions to `data/india-seasons.json`
- Any model call: this is plain lookup code

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **Files:**
  - `lib/seasons.ts`: new `typicalFor(city, date)` that returns `{ month, condition }` for a city and date, or null when the city matches no region. It uses the same word matching as `seasonFacts`.
  - `lib/itinerary.ts`: `DayWeatherMap` gains a third kind of value, `{ typical: Condition, month: string }`. Old saved trips still parse, since this only adds an option.
  - `lib/weather.ts`: `forecastForDays` fills in the typical value for any day beyond the forecast window: all days when the trip is `tooFar`, or the "notYet" days of a trip that crosses the window. The status values stay the same.
  - `components/itinerary-view.tsx`: `DayForecast` shows the typical line with an icon for each condition (☀️ hot, 🌤️ pleasant, ❄️ cold, 🌧️ monsoon, ⛅ mixed); the `tooFar` note gets the new wording.
  - `app/api/chat/route.ts`: needs no change. Its update step already calls `forecastForDays` for days whose city changed, so it gets typical values for free.
- **Data shape:** `DayWeatherMap` values become a forecast `{ date, maxTempC, rainChancePercent }`, `{ typical, month }`, `"notYet"` (now only when the city has no season data), or `null`.
- **No model call, no new dependency, no extra web request:** the season file is already loaded on the server.

## 5. Tasks
- [x] 1. `typicalFor` in `lib/seasons.ts`, and the new `DayWeatherMap` option → build
- [x] 2. `forecastForDays` fills in typical values beyond the window → build
- [x] 3. Day card line and the new `tooFar` note → build
- [x] 4. Test:
  - Hampi in March (all typical), a trip crossing the 15-day line (mixed), Shillong (no line), Mysuru and Coorg (two regions)
  - chat changes a day's city (its line updates)
  - an older saved trip still opens on the search page

  Then lint, and build with no key.
- [x] 5. Changelog line

## 6. Check
- [ ] Every line in "Done when" is true
- [ ] `docs/critic-checklist.md` passes
- [ ] `npm run lint` and `npm run build` pass
