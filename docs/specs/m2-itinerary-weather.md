# Spec: Weather forecast on the itinerary's day cards

**Milestone:** M2 · **Status:** Approved

## 1. Why
As a traveller planning a trip in the next couple of weeks, I want each day of my itinerary to show the forecast (top temperature and chance of rain), so that I can see at a glance which days might be hot or wet without asking the chat.

## 2. Done when
<!-- Each line is something you can try in the browser. -->
- [x] When I plan a trip that starts within the next 15 days, each day card that has a forecast shows a weather line under the city, e.g. "🌦️ Thu 17 Dec · 31°C · 0% rain", for that day's city and date, from Open-Meteo.
- [x] When only some days are within the forecast window, those days show the weather and the later days show "Forecast not available yet".
- [x] When my trip starts more than 15 days from today, there's one short note under the summary ("Weather forecasts appear when your trip is within 15 days") and no weather lines on the cards.
- [x] When the forecast can't be fetched, the itinerary still shows as normal, just without weather lines.
- [x] When the chat changes the itinerary (Yes or Change itinerary) and a day's city changes, that day's weather is refreshed for the new city.
- [x] When I open my last trip from the search bar, the weather lines show with "Forecast from <date it was fetched>", so an old forecast isn't mistaken for a fresh one.

## 3. Not now
- Weather icons per condition (sunny, cloudy), hourly forecasts, wind or humidity
- Refreshing old forecasts automatically on the search page
- Changing the plan because of the weather (the chat can still be asked)
- Typical or seasonal weather for trips beyond the 15-day window

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **Files:**
  - `lib/weather.ts`: a new `forecastForDays(days, fromDate)` that reuses `geocodeCity` and the same Open-Meteo forecast call
  - `lib/itinerary.ts`: `DayWeather` schema; `weather` and `weatherFetchedAt` added (optional) to `SavedTrip`
  - `app/api/itinerary/route.ts`: fetch the weather alongside the photos and return it with the plan
  - `app/api/chat/route.ts`: when `updateItinerary` runs, refresh weather for days whose city changed
  - `components/itinerary-view.tsx`: the weather line on each day card and the "beyond 15 days" note
  - `components/trip-form.tsx`: keep the weather with the result, save it, and merge chat updates. The search page reuses the same view.
  - Docs: changelog line, spec ticks
- **The 15-day window (decided in code):** the same window as the chat's getWeather tool: today plus the next 15 days, counted the way Open-Meteo counts them (UTC date). Day N's date is the From date + (N − 1).
- **How it's fetched (server only, no key):**
  1. Group the trip days by city, so a 4-day Hampi trip is one lookup and a Bengaluru → Mysuru trip is two.
  2. For each city: one `geocodeCity` and one forecast call covering only that city's dates inside the window. The calls run in parallel with the photo search, so planning isn't noticeably slower.
  3. Anything that fails gives no weather for those days. It never blocks the plan.
- **Data shapes (Zod):**
  - `DayWeather` = `{ date, maxTempC: number | null, rainChancePercent: number | null }`
  - Route reply adds `weather: Record<dayNumber, DayWeather | "notYet" | null>` and `weatherStatus: "ok" | "tooFar" | "none"`. `"notYet"` means the day is past the window; `null` means the forecast couldn't be fetched.
  - `SavedTrip` adds `weather?` and `weatherFetchedAt?`, both optional, so trips saved before this change still load.
- **Model call:** none. The weather comes straight from Open-Meteo, not from Gemini.

## 5. Tasks
- [x] 1. `forecastForDays` in `lib/weather.ts` (group by city, window check, parallel calls)
- [x] 2. Itinerary route returns weather; schemas and saved trip updated
- [x] 3. Day-card weather line, "Forecast not available yet", the beyond-15-days note, and "Forecast from <date>" on the search page
- [x] 4. Chat updates refresh weather for days whose city changed
- [x] 5. Test:
  - a trip starting in 2 days (all days)
  - one crossing the window (partial)
  - one a month away (note only)
  - a two-city trip
  - a forecast failure (plan still shows)
  - the search page

  Then lint, and build with no key.
- [x] 6. Changelog

## 6. Check
- [x] Every line in "Done when" is true
- [ ] `docs/critic-checklist.md` passes
- [x] `npm run lint` and `npm run build` pass
