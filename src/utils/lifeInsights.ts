import type { ChartCalculationResponse, PlanetPosition, PredictionResponse } from "../types/jyotish";
import { localizeDignity, localizePlanet, localizeRashi, type AppLang } from "./i18n";

const RASHI_LORD_IDX = [2, 5, 3, 1, 0, 3, 5, 2, 4, 6, 6, 4]; // 0=Sun..6=Saturn
const PLANET_NAMES = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];
const RASHI_SHORT = ["Ari", "Tau", "Gem", "Can", "Leo", "Vir", "Lib", "Sco", "Sag", "Cap", "Aqu", "Pis"];

export function getSavThresholds(savTotal?: number): {
  high: number;
  low: number;
  avg: number;
  balancedMin: number;
} {
  // 386-bindu SAV includes Lagna BAV (+49 across 12 signs, ~32.2 avg) vs 337-bindu (~28.1 avg)
  if ((savTotal ?? 386) > 350) {
    return { high: 34, low: 28, avg: 32, balancedMin: 29 };
  }
  return { high: 30, low: 24, avg: 28, balancedMin: 25 };
}

export interface DoshaScanItem {
  name: string;
  status: "Clear" | "Cancelled" | "Mild" | "Active";
  summary: string;
  remedy: string;
}

export interface GemstoneRec {
  role: string;
  planet: string;
  gem: string;
  sanskrit: string;
  metal: string;
  finger: string;
  day: string;
  mantra: string;
  reason: string;
}

export interface RemedyPlan {
  ishta_devata: string;
  ishta_basis: string;
  gemstones: GemstoneRec[];
  avoid_gems: string[];
  mantras_and_upayas: { title: string; detail: string }[];
}

export interface LifeBlueprint {
  id: "career" | "marriage" | "wealth";
  title: string;
  score: number;
  headline: string;
  highlights: string[];
  guidance: string;
  timing: string;
}

function normDeg(d: number): number {
  const m = d % 360;
  return m < 0 ? m + 360 : m;
}

function houseFrom(baseRashi: number, targetRashi: number): number {
  return ((targetRashi + 12 - baseRashi) % 12) + 1;
}

function jupiterAspects(jupRashi: number, targetRashi: number): boolean {
  const h = houseFrom(jupRashi, targetRashi);
  return h === 1 || h === 5 || h === 7 || h === 9;
}

const GEM_CATALOG: Record<
  string,
  { gem: string; sanskrit: string; metal: string; finger: string; day: string; mantra: string; dana: string }
> = {
  Sun: {
    gem: "Ruby",
    sanskrit: "Manikya",
    metal: "Gold / Copper",
    finger: "Ring Finger (Right)",
    day: "Sunday morning (Sun Hora)",
    mantra: "Om Hram Hreem Hroum Sah Suryaya Namah (108x)",
    dana: "Offer water to rising Sun (Surya Arghya); donate wheat or jaggery on Sundays.",
  },
  Moon: {
    gem: "Natural Pearl",
    sanskrit: "Moti",
    metal: "Silver",
    finger: "Little Finger (Right)",
    day: "Monday morning (Moon Hora)",
    mantra: "Om Shram Shreem Shroum Sah Chandraya Namah (108x)",
    dana: "Donate white rice or milk on Mondays; practice evening breathwork.",
  },
  Mars: {
    gem: "Red Coral",
    sanskrit: "Moonga",
    metal: "Gold / Copper",
    finger: "Ring Finger (Right)",
    day: "Tuesday morning (Mars Hora)",
    mantra: "Om Kram Kreem Kroum Sah Bhaumaya Namah (108x)",
    dana: "Recite Hanuman Chalisa on Tuesdays; donate red lentils (masoor dal).",
  },
  Mercury: {
    gem: "Emerald",
    sanskrit: "Panna",
    metal: "Gold / Silver",
    finger: "Little Finger (Right)",
    day: "Wednesday morning (Mercury Hora)",
    mantra: "Om Bram Breem Broum Sah Budhaya Namah (108x)",
    dana: "Donate green moong dal or books/stationery to students on Wednesdays.",
  },
  Jupiter: {
    gem: "Yellow Sapphire",
    sanskrit: "Pukhraj",
    metal: "Gold",
    finger: "Index Finger (Right)",
    day: "Thursday morning (Jupiter Hora)",
    mantra: "Om Gram Greem Groum Sah Gurave Namah (108x)",
    dana: "Respect teachers/elders; donate yellow sweets, turmeric, or chana dal on Thursdays.",
  },
  Venus: {
    gem: "Diamond / White Sapphire",
    sanskrit: "Heera / Safed Pukhraj",
    metal: "Platinum / Silver / White Gold",
    finger: "Middle or Ring Finger",
    day: "Friday morning (Venus Hora)",
    mantra: "Om Dram Dreem Droum Sah Shukraya Namah (108x)",
    dana: "Donate white clothes, curd, or sweets on Fridays; cultivate artistic harmony.",
  },
  Saturn: {
    gem: "Blue Sapphire (Trial Only)",
    sanskrit: "Neelam (or Amethyst)",
    metal: "Silver / Panchdhatu",
    finger: "Middle Finger (Right)",
    day: "Saturday evening (Saturn Hora)",
    mantra: "Om Pram Preem Proum Sah Shanaischaraya Namah (108x)",
    dana: "Serve elderly/workers; donate black sesame or mustard oil on Saturdays.",
  },
  Rahu: {
    gem: "Hessonite (Only on Consult)",
    sanskrit: "Gomed",
    metal: "Silver",
    finger: "Middle Finger",
    day: "Saturday evening",
    mantra: "Om Bhram Bhreem Bhroum Sah Rahave Namah (108x)",
    dana: "Feed birds/strays; donate blankets or urad dal on Saturdays.",
  },
  Ketu: {
    gem: "Cat's Eye (Only on Consult)",
    sanskrit: "Lehsunia",
    metal: "Silver",
    finger: "Little or Middle Finger",
    day: "Tuesday / Thursday",
    mantra: "Om Stram Streem Stroum Sah Ketave Namah (108x)",
    dana: "Worship Lord Ganesha; donate multi-colored cloth or sesame.",
  },
};

