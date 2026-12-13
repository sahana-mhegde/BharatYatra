/**
 * Search bar at the top of every page. A plain form that opens
 * /search?q=..., so it works without any browser JavaScript.
 */
export function SearchBar() {
  return (
    <form
      action="/search"
      role="search"
      className="flex gap-2 border-b border-slate-900/10 bg-white/70 px-4 py-3 backdrop-blur-sm"
    >
      <label htmlFor="site-search" className="sr-only">
        Search itineraries
      </label>
      <input
        id="site-search"
        name="q"
        type="search"
        placeholder="🔍 Search itineraries, e.g. Goa"
        className="min-w-0 flex-1 rounded-full border border-slate-900/15 bg-white px-4 py-2 text-sm text-slate-900 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-200"
      />
      <button
        type="submit"
        className="rounded-full bg-orange-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-orange-700"
      >
        Search
      </button>
    </form>
  );
}
