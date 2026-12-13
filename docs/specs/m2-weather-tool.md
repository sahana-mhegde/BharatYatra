# Spec: getWeather tool for the trip chat

**Milestone:** M2 · **Status:** Approved

## 1. Why
As a traveller, I want to ask the chat "What will the weather be like?" and get the real forecast for my trip dates (top temperature and chance of rain each day), so that I can pack and plan around heat or rain instead of trusting a guess.

## 2. Done when
<!-- Each line is something you can try in the browser. -->
- [x] When my trip starts within the next 16 days and I ask the chat about the weather, I see a small table for each trip day (date, max °C, chance of rain %) from Open-Meteo, and a short answer based on it.
- [x] When my trip starts more than 16 days from today, the chat says the forecast only covers the next 16 days and how many days away my trip is. It doesn't guess numbers, and it can mention typical weather for that season only if it clearly says it's typical, not a forecast.
- [x] When only part of the trip is within 16 days, I see the days that have a forecast and a note that the later days aren't available yet.
- [x] When the city can't be found or Open-Meteo doesn't answer, the chat says it couldn't get the forecast, and the rest of the chat keeps working.
- [x] While the forecast is being fetched, the chat shows "🌦️ Checking the weather for <city>…".

## 3. Not now
- Weather on the day cards or in the itinerary itself (the planner is unchanged)
- Hourly forecasts, wind, humidity, sunrise and sunset
- Weather for cities that aren't part of this trip
- Saving or caching forecasts

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **Files:**
  - `lib/weather.ts` (new, server only): `geocodeCity(city)` and `getForecast(...)`
  - `app/api/chat/route.ts`: add the `getWeather` tool next to `updateItinerary`
  - `lib/prompts.ts`: one rule in the chat prompt on when to use the tool and the 16-day limit
  - `components/trip-chat.tsx`: "Checking the weather…" note and a small forecast table
  - Docs: changelog line in `app/page.tsx`, README folder tour
- **External services (free, no API key, server only):**
  - Geocoding: `https://geocoding-api.open-meteo.com/v1/search?name=<city>&count=1&countryCode=IN` → latitude, longitude, name, state. Limited to India, so "Hampi" doesn't match a town abroad.
  - Forecast: `https://api.open-meteo.com/v1/forecast?latitude=…&longitude=…&daily=temperature_2m_max,precipitation_probability_max&timezone=Asia/Kolkata&start_date=…&end_date=…`
  - Only the city name and dates are sent, nothing about the traveller. Each call times out after 8 seconds.
- **The 16-day rule (decided in code, not by the model):** "today" is the date in India (Asia/Kolkata). If the trip's first day is more than 16 days ahead, the tool makes no forecast call and returns `{ status: "tooFar", daysAway }`. If the trip ends beyond the forecast window, only the days inside it are fetched, and the result says which days are missing.
- **Data shapes (Zod):**
  - Tool input: `{ city: string }`. The dates are the trip's own From and To dates, taken from the request, so the model can't ask about other dates.
  - Tool output, one of:
    - `{ status: "ok", city, state, days: [{ date, maxTempC, rainChancePercent }], missingFrom? }`
    - `{ status: "tooFar", city, daysAway }`
    - `{ status: "notFound", city }`
    - `{ status: "unavailable", city }`
  - Open-Meteo replies are checked with Zod before use; anything unexpected counts as `unavailable`.
- **Model call:** the same chat `streamText`, with `getWeather` added to its tools (no approval needed: it only reads). Prompt rule: "For weather questions, call getWeather for the trip's city. Use only its numbers. If it says tooFar, say the forecast only covers the next 16 days and how far away the trip is; you may describe the season's typical weather only if you say it's typical, not a forecast."
- **UI:** while the tool runs, show "🌦️ Checking the weather for <city>…". When it returns `ok`, show a small table (date · max °C · rain %) under the answer, straight from the tool output, so the numbers are never retyped by the model.

## 5. Tasks
- [x] 1. `lib/weather.ts`: `geocodeCity` and `getForecast` with Zod-checked responses, Kolkata dates, the 16-day rule and a timeout
- [x] 2. `getWeather` tool in the chat route; prompt rule
- [x] 3. Chat UI: checking note and forecast table
- [x] 4. Test: a trip within 16 days (table), one starting a month away (tooFar), one crossing the window (partial), an unknown city, Open-Meteo unreachable; lint and build with no key
- [x] 5. Changelog and README

## 6. Check
- [x] Every line in "Done when" is true
- [ ] `docs/critic-checklist.md` passes
- [x] `npm run lint` and `npm run build` pass