export function scanDoshas(chart: ChartCalculationResponse): DoshaScanItem[] {
  const lagnaR = chart.lagna.rashi;
  const sun = chart.planets[0];
  const moon = chart.planets[1];
  const mars = chart.planets[2];
  const jup = chart.planets[4];
  const ven = chart.planets[5];
  const sat = chart.planets[6];
  const rahu = chart.planets[7];
  const ketu = chart.planets[8];

  const items: DoshaScanItem[] = [];

  // 1. Manglik / Kuja Dosha (3-Chart + Classical Bhanga)
  const mhL = mars.house;
  const mhM = houseFrom(moon.rashi, mars.rashi);
  const mhV = houseFrom(ven.rashi, mars.rashi);
  const isKuja = (h: number) => [1, 2, 4, 7, 8, 12].includes(h);
  const hasKuja = isKuja(mhL) || isKuja(mhM) || isKuja(mhV);
  const kujaCancelReasons: string[] = [];
  if (hasKuja) {
    if ([0, 7, 9].includes(mars.rashi)) kujaCancelReasons.push(`Mars is ${mars.dignity} in ${RASHI_SHORT[mars.rashi]}`);
    if ([4, 10].includes(mars.rashi)) kujaCancelReasons.push(`Mars in ${RASHI_SHORT[mars.rashi]} (classical exemption)`);
    if (jupiterAspects(jup.rashi, mars.rashi)) kujaCancelReasons.push("Jupiter aspects/conjoins Mars");
  }
  items.push({
    name: "Manglik (Kuja) Dosha",
    status: !hasKuja ? "Clear" : kujaCancelReasons.length > 0 ? "Cancelled" : isKuja(mhL) ? "Active" : "Mild",
    summary: !hasKuja
      ? `Clear — Mars in H${mhL} (Lagna), H${mhM} (Moon), H${mhV} (Venus).`
      : kujaCancelReasons.length > 0
        ? `Present (Mars H${mhL} Lagna / H${mhM} Moon), but cancelled by Parihara: ${kujaCancelReasons.join("; ")}.`
        : `Mars in H${mhL} (Lagna), H${mhM} (Moon), H${mhV} (Venus) — high passion & drive; check partner's Manglik balance in Matching.`,
    remedy: "Recite Hanuman Chalisa on Tuesdays and practice calm, patient communication in close partnerships.",
  });

  // 2. Kaal Sarp Dosha (all 7 planets strictly between Rahu & Ketu)
  const rahuLon = rahu.longitude;
  const ketuLon = ketu.longitude;
  const spanRK = normDeg(ketuLon - rahuLon);
  const allBetweenRK = chart.planets.slice(0, 7).every((p) => {
    const d = normDeg(p.longitude - rahuLon);
    return d > 0.5 && d < spanRK - 0.5;
  });
  const allBetweenKR = chart.planets.slice(0, 7).every((p) => {
    const d = normDeg(p.longitude - ketuLon);
    return d > 0.5 && d < normDeg(rahuLon - ketuLon) - 0.5;
  });
  const ksNames = [
    "Anant", "Kulik", "Vasuki", "Shankhpal", "Padma", "Mahapadma",
    "Takshak", "Karkotak", "Shankhachur", "Ghatak", "Vishdhar", "Sheshnag",
  ];
  const hasKs = allBetweenRK || allBetweenKR;
  items.push({
    name: "Kaal Sarp Dosha",
    status: hasKs ? "Active" : "Clear",
    summary: hasKs
      ? `${ksNames[(rahu.house - 1) % 12]} Kaal Sarp Yoga — all 7 planets hemmed between Rahu (H${rahu.house}) and Ketu (H${ketu.house}); intense focus and late-blooming breakthroughs.`
      : "Clear — planets are distributed across both sides of the Rahu–Ketu axis.",
    remedy: "Chant Maha Mrityunjaya or Om Namah Shivaya; maintain structured routines and avoid impulsive shortcuts.",
  });

  // 3. Pitra Dosha (Sun/Moon with Rahu/Ketu or 9th house afflicted)
  const h9Rashi = (lagnaR + 8) % 12;
  const l9 = chart.planets[RASHI_LORD_IDX[h9Rashi]];
  const sunAfflicted = sun.rashi === rahu.rashi || sun.rashi === ketu.rashi || sun.rashi === sat.rashi;
  const ninthAfflicted = rahu.rashi === h9Rashi || ketu.rashi === h9Rashi || l9.rashi === rahu.rashi || l9.rashi === ketu.rashi;
  const pitraJupSave = jupiterAspects(jup.rashi, h9Rashi) || jupiterAspects(jup.rashi, sun.rashi);
  items.push({
    name: "Pitra Dosha",
    status: !sunAfflicted && !ninthAfflicted ? "Clear" : pitraJupSave ? "Mild" : "Active",
    summary:
      !sunAfflicted && !ninthAfflicted
        ? "Clear — Sun and 9th house of lineage are free from nodal affliction."
        : pitraJupSave
          ? "Mild ancestral karma indicator, strongly softened by Jupiter's protective aspect."
          : "Indicated via Sun/9th-house nodal or Saturn link — calls for honoring elders and ancestral gratitude.",
    remedy: "Offer Surya Arghya, feed crows/needy on Amavasya, and honor parents and ancestors.",
  });

  // 4. Kemadruma Yoga (Moon isolated in 2nd/12th)
  const flanking = chart.planets.slice(2, 7).some((p) => {
    const h = houseFrom(moon.rashi, p.rashi);
    return h === 2 || h === 12;
  });
  const kendraSupport = chart.planets.slice(2, 7).some((p) => {
    const hM = houseFrom(moon.rashi, p.rashi);
    return [1, 4, 7, 10].includes(hM) || [1, 4, 7, 10].includes(p.house);
  });
  items.push({
    name: "Kemadruma Dosha",
    status: flanking ? "Clear" : kendraSupport ? "Cancelled" : "Active",
    summary: flanking
      ? "Clear — planets flank the 2nd or 12th from Moon, giving emotional and material support."
      : kendraSupport
        ? "Cancelled (Kemadruma Bhanga) — planets in Kendras from Lagna/Moon neutralize isolation."
        : "Active — Moon lacks flanking planets; builds self-reliance but benefits from strong community & mindfulness.",
    remedy: "Worship Lord Shiva on Mondays, stay connected with supportive mentors, and wear Silver.",
  });

  // 5. Grahan Dosha (Sun or Moon with Rahu/Ketu)
  const sunGrahan = sun.rashi === rahu.rashi || sun.rashi === ketu.rashi;
  const moonGrahan = moon.rashi === rahu.rashi || moon.rashi === ketu.rashi;
  const hasGrahan = sunGrahan || moonGrahan;
  const grahanSoft =
    (sunGrahan && jupiterAspects(jup.rashi, sun.rashi)) ||
    (moonGrahan && jupiterAspects(jup.rashi, moon.rashi));
  items.push({
    name: "Grahan Dosha",
    status: !hasGrahan ? "Clear" : grahanSoft ? "Mild" : "Active",
    summary: !hasGrahan
      ? "Clear — neither Sun nor Moon is eclipsed by Rahu or Ketu."
      : `${sunGrahan ? "Surya" : ""}${sunGrahan && moonGrahan ? " & " : ""}${moonGrahan ? "Chandra" : ""} Grahan Yoga${grahanSoft ? " (mitigated by Jupiter's aspect)" : ""} — heightened ambition or emotional intensity.`,
    remedy: "Meditation, Gayatri Mantra at sunrise, and charity on eclipses/Amavasya.",
  });

  // 6. Guru Chandal Yoga (Jupiter with Rahu/Ketu)
  const hasGc = jup.rashi === rahu.rashi || jup.rashi === ketu.rashi;
  const gcCancel = hasGc && ["Exalted", "Own Sign", "Moolatrikona"].includes(jup.dignity);
  items.push({
    name: "Guru Chandal Yoga",
    status: !hasGc ? "Clear" : gcCancel ? "Cancelled" : "Active",
    summary: !hasGc
      ? "Clear — Jupiter is free from Rahu/Ketu conjunction."
      : gcCancel
        ? `Present in ${RASHI_SHORT[jup.rashi]} but cancelled by Jupiter's strong dignity (${jup.dignity}) — unconventional wisdom.`
        : `Jupiter conjunct ${jup.rashi === rahu.rashi ? "Rahu" : "Ketu"} in H${jup.house} — independent thinker; stay grounded in ethics and mentorship.`,
    remedy: "Recite Vishnu Sahasranama or Guru mantra on Thursdays and seek trusted mentors.",
  });

  return items;
}

