export type AppLang = "en" | "bn" | "hi";

const RASHI_LOCALIZED: Record<AppLang, string[]> = {
  en: [
    "Mesha (Aries)",
    "Vrishabha (Taurus)",
    "Mithuna (Gemini)",
    "Karka (Cancer)",
    "Simha (Leo)",
    "Kanya (Virgo)",
    "Tula (Libra)",
    "Vrishchika (Scorpio)",
    "Dhanu (Sagittarius)",
    "Makara (Capricorn)",
    "Kumbha (Aquarius)",
    "Meena (Pisces)",
  ],
  bn: [
    "মেষ (Aries)",
    "বৃষ (Taurus)",
    "মিথুন (Gemini)",
    "কর্কট (Cancer)",
    "সিংহ (Leo)",
    "কন্যা (Virgo)",
    "তুলা (Libra)",
    "বৃশ্চিক (Scorpio)",
    "ধনু (Sagittarius)",
    "মকর (Capricorn)",
    "কুম্ভ (Aquarius)",
    "মীন (Pisces)",
  ],
  hi: [
    "मेष (Aries)",
    "वृषभ (Taurus)",
    "मिथुन (Gemini)",
    "कर्क (Cancer)",
    "सिंह (Leo)",
    "कन्या (Virgo)",
    "तुला (Libra)",
    "वृश्चिक (Scorpio)",
    "धनु (Sagittarius)",
    "मकर (Capricorn)",
    "कुंभ (Aquarius)",
    "मीन (Pisces)",
  ],
};

export function localizeRashi(rashiIdx: number, lang: AppLang): string {
  return RASHI_LOCALIZED[lang][((rashiIdx % 12) + 12) % 12] || RASHI_LOCALIZED.en[0];
}

export const UI_STRINGS: Record<
  AppLang,
  {
    today: string;
    life100: string;
    reports: string;
    kundli: string;
    matching: string;
    consult: string;
    newPerson: string;
    tools: string;
    reader: string;
    pro: string;
    viewUpkar: string;
    viewAryabhatt: string;
    shareCard: string;
    exportIcs: string;
    todayBrief: string;
    todayScore: string;
    bestWindows: string;
    cautionProtect: string;
    currentChapter: string;
    bookWhatsApp: string;
  }
> = {
  en: {
    today: "Today",
    life100: "100-Yr Life",
    reports: "Reports & Remedies",
    kundli: "Kundli",
    matching: "Matching",
    consult: "Consult",
    newPerson: "New",
    tools: "Tools",
    reader: "Reader",
    pro: "Jyotish Pro",
    viewUpkar: "Upkar",
    viewAryabhatt: "Aryabhatt",
    shareCard: "Share Cosmic Card (PNG)",
    exportIcs: "Export Calendar (.ics)",
    todayBrief: "Today's Cosmic Brief",
    todayScore: "Today's Energy Score",
    bestWindows: "Best Windows Today",
    cautionProtect: "Caution & Protection",
    currentChapter: "Current Life Chapter",
    bookWhatsApp: "Book Consultation on WhatsApp",
  },
  bn: {
    today: "আজকের দিন",
    life100: "১০০ বছরের জীবন",
    reports: "রিপোর্ট ও প্রতিকার",
    kundli: "কুষ্ঠি",
    matching: "যোটক বিচার",
    consult: "পরামর্শ",
    newPerson: "নতুন",
    tools: "টুলস",
    reader: "সাধারণ",
    pro: "জ্যোতিষ প্রো",
    viewUpkar: "উপকার",
    viewAryabhatt: "আর্যভট্ট",
    shareCard: "কসমিক কার্ড ডাউনলোড (PNG)",
    exportIcs: "ক্যালেন্ডার (.ics)",
    todayBrief: "আজকের জ্যোতিষ বার্তা",
    todayScore: "আজকের শুভ স্কোর",
    bestWindows: "আজকের শুভ সময়",
    cautionProtect: "সতর্কতা ও সুরক্ষা",
    currentChapter: "বর্তমান জীবন অধ্যায়",
    bookWhatsApp: "হোয়াটসঅ্যাপে পরামর্শ নিন",
  },
  hi: {
    today: "आज का दिन",
    life100: "100 वर्ष जीवन",
    reports: "रिपोर्ट व उपाय",
    kundli: "कुंडली",
    matching: "कुंडली मिलान",
    consult: "परामर्श",
    newPerson: "नया",
    tools: "टूल्स",
    reader: "रीडर",
    pro: "ज्योतिष प्रो",
    viewUpkar: "उपकार",
    viewAryabhatt: "आर्यभट्ट",
    shareCard: "कॉस्मिक कार्ड सेव करें (PNG)",
    exportIcs: "कैलेंडर (.ics)",
    todayBrief: "आज का ज्योतिष संदेश",
    todayScore: "आज का शुभ स्कोर",
    bestWindows: "आज के शुभ मुहूर्त",
    cautionProtect: "सावधानी व सुरक्षा",
    currentChapter: "वर्तमान जीवन अध्याय",
    bookWhatsApp: "व्हाट्सएप पर परामर्श लें",
  },
};

