import { DayImage } from "@/lib/itinerary";

/**
 * Free photos for itinerary cards, from Wikimedia Commons (openly licensed;
 * most licences require the credit we show under each photo).
 * Server-only: import from app/api/** only. Needs no API key.
 *
 * Each day's photo shows that day's main landmark (e.g. Vidhana Soudha for
 * a day in Bengaluru). If none is found, the card falls back to a photo of
 * a sight in the same city, and failing that shows no photo.
 */

const API = "https://commons.wikimedia.org/w/api.php";
// Wikimedia asks automated clients to identify themselves.
const HEADERS = { "User-Agent": "india-trip-planner-workshop/0.1" };

/**
 * Photos whose title, description or categories mention any of these are
 * never shown: we want attractive tourist photos, not garbage, slums,
 * accidents or building sites.
 */
const UNWANTED = [
  "garbage", "rubbish", "trash", "litter", "waste", "dump", "debris", "filth",
  "dirty", "sewage", "sewer", "drain", "gutter", "toilet", "urinal", "slum",
  "pollution", "polluted", "smog", "stagnant", "encroach", "pothole",
  "accident", "crash", "fire", "flood", "collapse", "demolition",
  "construction", "scaffold", "protest", "riot", "police", "dead", "death",
  "corpse", "funeral", "cremation", "blood", "injur", "beggar", "homeless",
  "traffic jam", "queue", "crowd", "poster", "graffiti", "damage", "vandal",
  "abandoned", "dilapidated", "nude", "naked",
];

/** Community-reviewed photo categories on Commons; these come first. */
const QUALITY = ["Quality images", "Featured pictures", "Valued images"];

// Words too general to identify a landmark or city on their own.
const GENERIC = new Set([
  "the", "and", "north", "south", "east", "west", "old", "new", "city",
  "temple", "museum", "fort", "palace", "park", "garden", "lake", "beach",
  "church", "mosque", "tomb", "gate", "market", "bazaar", "road", "street",
  "hill", "hills", "falls", "sri", "shri", "national", "government",
]);

/** True if `text` contains a distinctive word of `name` ("vidhana" for "Vidhana Soudha"). */
function mentions(text: string, name: string) {
  const haystack = text.toLowerCase();
  return name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2 && !GENERIC.has(word))
    .some((word) => haystack.includes(word));
}

function stripHtml(html: string) {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

type CommonsPage = {
  title: string;
  index?: number;
  imageinfo?: {
    thumburl?: string;
    width: number;
    height: number;
    descriptionurl: string;
    extmetadata?: Record<string, { value: string } | undefined>;
  }[];
};

/**
 * Clean, landscape photos matching `search` whose title names `mustMention`:
 * community-rated photos first, then in search order.
 */
async function searchCommons(search: string, mustMention: string): Promise<DayImage[]> {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: `${search} filetype:bitmap`,
    gsrnamespace: "6",
    gsrlimit: "20",
    prop: "imageinfo",
    iiprop: "url|size|extmetadata",
    iiurlwidth: "800",
    iiextmetadatafilter: "LicenseShortName|Artist|ObjectName|ImageDescription|Categories",
  });
  const res = await fetch(`${API}?${params}`, {
    headers: HEADERS,
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { query?: { pages?: Record<string, CommonsPage> } };
  const pages = Object.values(data.query?.pages ?? {}).sort(
    (a, b) => (a.index ?? 0) - (b.index ?? 0),
  );

  const found: { image: DayImage; rated: boolean }[] = [];
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    const meta = info?.extmetadata ?? {};
    const license = meta.LicenseShortName?.value;
    if (!info?.thumburl || !license || info.width < info.height * 1.1) continue;

    const title = stripHtml(meta.ObjectName?.value ?? page.title.replace(/^File:|\.\w+$/g, ""));
    const categories = meta.Categories?.value ?? "";
    const everything = [page.title, title, stripHtml(meta.ImageDescription?.value ?? ""), categories]
      .join(" ")
      .toLowerCase();

    if (UNWANTED.some((word) => everything.includes(word))) continue;
    if (!mentions(`${page.title} ${title}`, mustMention)) continue;

    const image = DayImage.safeParse({
      url: info.thumburl,
      title,
      source: info.descriptionurl,
      author: stripHtml(meta.Artist?.value ?? "") || "Wikimedia Commons",
      license: stripHtml(license),
    });
    if (image.success) {
      found.push({ image: image.data, rated: QUALITY.some((q) => categories.includes(q)) });
    }
  }
  // Stable sort: rated photos first, otherwise keep the search order.
  return found.sort((a, b) => Number(b.rated) - Number(a.rated)).map((f) => f.image);
}

async function safely(search: Promise<DayImage[]>) {
  try {
    return await search;
  } catch {
    return []; // offline, timeout or rate limit: no photo rather than an error
  }
}

/** Photos of one landmark, e.g. "Vidhana Soudha" in "Bengaluru". */
async function photosOfLandmark(landmark: string, city: string) {
  const photos = await safely(searchCommons(`"${landmark}" ${city}`, landmark));
  return photos.length > 0 ? photos : safely(searchCommons(`"${landmark}"`, landmark));
}

/** Fallback: photos of a city's sights, for days whose landmark found nothing. */
function photosOfCitySights(city: string) {
  return safely(
    searchCommons(
      `"${city}" (temple OR museum OR fort OR palace OR monument OR park OR garden OR lake OR beach)`,
      city,
    ),
  );
}

/**
 * A different photo for each day, keyed by day number ("1", "2", ...):
 * that day's landmark if possible, else an unused photo of a sight in the
 * same city, else null.
 */
export async function findImagesForDays(
  days: { day: number; city: string; landmark: string }[],
): Promise<Record<string, DayImage | null>> {
  const landmarkPhotos = await Promise.all(
    days.map((d) => photosOfLandmark(d.landmark, d.city)),
  );

  const used = new Set<string>();
  const result: Record<string, DayImage | null> = {};
  const needFallback: number[] = [];

  days.forEach((d, i) => {
    const photo = landmarkPhotos[i].find((p) => !used.has(p.url)) ?? null;
    if (photo) used.add(photo.url);
    else needFallback.push(i);
    result[String(d.day)] = photo;
  });

  if (needFallback.length > 0) {
    const cities = [...new Set(needFallback.map((i) => days[i].city))];
    const cityPhotos = new Map(
      await Promise.all(cities.map(async (c) => [c, await photosOfCitySights(c)] as const)),
    );
    for (const i of needFallback) {
      const photo = cityPhotos.get(days[i].city)?.find((p) => !used.has(p.url)) ?? null;
      if (photo) used.add(photo.url);
      result[String(days[i].day)] = photo;
    }
  }
  return result;
}