export function computeRemedies(chart: ChartCalculationResponse): RemedyPlan {
  const lagnaR = chart.lagna.rashi;

  // Ishta Devata: 12th from Karakamsa in Navamsha (D-9)
  const kkRashi = chart.jaimini.karakamsa_rashi;
  const twelfthFromKk = (kkRashi + 11) % 12;
  const d9 = chart.vargas.find((v) => v.code === "D9");
  const occupants12 = (d9?.placements || []).filter(
    (pl) => pl.id !== "Asc" && pl.rashi === twelfthFromKk
  );
  let ishtaPlanet = PLANET_NAMES[RASHI_LORD_IDX[twelfthFromKk]];
  let ishtaBasis = `Lord of 12th from Karakamsa (${RASHI_SHORT[twelfthFromKk]}) in D-9`;
  if (occupants12.length > 0) {
    ishtaPlanet =
      chart.planets.find((p) => p.abbr === occupants12[0].abbr || p.id === occupants12[0].id)?.name ||
      ishtaPlanet;
    ishtaBasis = `${ishtaPlanet} occupying 12th from Karakamsa (${RASHI_SHORT[twelfthFromKk]}) in D-9`;
  }
  const deityMap: Record<string, string> = {
    Sun: "Lord Shiva / Sri Rama",
    Moon: "Maa Gauri / Parvati / Sri Krishna",
    Mars: "Lord Hanuman / Kartikeya",
    Mercury: "Lord Maha Vishnu",
    Jupiter: "Lord Vishnu / Dakshinamurti",
    Venus: "Maa Mahalakshmi",
    Saturn: "Lord Shiva / Hanuman / Narayana",
    Rahu: "Maa Durga",
    Ketu: "Lord Ganesha",
  };
  const ishta_devata = deityMap[ishtaPlanet] || "Lord Maha Vishnu";

  // Classical Gemstone Advisor: Life Stone (1L), Lucky Stone (9L), Benefic Stone (5L)
  const ownedBy = (pIdx: number): number[] =>
    Array.from({ length: 12 }, (_, h) => h + 1).filter(
      (h) => RASHI_LORD_IDX[(lagnaR + h - 1) % 12] === pIdx
    );

  const candidates: { role: string; pIdx: number; reason: string }[] = [
    { role: "Life Stone (Lagna Lord)", pIdx: RASHI_LORD_IDX[lagnaR], reason: "Strengthens health, vitality, confidence & overall life path (1st house lord)." },
    { role: "Lucky Stone (Bhagya Lord)", pIdx: RASHI_LORD_IDX[(lagnaR + 8) % 12], reason: "Activates fortune, dharma, mentors & long-term grace (9th house lord)." },
    { role: "Benefic Stone (Trikona Lord)", pIdx: RASHI_LORD_IDX[(lagnaR + 4) % 12], reason: "Enhances intellect, creativity, investments & emotional joy (5th house lord)." },
  ];

  const seenIdx = new Set<number>();
  const gemstones: GemstoneRec[] = [];
  for (const c of candidates) {
    if (seenIdx.has(c.pIdx)) continue;
    seenIdx.add(c.pIdx);
    const owns = ownedBy(c.pIdx);
    const isDusthanaOnly = owns.some((h) => [6, 8, 12].includes(h)) && !owns.includes(1);
    if (isDusthanaOnly && c.role.includes("Benefic")) continue;
    const pName = PLANET_NAMES[c.pIdx];
    const g = GEM_CATALOG[pName];
    if (!g) continue;
    gemstones.push({
      role: c.role,
      planet: pName,
      gem: g.gem,
      sanskrit: g.sanskrit,
      metal: g.metal,
      finger: g.finger,
      day: g.day,
      mantra: g.mantra,
      reason: c.reason,
    });
  }

  // Contraindicated stones (6th, 8th, 12th lords not owning Lagna/Trikona)
  const avoidSet = new Set<string>();
  for (const hOff of [5, 7, 11]) {
    const idx = RASHI_LORD_IDX[(lagnaR + hOff) % 12];
    const owns = ownedBy(idx);
    if (!owns.includes(1) && !owns.includes(5) && !owns.includes(9)) {
      const pName = PLANET_NAMES[idx];
      const g = GEM_CATALOG[pName];
      if (g) avoidSet.add(`${g.gem} (${pName} — H${hOff + 1} lord)`);
    }
  }

  // Active Mahadasha + weakest Shadbala planet Upayas
  const mdName = chart.active_dasha_chain.mahadasha;
  const mdGem = GEM_CATALOG[mdName];
  const weakestSb = [...chart.shadbala].sort((a, b) => a.ratio - b.ratio)[0];
  const weakGem = weakestSb ? GEM_CATALOG[weakestSb.planet] : null;

  const mantras_and_upayas: { title: string; detail: string }[] = [
    {
      title: `Ishta Devata Worship — ${ishta_devata}`,
      detail: `Derived from ${ishtaBasis}. Daily remembrance or 5-minute prayer to ${ishta_devata} aligns spiritual protection and inner clarity.`,
    },
  ];
  if (mdGem) {
    mantras_and_upayas.push({
      title: `Active ${mdName} Mahadasha Upaya`,
      detail: `${mdGem.mantra}. ${mdGem.dana}`,
    });
  }
  if (weakestSb && weakGem && weakestSb.planet !== mdName) {
    mantras_and_upayas.push({
      title: `Support for ${weakestSb.planet} (Shadbala ${weakestSb.ratio.toFixed(2)}x)`,
      detail: `${weakGem.dana}`,
    });
  }

  return {
    ishta_devata,
    ishta_basis: ishtaBasis,
    gemstones,
    avoid_gems: Array.from(avoidSet),
    mantras_and_upayas,
  };
}

