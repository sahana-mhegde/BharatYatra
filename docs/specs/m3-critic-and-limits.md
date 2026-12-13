# Spec: Critic agent, rate limiting, step caps and time limits

**Milestone:** M3 · **Status:** Approved

## 1. Why
As a traveller, I want every plan checked against our quality rules (realistic travel times, the right season, real data, honest estimates) and fixed once if it falls short, so that I get a better plan without having to spot the problems myself. As the app's owner, I want limits on how often and how long anyone can use the AI, so that one person (or a bot) can't use up the Gemini quota for friends and family, or run up the bill.

## 2. Done when
<!-- Each line is something you can try in the browser. -->
**Critic**
- [ ] Every new plan is checked by a critic against the "AI output quality" part of `docs/critic-checklist.md`, applied to this itinerary. The critic returns **pass**, or **fail** with a short list of fixes (e.g. "Day 2: 7 hours of driving leaves no time for sightseeing").
- [ ] When the critic says fail, the composer runs **once more** with those fixes, and that plan is shown. There is no second critic round and no loop.
- [ ] When the critic itself fails or runs out of time, I still get the first plan (no error).
- [ ] Some checks are plain code, so they never depend on the model: the right number of days, Getting home goes back to my starting city, and distances match our route look-ups.

**Rate limiting**
- [ ] If I plan too many trips in a short time, I see a friendly message: "You've planned a lot of trips in a short time. Please try again in about N minutes." The same goes for too many chat messages or Facts about India clicks.
- [ ] Normal use never hits a limit: a few plans and a long chat in an evening are fine.
- [ ] Limits are per visitor (by IP address), so one heavy user doesn't block everyone else.

**Step caps and time limits**
- [ ] The chat never takes more than 4 model steps for one message (as today), and every model call has a cap on its answer length.
- [ ] Each route has a time limit (`maxDuration`). If planning would run past it, the critic is skipped rather than the plan failing.
- [ ] When a limit is hit, the message says what happened and what to do; it never crashes or shows a raw error.

## 3. Not now
- A shared limit across all Vercel servers (would need a database such as Upstash or Vercel KV: a new service and a new secret)
- Accounts, logins or per-user quotas
- Showing the critic's score on the page
- More than one critic round
- Limits on the non-AI routes (currencies, rate), which call free services and are cached

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
**Critic** (new `lib/agents/critic.ts`)
- **Code checks first** (no model):
  - the number of days equals the trip's days
  - Getting home ends in the starting city
  - Getting there and home distances match the logistics agent's legs
  - every day's travel hours are within about 25% of our route look-up
  - the hotels and daily costs have their number fields

  Each problem becomes a fix.
- **Then one model call**: `generateText` + `Output.object(CriticVerdict)`, where `CriticVerdict = { pass: boolean, fixes: string[] (at most 6, each one sentence naming the day) }`.
  - The prompt holds:
    - the "AI output quality" checklist lines
    - the itinerary
    - the facts it can check against: logistics legs, season facts and the budget report
  - The prompt tells it to judge only what it can check from those facts, and not to nitpick style.
- **The result**: pass only if the code checks and the model both pass.
- **On fail:** `composeItinerary(trip, reports, fixes)`. The composer prompt gets "Fix these problems from the review: …". Code's corrections (distances, last-day city, tips) run again as usual. Then stop.
- **Time guard:** the route notes the start time. If more than 30 s have passed before the critic, it is skipped; if more than 40 s before the re-compose, that is skipped. The first plan is returned, so the 60 s limit isn't hit.
- **Cost:** +1 model call per plan, and +1 more only when the critic fails.

**Rate limiting** (new `lib/rate-limit.ts`, no new dependency)
- An in-memory "sliding window" counter per IP address and route.
- The IP comes from Vercel's `x-forwarded-for` header; `local` when there's none.
- Limits (draft, easy to change in one place):

| Route | Per visitor | Why |
|---|---|---|
| `POST /api/itinerary` | 6 per 10 minutes | Each plan is 6–7 model calls |
| `POST /api/chat` | 30 per 10 minutes | 1–4 model steps each |
| `POST /api/fact` | 10 per minute | 1 small call |
| `GET /api/health` | 6 per minute | 1 tiny call |

