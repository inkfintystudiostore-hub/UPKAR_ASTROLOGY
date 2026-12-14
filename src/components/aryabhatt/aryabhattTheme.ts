import type { DashaPeriod, DivisionalChart } from "../../types/jyotish";
import type { AppLang } from "../../utils/i18n";

export type PlanetVisualStyle = "text" | "abbr" | "glyph" | "orb";

export const ARYA_PLANET_GLYPHS: Record<string, string> = {
  As: "AC",
  Su: "☉",
  Mo: "☽",
  Ma: "♂",
  Me: "☿",
  Ju: "♃",
  Ve: "♀",
  Sa: "♄",
  Ra: "☊",
  Ke: "☋",
};

export const ARYA_PLANET_COLORS: Record<string, string> = {
  As: "#D84315",
  Lagna: "#D84315",
  "Lagna (Asc)": "#D84315",
  Su: "#D84315",
  Sun: "#D84315",
  Mo: "#546E7A",
  Moon: "#546E7A",
  Ma: "#C62828",
  Mars: "#C62828",
  Me: "#2E7D32",
  Mercury: "#2E7D32",
  Ju: "#C27D00",
  Jupiter: "#C27D00",
  Ve: "#C2185B",
  Venus: "#C2185B",
  Sa: "#111111",
  Saturn: "#111111",
  Ra: "#1A237E",
  Rahu: "#1A237E",
  Ke: "#0277BD",
  Ketu: "#0277BD",
};

// Map 12 Rashis (Aries=0..Pisces=11) to their ruler's signature color
export const RASHI_LORD_COLORS: string[] = [
  "#C62828", // 0 Mesha -> Mars
  "#C2185B", // 1 Vrishabha -> Venus
  "#2E7D32", // 2 Mithuna -> Mercury
  "#546E7A", // 3 Karka -> Moon
  "#D84315", // 4 Simha -> Sun
  "#2E7D32", // 5 Kanya -> Mercury
  "#C2185B", // 6 Tula -> Venus
  "#C62828", // 7 Vrishchika -> Mars
  "#C27D00", // 8 Dhanu -> Jupiter
  "#111111", // 9 Makara -> Saturn
  "#111111", // 10 Kumbha -> Saturn
  "#C27D00", // 11 Meena -> Jupiter
];

