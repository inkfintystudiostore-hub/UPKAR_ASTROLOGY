import { getAutoTzOffset, OFFLINE_CITIES } from "../data/cities";

export interface AtlasLocation {
  name: string;
  state: string;
  country: string;
  lat: number;
  lon: number;
  alt: number;
  iana: string;
  source?: "offline" | "live";
  /** Lowercased search key cached for <3ms filtering */
  _key?: string;
}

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
    source: "offline",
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
          source: "offline",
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

export function searchAtlasSync(
  list: AtlasLocation[],
  query: string,
  limit = 15
): AtlasLocation[] {
  const q = query.trim().toLowerCase();
  if (!q) {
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

/**
 * Free, zero-key live village & small-town geocoder:
 * 1. Open-Meteo Geocoding API (millions of villages worldwide, returns exact elevation & IANA timezone!)
 * 2. Photon (Komoot OpenStreetMap) fallback for rural Indian gram panchayats, post offices & PIN codes
 */
export async function searchVillageOnline(
  query: string,
  signal?: AbortSignal
): Promise<AtlasLocation[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const results: AtlasLocation[] = [];
  const seen = new Set<string>();

  const pushUnique = (loc: AtlasLocation) => {
    const k = `${loc.name.toLowerCase()}|${loc.lat.toFixed(2)}|${loc.lon.toFixed(2)}`;
    if (!seen.has(k)) {
      seen.add(k);
      results.push(loc);
    }
  };

  // 1. Open-Meteo Geocoding (fast, CORS-friendly, includes elevation + IANA timezone)
  try {
    const omUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=en&format=json`;
    const res = await fetch(omUrl, { signal });
    if (res.ok) {
      const data = (await res.json()) as {
        results?: Array<{
          name: string;
          admin1?: string;
          admin2?: string;
          country?: string;
          latitude: number;
          longitude: number;
          elevation?: number;
          timezone?: string;
        }>;
      };
      for (const r of data.results || []) {
        pushUnique({
          name: r.name,
          state: r.admin1 || r.admin2 || "",
          country: r.country || "",
          lat: Number(r.latitude.toFixed(4)),
          lon: Number(r.longitude.toFixed(4)),
          alt: Math.round(r.elevation ?? 0),
          iana: r.timezone || "",
          source: "live",
        });
      }
    }
  } catch {
    // fallback to Photon below
  }

  // 2. Photon (OpenStreetMap) for tiny rural villages, localities & Indian PIN codes
  if (results.length < 6) {
    try {
      const phUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=8`;
      const res = await fetch(phUrl, { signal });
      if (res.ok) {
        const data = (await res.json()) as {
          features?: Array<{
            geometry: { coordinates: [number, number] };
            properties: {
              name?: string;
              city?: string;
              county?: string;
              state?: string;
              country?: string;
              countrycode?: string;
              postcode?: string;
            };
          }>;
        };
        for (const f of data.features || []) {
          const [lon, lat] = f.geometry.coordinates;
          const p = f.properties;
          const name = p.name || p.city || p.postcode || q;
          const state = [p.county, p.state].filter(Boolean).join(", ");
          const cc = (p.countrycode || "").toUpperCase();
          pushUnique({
            name,
            state,
            country: p.country || cc,
            lat: Number(lat.toFixed(4)),
            lon: Number(lon.toFixed(4)),
            alt: 0,
            iana: cc === "IN" ? "Asia/Kolkata" : "",
            source: "live",
          });
        }
      }
    } catch {
      // ignore offline errors cleanly
    }
  }

  return results.slice(0, 12);
}

export function resolveTzForLocation(loc: AtlasLocation, year: number, month: number, day: number): number {
  if (loc.iana) {
    return getAutoTzOffset(loc.iana, Math.round((loc.lon / 15) * 2) / 2, year, month, day);
  }
  if (loc.country === "India") return 5.5;
  return Math.round((loc.lon / 15) * 2) / 2;
}

export function formatCoordDms(val: number, isLat: boolean): string {
  const dir = isLat ? (val >= 0 ? "N" : "S") : val >= 0 ? "E" : "W";
  const abs = Math.abs(val);
  let d = Math.floor(abs);
  const mFloat = (abs - d) * 60;
  let m = Math.floor(mFloat);
  let s = Math.round((mFloat - m) * 60);
  if (s >= 60) {
    s = 0;
    m += 1;
    if (m >= 60) {
      m = 0;
      d += 1;
    }
  }
  return `${d}°${String(m).padStart(2, "0")}'${String(s).padStart(2, "0")}" ${dir}`;
}
