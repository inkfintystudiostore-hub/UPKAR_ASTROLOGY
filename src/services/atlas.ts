import { getAutoTzOffset, OFFLINE_CITIES } from "../data/cities";

export interface AtlasLocation {
  name: string;
  state: string;
  country: string;
  lat: number;
  lon: number;
  alt: number;
  iana: string;
  /** Lowercased search key cached for <2ms filtering over 30,000+ cities */
  _key?: string;
}

// Compact tuple in public/atlas.json: [name, state, country, lat, lon, alt, iana]
type RawAtlasTuple = [string, string, string, number, number, number, string];

let atlasCache: AtlasLocation[] | null = null;
let atlasPromise: Promise<AtlasLocation[]> | null = null;

function fallbackList(): AtlasLocation[] {
  return OFFLINE_CITIES.map((c) => ({
    name: c.name,
    state: c.state,
    country: c.country,
    lat: c.lat,
    lon: c.lon,
    alt: 0,
    iana: c.iana || "Asia/Kolkata",
    _key: `${c.name} ${c.state} ${c.country}`.toLowerCase(),
  }));
}

export async function loadFullAtlas(): Promise<AtlasLocation[]> {
  if (atlasCache) return atlasCache;
  if (!atlasPromise) {
    atlasPromise = (async () => {
      try {
        const res = await fetch("/atlas.json");
        if (!res.ok) throw new Error(`Atlas HTTP ${res.status}`);
        const raw = (await res.json()) as RawAtlasTuple[];
        const parsed: AtlasLocation[] = raw.map(([name, state, country, lat, lon, alt, iana]) => ({
          name,
          state,
          country,
          lat,
          lon,
          alt,
          iana,
          _key: `${name} ${state} ${country}`.toLowerCase(),
        }));
        atlasCache = parsed;
        return parsed;
      } catch {
        const fb = fallbackList();
        atlasCache = fb;
        return fb;
      }
    })();
  }
  return atlasPromise;
}

export function getAtlasCount(): number {
  return atlasCache ? atlasCache.length : OFFLINE_CITIES.length;
}

export function searchAtlasSync(
  list: AtlasLocation[],
  query: string,
  limit = 20
): AtlasLocation[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    // Show top Indian + global cities by default
    const indiaTop = list.filter((c) => c.country === "India").slice(0, 8);
    const worldTop = list.filter((c) => c.country !== "India").slice(0, 6);
    return [...indiaTop, ...worldTop].slice(0, limit);
  }

  const tokens = q.split(/[\s,]+/).filter(Boolean);
  const startsWith: AtlasLocation[] = [];
  const contains: AtlasLocation[] = [];

  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const key = item._key || "";
    let match = true;
    for (let t = 0; t < tokens.length; t++) {
      if (!key.includes(tokens[t])) {
        match = false;
        break;
      }
    }
    if (!match) continue;

    if (item.name.toLowerCase().startsWith(tokens[0])) {
      startsWith.push(item);
      if (startsWith.length >= limit) break;
    } else if (contains.length < limit) {
      contains.push(item);
    }
  }

  return [...startsWith, ...contains].slice(0, limit);
}

/** Optional live OpenStreetMap Nominatim lookup for small villages not in cities15000 */
export async function searchVillageOnline(query: string): Promise<AtlasLocation[]> {
  const q = query.trim();
  if (!q) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=8&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Online lookup failed (${res.status})`);
  const items = (await res.json()) as Array<{
    display_name: string;
    lat: string;
    lon: string;
    address?: {
      city?: string;
      town?: string;
      village?: string;
      state?: string;
      country?: string;
      country_code?: string;
    };
  }>;

  return items.map((it) => {
    const addr = it.address || {};
    const name = addr.village || addr.town || addr.city || it.display_name.split(",")[0];
    const state = addr.state || "";
    const country = addr.country || "";
    const lat = Number(parseFloat(it.lat).toFixed(4));
    const lon = Number(parseFloat(it.lon).toFixed(4));
    const iana = addr.country_code === "in" ? "Asia/Kolkata" : "";
    return { name, state, country, lat, lon, alt: 0, iana };
  });
}

export function resolveTzForLocation(loc: AtlasLocation, year: number, month: number, day: number): number {
  if (loc.iana) {
    return getAutoTzOffset(loc.iana, Math.round((loc.lon / 15) * 2) / 2, year, month, day);
  }
  // Rough longitude-based timezone fallback (rounded to nearest 0.5 hr)
  return Math.round((loc.lon / 15) * 2) / 2;
}

export function formatCoordDms(val: number, isLat: boolean): string {
  const dir = isLat ? (val >= 0 ? "N" : "S") : val >= 0 ? "E" : "W";
  const abs = Math.abs(val);
  const d = Math.floor(abs);
  const mFloat = (abs - d) * 60;
  const m = Math.floor(mFloat);
  const s = Math.round((mFloat - m) * 60);
  return `${d}°${String(m).padStart(2, "0")}'${String(s).padStart(2, "0")}" ${dir}`;
}
