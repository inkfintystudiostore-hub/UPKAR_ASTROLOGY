export type AppLang = "en" | "bn" | "hi";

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
    shareCard: "Share Cosmic Card",
    exportIcs: "Export Calendar (.ics)",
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
    shareCard: "কসমিক কার্ড ডাউনলোড",
    exportIcs: "ক্যালেন্ডার (.ics)",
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
    shareCard: "कॉस्मिक कार्ड सेव करें",
    exportIcs: "कैलेंडर (.ics)",
  },
};
