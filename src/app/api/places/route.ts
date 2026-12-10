import { errorResponse } from "@/lib/http";
import { rateLimit } from "@/lib/request-security";

import type { PlaceSuggestion } from "@/modules/travel/road-distance";
import {
  legacyPlaceSuggestions,
  validCoordinates,
} from "@/modules/travel/road-distance";

type CacheEntry = {
  expiresAt: number;
  places: PlaceSuggestion[];
};

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const cache = new Map<string, CacheEntry>();

function readCache(key: string) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.places;
}

function writeCache(key: string, places: PlaceSuggestion[]) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, places });
}

type PhotonFeature = {
  geometry?: { coordinates?: number[] };
  properties?: {
    name?: string;
    housenumber?: string;
    street?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
    countrycode?: string;
  };
};

function formatPhotonFeature(feature: PhotonFeature): PlaceSuggestion | null {
  const p = feature.properties;
  const coordinates = feature.geometry?.coordinates;
  if (!p || !validCoordinates(coordinates)) return null;
  if (p.countrycode && p.countrycode.toUpperCase() !== "VN") return null;
  const streetLine = [p.housenumber, p.street].filter(Boolean).join(" ").trim();
  const primary = (p.name || streetLine).trim();
  if (!primary) return null;
  const contextParts = [
    streetLine && streetLine !== primary ? streetLine : "",
    p.district,
    p.city || p.county || p.state,
  ].filter(Boolean);
  const uniqueContext = [...new Set(contextParts)];
  const detail = uniqueContext.join(", ");
  const label = detail ? `${primary}, ${detail}` : primary;
  return {
    label: label.slice(0, 280),
    detail: detail.slice(0, 180),
    coordinates,
  };
}

async function queryPhoton(query: string): Promise<PlaceSuggestion[]> {
  const url = new URL(
    process.env.PHOTON_SEARCH_URL || "https://photon.komoot.io/api/",
  );
  url.searchParams.set("q", query);
  url.searchParams.set("lat", "12.2388");
  url.searchParams.set("lon", "109.1967");
  url.searchParams.set("limit", "8");
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(2500),
  });
  if (!response.ok) return [];
  const data = (await response.json()) as { features?: PhotonFeature[] };
  const seen = new Set<string>();
  const results: PlaceSuggestion[] = [];
  for (const feature of data.features ?? []) {
    const item = formatPhotonFeature(feature);
    if (!item) continue;
    const key = item.label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    results.push(item);
    if (results.length >= 6) break;
  }
  return results;
}

export async function GET(request: Request) {
  try {
    await rateLimit(request, "places-autocomplete", 60, 60);
    const rawQuery = new URL(request.url).searchParams.get("q") || "";
    const query = rawQuery.trim().slice(0, 120);
    if (query.length < 2) {
      return Response.json({ places: [] });
    }
    const cacheKey = query.toLowerCase();
    const cached = readCache(cacheKey);
    if (cached) {
      return Response.json(
        { places: cached },
        { headers: { "Cache-Control": "private, max-age=120" } },
      );
    }

    let places: PlaceSuggestion[] = [];
    try {
      places = await queryPhoton(query);
    } catch {
      places = [];
    }
    if (!places.length) places = legacyPlaceSuggestions(query);
    writeCache(cacheKey, places);
    return Response.json(
      { places },
      { headers: { "Cache-Control": "private, max-age=120" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
