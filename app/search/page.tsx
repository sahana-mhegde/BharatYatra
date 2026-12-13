import Link from "next/link";
import { Suspense } from "react";
import { MessageCard } from "@/components/message-card";

export const metadata = { title: "Search · India Trip Planner" };

/**
 * Search results. Itineraries aren't saved yet (see the M1 spec's
 * "Not now"), so every search gets a friendly "no itinerary yet".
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
        Type a place or trip in the search bar above.
      </MessageCard>
    );
  }

  return (
    <MessageCard icon="🧳" title="No itinerary yet">
      <p>
        We don&apos;t have an itinerary for &ldquo;{query}&rdquo; yet.
      </p>
      <Link
        href="/plan"
        className="mt-5 inline-block rounded-full bg-amber-300 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-200"
      >
        Plan one with the Travel form
      </Link>
    </MessageCard>
  );
}
