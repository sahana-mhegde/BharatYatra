import { IndiaBunting, IndiaSkyline } from "@/components/india-skyline";
import { FactButton } from "@/components/fact-button";

type ChangelogEntry = {
  milestone: string;
  title: string;
  changes: string[];
};

// Newest first. Add an entry here each time you finish a milestone.
const changelog: ChangelogEntry[] = [
  {
    milestone: "M1",
    title: "Trip form and day-by-day itinerary",
    changes: [
      "Travel form: region, from and to dates (1–7 days), travelers with ages for seniors and kids, optional budget, interests and comments",
      "A 3-star-plus hotel near the airport, railway station or bus stand for each day",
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
      "Colourful illustrated skyline of Indian landmarks on the landing page",
      "\"Facts about India\" button to check the Gemini connection",
    ],
  },
];

export default function Home() {
  return (
    <main className="bg-paper relative flex flex-1 flex-col items-center overflow-hidden pt-28 pb-16 text-slate-900">
      {/* Bunting across the top of the page */}
      <IndiaBunting className="pointer-events-none absolute inset-x-0 top-0 h-[clamp(60px,7.5vw,120px)] w-full" />

      <header className="relative w-full max-w-3xl px-6 text-center">
        <h1 className="bg-gradient-to-r from-orange-500 via-pink-600 to-violet-600 bg-clip-text text-5xl font-black tracking-tight text-transparent sm:text-6xl">
          India Trip Planner
        </h1>
        <p className="mt-4 text-lg text-slate-700">
          Your personal assistant to plan visits in Bharat
        </p>
      </header>

      {/* Illustrated skyline in the middle of the page, full width */}
      <IndiaSkyline className="pointer-events-none mt-8 h-[clamp(200px,26vw,420px)] w-full" />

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
