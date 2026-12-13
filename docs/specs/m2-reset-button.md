# Spec: Reset button on the Travel form

**Milestone:** M2 · **Status:** Approved

## 1. Why
As a traveller who wants a different itinerary, I want one button that clears the whole Travel form, so that I can start a new trip without deleting each field by hand.

## 2. Done when
<!-- Each line is something you can try in the browser. -->
- [x] When I click **↺ Reset** next to "Plan my trip", every field is empty again (with only the grey examples showing), the age boxes disappear, and any error messages are gone.
- [x] When an itinerary and chat are on screen and I click Reset, they are cleared too, and the side panel goes back to "Plan your trip and I'll answer your questions about it here." My last trip is still saved, so the search bar can still find it.
- [x] When the form was filled in from a homepage photo (`/plan?place=…`) and I click Reset, the address goes back to plain `/plan`, so refreshing the page doesn't plan that trip again.
- [x] When a trip is being planned, Reset can't be clicked.

## 3. Not now
- An "Are you sure?" question before clearing
- Undoing a reset
- Deleting the saved last trip from the browser

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **Files:** `components/trip-form.tsx` only (no server change, no model call).
- **Button:** an outlined "↺ Reset" button beside "✨ Plan my trip" in the form's last row (side by side on phones too), `type="button"` so it never submits the form; disabled while planning.
- **What it does:** sets the fields back to `EMPTY`, clears the age boxes and errors, sets the result back to "idle" (hiding the itinerary, the India-only note and the chat), clears the one-step Undo, and replaces the address with `/plan` (`router.replace`, no new history entry). The saved trip in localStorage is left alone. Focus moves to "Travelling from", ready to type.
- **Data shapes / model call:** none.

## 5. Tasks
- [x] 1. Add the Reset button and the reset function in the Travel form
- [x] 2. Check in a browser: filled form → Reset; planned trip with chat → Reset; `/plan?place=Hampi` → Reset; lint and build

## 6. Check
- [x] Every line in "Done when" is true
- [ ] `docs/critic-checklist.md` passes
- [x] `npm run lint` and `npm run build` pass
