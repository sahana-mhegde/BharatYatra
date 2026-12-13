# Spec: getTravelTime tool for the trip chat

**Milestone:** M2 · **Status:** Approved

## 1. Why
As a traveller, I want to ask the chat "How long is the drive from Bengaluru to Hampi?" or "How long by train?" and get a distance and travel time from a real route or our reference data, so that I can trust the answer instead of a guess.

## 2. Done when
<!-- Each line is something you can try in the browser. -->
- [x] When I ask how far or how long a drive is between two cities, the chat shows a small card (from → to · distance in km · time in hours · source "Road route (OSRM)") and a short answer based on it, plus our suggestion: car or taxi up to 400 km, train or flight above.
- [x] When I ask about going by train or flight, the answer comes from `data/india-travel-times.json`, and the card's source says "Reference data".
- [x] When the road route can't be fetched, the drive answer comes from the reference data instead, with that source shown.
- [x] When neither a route nor reference data exists for those cities, or a city can't be found, the chat says it doesn't have that travel time. It doesn't guess.
- [x] While it's working, the chat shows "🛣️ Checking travel time <from> → <to>…".

## 3. Not now
- Replacing the distances on the itinerary's Getting there and Getting home cards (they stay as they are)
- Bus and ferry times, timetables, fares and booking
- Traffic, tolls and road conditions
- Routes outside India

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **Files:**
  - `lib/geocode.ts` (new, server only): `geocodeCity(city)` using Open-Meteo geocoding, limited to India. It's shared with the getWeather spec: whichever is built first adds it.
  - `lib/travel-times.ts` (new, server only): `getTravelTime(from, to, mode)`, the OSRM call and the reference-data lookup
  - `data/india-travel-times.json` (new): reference data, see "Reference data" below
  - `app/api/chat/route.ts`: add the `getTravelTime` tool
  - `lib/prompts.ts`: a chat prompt rule on when to use the tool
  - `components/trip-chat.tsx`: "Checking travel time…" note and a result card
  - Docs: `data/README.md` (remove the TODO for this file), changelog, README
- **How it decides (in code, not by the model):**
  - `mode` is `car` (also used for taxi), `train` or `flight`.
  - **Car:**
    1. Geocode both cities.
    2. Call OSRM: `https://router.project-osrm.org/route/v1/driving/{lon1},{lat1};{lon2},{lat2}?overview=false`. Coordinates go **longitude first, then latitude**.
    3. Take `routes[0].distance` in metres → km (rounded) and `routes[0].duration` in seconds → hours (1 decimal). Source: "Road route (OSRM)".
    4. If geocoding or OSRM fails (an error, an 8-second timeout, or no route), use the reference data's car time. Source: "Reference data".
  - **Train or flight:** always use the reference data. There's no routing call.
  - **Lookup:** works in both directions (A → B equals B → A) and ignores capitals. Common old names match too, for example Bangalore = Bengaluru, Mysore = Mysuru and Bombay = Mumbai.
  - **The 400 km rule:** the card adds our suggestion using the existing `suggestedModes(distanceKm)`.
- **Data shapes (Zod):**
  - Tool input: `{ from: string, to: string, mode: "car" | "train" | "flight" }`
  - Tool output, one of:
    - `{ status: "ok", from, to, mode, distanceKm, hours, source: "osrm" | "reference", suggested }`
    - `{ status: "notFound", city }`
    - `{ status: "unknown", from, to, mode }`, when there's no route and no reference entry
  - The OSRM and geocoding replies are checked with Zod.
  - The reference file is checked with Zod when it's loaded.
  - **Reference file shape:** `{ "routes": [ { "from": "Bengaluru", "to": "Mysuru", "roadKm": 145, "hours": { "car": 3.5, "train": 2.5, "flight": null } } ] }`. `null` means there's no sensible option, such as no airport.
- **Model call:** the same chat `streamText`, with `getTravelTime` added (no approval needed: it only reads). Prompt rule: "For distance or travel-time questions, call getTravelTime. Use only its numbers. If it returns unknown or notFound, say you don't have that travel time; don't estimate."
- **Privacy and fair use:**
  - Only city names and coordinates are sent, never anything about the traveller.
  - `router.project-osrm.org` is a free demo server meant for light use, with no guarantee it's always up, which is why the reference data is the fallback. For heavier use later, we could host OSRM ourselves or use a paid service.

## Reference data: decision needed
`data/india-travel-times.json` doesn't exist yet. The project rules say travel times must come from this file, not from the model's memory. **You choose where the numbers come from** (tick one):
- [ ] **A.** You (or the workshop maintainer) provide the file, and I add the schema check and wire it in.
- [x] **B.** I draft a starter file of about 30 popular routes (Bengaluru, Mumbai, Delhi, Chennai, Kolkata, Hyderabad, Jaipur, Goa, Varanasi, Hampi, Mysuru, Tirupati, Agra and similar), marked `"status": "draft – please verify"`. You check the numbers before we ship.

## 5. Tasks
- [x] 1. `lib/geocode.ts` (`geocodeCity`), unless the getWeather work already added it
- [x] 2. `data/india-travel-times.json` (option A or B) and its Zod schema
- [x] 3. `lib/travel-times.ts`: OSRM call (longitude, latitude order), reference fallback, names in either direction
- [x] 4. `getTravelTime` tool in the chat route; prompt rule
- [x] 5. Chat UI: checking note and result card
- [x] 6. Test:
  - Bengaluru → Mysuru by car (OSRM)
  - Bengaluru → Varanasi by train and by flight (reference)
  - OSRM unreachable (falls back to reference)
  - an unknown pair, and an unknown city

  Then lint, and build with no key.
- [x] 7. Update the data README, the changelog and the main README

## 6. Check
- [x] Every line in "Done when" is true
- [ ] `docs/critic-checklist.md` passes
- [x] `npm run lint` and `npm run build` pass