- **Plus a safety cap for everyone together:** 60 plans per day per server, to protect the daily Gemini quota (about 500 calls a day on the free tier; a plan uses 6–8). Lowered from 300 after the quota ran out on 13 Dec.
- **Over the limit:** status 429 with `{ error: "…try again in about N minutes." }` and a `Retry-After` header. The Travel form and the chat already show the server's `error` text.
- **Honest limitation:** Vercel may run several copies of the server, and each keeps its own count, and counts reset when a copy restarts. So the limits are approximate: good against one person or a simple bot, not a determined attacker (see "Not now").

**Step caps and time limits**
- **`maxOutputTokens` on every model call** (on hold, see Tasks): agents 3,000; composer 8,000; critic 1,500; chat 2,000 per step; the India check 500. (Raised from the draft's 1,500 / 4,000 / 800 / 1,200 / 300 while building: a structured answer that's cut off fails to parse, and real usage couldn't be measured that day.)
- **Retries:** kept at the SDK's default of 2. The draft said 1, but live plans then failed on Gemini's per-minute limit, because a plan fires several calls at once.
- **`maxDuration`:** itinerary 60 s (as today); chat 30 s; fact and health 15 s.
- **The chat stays at 4 steps** (`isStepCount(4)`), as today.
- **Plain constants:** all the numbers live in one small `lib/limits.ts`, so they're easy to see and change.

**Files:** `lib/agents/critic.ts`, `lib/rate-limit.ts`, `lib/limits.ts` (new); `lib/agents/composer.ts` (optional fixes); `lib/prompts.ts` (`CRITIC_PROMPT`); `app/api/itinerary/route.ts`, `app/api/chat/route.ts`, `app/api/fact/route.ts`, `app/api/health/route.ts`; docs (changelog, README, and the rules files if a command changes).

## Decision needed: where the rate-limit counts are kept
**Tick one:**
- [x] **A.** (Recommended) In memory, as above. No new service, dependency or secret. Approximate on Vercel, but enough for a friends-and-family app.
- [ ] **B.** A shared store (Upstash Redis or Vercel KV). Exact across all servers, but a new dependency and a second secret, which our project rules allow only with your OK.

## 5. Tasks
- [ ] 1. `lib/limits.ts` with all the numbers; `maxOutputTokens` and `maxRetries` on every call; `maxDuration` on every AI route → build
- [x] 2. `lib/rate-limit.ts` and the 429 replies on the four AI routes → build
- [x] 3. Critic: code checks, `CRITIC_PROMPT`, `critic.ts` → build
- [x] 4. Composer takes optional fixes; route runs critic → (re-compose once) → stop, with the time guard → build
- [ ] 5. Test:
  - a plan that passes
  - a plan made to fail (e.g. a broken distance), which gets one fix round
  - the critic made to fail (the plan still comes)
  - the 7th plan in 10 minutes (friendly 429)
  - the chat's 31st message
  - timing before and after

  Then lint, and build with no key.

  **Answer-length caps are on hold:** they were deployed, then removed while investigating why live plans failed. The cause turned out to be the live key's Gemini quota running out after a day of testing, not the caps. They go back on once a real plan can be tested; until then task 1 stays open. Retries also stay at the SDK default of 2: with 1, plans fail on Gemini's per-minute limit.

  Done locally: rate limits (7th plan and 7th health check get a friendly 429 with Retry-After; a form mistake doesn't count; another visitor isn't blocked) and the critic's code checks (good plan passes; wrong day count, wrong home city, unrealistic travel hours and missing prices are all caught). **Still to test** once Gemini's daily quota resets (both keys ran out on 13 Dec): the model review, the fix round, and the answer-length caps.
- [x] 6. Changelog and README

## 6. Check
- [ ] Every line in "Done when" is true
- [ ] `docs/critic-checklist.md` passes
- [ ] `npm run lint` and `npm run build` pass
