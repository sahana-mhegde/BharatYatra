import { HeroSlideshow } from "@/components/hero-slideshow";
import { FactButton } from "@/components/fact-button";

type ChangelogEntry = {
  milestone: string;
  title: string;
  changes: string[];
};

// Newest first. Add an entry here each time you finish a milestone.
const changelog: ChangelogEntry[] = [
  {
    milestone: "M3",
    title: "Four specialists plan your trip",
    changes: [
      "Season, logistics, budget and culture specialists work at the same time, and a composer combines their work into one itinerary",
      "Real road distances for every journey, and season advice from our month-by-month data (or the forecast within 15 days)",
      "Hotels match your budget: their stars fit the spending level and a night never costs more than the whole day",
      "Ask the chat for 2-star or budget-friendly hotels and it suggests cheaper options you can swap in with Yes",
      "If one specialist can't help, you still get a plan, with a tip saying which part couldn't be checked",
      "Trips more than 15 days away show the typical weather for the month on each day card (e.g. Typical for March: hot)",
      "Pick a currency in the chat and ask about costs: amounts are converted with the day's reference rate and shown as estimates",
      "A Trip budget card adds up hotels, journeys (car, train or flight) and daily spending, per person and against your budget; ask the chat how much by train or by flight",
      "A critic checks every plan against our quality checklist and asks for one round of fixes when needed",
      "Fair-use limits: per-visitor request limits, capped answer lengths and time limits on every AI route",
    ],
  },
  {
    milestone: "M2",
    title: "Follow-up chat, getting home and India-only places",
    changes: [
      "Chat under the itinerary: ask follow-up questions (wheelchair access, entry fees) and get answers as they stream in",
      "Weather on each day card (max °C and chance of rain) for trips within the next 15 days",
      "Ask the chat about the weather: a real forecast for your trip dates from Open-Meteo (up to 16 days ahead)",
      "Ask the chat how long a journey takes: real road routes from OSRM, train and flight times from our reference data",
      "Reset button on the Travel form, and a Change itinerary button that updates the plan from your chat",
      "Ask for a change and the chat suggests one; your itinerary updates only after you click Yes, with Undo",
      "A Getting home card ends every itinerary: back to your Travelling from city",
      "Places outside India get a friendly note, with suggestions of similar places in India",
    ],
  },
  {
    milestone: "M1",
    title: "Trip form and day-by-day itinerary",
    changes: [
      "Live slideshow of 13 places: Ram Mandir to Arunachal Pradesh; click one to plan a 4-day family trip there",
      "Sign In and Create Account forms (accounts coming soon)",
      "Sign In · Create Account · Travel Form links under the search bar",
      "Travel form: region, from and to dates (1–7 days), travelers with ages for seniors and kids, optional budget, interests and comments",
      "A 3-star-plus hotel near the airport, railway station or bus stand for each day",
      "Travelling from → to, with train or flight suggested above 400 km and car or taxi below",
      "Gemini plans the trip as structured output, checked with a Zod schema",
      "One card per day, plus tips; costs and travel times shown as estimates",
      "Collapsible menu on the left: Home, Login, Create account, Travel form, Contact us",
      "Free photos of landmarks, beaches and parks on the day cards",
      "Search bar at the top finds your last planned trip (kept in your browser)",
    ],
  },
  {
    milestone: "M0",
    title: "Placeholder app live",
    changes: [
      "Next.js, TypeScript and Tailwind starter, deployed on Vercel",
      "Gemini API key kept on the server, checked by /api/health",
      "Model ID set in one place: lib/model.ts",
      "Shared project rules for AI coding assistants",
      "Landing page with a live slideshow of India's great places",
      "\"Facts about India\" button to check the Gemini connection",
    ],
  },
];

export default function Home() {
  return (
    <main className="bg-paper relative flex flex-1 flex-col items-center pb-16 text-slate-900">
      {/* Live slideshow of India's great places, with the title on top */}
      <HeroSlideshow>
        <header className="max-w-3xl">
          <h1 className="text-5xl font-black tracking-tight text-white drop-shadow-lg sm:text-6xl">
            India Trip Planner
          </h1>
          <p className="mt-4 text-lg text-white/90 drop-shadow sm:text-xl">
            Your personal assistant to plan visits in Bharat
          </p>
        </header>
      </HeroSlideshow>

      <div className="relative w-full max-w-xl px-6 text-center">

        <FactButton />

        <section aria-labelledby="changelog" className="mt-16 text-left">
          <h2
            id="changelog"
            className="text-sm font-semibold uppercase tracking-widest text-slate-600"
          >
            Changelog
          </h2>
          <ol className="mt-4 space-y-4">
            {changelog.map((entry) => (
              <li
                key={entry.milestone}
                className="rounded-xl border border-slate-900/10 bg-white/80 p-5 shadow-sm backdrop-blur-sm"
              >
                <p className="flex items-baseline gap-3">
                  <span className="rounded-md bg-orange-100 px-2 py-0.5 font-mono text-xs font-semibold text-orange-800">
                    {entry.milestone}
                  </span>
                  <span className="font-medium">{entry.title}</span>
                </p>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700">
                  {entry.changes.map((change) => (
                    <li key={change}>{change}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}
