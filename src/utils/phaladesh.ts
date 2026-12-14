import type { ChartCalculationResponse, PlanetPosition } from "../types/jyotish";
import { localizeDignity, localizeHouseOrdinal, localizePlanet, localizeRashi, type AppLang } from "./i18n";
import { getSavThresholds } from "./lifeInsights";

export type FunctionalRole =
  | "Yogakaraka"
  | "Benefic (Trikona)"
  | "Lagna Lord"
  | "Kendra Lord"
  | "Maraka (2/7)"
  | "Dusthana (6/8/12)"
  | "Neutral";

export interface GemstoneGuardrail {
  planet: string;
  role: FunctionalRole;
  gem: string;
  metal: string;
  finger: string;
  day: string;
  safe: boolean;
  reason: string;
}

export interface ManglikAnalysis {
  present: boolean;
  cancelled: boolean;
  fromLagna: boolean;
  fromMoon: boolean;
  fromVenus: boolean;
  marsHouseLagna: number;
  marsHouseMoon: number;
  marsHouseVenus: number;
  reasons: string[];
  verdict: string;
}

export interface ClassicalPhaladeshSynthesis {
  nakshatraPadaReading: string;
  activeDashaSynthesis: string;
  manglik: ManglikAnalysis;
  recommendedGems: GemstoneGuardrail[];
  avoidedGems: GemstoneGuardrail[];
}

export interface HousePhaladesh {
  house: number;
  title: string;
  rashi: string;
  lord: string;
  bhavaRank: number | null;
  sav: number;
  text: string;
}

const HOUSE_TITLES: Record<AppLang, string[]> = {
  en: [
    "Self, Vitality & Personality",
    "Wealth, Family & Speech",
    "Courage, Skills & Siblings",
    "Home, Mother & Comforts",
    "Intelligence, Creativity & Progeny",
    "Work Routine, Health & Victory",
    "Marriage & Partnerships",
    "Longevity, Research & Transformation",
    "Fortune, Dharma & Higher Wisdom",
    "Career, Authority & Public Status",
    "Gains, Income & Network",
    "Foreign Links, Rest & Liberation",
  ],
  bn: [
    "লগ্ন — শরীর, ব্যক্তিত্ব ও জীবনদিশা",
    "ধন ভাব — সঞ্চয়, পরিবার ও বাক্য",
    "সহজ ভাব — সাহস, দক্ষতা ও ভ্রাতৃস্থান",
    "সুখ ভাব — গৃহ, মাতা ও সম্পত্তি",
    "পুত্র ভাব — বুদ্ধি, সৃজনশীলতা ও সন্তান",
    "রিপু ভাব — কর্মশৃঙ্খলা, স্বাস্থ্য ও জয়",
    "জায়া ভাব — বিবাহ ও অংশীদারিত্ব",
    "রন্ধ্র ভাব — আয়ু, গবেষণা ও পরিবর্তন",
    "ভাগ্য ভাব — ধর্ম, গুরু ও উচ্চশিক্ষা",
    "কর্ম ভাব — পেশা, সম্মান ও নেতৃত্ব",
    "লাভ ভাব — আয়, সাফল্য ও বন্ধুযোগ",
    "ব্যয় ভাব — বিদেশযোগ, বিশ্রাম ও মোক্ষ",
  ],
  hi: [
    "लग्न — व्यक्तित्व, स्वास्थ्य एवं जीवन दिशा",
    "धन भाव — संचय, परिवार एवं वाणी",
    "सहज भाव — पराक्रम, कौशल एवं भाई-बहन",
    "सुख भाव — गृह, माता, वाहन एवं संपत्ति",
    "पुत्र भाव — बुद्धि, रचनात्मकता एवं संतान",
    "रिपु भाव — कार्यशैली, रोग-शत्रु एवं विजय",
    "कलत्र भाव — विवाह एवं साझेदारी",
    "रंध्र भाव — आयु, शोध एवं रूपांतरण",
    "भाग्य भाव — धर्म, गुरु एवं उच्च ज्ञान",
    "कर्म भाव — करियर, पद-प्रतिष्ठा एवं नेतृत्व",
    "लाभ भाव — आय, सिद्धि एवं सामाजिक नेटवर्क",
    "व्यय भाव — विदेश योग, विश्राम एवं मोक्ष",
  ],
};

