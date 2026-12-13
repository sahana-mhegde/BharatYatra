# Spec: Live slideshow homepage and account forms

**Milestone:** M1 · **Status:** Approved

## 1. Why
As a visitor, I want a homepage that shows India's great places as a moving slideshow, and clear links to Sign In, Create Account and the Travel Form, so that the site feels alive and I can find my way around.

## 2. Done when
<!-- Each line is something you can try in the browser. -->
- [ ] When I open the home page, I see at the top a full-width slideshow that fades through photos of Ram Mandir, Varanasi (Ganga Aarti), Kedarnath, Hampi, Konark, Tirupati, the Himalayas, the Kashmir valley, Goa and Udupi beaches, Durga Puja and Arunachal Pradesh, each slowly zooming, with credits; the skyline illustration is gone.
- [ ] When I look under the search bar on any page, I see Sign In, Create Account and Travel Form links; the menu's Sign In opens the same page.
- [ ] When I click Sign In on the Sign In page with a bad email or a password that breaks the rules, I see which field needs fixing; when both are valid, I see "accounts are coming soon" and stay on the page.
- [ ] When I fill in Create Account with names over 20 characters, a bad email, a weak password or passwords that don't match, I see which field needs fixing; when all are valid, I see "coming soon" and stay on the page.
- [ ] When I click a slideshow photo (or its "Plan a 4-day trip" button), the Travel form opens filled in for that place, "Travelling to" set to that place, 4 days starting one month from today, 2 adults and 2 kids (ages optional), interests set to what the place is famous for, and plans the trip at once.
- [ ] When my device is set to reduce motion, the slideshow doesn't zoom or auto-play.

## 3. Not now
- Real accounts: nothing is sent to the server or stored; no "logged in" state
- Forgot password, social sign-in
- Video backgrounds

---
<!-- Everything below is drafted by the AI and approved by you before any code. -->

## 4. Plan
- **Files:**
  - Slideshow: `components/hero-slideshow.tsx` (new, client), `app/page.tsx`, animations in `app/globals.css`, photos in `public/slides/`
  - Links row: `components/quick-links.tsx` (new), `app/layout.tsx`; menu "Login" renamed "Sign In" in `components/side-menu.tsx`
  - Accounts: `lib/accounts.ts` (Zod schemas), `components/sign-in-form.tsx`, `components/create-account-form.tsx`, `app/login/page.tsx`, `app/signup/page.tsx`
- **Photos:** about 13 freely licensed photos from Wikimedia Commons (one or two for Arunachal Pradesh), checked by eye, resized to 1600 px wide, stored in `public/slides/`; each with title, author and licence for the credit line. The first photo loads at once; the rest load lazily. The slideshow sits at the top of the home page with the title and tagline on a soft overlay, followed by the Facts button and changelog. The skyline illustration (`components/india-skyline.tsx`, bunting included) is removed.
- **Slideshow behaviour:** a new photo every ~6 seconds with a cross-fade and a slow zoom ("Ken Burns"); pause/play and previous/next buttons; dots to jump; pauses when the tab is hidden; reduced-motion users get a still photo and manual buttons.
- **Data shapes (`lib/accounts.ts`):**
  - `Email`: letters, numbers and `@ . _ -` (and `+`), in the form name@domain.tld
  - `Password`: at least 8 characters; letters and numbers, plus symbols like `! @ # $ % ^ & * _ - .`; must contain a letter and a number
  - `Name`: 1–20 characters; letters, spaces, hyphens and apostrophes
  - `SignIn` = { email, password }
  - `CreateAccount` = { firstName, lastName, email, password, confirmPassword }, with confirmPassword matching password
- **Model call:** none.

## 5. Tasks
- [x] 1. Pick, check and download the slideshow photos with their credits
- [x] 2. Live slideshow at the top of the homepage, replacing the skyline illustration, with credits and reduced-motion support
- [x] 3. Sign In · Create Account · Travel Form links under the search bar on every page; menu "Login" → "Sign In"
- [x] 4. Account rules in `lib/accounts.ts`
- [x] 5. Sign In page: Email id, Password (show/hide), Sign In button, field errors, "coming soon" message
- [x] 6. Create Account page: First Name, Last Name, Email ID, Password, Re-enter Password, Create Account button, field errors, "coming soon" message
- [x] 7. Changelog, README, screenshots
- [x] 8. Photo credits moved to a /credits page (place name stays on the photo)
- [x] 9. Clicking a photo opens /plan?place=… which fills in a 4-day family trip (2 adults, 2 kids, starting one month from today, interests from what the place is famous for) and plans it at once; kids' ages are now optional everywhere

Run `npm run build` after each task.

## 6. Check
- [ ] Every line in "Done when" is true
- [ ] `docs/critic-checklist.md` passes
- [ ] `npm run lint` and `npm run build` pass
