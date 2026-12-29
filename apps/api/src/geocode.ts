import type { GeocodeResult } from "@atlas/shared";

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const CACHE_LIMIT = 100;
const USER_AGENT = "AtlasTravelJournal/0.1 (local demo app)";

interface NominatimAddress {
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  county?: string;
  state?: string;
  country?: string;
}

interface NominatimResult {
  display_name?: string;
  name?: string;
  lat?: string;
  lon?: string;
  address?: NominatimAddress;
}

export interface GeocoderOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  /** Nominatim `accept-language` value ("en", "fa", …). Results are cached per language. */
  language?: string;
}

const cache = new Map<string, GeocodeResult[]>();

function pickName(result: NominatimResult): string {
  const address = result.address ?? {};
  const candidates = [
    result.name,
    address.city,
    address.town,
    address.village,
    address.municipality,
    address.county,
    address.state,
  ];
  const name = candidates.find((value) => typeof value === "string" && value.trim().length > 0);
  if (name) return name.trim();
  return (result.display_name ?? "Unknown place").split(",")[0]?.trim() ?? "Unknown place";
}

export async function geocodePlaces(query: string, options: GeocoderOptions = {}): Promise<GeocodeResult[]> {
  const language = options.language ?? "en";
  const cacheKey = `${language}:${query.trim().toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const fetchImpl = options.fetchImpl ?? fetch;
  const url = new URL(NOMINATIM_URL);
  url.searchParams.set("q", query.trim());
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("limit", "5");
  url.searchParams.set("accept-language", language);

  let response: Response;
  try {
    response = await fetchImpl(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(options.timeoutMs ?? 6000),
    });
  } catch {
    throw new Error("Geocoding service is unreachable");
  }

  if (!response.ok) {
    throw new Error(`Geocoding service responded with ${response.status}`);
  }

  const payload = (await response.json()) as unknown;
  if (!Array.isArray(payload)) {
    throw new Error("Geocoding service returned an unexpected response");
  }

  const results: GeocodeResult[] = [];
  for (const item of payload as NominatimResult[]) {
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    results.push({
      name: pickName(item),
      displayName: item.display_name ?? pickName(item),
      country: item.address?.country ?? "",
      lat: Math.round(lat * 1e6) / 1e6,
      lng: Math.round(lng * 1e6) / 1e6,
    });
  }

  if (cache.size >= CACHE_LIMIT) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(cacheKey, results);
  return results;
}