const RASHI_LORDS = [
  "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
  "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter",
];

/** Classify a planet's Parashari functional role for the given Lagna (0..11). */
export function classifyFunctionalRole(lagnaRashi: number, planetName: string): FunctionalRole {
  const owned: number[] = [];
  for (let h = 1; h <= 12; h++) {
    if (RASHI_LORDS[(lagnaRashi + h - 1) % 12] === planetName) {
      owned.push(h);
    }
  }
  if (owned.length === 0) return "Neutral";
  const hasKendra = owned.some((h) => h === 4 || h === 7 || h === 10);
  const hasTrikona = owned.some((h) => h === 5 || h === 9);
  if (owned.includes(1)) return "Lagna Lord";
  if (hasKendra && hasTrikona) return "Yogakaraka";
  if (hasTrikona) return "Benefic (Trikona)";
  if (owned.some((h) => h === 6 || h === 8 || h === 12)) return "Dusthana (6/8/12)";
  if (owned.some((h) => h === 2 || h === 7)) return "Maraka (2/7)";
  if (hasKendra) return "Kendra Lord";
  return "Neutral";
}

function planetModifierSummary(p: PlanetPosition, data: ChartCalculationResponse): string {
  const flags: string[] = [];
  if (p.vargottama) flags.push("Vargottama");
  if (p.combust) flags.push("Combust");
  if (p.retrograde && p.abbr !== "Ra" && p.abbr !== "Ke") flags.push("Retrograde");
  const av = data.avasthas?.find((a) => a.planet === p.name);
  if (av) flags.push(`${av.baladi.split(" ")[0]} / ${av.deeptadi.split(" ")[0]}`);
  const bavRow = data.ashtakavarga.bav.find((b) => b.planet === p.name);
  if (bavRow) flags.push(`BAV ${bavRow.bindus[p.rashi] ?? "-"}`);
  return flags.join(", ");
}

/**
 * Generates rich 12-house classical Phaladesh synthesizing:
 * House Sign, Lord's House & Dignity, Bhava Bala rank, Sripati Chalit occupants, and SAV bindus
 * in English, Bengali (bn), or Hindi (hi).
 */
