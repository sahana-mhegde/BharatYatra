# Spec: Getting home, India-only places and a follow-up chat

**Milestone:** M2 · **Status:** Approved

## 1. Why
As a traveller, I want my itinerary to end with the trip back home, to be told kindly when I ask for a place outside India, and to ask follow-up questions about my plan (wheelchair access, entry fees) and have it updated when I agree to a change, so that I can trust the plan and fix it without starting over.

## 2. Done when
<!-- Each line is something you can try in the browser. -->
- [x] When I plan a trip, I see a "🏠 Getting home" card after the last day: last city → my "Travelling from" city (or the assumed start city if I left it empty), the distance, Train/Flight above 400 km or Car/Taxi up to 400 km, and a short note.
- [x] When "Travelling to" is outside India (e.g. Paris, Bali), I see "This app is restricted to places in India. Please try a city from India, or I can give you a few suggestions." and no itinerary; when I click "Show me suggestions", I see 3–4 similar places in India, and tapping one puts it in "Travelling to". A "Travelling from" city outside India is allowed.
- [x] When an itinerary appears on the Travel Form page, I see a chat under it that opens with "Does this itinerary look good to you? Any follow-up questions? For example, is a place wheelchair accessible, or is there an entry fee?"; when I ask a question, the answer types out as it streams in and is about my trip.
- [x] When I ask a plain question (e.g. "Is there an entry fee at Hampi?"), the chat answers and the itinerary stays the same.
- [x] When I ask for a change or mention a need (e.g. "Grandma uses a wheelchair"), the chat describes the change and asks "Shall I update your itinerary?" with **Yes, update** / **No, keep it** buttons. Nothing changes until I click Yes; then the itinerary on screen updates (new photos only for changed days), the chat says "✏️ Itinerary updated", and an **Undo** button brings back the previous version. No keeps the itinerary as it is.
- [x] When I'm on a wide screen, the chat sits in a panel on the right of the Travel form and stays in view as I scroll; on a phone it sits under the itinerary. Before I plan, the panel says it's waiting for my trip.
- [x] When the chat call fails or the key is missing, I see a friendly message and a "Try again" button; when I plan a new trip or open the Travel Form fresh, the chat starts empty.

## 3. Not now
- Changing the destination, number of days or dates from the chat (use the form)
- More than one step of Undo
- Saving the chat between visits, or a chat on other pages
- Ready-made (starter) questions
- Blocking a "Travelling from" city outside India
- Rate limiting (needs a storage service)

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **New dependency:** `@ai-sdk/react` (for `useChat`), at the version that matches the installed `ai` v7. This spec allows it.
- **Files:**
  - Getting home: `lib/itinerary.ts` (schema), `lib/prompts.ts`, `app/api/itinerary/route.ts`, `components/itinerary-view.tsx` ("Getting home" card, reusing the Getting there card style and `suggestedModes`)
  - India only: `lib/itinerary.ts` (`PlaceCheck` schema), `app/api/itinerary/route.ts` (check before planning), `components/trip-form.tsx` (message, "Show me suggestions" button, chips)
  - Chat: `lib/prompts.ts` (`TRIP_CHAT_SYSTEM_PROMPT`), `app/api/chat/route.ts` (new), `components/trip-chat.tsx` (new, client), `components/trip-form.tsx` (shows the chat under the itinerary)
  - Docs: changelog in `app/page.tsx`, `README.md`, and `POST /api/chat` in `CLAUDE.md`, `AGENTS.md`, `GEMINI.md` (changed together)
- **Data shapes:**
  - `Itinerary.gettingHome` = { from, to, distanceKm, note }. The travel mode is chosen in code with the 400 km rule, not by the model. Trips saved before this change still load; they just have no Getting home card.
  - `PlaceCheck` = { inIndia: boolean, suggestions: string[] (up to 4 places in India) }
  - Itinerary route, outside India → 422 `{ error: "notInIndia", message, suggestions }`
  - `updateItinerary` tool input = { changes: short summary of what changes, itinerary: the full new `Itinerary` }. Accepted only if it passes the `Itinerary` schema and keeps the same destination, number of days and dates; otherwise the chat says the change couldn't be made.
  - Chat request = { messages: UI messages (at most 20, each at most 500 characters), trip: `TripRequest`, itinerary: `Itinerary` }
- **Model calls (all use `GEMINI_MODEL` from `lib/model.ts`, server only):**
  - Place check: one small `generateText` + `Output.object(PlaceCheck)` asking whether "Travelling to" is in India and, if not, for similar places in India. Runs before planning, so no itinerary call is made for places abroad.
  - Itinerary: the prompt also asks for the trip back to the home city at the end, leaving time on the last day.
  - Chat: `streamText` with `TRIP_CHAT_SYSTEM_PROMPT` + the trip and itinerary as JSON; `convertToModelMessages(messages)`; returns `toUIMessageStreamResponse()`. The prompt says: answer only about this trip, keep it short and friendly, give fees, timings and accessibility as estimates and suggest checking official sites, answer plain questions without changing anything, and when a change is asked for or a need is mentioned, describe it and call `updateItinerary` (which needs the user's approval), steer off-topic questions back to the trip.
  - `updateItinerary` tool, with `needsApproval: true`: the tool call waits until the user clicks Yes or No. On Yes it runs on the server: checks the new itinerary, finds photos only for days whose landmark changed, and returns { itinerary, images }. On No nothing is sent (no model call): the chat shows "Keeping your current itinerary", and the model sees the No with the next message.
- **Client:** `useChat` with `DefaultChatTransport({ api: "/api/chat" })`, sending the trip and itinerary with each message. A greeting message is added in code (no model call). Stop button while streaming; error with "Try again". The approval request shows the `changes` summary with Yes, update / No, keep it buttons (`addToolApprovalResponse`). When an update arrives, the Travel form swaps in the new itinerary and images, saves them as the last trip, and keeps the previous version for one Undo. Each chat message sends the current itinerary. A new plan from the form starts an empty chat.

## 5. Tasks
- [x] 1. Add `gettingHome` to the `Itinerary` schema and prompt; show the "Getting home" card after the last day
- [x] 2. Add `PlaceCheck` and the India check in the itinerary route (422 with suggestions)
- [x] 3. Show the India-only message, the "Show me suggestions" button and tappable chips in the Travel form
- [x] 4. Install `@ai-sdk/react`; add `TRIP_CHAT_SYSTEM_PROMPT`
- [x] 5. Add `app/api/chat/route.ts` (Zod-checked body, missing key → 503, streaming reply)
- [x] 6. Add `components/trip-chat.tsx` (greeting, streaming messages, 500-character box, Send/Stop, error + Try again) under the itinerary
- [x] 7. Add the `updateItinerary` tool with approval: server checks (schema, same destination/days/dates), photos for changed days only
- [x] 8. Show Yes, update / No, keep it in the chat; swap in the approved itinerary, save it as the last trip, and add Undo
- [x] 9. Test with curl (question, change request, off-topic, too long, Paris, Bengaluru → Tirupati with home leg) and click through Yes / No / Undo in a browser
- [x] 10. Update the changelog, README and the three rules files
- [x] 11. Move the chat to a right-hand side panel on wide screens (sticky, scrolls inside), under the itinerary on phones; show a waiting note before the first plan
- [x] 12. Check wide and phone layouts with screenshots; lint and build

## 6. Check
- [x] Every line in "Done when" is true
- [ ] `docs/critic-checklist.md` passes
- [x] `npm run lint` and `npm run build` pass (with no key)