export function buildLifeReports(chart: ChartCalculationResponse): LifeBlueprint[] {
  const lagnaR = chart.lagna.rashi;
  const d9 = chart.vargas.find((v) => v.code === "D9");
  const d10 = chart.vargas.find((v) => v.code === "D10");
  const d4 = chart.vargas.find((v) => v.code === "D4");

  const planetDigScore = (p: PlanetPosition) => {
    switch (p.dignity) {
      case "Exalted":
      case "Moolatrikona":
        return 14;
      case "Own Sign":
        return 11;
      case "Friend":
        return 6;
      case "Enemy":
        return -5;
      case "Debilitated":
        return -10;
      default:
        return 2;
    }
  };

  const savTh = getSavThresholds(chart.ashtakavarga.sav_total);

  // 1. Career & Business Blueprint
  const h10R = (lagnaR + 9) % 12;
  const l10 = chart.planets[RASHI_LORD_IDX[h10R]];
  const amk = chart.planets.find((p) => p.karaka === "AmK") || l10;
  const h10Sav = chart.ashtakavarga.sav[h10R];
  const kpCareer = chart.kp.topic_evaluations.find((t) => t.topic.includes("Career"));
  const d10L10 = d10?.placements.find((pl) => pl.abbr === l10.abbr);
  const careerScore = Math.max(
    35,
    Math.min(
      96,
      62 +
        planetDigScore(l10) +
        (h10Sav >= savTh.high ? 8 : h10Sav <= savTh.low ? -6 : 0) +
        ([1, 4, 5, 7, 9, 10, 11].includes(l10.house) ? 6 : -4)
    )
  );
  const bizLean = [7, 11, 2, 10].includes(l10.house) || [7, 11, 10].includes(amk.house);

  // 2. Marriage & Relationship Blueprint
  const h7R = (lagnaR + 6) % 12;
  const l7 = chart.planets[RASHI_LORD_IDX[h7R]];
  const ven = chart.planets[5];
  const dk = chart.planets.find((p) => p.karaka === "DK") || ven;
  const ul = chart.jaimini.arudhas.find((a) => a.code.includes("UL"));
  const h7Sav = chart.ashtakavarga.sav[h7R];
  const kpMarriage = chart.kp.topic_evaluations.find((t) => t.topic.includes("Marriage"));
  const d9L7 = d9?.placements.find((pl) => pl.abbr === l7.abbr);
  const marriageScore = Math.max(
    35,
    Math.min(
      96,
      60 +
        planetDigScore(l7) +
        Math.round(planetDigScore(ven) / 2) +
        (h7Sav >= savTh.high ? 6 : h7Sav <= savTh.low ? -5 : 0)
    )
  );

  // 3. Wealth & Property Blueprint
  const h2R = (lagnaR + 1) % 12;
  const h11R = (lagnaR + 10) % 12;
  const h4R = (lagnaR + 3) % 12;
  const l2 = chart.planets[RASHI_LORD_IDX[h2R]];
  const l11 = chart.planets[RASHI_LORD_IDX[h11R]];
  const l4 = chart.planets[RASHI_LORD_IDX[h4R]];
  const d4L4 = d4?.placements.find((pl) => pl.abbr === l4.abbr);
  const dhanaCount = chart.yogas.filter((y) => y.category === "Dhana" || y.category === "Rajayoga").length;
  const kpProp = chart.kp.topic_evaluations.find((t) => t.topic.includes("Property"));
  const wealthScore = Math.max(
    35,
    Math.min(
      96,
      58 +
        Math.round((planetDigScore(l2) + planetDigScore(l11)) / 2) +
        Math.min(12, dhanaCount * 4) +
        (chart.ashtakavarga.sav[h11R] >= savTh.high ? 6 : 0)
    )
  );

  return [
    {
      id: "career",
      title: "Career & Business Blueprint",
      score: careerScore,
      headline: bizLean
        ? "Strong leadership, enterprise & independent growth potential"
        : "Structured institutional authority, mastery & steady elevation",
      highlights: [
        `10th Lord ${l10.name} in House ${l10.house} (${l10.dignity})${d10L10 ? ` · D-10 ${d10L10.dignity}` : ""}`,
        `Amatyakaraka (Career Significator): ${amk.name} in House ${amk.house} (${amk.rashi_name})`,
        `10th House Ashtakavarga: ${h10Sav} SAV bindus (${h10Sav >= savTh.high ? "High support" : h10Sav >= savTh.balancedMin ? "Balanced" : "Requires extra effort"})`,
        kpCareer ? `KP 10th Cusp Promise: ${kpCareer.promise} (Sub-Lord: ${kpCareer.sub_lord})` : "",
      ].filter(Boolean),
      guidance: `Lean into ${l10.name} and ${amk.name} strengths — ${chart.character.career_inclinations.slice(0, 3).join(", ")}.`,
      timing: kpCareer?.timing_window || `Active under ${chart.active_dasha_chain.mahadasha}–${chart.active_dasha_chain.antardasha}`,
    },
    {
      id: "marriage",
      title: "Marriage & Partnership Blueprint",
      score: marriageScore,
      headline: `${chart.character.relationship_style}`,
      highlights: [
        `7th Lord ${l7.name} in House ${l7.house} (${l7.dignity})${d9L7 ? ` · D-9 ${d9L7.dignity}` : ""}`,
        `Darakaraka (Spouse Significator): ${dk.name} in House ${dk.house} · Venus in H${ven.house} (${ven.dignity})`,
        ul ? `Upapada Lagna (UL): ${ul.rashi_name} (House ${ul.house_from_lagna} from Lagna)` : "",
        kpMarriage ? `KP 7th Cusp Promise: ${kpMarriage.promise} (Sub-Lord: ${kpMarriage.sub_lord})` : "",
      ].filter(Boolean),
      guidance: "Always pair individual 7th/D-9 promise with our 36-point + 3-chart Manglik Matchmaking tab before finalizing.",
      timing: kpMarriage?.timing_window || `Active under ${chart.active_dasha_chain.mahadasha}–${chart.active_dasha_chain.antardasha}`,
    },
    {
      id: "wealth",
      title: "Wealth, Investments & Property",
      score: wealthScore,
      headline:
        dhanaCount >= 2
          ? `${dhanaCount} Rajayoga / Dhana Yoga combinations supporting long-term prosperity`
          : "Steady wealth accumulation through disciplined compounding & skill equity",
      highlights: [
        `2nd Lord ${l2.name} (H${l2.house}, ${l2.dignity}) · 11th Lord ${l11.name} (H${l11.house}, ${l11.dignity})`,
        `4th Lord of Property: ${l4.name} in H${l4.house} (${l4.dignity})${d4L4 ? ` · D-4 ${d4L4.dignity}` : ""}`,
        `SAV Bindus — Wealth (H2): ${chart.ashtakavarga.sav[h2R]} · Gains (H11): ${chart.ashtakavarga.sav[h11R]} · Home (H4): ${chart.ashtakavarga.sav[h4R]}`,
        kpProp ? `KP Property Promise: ${kpProp.promise} (Sub-Lord: ${kpProp.sub_lord})` : "",
      ].filter(Boolean),
      guidance: "Prioritize long-term assets during Jupiter/Yogakaraka periods and avoid speculative leverage during 6/8/12 Antardashas.",
      timing: kpProp?.timing_window || `Active under ${chart.active_dasha_chain.mahadasha}–${chart.active_dasha_chain.antardasha}`,
    },
  ];
}