const RASHI_SHORT_NAMES: Record<AppLang, string[]> = {
  en: ["Mesha", "Vrisha", "Mithuna", "Karka", "Simha", "Kanya", "Tula", "Vrishchika", "Dhanu", "Makara", "Kumbha", "Meena"],
  hi: ["मेष", "वृष", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुम्भ", "मीन"],
  bn: ["মেষ", "বৃষ", "মিথুন", "कर्কট", "সিংহ", "কন্যা", "তুলা", "বৃশ্চিক", "ধনু", "মকর", "কুম্ভ", "মীন"],
};
// Fix Bengali Karka typo cleanly below in constant
RASHI_SHORT_NAMES.bn[3] = "কর্কট";

const RASHI_ABBR_LABELS: Record<AppLang, string[]> = {
  en: ["Ari", "Tau", "Gem", "Can", "Leo", "Vir", "Lib", "Sco", "Sag", "Cap", "Aqu", "Pis"],
  hi: ["मे", "वृ", "मि", "क", "सिं", "कं", "तु", "वृश्चि", "ध", "म", "कु", "मी"],
  bn: ["মে", "বৃ", "মি", "ক", "সি", "ক", "তু", "বৃ", "ধ", "ম", "কু", "মী"],
};

const PLANET_COMPACT: Record<AppLang, Record<string, string>> = {
  en: {
    As: "Lagna",
    Su: "Sun",
    Mo: "Moon",
    Ma: "Mars",
    Me: "Merc",
    Ju: "Jup",
    Ve: "Ven",
    Sa: "Sat",
    Ra: "Rahu",
    Ke: "Ketu",
  },
  hi: {
    As: "लग्न",
    Su: "सूर्य",
    Mo: "चन्द्र",
    Ma: "मंगल",
    Me: "बुध",
    Ju: "गुरु",
    Ve: "शुक्र",
    Sa: "शनि",
    Ra: "राहु",
    Ke: "केतु",
  },
  bn: {
    As: "লগ্ন",
    Su: "রবি",
    Mo: "চন্দ্র",
    Ma: "মঙ্গল",
    Me: "বুধ",
    Ju: "গুরু",
    Ve: "শুক্র",
    Sa: "শনি",
    Ra: "রাহু",
    Ke: "কেতু",
  },
};

function normalizePlanetKey(raw: string): string {
  const s = raw.trim();
  if (s.startsWith("Lagna") || s === "As" || s === "Asc") return "As";
  if (s === "Su" || s === "Sun") return "Su";
  if (s === "Mo" || s === "Moon") return "Mo";
  if (s === "Ma" || s === "Mars") return "Ma";
  if (s === "Me" || s === "Merc" || s === "Mercury") return "Me";
  if (s === "Ju" || s === "Jup" || s === "Jupiter") return "Ju";
  if (s === "Ve" || s === "Ven" || s === "Venus") return "Ve";
  if (s === "Sa" || s === "Sat" || s === "Saturn") return "Sa";
  if (s === "Ra" || s === "Rahu") return "Ra";
  if (s === "Ke" || s === "Ketu") return "Ke";
  return s;
}

const RASHI_TO_INDEX: Record<string, number> = {
  aries: 0, mesha: 0, ar: 0,
  taurus: 1, vrishabha: 1, vrisha: 1, ta: 1,
  gemini: 2, mithuna: 2, ge: 2,
  cancer: 3, karka: 3, cn: 3,
  leo: 4, simha: 4, le: 4,
  virgo: 5, kanya: 5, vi: 5,
  libra: 6, tula: 6, li: 6,
  scorpio: 7, vrishchika: 7, sc: 7,
  sagittarius: 8, dhanu: 8, sg: 8,
  capricorn: 9, makara: 9, cp: 9,
  aquarius: 10, kumbha: 10, aq: 10,
  pisces: 11, meena: 11, pi: 11,
};

export function getPlanetColor(nameOrAbbr: string): string {
  const key = normalizePlanetKey(nameOrAbbr);
  if (ARYA_PLANET_COLORS[key]) return ARYA_PLANET_COLORS[key];
  const lower = nameOrAbbr.toLowerCase().split(" ")[0];
  if (lower in RASHI_TO_INDEX) {
    return RASHI_LORD_COLORS[RASHI_TO_INDEX[lower]];
  }
  return "#111111";
}

export function formatAryaPlanet(idOrName: string, lang: AppLang): string {
  const key = normalizePlanetKey(idOrName);
  if (PLANET_COMPACT[lang][key]) {
    return PLANET_COMPACT[lang][key];
  }
  const lower = idOrName.toLowerCase().split(" ")[0];
  if (lower in RASHI_TO_INDEX) {
    return RASHI_SHORT_NAMES[lang][RASHI_TO_INDEX[lower]];
  }
  return idOrName;
}

export function getPlanetAbbr(idOrName: string): string {
  return normalizePlanetKey(idOrName);
}

export function getPlanetGlyph(idOrName: string): string {
  const key = normalizePlanetKey(idOrName);
  return ARYA_PLANET_GLYPHS[key] || key;
}

export function formatPlanetByVisual(
  idOrName: string,
  lang: AppLang,
  visual: PlanetVisualStyle
): string {
  if (visual === "abbr") return getPlanetAbbr(idOrName);
  if (visual === "glyph") return getPlanetGlyph(idOrName);
  if (visual === "orb") return getPlanetAbbr(idOrName);
  return formatAryaPlanet(idOrName, lang);
}

export function formatAryaRashi(rashiIdx: number, lang: AppLang): string {
  const idx = ((rashiIdx % 12) + 12) % 12;
  return RASHI_SHORT_NAMES[lang][idx];
}

export function formatAryaRashiAbbr(rashiIdx: number, lang: AppLang): string {
  const idx = ((rashiIdx % 12) + 12) % 12;
  return RASHI_ABBR_LABELS[lang][idx];
}

/**
 * Formats ISO YYYY-MM-DD cleanly to DD/MM/YYYY without timezone shifts.
 */
export function formatDmyDate(isoDate: string): string {
  if (!isoDate) return "—";
  const clean = isoDate.trim().split(" ")[0];
  const parts = clean.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDmyDateTime(isoDateTime?: string, fallbackDate?: string): string {
  if (!isoDateTime) return fallbackDate ? formatDmyDate(fallbackDate) : "—";
  const [datePart, timePart] = isoDateTime.trim().split(" ");
  if (!timePart) return formatDmyDate(datePart);
  return `${formatDmyDate(datePart)} ${timePart}`;
}

export function formatSpeedDms(degPerDay: number): string {
  const abs = Math.abs(degPerDay);
  const d = Math.floor(abs);
  const mf = (abs - d) * 60;
  const m = Math.floor(mf);
  const s = Math.round((mf - m) * 60);
  const finalS = s === 60 ? 0 : s;
  const finalM = s === 60 ? m + 1 : m;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d)}:${p(finalM)}:${p(finalS)}`;
}

export function formatBalanceDasha(firstMd: DashaPeriod | undefined, lang: AppLang, yearDays = 360): string {
  if (!firstMd) return "—";
  const lord = formatAryaPlanet(firstMd.lord, lang);
  if (firstMd.balance_hms) {
    const m = firstMd.balance_hms.match(/^(\d+)y\s+(\d+)m\s+(\d+)d\s+(\d+:\d+:\d+)$/);
    if (m) {
      const [, y, mo, d, hms] = m;
      if (lang === "hi") return `${lord} ${y} व ${mo} मा ${d} दि ${hms}`;
      if (lang === "bn") return `${lord} ${y} ব ${mo} মা ${d} দি ${hms}`;
      return `${lord} ${y}y ${mo}m ${d}d ${hms}`;
    }
  }
  const totalYears = Math.max(0, firstMd.duration_years);
  const yrs = Math.floor(totalYears);
  const remMonths = (totalYears - yrs) * 12;
  const mos = Math.floor(remMonths);
  const days = Math.round((remMonths - mos) * (yearDays / 12));
  if (lang === "hi") return `${lord} ${yrs} व ${mos} मा ${days} दि`;
  if (lang === "bn") return `${lord} ${yrs} ব ${mos} মা ${days} দি`;
  return `${lord} ${yrs}y ${mos}m ${days}d`;
}

export function buildRotatedChart(
  base: DivisionalChart,
  newLagnaRashi: number,
  code: string,
  name: string,
  sanskritName: string
): DivisionalChart {
  return {
    ...base,
    code,
    name,
    sanskrit_name: sanskritName,
    lagna_rashi: ((newLagnaRashi % 12) + 12) % 12,
    placements: base.placements.filter((p) => p.abbr !== "As"),
  };
}
