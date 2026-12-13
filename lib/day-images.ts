import { DayImage } from "@/lib/itinerary";

/**
 * Free photos for itinerary cards, from Wikimedia Commons (openly licensed;
 * most licences require the credit we show under each photo).
 * Server-only: import from app/api/** only. Needs no API key.
 */

const API = "https://commons.wikimedia.org/w/api.php";
// Wikimedia asks automated clients to identify themselves.
const HEADERS = { "User-Agent": "india-trip-planner-workshop/0.1" };

function stripHtml(html: string) {
  return html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

type CommonsPage = {
  title: string;
  imageinfo?: {
    thumburl?: string;
    width: number;
    height: number;
    descriptionurl: string;
    extmetadata?: Record<string, { value: string } | undefined>;
  }[];
};

/** First landscape photo matching `search`, with its credit, or null. */
async function searchCommons(search: string): Promise<DayImage | null> {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: `${search} filetype:bitmap`,
    gsrnamespace: "6",
    gsrlimit: "8",
    prop: "imageinfo",
    iiprop: "url|size|extmetadata",
    iiurlwidth: "800",
    iiextmetadatafilter: "LicenseShortName|Artist|ObjectName",
  });
  const res = await fetch(`${API}?${params}`, {
    headers: HEADERS,
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    query?: { pages?: Record<string, CommonsPage & { index?: number }> };
  };
  const pages = Object.values(data.query?.pages ?? {}).sort(
    (a, b) => (a.index ?? 0) - (b.index ?? 0),
  );

  for (const page of pages) {
    const info = page.imageinfo?.[0];
    const meta = info?.extmetadata ?? {};
    const license = meta.LicenseShortName?.value;
    if (!info?.thumburl || !license || info.width < info.height) continue;
    const image = DayImage.safeParse({
      url: info.thumburl,
      title: stripHtml(meta.ObjectName?.value ?? page.title.replace(/^File:|\.\w+$/g, "")),
      source: info.descriptionurl,
      author: stripHtml(meta.Artist?.value ?? "") || "Wikimedia Commons",
      license: stripHtml(license),
    });
    if (image.success) return image.data;
  }
  return null;
}

/**
 * A beach, park, garden or lake photo for a city; if none, any photo of
 * the city; if that fails too (offline, rate limit), null.
 */
export async function findDayImage(city: string): Promise<DayImage | null> {
  try {
    return (
      (await searchCommons(`"${city}" (beach OR park OR garden OR lake)`)) ??
      (await searchCommons(`"${city}"`))
    );
  } catch {
    return null;
  }
}

/** One photo per distinct city, looked up in parallel. */
export async function findImagesForCities(cities: string[]) {
  const unique = [...new Set(cities)];
  const images = await Promise.all(unique.map(findDayImage));
  return Object.fromEntries(unique.map((city, i) => [city, images[i]]));
}