export interface WhyNowSynthesis {
  title: string;
  summary: string;
  triggers: { label: string; detail: string; tone: "good" | "warn" | "neutral" }[];
}

export function buildWhyNowSynthesis(
  chart: ChartCalculationResponse,
  pred: PredictionResponse | null,
  lang: AppLang = "en"
): WhyNowSynthesis {
  const L = (en: string, hi: string, bn: string) => (lang === "hi" ? hi : lang === "bn" ? bn : en);
  const chain = chart.active_dasha_chain;
  const mdP = chart.planets.find((p) => p.name === chain.mahadasha);
  const adP = chart.planets.find((p) => p.name === chain.antardasha);
  const todayDaily = pred?.daily_week[0];
  const nowYear = new Date().getFullYear();
  const age = Math.max(0, Math.min(100, nowYear - chart.birth_data.year));
  const yrEntry = pred?.hundred_year[age] ?? pred?.hundred_year.find((y) => y.year === nowYear);
  const savTh = getSavThresholds(chart.ashtakavarga.sav_total);

  const mdNameLoc = localizePlanet(chain.mahadasha, lang);
  const adNameLoc = localizePlanet(chain.antardasha, lang);
  const pdNameLoc = localizePlanet(chain.pratyantardasha, lang);

  const mdDig = mdP ? localizeDignity(mdP.dignity, lang) : "";
  const adDig = adP ? localizeDignity(adP.dignity, lang) : "";
  const mdBhava = mdP ? chart.bhava_bala?.find((b) => b.house === mdP.house) : undefined;
  const adBhava = adP ? chart.bhava_bala?.find((b) => b.house === adP.house) : undefined;
  const mdPeriod = chart.dashas[0]?.mahadashas.find((m) => m.lord === chain.mahadasha);
  const adPeriod = mdPeriod?.sub_periods.find((a) => a.lord === chain.antardasha);
  const mdEnd = mdPeriod?.end_date || "";
  const adEnd = adPeriod?.end_date || "";

  const triggers: WhyNowSynthesis["triggers"] = [];

  if (mdP) {
    triggers.push({
      label: L(`Mahadasha: ${mdNameLoc} (H${mdP.house})`, `महादशा: ${mdNameLoc} (भाव ${mdP.house})`, `মহাদশা: ${mdNameLoc} (ভাব ${mdP.house})`),
      detail: L(
        `Placed in ${localizeRashi(mdP.rashi, lang)} (${mdDig})${mdBhava ? ` · Bhava Bala #${mdBhava.rank}` : ""}${mdEnd ? `. Ends ${mdEnd}.` : "."}`,
        `${localizeRashi(mdP.rashi, lang)} में (${mdDig})${mdBhava ? ` · भाव बल #${mdBhava.rank}` : ""}${mdEnd ? `। समाप्ति ${mdEnd}।` : "।"}`,
        `${localizeRashi(mdP.rashi, lang)}-তে (${mdDig})${mdBhava ? ` · ভাব বল #${mdBhava.rank}` : ""}${mdEnd ? `। শেষ ${mdEnd}।` : "।"}`
      ),
      tone: ["Exalted", "Own Sign", "Moolatrikona", "Friend"].includes(mdP.dignity) ? "good" : "neutral",
    });
  }

  if (adP) {
    triggers.push({
      label: L(`Antardasha: ${adNameLoc} (H${adP.house})`, `अन्तर्दशा: ${adNameLoc} (भाव ${adP.house})`, `অন্তর্দশা: ${adNameLoc} (ভাব ${adP.house})`),
      detail: L(
        `Placed in ${localizeRashi(adP.rashi, lang)} (${adDig})${adBhava ? ` · Bhava Bala #${adBhava.rank}` : ""}${adEnd ? `. Ends ${adEnd}.` : "."}`,
        `${localizeRashi(adP.rashi, lang)} में (${adDig})${adBhava ? ` · भाव बल #${adBhava.rank}` : ""}${adEnd ? `। समाप्ति ${adEnd}।` : "।"}`,
        `${localizeRashi(adP.rashi, lang)}-তে (${adDig})${adBhava ? ` · ভাব বল #${adBhava.rank}` : ""}${adEnd ? `। শেষ ${adEnd}।` : "।"}`
      ),
      tone: [6, 8, 12].includes(adP.house) ? "warn" : "good",
    });
  }

  if (todayDaily) {
    const chandra8 = todayDaily.moon_house === 8;
    const goodMoon = [1, 3, 6, 7, 10, 11].includes(todayDaily.moon_house);
    const highSav = todayDaily.sav_bindus >= savTh.high;
    triggers.push({
      label: L(
        `Transit Moon: ${todayDaily.moon_rashi} (H${todayDaily.moon_house} from Janma)`,
        `गोचर चंद्र: ${todayDaily.moon_rashi} (जन्म से भाव ${todayDaily.moon_house})`,
        `গোচর চন্দ্র: ${todayDaily.moon_rashi} (জন্ম থেকে ভাব ${todayDaily.moon_house})`
      ),
      detail: L(
        `${chandra8 ? "Chandrashtama (H8): avoid impulsive commitments" : goodMoon ? "Favorable Chandrabala" : "Moderate Chandrabala"} · SAV ${todayDaily.sav_bindus}${highSav ? " (High support)" : ""}.`,
        `${chandra8 ? "चंद्राष्टम (भाव 8): जल्दबाज़ी से बचें" : goodMoon ? "शुभ चंद्रबल" : "मध्यम चंद्रबल"} · SAV ${todayDaily.sav_bindus}${highSav ? " (उच्च बल)" : ""}।`,
        `${chandra8 ? "চন্দ্রাষ্টম (ভাব ৮): তাড়াহুড়ো এড়িয়ে চলুন" : goodMoon ? "শুভ চন্দ্রবল" : "মধ্যম চন্দ্রবল"} · SAV ${todayDaily.sav_bindus}${highSav ? " (উচ্চ বল)" : ""}।`
      ),
      tone: chandra8 ? "warn" : goodMoon ? "good" : "neutral",
    });
  }

  if (yrEntry) {
    const ssActive = yrEntry.sade_sati || yrEntry.dhaiya;
    triggers.push({
      label: L(
        `Annual Chapter (${yrEntry.year}): ${yrEntry.phase_label}`,
        `वार्षिक चक्र (${yrEntry.year}): ${yrEntry.phase_label}`,
        `বার্ষিক অধ্যায় (${yrEntry.year}): ${yrEntry.phase_label}`
      ),
      detail: L(
        `${yrEntry.sade_sati ? "Sade Sati active" : yrEntry.dhaiya ? "Dhaiya active" : "Saturn transit clear"} · Best: ${yrEntry.domains.best_domain} · Watch: ${yrEntry.domains.caution_domain}.`,
        `${yrEntry.sade_sati ? "साढ़ेसाती सक्रिय" : yrEntry.dhaiya ? "ढैया सक्रिय" : "शनि गोचर अनुकूल"} · श्रेष्ठ: ${yrEntry.domains.best_domain} · सतर्क: ${yrEntry.domains.caution_domain}।`,
        `${yrEntry.sade_sati ? "সাড়েসাতি সক্রিয়" : yrEntry.dhaiya ? "ঢাইয়া সক্রিয়" : "শনি গোচর অনুকূল"} · সেরা: ${yrEntry.domains.best_domain} · সতর্ক: ${yrEntry.domains.caution_domain}।`
      ),
      tone: ssActive ? "warn" : "good",
    });
  }

  const summary = L(
    `Running ${mdNameLoc}–${adNameLoc}–${pdNameLoc} activates House ${mdP?.house ?? 1} & House ${adP?.house ?? 1}${todayDaily ? ` while today's Moon in H${todayDaily.moon_house} (${todayDaily.sav_bindus} SAV) sets a ${todayDaily.score}/100 daily pace.` : "."}`,
    `वर्तमान ${mdNameLoc}–${adNameLoc}–${pdNameLoc} दशा भाव ${mdP?.house ?? 1} व भाव ${adP?.house ?? 1} को सक्रिय कर रही है${todayDaily ? `, और चंद्र गोचर (भाव ${todayDaily.moon_house}, SAV ${todayDaily.sav_bindus}) आज ${todayDaily.score}/100 गति दे रहा है।` : "।"}`,
    `বর্তমান ${mdNameLoc}–${adNameLoc}–${pdNameLoc} দশা ভাব ${mdP?.house ?? 1} ও ভাব ${adP?.house ?? 1} সক্রিয় করছে${todayDaily ? `, এবং আজকের চন্দ্র গোচর (ভাব ${todayDaily.moon_house}, SAV ${todayDaily.sav_bindus}) ${todayDaily.score}/100 গতি দিচ্ছে।` : "।"}`
  );

  return {
    title: L("Why Now? — Dasha × Transit Synthesis", "अभी ऐसा क्यों? — दशा × गोचर विश्लेषण", "এখন কেন এমন? — দশা × গোচর বিশ্লেষণ"),
    summary,
    triggers,
  };
}