const PLANET_LOCALIZED: Record<AppLang, Record<string, string>> = {
  en: {
    "Lagna (Asc)": "Lagna (Asc)",
    Sun: "Sun",
    Moon: "Moon",
    Mars: "Mars",
    Mercury: "Mercury",
    Jupiter: "Jupiter",
    Venus: "Venus",
    Saturn: "Saturn",
    Rahu: "Rahu",
    Ketu: "Ketu",
  },
  bn: {
    "Lagna (Asc)": "লগ্ন (Asc)",
    Sun: "রবি (Sun)",
    Moon: "চন্দ্র (Moon)",
    Mars: "মঙ্গল (Mars)",
    Mercury: "বুধ (Mercury)",
    Jupiter: "বৃহস্পতি (Jupiter)",
    Venus: "শুক্র (Venus)",
    Saturn: "শনি (Saturn)",
    Rahu: "রাহু (Rahu)",
    Ketu: "কেতু (Ketu)",
  },
  hi: {
    "Lagna (Asc)": "लग्न (Asc)",
    Sun: "सूर्य (Sun)",
    Moon: "चंद्र (Moon)",
    Mars: "मंगल (Mars)",
    Mercury: "बुध (Mercury)",
    Jupiter: "बृहस्पति (Jupiter)",
    Venus: "शुक्र (Venus)",
    Saturn: "शनि (Saturn)",
    Rahu: "राहु (Rahu)",
    Ketu: "केतु (Ketu)",
  },
};

export function localizePlanet(name: string, lang: AppLang): string {
  return PLANET_LOCALIZED[lang][name] || name;
}

const DIGNITY_LOCALIZED: Record<AppLang, Record<string, string>> = {
  en: {},
  bn: {
    Exalted: "উচ্চস্থ",
    Moolatrikona: "মূলত্রিকোণ",
    "Own Sign": "স্বক্ষেত্র",
    "Great Friend": "অধিমিত্র",
    Friend: "মিত্রক্ষেত্র",
    Neutral: "সমক্ষেত্র",
    Enemy: "শত্রুক্ষেত্র",
    "Great Enemy": "অধিশত্রু",
    Debilitated: "নীচস্থ",
    Lagna: "লগ্ন",
  },
  hi: {
    Exalted: "उच्च",
    Moolatrikona: "मूलत्रिकोण",
    "Own Sign": "स्वगृही",
    "Great Friend": "अधिमित्र",
    Friend: "मित्रक्षेत्र",
    Neutral: "समक्षेत्र",
    Enemy: "शत्रुक्षेत्र",
    "Great Enemy": "अधिशत्रु",
    Debilitated: "नीच",
    Lagna: "लग्न",
  },
};

export function localizeDignity(dignity: string, lang: AppLang): string {
  return DIGNITY_LOCALIZED[lang][dignity] || dignity;
}

const BN_ORDINALS = ["১ম", "২য়", "৩য়", "৪র্থ", "৫ম", "৬ষ্ঠ", "৭ম", "৮ম", "৯ম", "১০ম", "১১শ", "১২শ"];
const HI_ORDINALS = ["पहले", "दूसरे", "तीसरे", "चौथे", "पाँचवें", "छठे", "सातवें", "आठवें", "नौवें", "दसवें", "ग्यारहवें", "बारहवें"];

export function localizeHouseOrdinal(house: number, lang: AppLang): string {
  const idx = Math.max(0, Math.min(11, house - 1));
  if (lang === "bn") return BN_ORDINALS[idx];
  if (lang === "hi") return HI_ORDINALS[idx];
  return `House ${house}`;
}

export const PRINT_STRINGS: Record<
  AppLang,
  {
    reportTitle: string;
    subtitle: string;
    rashiChart: string;
    navamshaChart: string;
    chalitChart: string;
    sudarshanaTitle: string;
    grahaSthiti: string;
    colBody: string;
    colRashi: string;
    colLon: string;
    colNak: string;
    colHouse: string;
    colDignity: string;
    colKaraka: string;
    mahadasha: string;
    shadbalaTitle: string;
    ashtakavargaTitle: string;
    characterTitle: string;
    blueprintsTitle: string;
    doshasTitle: string;
    remediesTitle: string;
    footerCta: string;
  }