export function build12HousePhaladesh(data: ChartCalculationResponse, lang: AppLang): HousePhaladesh[] {
  return Array.from({ length: 12 }, (_, idx) => {
    const h = idx + 1;
    const rashiIdx = (data.lagna.rashi + idx) % 12;
    const rashi = localizeRashi(rashiIdx, lang);
    const lordEn = RASHI_LORDS[rashiIdx];
    const lordLoc = localizePlanet(lordEn, lang);
    const lordP = data.planets.find((p) => p.name === lordEn);
    const bb = data.bhava_bala?.find((b) => b.house === h);
    const sav = data.ashtakavarga.sav[rashiIdx] ?? 28;
    const savTh = getSavThresholds(data.ashtakavarga.sav_total);
    const occupants = data.planets.filter((p) => p.house === h);
    const occNames = occupants
      .map((o) => {
        const mod: string[] = [];
        if (o.combust) mod.push("C");
        if (o.retrograde && o.abbr !== "Ra" && o.abbr !== "Ke") mod.push("R");
        return mod.length ? `${localizePlanet(o.name, lang)} (${mod.join(",")})` : localizePlanet(o.name, lang);
      })
      .join(", ");
    const lordRole = classifyFunctionalRole(data.lagna.rashi, lordEn);
    const lordMods = lordP ? planetModifierSummary(lordP, data) : "";
    const strong = (bb && bb.rank <= 4) || sav >= savTh.high;
    const gentle = (bb && bb.rank >= 9) || sav <= savTh.low;

    let text = "";
    const lordDigLoc = lordP ? localizeDignity(lordP.dignity, lang) : "";
    const hOrd = localizeHouseOrdinal(h, lang);
    const lordHOrd = lordP ? localizeHouseOrdinal(lordP.house, lang) : "";
    if (lang === "bn") {
      const lordClause = lordP
        ? `এই ভাবের অধিপতি ${lordLoc} (${lordRole}) জন্মকুষ্ঠির ${lordHOrd} ভাবে (${lordDigLoc}${lordMods ? `; ${lordMods}` : ""}) অবস্থান করছেন।`
        : "";
      const occClause = occNames ? `এখানে ${occNames} অবস্থান করে ভাবটিকে সক্রিয় করেছেন।` : "এই ভাবটি গ্রহশূন্য হওয়ায় ভাবপতির অবস্থান ও দৃষ্টির উপর ফল নির্ভরশীল।";
      const strengthClause = strong
        ? `অষ্টকবর্গ বল (${sav}) ও ভাববল (#${bb?.rank ?? "-"}) শক্তিশালী হওয়ায় জীবনে এই ক্ষেত্রে অনুকূল ফল ও উন্নতি নির্দেশ করে।`
        : gentle
          ? `অষ্টকবর্গ (${sav}) মাঝারি/কম হওয়ায় ধৈর্য, সঠিক দশা ও পরিকল্পিত প্রচেষ্টায় সুফল মিলবে।`
          : `অষ্টকবর্গ (${sav}) ভারসাম্যপূর্ণ; শুভ দশা-অন্তর্দশায় স্থায়ী অগ্রগতি দেখা যায়।`;
      text = `${rashi} রাশি ${hOrd} ভাবে উদিত। ${lordClause} ${occClause} ${strengthClause}`;
    } else if (lang === "hi") {
      const lordClause = lordP
        ? `इस भाव के स्वामी ${lordLoc} (${lordRole}) कुंडली के ${lordHOrd} भाव में (${lordDigLoc}${lordMods ? `; ${lordMods}` : ""}) स्थित हैं।`
        : "";
      const occClause = occNames ? `यहाँ ${occNames} की उपस्थिति इस भाव को सक्रिय करती है।` : "यह भाव ग्रह-रहित है, अतः इसके फल भावेश और दृष्टियों से निर्धारित होते हैं।";
      const strengthClause = strong
        ? `अष्टकवर्ग बिंदु (${sav}) एवं भावबल (#${bb?.rank ?? "-"}) प्रबल होने से इस क्षेत्र में श्रेष्ठ सफलता के योग हैं।`
        : gentle
          ? `अष्टकवर्ग (${sav}) मध्यम/कम होने से धैर्य, सही दशा और नियमित प्रयास से उत्तम परिणाम मिलेंगे।`
          : `अष्टकवर्ग (${sav}) संतुलित है; अनुकूल दशा में स्थिर प्रगति प्राप्त होती है।`;
      text = `${hOrd} भाव में ${rashi} राशि स्थित है। ${lordClause} ${occClause} ${strengthClause}`;
    } else {
      const lordClause = lordP
        ? `Its lord ${lordLoc} (${lordRole}) sits in House ${lordP.house} in ${lordP.dignity} dignity${lordMods ? ` [${lordMods}]` : ""}.`
        : "";
      const occClause = occNames
        ? `Occupied by ${occNames}, directly activating this domain.`
        : "Unoccupied, so outcomes flow primarily through its sign lord and planetary aspects.";
      const strengthClause = strong
        ? `Strong Ashtakavarga (${sav} bindus) and Bhava Bala (Rank #${bb?.rank ?? "-"}) indicate reliable natural support and tangible results.`
        : gentle
          ? `Modest Ashtakavarga (${sav} bindus) suggests steady effort and favorable dasha timing unlock the best outcomes.`
          : `Balanced Ashtakavarga (${sav} bindus) supports consistent growth during supportive planetary periods.`;
      text = `${rashi} occupies House ${h}. ${lordClause} ${occClause} ${strengthClause}`;
    }

    return {
      house: h,
      title: HOUSE_TITLES[lang][idx],
      rashi,
      lord: lordLoc,
      bhavaRank: bb?.rank ?? null,
      sav,
      text,
    };
  });
}

const GEM_TABLE: Record<string, { gem: string; metal: string; finger: string; day: string }> = {
  Sun: { gem: "Ruby (Manik)", metal: "Gold / Copper", finger: "Ring finger", day: "Sunday morning" },
  Moon: { gem: "Natural Pearl (Moti)", metal: "Silver", finger: "Little finger", day: "Monday morning" },
  Mars: { gem: "Red Coral (Moonga)", metal: "Gold / Copper", finger: "Ring finger", day: "Tuesday morning" },
  Mercury: { gem: "Emerald (Panna)", metal: "Gold / Silver", finger: "Little finger", day: "Wednesday morning" },
  Jupiter: { gem: "Yellow Sapphire (Pukhraj)", metal: "Gold", finger: "Index finger", day: "Thursday morning" },
  Venus: { gem: "Diamond / White Sapphire", metal: "Silver / Platinum", finger: "Middle / Ring finger", day: "Friday morning" },
  Saturn: { gem: "Blue Sapphire (Neelam)", metal: "Silver / Panchdhatu", finger: "Middle finger", day: "Saturday evening (3-day trial)" },
};

