import Image from "next/image";
import { SLIDES } from "@/lib/slides";

export const metadata = { title: "Photo credits · India Trip Planner" };

/**
 * Credits for the homepage slideshow photos. Most of their licences
 * (CC BY-SA, GODL-India) require naming the photographer and licence.
 * Itinerary photos carry their credit on each day card.
 */
export default function CreditsPage() {
  return (
    <main className="bg-paper flex-1 px-6 py-10">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-bold text-slate-900">Photo credits</h1>
        <p className="mt-2 text-slate-700">
          The homepage photos come from Wikimedia Commons. Thank you to the
          photographers who share their work.
        </p>
        <ul className="mt-6 space-y-3">
          {SLIDES.map((s) => (
            <li
              key={s.src}
              className="flex items-center gap-4 rounded-xl border border-slate-900/10 bg-white/85 p-3"
            >
              <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg">
                <Image src={s.src} alt="" fill sizes="96px" className="object-cover" />
              </div>
              <div className="text-sm">
                <p className="font-medium text-slate-900">{s.title}</p>
                <p className="text-slate-600">
                  <a href={s.source} target="_blank" rel="noreferrer" className="underline">
                    {s.author}
                  </a>{" "}
                  ·{" "}
                  <a href={s.licenseUrl} target="_blank" rel="noreferrer" className="underline">
                    {s.license}
                  </a>
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