> = {
  en: {
    reportTitle: "UPKAR ASTROLOGY — JANMA KUNDLI REPORT",
    subtitle: "Vedic Astrology · Since 1990 · By Tarun Sengupta (Gold Medalist, Jyotish Ratna) · Asansol, West Bengal · +91 70019 14791",
    rashiChart: "Rashi Chart (D-1)",
    navamshaChart: "Navamsha Chart (D-9)",
    chalitChart: "Nirayana Bhava Chalit (Sripati)",
    sudarshanaTitle: "Sudarshana Chakra (Lagna · Moon · Sun)",
    grahaSthiti: "Graha Sthiti (Planetary Longitudes)",
    colBody: "Body",
    colRashi: "Rashi",
    colLon: "Longitude",
    colNak: "Nakshatra",
    colHouse: "House",
    colDignity: "Dignity",
    colKaraka: "Karaka",
    mahadasha: "Vimshottari Mahadasha",
    shadbalaTitle: "Shadbala, Vimsopaka & Key Yogas",
    ashtakavargaTitle: "Ashtakavarga Summary (BAV & SAV)",
    characterTitle: "Character Profile",
    blueprintsTitle: "Life Blueprints (Career · Marriage · Wealth)",
    doshasTitle: "Dosha & Parihara Scanner",
    remediesTitle: "Gemstones (Ratna) & Upayas",
    footerCta: "For personal 1-on-1 consultation & gemstone verification: Tarun Sengupta (Jyotish Ratna) · WhatsApp / Call +91 70019 14791",
  },
  bn: {
    reportTitle: "উপকার জ্যোতিষ — জন্ম কুষ্ঠি ও কোষ্ঠী বিচার",
    subtitle: "বৈদিক জ্যোতিষ · ১৯৯০ থেকে · তরুণ সেনগুপ্ত (স্বর্ণপদকপ্রাপ্ত, জ্যোতিষ রত্ন) · আসানসোল, পশ্চিমবঙ্গ · +৯১ ৭০০১৯ ১৪৭৯১",
    rashiChart: "রাশি চক্র (D-1)",
    navamshaChart: "নবাংশ চক্র (D-9)",
    chalitChart: "নিরয়ণ ভাব চলিত (শ্রীপতি)",
    sudarshanaTitle: "সুদর্শন চক্র (লগ্ন · চন্দ্র · রবি)",
    grahaSthiti: "গ্রহ স্থিতি (গ্রহের স্ফুট ও অবস্থান)",
    colBody: "গ্রহ",
    colRashi: "রাশি",
    colLon: "স্ফুট",
    colNak: "নক্ষত্র",
    colHouse: "ভাব",
    colDignity: "অবস্থা",
    colKaraka: "কারক",
    mahadasha: "বিংশোত্তরী মহাদশা",
    shadbalaTitle: "ষড়বল, বিংশোপক বল ও প্রধান যোগ",
    ashtakavargaTitle: "অষ্টকবর্গ সারণী (BAV ও SAV)",
    characterTitle: "স্বভাব ও ব্যক্তিত্ব বিশ্লেষণ",
    blueprintsTitle: "জীবন দিশা (কর্ম · বিবাহ · অর্থ)",
    doshasTitle: "দোষ ও পরিহার বিচার",
    remediesTitle: "রত্ন ধারণ ও প্রতিকার (উপায়)",
    footerCta: "ব্যক্তিগত জ্যোতিষ পরামর্শ ও রত্ন পরীক্ষার জন্য যোগাযোগ করুন: তরুণ সেনগুপ্ত (জ্যোতিষ রত্ন) · হোয়াটসঅ্যাপ / কল +91 70019 14791",
  },
  hi: {
    reportTitle: "उपकार ज्योतिष — जन्म कुंडली एवं फलादेश",
    subtitle: "वैदिक ज्योतिष · 1990 से · तरुण सेनगुप्ता (स्वर्ण पदक विजेता, ज्योतिष रत्न) · आसनसोल, पश्चिम बंगाल · +91 70019 14791",
    rashiChart: "राशि चक्र (D-1)",
    navamshaChart: "नवमांश चक्र (D-9)",
    chalitChart: "निरयण भाव चलित (श्रीपति)",
    sudarshanaTitle: "सुदर्शन चक्र (लग्न · चंद्र · सूर्य)",
    grahaSthiti: "ग्रह स्थिति (ग्रह स्पष्ट एवं भाव)",
    colBody: "ग्रह",
    colRashi: "राशि",
    colLon: "अंश",
    colNak: "नक्षत्र",
    colHouse: "भाव",
    colDignity: "स्थिति",
    colKaraka: "कारक",
    mahadasha: "विंशोत्तरी महादशा",
    shadbalaTitle: "षड्बल, विंशोपक बल एवं प्रमुख योग",
    ashtakavargaTitle: "अष्टकवर्ग सारणी (BAV एवं SAV)",
    characterTitle: "व्यक्तित्व एवं स्वभाव विश्लेषण",
    blueprintsTitle: "जीवन दिशा (करियर · विवाह · धन)",
    doshasTitle: "दोष एवं परिहार परीक्षण",
    remediesTitle: "रत्न धारण एवं उपाय",
    footerCta: "व्यक्तिगत ज्योतिष परामर्श एवं रत्न सत्यापन हेतु संपर्क करें: तरुण सेनगुप्ता (ज्योतिष रत्न) · व्हाट्सएप / कॉल +91 70019 14791",
  },
};
