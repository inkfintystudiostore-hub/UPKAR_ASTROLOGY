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
