import type { ChartCalculationResponse } from "../types/jyotish";
import { localizeDignity, localizeHouseOrdinal, localizePlanet, localizeRashi, type AppLang } from "./i18n";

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
    const occupants = data.planets.filter((p) => p.house === h);
    const occNames = occupants.map((o) => localizePlanet(o.name, lang)).join(", ");
    const strong = (bb && bb.rank <= 4) || sav >= 30;
    const gentle = (bb && bb.rank >= 9) || sav <= 24;

    let text = "";
    const lordDigLoc = lordP ? localizeDignity(lordP.dignity, lang) : "";
    const hOrd = localizeHouseOrdinal(h, lang);
    const lordHOrd = lordP ? localizeHouseOrdinal(lordP.house, lang) : "";
    if (lang === "bn") {
      const lordClause = lordP
        ? `এই ভাবের অধিপতি ${lordLoc} জন্মকুষ্ঠির ${lordHOrd} ভাবে (${lordDigLoc}) অবস্থান করছেন।`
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
        ? `इस भाव के स्वामी ${lordLoc} कुंडली के ${lordHOrd} भाव में (${lordDigLoc}) स्थित हैं।`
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
        ? `Its lord ${lordLoc} is placed in House ${lordP.house} in ${lordP.dignity} dignity.`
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