/** Classical Phaladesh synthesis: Nakshatra-Pada + Dasha×Shadbala×Avastha + Manglik Cancellation + Safe Gemstones. */
export function buildClassicalRemediesAndGuardrails(
  data: ChartCalculationResponse,
  lang: AppLang,
): ClassicalPhaladeshSynthesis {
  const moon = data.planets.find((p) => p.name === "Moon") ?? data.planets[1];
  const lagnaLordName = RASHI_LORDS[data.lagna.rashi % 12];
  const lagnaLord = data.planets.find((p) => p.name === lagnaLordName);
  const avk = data.classical_chakras?.avakahada;

  // 1. Nakshatra-Pada & Lagna-Lord synthesis
  const nakshatraPadaReading =
    lang === "hi"
      ? `जन्म नक्षत्र ${moon.nakshatra_name} (चरण ${moon.pada}${avk ? `, नामाक्षर "${avk.namakshar}", ${avk.gana} गण, ${avk.nadi} नाड़ी` : ""}) मन की मूल प्रकृति दर्शाता है। लग्नेश ${localizePlanet(lagnaLordName, "hi")} ${lagnaLord ? `${lagnaLord.house}वें भाव (${localizeDignity(lagnaLord.dignity, "hi")})` : ""} में स्थित होकर जीवन-दिशा को नियंत्रित करते हैं।`
      : lang === "bn"
        ? `জন্ম নক্ষত্র ${moon.nakshatra_name} (পাদ ${moon.pada}${avk ? `, নামাক্ষর "${avk.namakshar}", ${avk.gana} গণ, ${avk.nadi} নাড়ী` : ""}) মনের মূল প্রবৃত্তি প্রকাশ করে। লগ্নাধিপতি ${localizePlanet(lagnaLordName, "bn")} ${lagnaLord ? `${lagnaLord.house}ম ভাবে (${localizeDignity(lagnaLord.dignity, "bn")})` : ""} অবস্থান করে জীবন-দিশা নির্ধারণ করেন।`
        : `Janma Nakshatra ${moon.nakshatra_name} Pada ${moon.pada}${avk ? ` (Namakshar "${avk.namakshar}", ${avk.gana} Gana, ${avk.yoni}, ${avk.nadi} Nadi)` : ""} anchors emotional temperament. Lagna Lord ${lagnaLordName}${lagnaLord ? ` in House ${lagnaLord.house} (${lagnaLord.dignity}${lagnaLord.vargottama ? ", Vargottama" : ""})` : ""} steers overall vitality and life direction.`;

  // 2. Active Dasha × Shadbala × Avastha synthesis
  const mdName = data.active_dasha_chain.mahadasha;
  const adName = data.active_dasha_chain.antardasha;
  const mdRole = classifyFunctionalRole(data.lagna.rashi, mdName);
  const adRole = classifyFunctionalRole(data.lagna.rashi, adName);
  const mdShad = data.shadbala.find((s) => s.planet === mdName);
  const adShad = data.shadbala.find((s) => s.planet === adName);
  const mdAv = data.avasthas?.find((a) => a.planet === mdName);
  const activeDashaSynthesis = `Active ${mdName} Mahadasha (${mdRole}${mdShad ? `, Shadbala ${mdShad.ratio.toFixed(2)}x ${mdShad.strength_label}` : ""}${mdAv ? `, ${mdAv.baladi.split(" ")[0]} / ${mdAv.deeptadi.split(" ")[0]}` : ""}) × ${adName} Antardasha (${adRole}${adShad ? `, Shadbala ${adShad.ratio.toFixed(2)}x` : ""}). ${data.active_dasha_chain.reading}`;

  // 3. Manglik Dosha & Cancellation Analysis
  const mars = data.planets.find((p) => p.name === "Mars")!;
  const venus = data.planets.find((p) => p.name === "Venus")!;
  const jupiter = data.planets.find((p) => p.name === "Jupiter")!;
  const hDiff = (fromRashi: number, targetRashi: number) => ((targetRashi + 12 - fromRashi) % 12) + 1;
  const marsHouseLagna = mars.house;
  const marsHouseMoon = hDiff(moon.rashi, mars.rashi);
  const marsHouseVenus = hDiff(venus.rashi, mars.rashi);
  const isManglikHouse = (h: number) => [1, 2, 4, 7, 8, 12].includes(h);
  const fromLagna = isManglikHouse(marsHouseLagna);
  const fromMoon = isManglikHouse(marsHouseMoon);
  const fromVenus = isManglikHouse(marsHouseVenus);
  const present = fromLagna || fromMoon || fromVenus;

  const reasons: string[] = [];
  if (present) {
    if (mars.dignity === "Own Sign" || mars.dignity === "Moolatrikona" || mars.dignity === "Exalted") {
      reasons.push(`Mars is strong in ${mars.dignity} (${mars.rashi_name.split(" ")[0]})`);
    }
    if (data.lagna.rashi === 4 || data.lagna.rashi === 10) {
      reasons.push(`${data.lagna.rashi_name.split(" ")[0]} Lagna exempts Mars Dosha classically`);
    }
    const jupAspectDiff = hDiff(jupiter.rashi, mars.rashi);
    if (jupiter.rashi === mars.rashi || [5, 7, 9].includes(jupAspectDiff)) {
      reasons.push("Jupiter aspects or conjoins Mars, calming Manglik aggression");
    }
    const d9Mars = data.vargas.find((v) => v.code === "D9")?.placements.find((pl) => pl.abbr === "Ma");
    if (d9Mars && (d9Mars.dignity === "Own Sign" || d9Mars.dignity === "Exalted")) {
      reasons.push("Mars attains strong Own/Exalted dignity in Navamsha (D-9)");
    }
    if (mars.combust) {
      reasons.push("Mars combustion reduces outward Manglik intensity");
    }
  }
  const cancelled = present && reasons.length > 0;
  const manglik: ManglikAnalysis = {
    present,
    cancelled,
    fromLagna,
    fromMoon,
    fromVenus,
    marsHouseLagna,
    marsHouseMoon,
    marsHouseVenus,
    reasons,
    verdict: !present
      ? "Clear — Mars is not in houses 1, 2, 4, 7, 8, or 12 from Lagna, Moon, or Venus."
      : cancelled
        ? `Cancelled (Parihara) — ${reasons.join("; ")}.`
        : `Active Manglik — Mars in H${marsHouseLagna} (Lagna), H${marsHouseMoon} (Moon), H${marsHouseVenus} (Venus). Match charts carefully.`,
  };

  // 4. Safe Gemstone Guardrails (only functional benefics: Lagna Lord / Trikona / Yogakaraka; never Dusthana/Maraka)
  const recommendedGems: GemstoneGuardrail[] = [];
  const avoidedGems: GemstoneGuardrail[] = [];
  for (const pName of ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"]) {
    const role = classifyFunctionalRole(data.lagna.rashi, pName);
    const meta = GEM_TABLE[pName];
    const pObj = data.planets.find((p) => p.name === pName);
    const safe = role === "Lagna Lord" || role === "Yogakaraka" || role === "Benefic (Trikona)";
    const entry: GemstoneGuardrail = {
      planet: pName,
      role,
      gem: meta.gem,
      metal: meta.metal,
      finger: meta.finger,
      day: meta.day,
      safe,
      reason: safe
        ? `Functional ${role} for ${data.lagna.rashi_name.split(" ")[0]} Lagna${pObj ? ` (placed in H${pObj.house}, ${pObj.dignity})` : ""}.`
        : `Avoid strengthening ${role} (${pObj ? `H${pObj.house}` : ""}); use charity/mantra instead of gemstone.`,
    };
    if (safe) {
      recommendedGems.push(entry);
    } else if (role === "Dusthana (6/8/12)" || role === "Maraka (2/7)") {
      avoidedGems.push(entry);
    }
  }

  return {
    nakshatraPadaReading,
    activeDashaSynthesis,
    manglik,
    recommendedGems,
    avoidedGems,
  };
}