export interface TopicPeakWindow {
  md: string;
  ad: string;
  start_date: string;
  end_date: string;
  score: number;
  is_current: boolean;
  reason: string;
}

export function computeTopicPeakWindows(
  chart: ChartCalculationResponse,
  topicId: "career" | "marriage" | "wealth"
): TopicPeakWindow[] {
  const vim = chart.dashas[0];
  if (!vim) return [];
  const lagnaR = chart.lagna.rashi;
  const lordOf = (h: number) => PLANET_NAMES[RASHI_LORD_IDX[(lagnaR + h - 1) % 12]];

  const topicHouses = topicId === "career" ? [10, 1, 9, 11] : topicId === "marriage" ? [7, 2, 11, 5] : [2, 11, 9, 5, 4];
  const topicKarakas = topicId === "career" ? ["Sun", "Mercury", "Saturn"] : topicId === "marriage" ? ["Venus", "Jupiter"] : ["Jupiter", "Venus", "Mercury"];
  const keyLords = new Set(topicHouses.map(lordOf));
  const birthYear = chart.birth_data.year;

  const scored: TopicPeakWindow[] = [];
  for (const md of vim.mahadashas) {
    const mdStartYr = Number(md.start_date.slice(0, 4)) || birthYear;
    if (mdStartYr > birthYear + 82) break;
    const mdP = chart.planets.find((p) => p.name === md.lord);
    const mdIsLord = keyLords.has(md.lord);
    const mdInHouse = mdP ? topicHouses.includes(mdP.house) : false;
    const mdKaraka = topicKarakas.includes(md.lord);

    for (const ad of md.sub_periods) {
      const adEndYr = Number(ad.end_date.slice(0, 4)) || birthYear;
      if (adEndYr < birthYear + 16 || adEndYr > birthYear + 85) continue;
      const adP = chart.planets.find((p) => p.name === ad.lord);
      const adIsLord = keyLords.has(ad.lord);
      const adInHouse = adP ? topicHouses.includes(adP.house) : false;
      const adKaraka = topicKarakas.includes(ad.lord);

      let pts = 0;
      const reasons: string[] = [];
      if (mdIsLord) { pts += 3; reasons.push(`${md.lord} rules key house`); }
      if (adIsLord) { pts += 3; reasons.push(`${ad.lord} rules key house`); }
      if (mdInHouse) { pts += 2; reasons.push(`${md.lord} in H${mdP?.house}`); }
      if (adInHouse) { pts += 2; reasons.push(`${ad.lord} in H${adP?.house}`); }
      if (mdKaraka) pts += 1;
      if (adKaraka) pts += 1;
      if (adP && ["Exalted", "Own Sign", "Moolatrikona"].includes(adP.dignity)) pts += 2;
      if (ad.is_current || md.is_current) pts += 1;

      if (pts >= 4) {
        scored.push({
          md: md.lord,
          ad: ad.lord,
          start_date: ad.start_date,
          end_date: ad.end_date,
          score: pts,
          is_current: Boolean(ad.is_current),
          reason: reasons.slice(0, 2).join(" · ") || `${topicId} significator period`,
        });
      }
    }
  }

  scored.sort((a, b) => Number(b.is_current) - Number(a.is_current) || b.score - a.score || a.start_date.localeCompare(b.start_date));
  const picked: TopicPeakWindow[] = [];
  for (const w of scored) {
    if (picked.length >= 3) break;
    if (!picked.some((p) => p.md === w.md && Math.abs(Number(p.start_date.slice(0, 4)) - Number(w.start_date.slice(0, 4))) < 3)) {
      picked.push(w);
    }
  }
  return picked;
}
