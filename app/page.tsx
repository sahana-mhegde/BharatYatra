import { IndiaBunting, IndiaSkyline } from "@/components/india-skyline";
import { RiddleButton } from "@/components/riddle-button";

type ChangelogEntry = {
  milestone: string;
  title: string;
  changes: string[];
};

// Newest first. Add an entry here each time you finish a milestone.
const changelog: ChangelogEntry[] = [
  {
    milestone: "M0",
    title: "Placeholder app live",
    changes: [
      "Next.js, TypeScript and Tailwind starter, deployed on Vercel",
      "Gemini API key kept on the server, checked by /api/health",
      "Model ID set in one place: lib/model.ts",
      "Shared project rules for AI coding assistants",
      "Colourful illustrated skyline of Indian landmarks on the landing page",
      "\"Ask me a riddle\" button to check the Gemini connection",
    ],
  },
];

export default function Home() {
  return (
    <main className="bg-paper relative flex flex-1 flex-col items-center overflow-hidden pt-28 pb-16 text-slate-900">
      {/* Bunting across the top of the page */}
      <IndiaBunting className="pointer-events-none absolute inset-x-0 top-0 h-[clamp(60px,7.5vw,120px)] w-full" />

      <header className="relative w-full max-w-3xl px-6 text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-orange-700">
          AI Developers Workshop
        </p>
        <h1 className="mt-4 bg-gradient-to-r from-orange-500 via-pink-600 to-violet-600 bg-clip-text text-5xl font-black tracking-tight text-transparent sm:text-6xl">
          India Trip Planner
        </h1>
        <p className="mt-4 text-lg text-slate-700">
          A multi-agent assistant that plans realistic trips across India.
        </p>
      </header>

      {/* Illustrated skyline in the middle of the page, full width */}
      <IndiaSkyline className="pointer-events-none mt-8 h-[clamp(200px,26vw,420px)] w-full" />

      <div className="relative w-full max-w-xl px-6 text-center">
        <p className="mt-10 inline-block rounded-full border border-slate-900/15 bg-white/60 px-5 py-2 text-sm backdrop-blur-sm">
          Coming soon: your trip planner
        </p>

        <RiddleButton />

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
