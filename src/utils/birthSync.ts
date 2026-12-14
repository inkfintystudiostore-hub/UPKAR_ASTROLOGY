import type { AyanamshaType, BirthData, DashaYearMode, MasaMode } from "../types/jyotish";

const VALID_AYANAMSHAS: AyanamshaType[] = [
  "Lahiri",
  "TrueChitra",
  "Raman",
  "KP",
  "Yukteswar",
  "FaganBradley",
  "PushyaPaksha",
  "Aryabhata",
  "SuryaSiddhanta",
  "Sayan",
];

export function daysInMonth(year: number, month: number): number {
  const y = Math.max(1800, Math.min(2200, Math.round(year) || 2000));
  const m = Math.max(1, Math.min(12, Math.round(month) || 1));
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/**
 * Canonicalize BirthData so the exact same numeric payload is sent to Rust/WASM
 * on every phone, tablet, and desktop regardless of OS locale or browser timezone.
 */
export function normalizeBirthData(b: BirthData): BirthData {
  const year = Math.max(1800, Math.min(2200, Math.round(Number(b.year) || 2000)));
  const month = Math.max(1, Math.min(12, Math.round(Number(b.month) || 1)));
  const maxD = daysInMonth(year, month);
  const day = Math.max(1, Math.min(maxD, Math.round(Number(b.day) || 1)));
  const hour = Math.max(0, Math.min(23, Math.round(Number(b.hour) || 0)));
  const minute = Math.max(0, Math.min(59, Math.round(Number(b.minute) || 0)));
  const second = Math.max(0, Math.min(59, Math.round(Number(b.second) || 0)));
  const latitude = Number(Math.max(-90, Math.min(90, Number.isFinite(b.latitude) ? b.latitude : 23.6739)).toFixed(4));
  const longitude = Number(Math.max(-180, Math.min(180, Number.isFinite(b.longitude) ? b.longitude : 86.9524)).toFixed(4));
  const tz_offset = Number(Math.max(-12, Math.min(14, Number.isFinite(b.tz_offset) ? b.tz_offset : 5.5)).toFixed(2));
  const altitude = Math.round(Number.isFinite(b.altitude) ? Number(b.altitude) : 0);
  const ayanamsha: AyanamshaType = VALID_AYANAMSHAS.includes(b.ayanamsha) ? b.ayanamsha : "Lahiri";
  const node_type: "Mean" | "True" = b.node_type === "True" ? "True" : "Mean";

  const dasha_year_mode: DashaYearMode =
    b.dasha_year_mode === "Solar365" || b.dasha_year_mode === "Savana360" || b.dasha_year_mode === "Calendar360"
      ? b.dasha_year_mode
      : b.dasha_year_days === 365.2425
        ? "Solar365"
        : "Calendar360";
  const dasha_year_days = dasha_year_mode === "Solar365" ? 365.2425 : 360;
  const masa_mode: MasaMode = b.masa_mode === "Amanta" ? "Amanta" : "Purnimanta";

  return {
    name: (b.name || "").trim() || "Native Chart",
    year,
    month,
    day,
    hour,
    minute,
    second,
    tz_offset,
    latitude,
    longitude,
    altitude,
    place:
      (b.place || "").trim() ||
      `${Math.abs(latitude).toFixed(4)}°${latitude >= 0 ? "N" : "S"}, ${Math.abs(longitude).toFixed(4)}°${longitude >= 0 ? "E" : "W"}`,
    ayanamsha,
    node_type,
    ...(b.horary_seed ? { horary_seed: b.horary_seed } : {}),
    sunrise_mode:
      b.sunrise_mode === "UpperLimbRefraction" || b.sunrise_mode === "CenterNoRefraction"
        ? b.sunrise_mode
        : "CenterRefraction",
    dasha_year_days,
    dasha_year_mode,
    masa_mode,
    sav_include_lagna: Boolean(b.sav_include_lagna),
    node_dignity_mode: b.node_dignity_mode === "Classical" ? "Classical" : "Neutral",
  };
}

/** Encode canonical BirthData into shareable URL query params so any device opens the exact same chart */
export function syncBirthToUrl(b: BirthData): void {
  try {
    const n = normalizeBirthData(b);
    const pad = (v: number) => String(v).padStart(2, "0");
    const params = new URLSearchParams(window.location.search);
    params.set("n", n.name);
    params.set("d", `${n.year}-${pad(n.month)}-${pad(n.day)}`);
    params.set("t", `${pad(n.hour)}:${pad(n.minute)}:${pad(n.second)}`);
    params.set("lat", String(n.latitude));
    params.set("lon", String(n.longitude));
    params.set("tz", String(n.tz_offset));
    params.set("p", n.place);
    params.set("ay", n.ayanamsha);
    params.set("nd", n.node_type);
    const next = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState({}, "", next);
  } catch {
    // ignore
  }
}

/** Decode canonical BirthData from URL query params if present */
export function decodeBirthFromUrl(): BirthData | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const d = params.get("d");
    const t = params.get("t");
    if (!d) return null;
    const [year, month, day] = d.split("-").map(Number);
    if (!year || !month || !day) return null;
    const [hour = 12, minute = 0, second = 0] = (t || "12:00:00").split(":").map(Number);
    const lat = Number(params.get("lat"));
    const lon = Number(params.get("lon"));
    const tz = Number(params.get("tz"));
    return normalizeBirthData({
      name: params.get("n") || "Native Chart",
      year,
      month,
      day,
      hour,
      minute,
      second,
      latitude: Number.isFinite(lat) ? lat : 23.6739,
      longitude: Number.isFinite(lon) ? lon : 86.9524,
      tz_offset: Number.isFinite(tz) ? tz : 5.5,
      altitude: 0,
      place: params.get("p") || "Asansol, India",
      ayanamsha: (params.get("ay") as AyanamshaType) || "Lahiri",
      node_type: params.get("nd") === "True" ? "True" : "Mean",
    });
  } catch {
    return null;
  }
}
