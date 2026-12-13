# Spec: "Change itinerary" button in the trip chat

**Milestone:** M2 · **Status:** Approved

## 1. Why
As a traveller who has asked the chat some questions (e.g. "Is Vittala Temple wheelchair accessible?", "Is there an entry fee?"), I want one button that updates my itinerary using what we talked about, so that I don't have to phrase a separate change request.

## 2. Done when
<!-- Each line is something you can try in the browser. -->
- [x] When the chat has at least one answer, I see a **✏️ Change itinerary** button in the chat panel; before that it's greyed out with a hint "Ask a question first".
- [x] When I click it, the chat shows "✏️ Change my itinerary based on our chat", then the itinerary on screen updates using the questions and answers so far (e.g. an accessible alternative to a place that isn't wheelchair-friendly), with new photos only for changed days.
- [x] After the change, the chat shows "✏️ Itinerary updated: <what changed>" with **Undo**, which brings back the previous version.
- [x] When nothing in the chat calls for a change, the chat says so and the itinerary stays the same.
- [x] When it fails, I see the friendly error and "Try again"; the itinerary is unchanged.

## 3. Not now
- Changing the itinerary automatically after every question (without the button)
- Changing the destination, dates or number of days (use the Travel form)
- More than one step of Undo

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **Files:** `components/trip-chat.tsx` (button), `app/api/chat/route.ts` (a "change" mode), `lib/prompts.ts` (one line on what to do in that mode). No new dependency.
- **How it works:**
  - The button sends a visible message "✏️ Change my itinerary based on our chat" with `mode: "change"` in the request body.
  - In change mode the first step **must** be the `updateItinerary` tool (`prepareStep` sets `toolChoice`), so the model can't claim a change without making it; the tool input has `changed: false` for "nothing needs changing", which shows "Nothing in our chat calls for a change". The tool runs **without the extra Yes/No step**: clicking the button is the traveller's yes. Undo is still there.
  - Normal chat messages work as now: plain questions are answered; change requests still ask "Shall I update your itinerary?" with Yes/No.
  - The same server checks apply: same destination, starting/home city and number of days; photos only for changed days.
- **Data shapes:** chat request gains `mode: "chat" | "change"` (Zod enum, default "chat"). The updateItinerary output is unchanged.
- **Model call:** same `streamText` call; in change mode the system prompt adds "Update the itinerary using everything discussed in this chat; change only what the questions and answers call for. If nothing needs changing, say so in one sentence instead."

## 5. Tasks
- [x] 1. Add `mode` to the chat request; in change mode, prompt the model to update the itinerary and skip the approval step
- [x] 2. Add the ✏️ Change itinerary button (greyed out until the first answer; disabled while the chat is busy or a Yes/No is waiting, as is the text box)
- [x] 3. Check in a browser: ask "Is Vittala Temple wheelchair accessible?" → Change itinerary → plan updates → Undo; Change itinerary with nothing to change; lint and build

## 6. Check
- [x] Every line in "Done when" is true
- [ ] `docs/critic-checklist.md` passes
- [x] `npm run lint` and `npm run build` pass
