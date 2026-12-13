import Link from "next/link";
import { Suspense } from "react";
import { LastItinerary } from "@/components/last-itinerary";
import { MessageCard } from "@/components/message-card";

export const metadata = { title: "Search · India Trip Planner" };

/**
 * Search results: the last trip planned in this browser (saved in
 * localStorage by the Travel form), or a friendly "no itinerary yet".
 */
export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <Suspense fallback={<MessageCard icon="🔍" title="Searching…" />}>
      <SearchResult searchParams={searchParams} />
    </Suspense>
  );
}

async function SearchResult({
  searchParams,
}: {
  searchParams: PageProps<"/search">["searchParams"];
}) {
  const { q } = await searchParams;
  const query = (Array.isArray(q) ? q[0] : q)?.trim() ?? "";

  if (!query) {
    return (
      <MessageCard icon="🔍" title="What are you looking for?">
        <p>Type a place or trip in the search bar above, or plan a new trip.</p>
        <Link
          href="/plan"
          className="mt-5 inline-block rounded-full bg-amber-300 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-200"
        >
          🧳 Travel form
        </Link>
      </MessageCard>
    );
  }

  return <LastItinerary query={query} />;
}
