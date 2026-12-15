import type { ChartCalculationResponse, PredictionResponse } from "../types/jyotish";
import { localizeDignity, localizePlanet, localizeRashi, type AppLang } from "./i18n";
import {
  buildLifeReports,
  buildWhyNowSynthesis,
  computeRemedies,
  computeTopicPeakWindows,
  getSavThresholds,
  scanDoshas,
} from "./lifeInsights";
import { computeNumerology } from "./numerology";
import { classifyFunctionalRole } from "./phaladesh";
import { buildConsultationWhatsAppUrl } from "./whatsapp";

export type QaDomain =
  | "career"
  | "marriage"
  | "wealth"
  | "education"
  | "health"
  | "family"
  | "timing"
  | "remedies"
  | "legal"
  | "spirituality"
  | "muhurta"
  | "business"
  | "love";

export interface QaIntentDef {
  id: string;
  domain: QaDomain;
  label: { en: string; hi: string; bn: string };
  sample: { en: string; hi: string; bn: string };
  phrases: string[];
  keywords: string[];
  complexTrigger?: boolean;
  jumpTab?:
    | "today"
    | "predictions"
    | "character"
    | "basics"
    | "vargas"
    | "dashas"
    | "strengths"
    | "transits"
    | "kp"
    | "jaimini"
    | "lalkitab"
    | "matching";
}

export interface QaAnswer {
  intentId: string;
  domain: QaDomain;
  headline: string;
  answer: string;
  signals: string[];
  keyDates: string[];
  remedy: string;
  recommendConsult: boolean;
  consultReason?: string;
  consultUrl: string;
  jumpTab?: QaIntentDef["jumpTab"];
  suggestions?: { label: string; question: string }[];
}

export const QA_DOMAINS: { id: QaDomain | "all"; label: { en: string; hi: string; bn: string } }[] = [
  { id: "all", label: { en: "All (50 Topics)", hi: "सभी (50 विषय)", bn: "সব (৫০টি বিষয়)" } },
  { id: "career", label: { en: "Career", hi: "करियर", bn: "কর্মজীবন" } },
  { id: "marriage", label: { en: "Marriage", hi: "विवाह", bn: "বিবাহ" } },
  { id: "wealth", label: { en: "Wealth", hi: "धन", bn: "ধন-সম্পদ" } },
  { id: "education", label: { en: "Education & Abroad", hi: "शिक्षा व विदेश", bn: "শিক্ষা ও বিদেশ" } },
  { id: "health", label: { en: "Health", hi: "स्वास्थ्य", bn: "স্বাস্থ্য" } },
  { id: "family", label: { en: "Family & Kids", hi: "परिवार व संतान", bn: "পরিবার ও সন্তান" } },
  { id: "timing", label: { en: "Timing & Sade Sati", hi: "दशा व साढ़ेसाती", bn: "দশা ও সাড়েসাতি" } },
  { id: "remedies", label: { en: "Remedies & Numbers", hi: "उपाय व अंक", bn: "প্রতিকার ও সংখ্যা" } },
  { id: "legal", label: { en: "Legal & Exams", hi: "कानून व परीक्षा", bn: "আইন ও পরীক্ষা" } },
  { id: "spirituality", label: { en: "Spirituality", hi: "आध्यात्म", bn: "আধ্যাত্মিকতা" } },
  { id: "muhurta", label: { en: "Muhurta", hi: "मुहूर्त", bn: "মুহূর্ত" } },
  { id: "business", label: { en: "Business & Stocks", hi: "व्यापार व शेयर", bn: "ব্যবসা ও শেয়ার" } },
  { id: "love", label: { en: "Love & Compatibility", hi: "प्रेम व मिलान", bn: "প্রেম ও মিলন" } },
];

export const QA_INTENTS: QaIntentDef[] = [
  // 1. CAREER (5)
  {
    id: "career.job_timing",
    domain: "career",
    label: { en: "Job & Career Change Timing", hi: "नौकरी व बदलाव का समय", bn: "চাকরি ও পরিবর্তনের সময়" },
    sample: { en: "When will I get a new job or career break?", hi: "मुझे नई नौकरी या बदलाव कब मिलेगा?", bn: "কবে নতুন চাকরি বা কর্মক্ষেত্রে পরিবর্তন আসবে?" },
    phrases: ["new job", "job change", "switch job", "career break", "first job", "naukri kab", "chakri kobe", "when will i get a job"],
    keywords: ["job", "career", "switch", "change", "offer", "naukri", "chakri", "employment", "resign", "unemployed", "नौकरी", "চাকরি"],
    jumpTab: "dashas",
  },
  {
    id: "career.promotion",
    domain: "career",
    label: { en: "Promotion & Leadership Growth", hi: "प्रमोशन व पदोन्नति", bn: "পদোন্নতি ও নেতৃত্ব" },
    sample: { en: "When will I get a promotion or salary hike?", hi: "मेरा प्रमोशन या वेतन वृद्धि कब होगी?", bn: "কবে পদোন্নতি বা বেতন বৃদ্ধি হবে?" },
    phrases: ["promotion", "salary hike", "appraisal", "leadership", "padonnati", "increment"],
    keywords: ["promotion", "hike", "increment", "appraisal", "boss", "manager", "status", "recognition", "पद", "পদোন্নতি"],
    jumpTab: "dashas",
  },
  {
    id: "career.govt_job",
    domain: "career",
    label: { en: "Government Job (Sarkari Naukri)", hi: "सरकारी नौकरी योग", bn: "সরকারি চাকরি যোগ" },
    sample: { en: "Do I have Government job (Sarkari Naukri) yoga?", hi: "क्या मेरी कुंडली में सरकारी नौकरी का योग है?", bn: "আমার কুণ্ডলীতে কি সরকারি চাকরির যোগ আছে?" },
    phrases: ["government job", "sarkari naukri", "upsc", "civil services", "pcs", "sarkari chakri"],
    keywords: ["government", "govt", "sarkari", "upsc", "ias", "ssc", "psu", "सरकारी", "সরকারি"],
    jumpTab: "strengths",
  },
  {
    id: "career.job_vs_business",
    domain: "career",
    label: { en: "Job vs Business Suitability", hi: "नौकरी बनाम व्यापार", bn: "চাকরি না ব্যবসা" },
    sample: { en: "Is job or independent business better for me?", hi: "मेरे लिए नौकरी बेहतर है या व्यापार?", bn: "আমার জন্য চাকরি ভালো নাকি ব্যবসা?" },
    phrases: ["job or business", "job vs business", "naukri ya vyapar", "chakri na byabsha"],
    keywords: ["vs", "suit", "better", "independent", "startup", "vyapar", "byabsha", "व्यापार", "ব্যবসা"],
    jumpTab: "character",
  },
  {
    id: "career.stress",
    domain: "career",
    label: { en: "Workplace Stress & Stability", hi: "कार्यक्षेत्र तनाव व स्थिरता", bn: "কর্মক্ষেত্রে চাপ ও স্থায়িত্ব" },
    sample: { en: "Why am I facing stress or instability at work?", hi: "कार्यक्षेत्र में तनाव या अस्थिरता क्यों है?", bn: "কাজে এত চাপ বা অস্থিরতা কেন?" },
    phrases: ["work stress", "layoff", "job stability", "fired", "office trouble"],
    keywords: ["layoff", "fired", "unstable", "pressure", "toxic", "burnout", "transfer"],
    jumpTab: "predictions",
  },

  // 2. MARRIAGE (5)
  {
    id: "marriage.timing",
    domain: "marriage",
    label: { en: "Marriage Timing", hi: "विवाह का समय", bn: "বিবাহের সময়" },
    sample: { en: "When will I get married?", hi: "मेरा विवाह कब होगा?", bn: "আমার বিয়ে কবে হবে?" },
    phrases: ["when will i get married", "marriage timing", "shaadi kab", "biye kobe", "when marriage"],
    keywords: ["marriage", "marry", "married", "wedding", "shaadi", "shadi", "biye", "bibaho", "विवाह", "शादी", "বিয়ে"],
    jumpTab: "dashas",
  },
  {
    id: "marriage.love_arranged",
    domain: "marriage",
    label: { en: "Love vs Arranged Marriage", hi: "प्रेम बनाम तय विवाह", bn: "প্রেম না দেখাশোনা বিয়ে" },
    sample: { en: "Will I have a love marriage or arranged marriage?", hi: "मेरा प्रेम विवाह होगा या अरेंज मैरिज?", bn: "আমার প্রেমের বিয়ে হবে নাকি অ্যারেঞ্জড?" },
    phrases: ["love marriage", "arranged marriage", "love or arranged", "prem vivah"],
    keywords: ["arranged", "intercaste", "prem", "vivah", "प्रेम"],
    jumpTab: "kp",
  },
  {
    id: "marriage.spouse_nature",
    domain: "marriage",
    label: { en: "Spouse Nature & Appearance", hi: "जीवनसाथी का स्वभाव", bn: "জীবনসঙ্গীর প্রকৃতি" },
    sample: { en: "How will my future spouse be?", hi: "मेरा जीवनसाथी कैसा होगा?", bn: "আমার জীবনসঙ্গী কেমন হবেন?" },
    phrases: ["future spouse", "wife nature", "husband nature", "partner like"],
    keywords: ["spouse", "wife", "husband", "partner", "darakaraka", "life partner", "जीवनसाथी", "জীবনসঙ্গী"],
    jumpTab: "jaimini",
  },
  {
    id: "marriage.delay_manglik",
    domain: "marriage",
    label: { en: "Marriage Delay & Manglik Check", hi: "विवाह में देरी व मांगलिक", bn: "বিবাহে বিলম্ব ও মাঙ্গলিক" },
    sample: { en: "Am I Manglik or why is marriage delayed?", hi: "क्या मैं मांगलिक हूँ या विवाह में देरी क्यों है?", bn: "আমি কি মাঙ্গলিক বা বিয়েতে দেরি কেন হচ্ছে?" },
    phrases: ["am i manglik", "manglik dosha", "marriage delay", "delay in marriage", "late marriage"],
    keywords: ["manglik", "mangal", "delay", "late", "kuja", "मांगलिक", "মাঙ্গলিক"],
    jumpTab: "character",
  },
  {
    id: "marriage.conflict",
    domain: "marriage",
    label: { en: "Marital Harmony & Conflict", hi: "दांपत्य जीवन व तनाव", bn: "দাম্পত্য শান্তি ও অশান্তি" },
    sample: { en: "Why are there misunderstandings in marriage?", hi: "वैवाहिक जीवन में अनबन क्यों हो रही है?", bn: "বিবাহিত জীবনে অশান্তি কেন হচ্ছে?" },
    phrases: ["divorce", "separation", "marriage problem", "husband wife fight", "marital issue"],
    keywords: ["divorce", "separation", "fight", "conflict", "unhappy", "cheating", "तलाक", "বিচ্ছেদ"],
    complexTrigger: true,
    jumpTab: "matching",
  },

  // 3. WEALTH (4)
  {
    id: "wealth.growth",
    domain: "wealth",
    label: { en: "Wealth Growth & Savings", hi: "धन वृद्धि व बचत", bn: "ধন বৃদ্ধি ও সঞ্চয়" },
    sample: { en: "When will my financial condition improve?", hi: "मेरी आर्थिक स्थिति कब मजबूत होगी?", bn: "আমার আর্থিক অবস্থা কবে ভালো হবে?" },
    phrases: ["financial condition", "money growth", "become rich", "wealth yoga", "dhana yoga", "paisa kab"],
    keywords: ["wealth", "money", "rich", "income", "finance", "financial", "savings", "paisa", "taka", "धन", "টাকা"],
    jumpTab: "dashas",
  },
  {
    id: "wealth.property",
    domain: "wealth",
    label: { en: "House, Land & Vehicle Purchase", hi: "मकान, भूमि व वाहन योग", bn: "বাড়ি, জমি ও গাড়ি যোগ" },
    sample: { en: "When will I buy a house, land, or car?", hi: "मैं अपना घर या वाहन कब खरीद पाऊँगा?", bn: "কবে নিজের বাড়ি বা গাড়ি কিনতে পারব?" },
    phrases: ["buy house", "buy home", "buy car", "real estate", "property yoga", "ghar kab", "bari kobe"],
    keywords: ["house", "home", "flat", "property", "land", "car", "vehicle", "ghar", "bari", "घर", "বাড়ি"],
    jumpTab: "vargas",
  },
  {
    id: "wealth.debt",
    domain: "wealth",
    label: { en: "Debt, Losses & Financial Stress", hi: "कर्ज व आर्थिक हानि", bn: "ঋণ ও আর্থিক ক্ষতি" },
    sample: { en: "When will I get out of debt and losses?", hi: "मैं कर्ज और नुकसान से कब बाहर निकलूंगा?", bn: "কবে ঋণ ও আর্থিক চাপ থেকে মুক্তি পাব?" },
    phrases: ["out of debt", "clear loan", "financial loss", "karz mukti", "debt free"],
    keywords: ["debt", "loan", "loss", "losses", "karz", "emi", "bankrupt", "कर्ज", "ঋণ"],
    jumpTab: "predictions",
  },
  {
    id: "wealth.windfall",
    domain: "wealth",
    label: { en: "Sudden Gains & Inheritance", hi: "आकस्मिक धन व पैतृक संपत्ति", bn: "হঠাৎ প্রাপ্তি ও উত্তরাধিকার" },
    sample: { en: "Are sudden financial gains or inheritance indicated?", hi: "क्या कुंडली में आकस्मिक लाभ या पैतृक संपत्ति है?", bn: "কুণ্ডলীতে কি হঠাৎ অর্থপ্রাপ্তি বা উত্তরাধিকার আছে?" },
    phrases: ["sudden gain", "windfall", "lottery", "inheritance", "ancestral property"],
    keywords: ["windfall", "sudden", "inheritance", "ancestral", "lottery", "bonus"],
    jumpTab: "strengths",
  },

  // 4. EDUCATION & ABROAD (4)
  {
    id: "edu.studies",
    domain: "education",
    label: { en: "Higher Studies & Academic Focus", hi: "उच्च शिक्षा व पढ़ाई", bn: "উচ্চশিক্ষা ও পড়াশোনা" },
    sample: { en: "How are my higher education and study prospects?", hi: "मेरी उच्च शिक्षा और पढ़ाई के योग कैसे हैं?", bn: "আমার উচ্চশিক্ষা ও পড়াশোনার যোগ কেমন?" },
    phrases: ["higher studies", "masters", "phd", "study focus", "college admission"],
    keywords: ["education", "study", "studies", "degree", "college", "school", "masters", "phd", "शिक्षा", "পড়াশোনা"],
    jumpTab: "vargas",
  },
  {
    id: "edu.foreign",
    domain: "education",
    label: { en: "Foreign Travel, Visa & PR", hi: "विदेश यात्रा व स्थायी निवास", bn: "বিদেশ যাত্রা ও স্থায়ী বসবাস" },
    sample: { en: "Do I have foreign travel or settlement (PR) yoga?", hi: "क्या मेरी कुंडली में विदेश यात्रा या सेटलमेंट का योग है?", bn: "আমার কি বিদেশ যাত্রা বা সেটেলমেন্টের যোগ আছে?" },
    phrases: ["foreign travel", "foreign settlement", "abroad", "green card", "videsh yatra", "bidesh jatra"],
    keywords: ["foreign", "abroad", "visa", "pr", "immigration", "overseas", "videsh", "bidesh", "विदेश", "বিদেশ"],
    jumpTab: "kp",
  },
  {
    id: "edu.stream",
    domain: "education",
    label: { en: "Best Career Stream & Skill", hi: "सही विषय व करियर क्षेत्र", bn: "সঠিক বিষয় ও দক্ষতা" },
    sample: { en: "Which career stream or field suits me best?", hi: "मेरे लिए कौन सा क्षेत्र या विषय सबसे उत्तम है?", bn: "কোন পেশা বা বিষয় আমার জন্য সবচেয়ে ভালো?" },
    phrases: ["which field", "best stream", "which career", "what should i study", "best profession"],
    keywords: ["stream", "field", "branch", "skill", "subject", "it", "medical", "engineering", "arts"],
    jumpTab: "character",
  },
  {
    id: "edu.relocation",
    domain: "education",
    label: { en: "City Change & Relocation", hi: "स्थान परिवर्तन व स्थानांतरण", bn: "স্থান পরিবর্তন" },
    sample: { en: "Will I relocate or move to a new city?", hi: "क्या मेरा शहर या स्थान परिवर्तन होगा?", bn: "আমার কি শহর বা স্থান পরিবর্তন হবে?" },
    phrases: ["move city", "relocate", "change city", "shift home"],
    keywords: ["relocate", "relocation", "move", "city", "shift", "transfer"],
    jumpTab: "predictions",
  },

  // 5. HEALTH (3)
  {
    id: "health.vitality",
    domain: "health",
    label: { en: "Health & Vitality Overview", hi: "स्वास्थ्य व ऊर्जा स्थिति", bn: "স্বাস্থ্য ও জীবনীশক্তি" },
    sample: { en: "How is my overall health and vitality?", hi: "मेरा सामान्य स्वास्थ्य और रोग-प्रतिरोधक क्षमता कैसी है?", bn: "আমার সার্বিক স্বাস্থ্য ও জীবনীশক্তি কেমন?" },
    phrases: ["my health", "health issue", "medical problem", "illness", "bimari"],
    keywords: ["health", "sick", "illness", "disease", "immunity", "surgery", "bimari", "oshukh", "स्वास्थ्य", "স্বাস্থ্য"],
    jumpTab: "strengths",
  },
  {
    id: "health.mental",
    domain: "health",
    label: { en: "Peace of Mind, Anxiety & Sleep", hi: "मानसिक शांति व नींद", bn: "মানসিক শান্তি ও ঘুম" },
    sample: { en: "Why do I feel anxious or restless?", hi: "मन में बेचैनी, चिंता या नींद की कमी क्यों रहती है?", bn: "মনে এত অস্থিরতা, চিন্তা বা ঘুমের সমস্যা কেন?" },
    phrases: ["mental peace", "peace of mind", "anxiety", "overthinking", "sleep issue"],
    keywords: ["stress", "anxiety", "depression", "overthinking", "sleep", "insomnia", "restless", "peace", "mind"],
    jumpTab: "character",
  },
  {
    id: "health.recovery",
    domain: "health",
    label: { en: "Health Recovery Window", hi: "स्वास्थ्य सुधार का समय", bn: "সুস্থ হওয়ার সময়" },
    sample: { en: "When will my health and energy improve?", hi: "मेरे स्वास्थ्य और ऊर्जा में सुधार कब होगा?", bn: "কবে আমার শরীর ও মন সুস্থ হয়ে উঠবে?" },
    phrases: ["health improve", "recovery", "get better", "feel better"],
    keywords: ["recover", "recovery", "heal", "cure", "improve"],
    complexTrigger: true,
    jumpTab: "predictions",
  },

  // 6. FAMILY & KIDS (3)
  {
    id: "family.children",
    domain: "family",
    label: { en: "Progeny & Childbirth Timing", hi: "संतान सुख व समय", bn: "সন্তান যোগ ও সময়" },
    sample: { en: "What does my chart say about children and childbirth?", hi: "कुंडली में संतान सुख का योग कैसा है?", bn: "আমার কুণ্ডলীতে সন্তান যোগ কেমন?" },
    phrases: ["have a baby", "childbirth", "conceive", "santan yog", "progeny"],
    keywords: ["child", "children", "baby", "son", "daughter", "kids", "pregnancy", "santan", "संतान", "সন্তান"],
    jumpTab: "vargas",
  },
  {
    id: "family.parents",
    domain: "family",
    label: { en: "Parents & Home Peace", hi: "माता-पिता व गृह सुख", bn: "বাবা-মা ও পারিবারিক শান্তি" },
    sample: { en: "How is my relationship and support with parents?", hi: "माता-पिता के साथ संबंध व सुख कैसा रहेगा?", bn: "বাবা-মায়ের সাথে সম্পর্ক ও পারিবারিক শান্তি কেমন?" },
    phrases: ["parents health", "mother father", "family peace", "home environment"],
    keywords: ["mother", "father", "parents", "family", "mom", "dad", "mata", "pita", "माता", "বাবা"],
    jumpTab: "basics",
  },
  {
    id: "family.dispute",
    domain: "family",
    label: { en: "Family or Property Dispute", hi: "पारिवारिक या संपत्ति विवाद", bn: "পারিবারিক বা সম্পত্তি বিবাদ" },
    sample: { en: "How will our family or property dispute resolve?", hi: "पारिवारिक या संपत्ति विवाद कब सुलझेगा?", bn: "পারিবারিক বা সম্পত্তি সংক্রান্ত বিবাদ কবে মিটবে?" },
    phrases: ["family dispute", "property dispute", "ancestral dispute", "sibling fight"],
    keywords: ["dispute", "quarrel", "inheritance fight", "sibling", "relative"],
    complexTrigger: true,
    jumpTab: "predictions",
  },

  // 7. TIMING & SADE SATI (4)
  {
    id: "timing.why_now",
    domain: "timing",
    label: { en: "Why Is This Year/Month Happening?", hi: "वर्तमान समय ऐसा क्यों है?", bn: "বর্তমান সময় এমন কেন যাচ্ছে?" },
    sample: { en: "Why is this current year or month feeling this way?", hi: "मेरा वर्तमान समय ऐसा क्यों चल रहा है?", bn: "আমার বর্তমান বছর বা মাসটা এমন কেন যাচ্ছে?" },
    phrases: ["why now", "this year", "current time", "right now", "kya chal raha", "ekhon kemon"],
    keywords: ["now", "today", "current", "year", "month", "phase", "dasha", "hard", "tough", "good", "why"],
    jumpTab: "predictions",
  },
  {
    id: "timing.sade_sati",
    domain: "timing",
    label: { en: "Sade Sati & Dhaiya Status", hi: "साढ़ेसाती व ढैया स्थिति", bn: "সাড়েসাতি ও ঢাইয়া" },
    sample: { en: "Am I in Sade Sati or Saturn Dhaiya right now?", hi: "क्या अभी मेरी साढ़ेसाती या ढैया चल रही है?", bn: "আমার কি এখন শনির সাড়েসাতি বা ঢাইয়া চলছে?" },
    phrases: ["sade sati", "sadesati", "dhaiya", "saturn transit", "shani sadesati"],
    keywords: ["sade", "sati", "dhaiya", "shani", "saturn", "ashtama", "साढ़ेसाती", "সাড়েসাতি"],
    jumpTab: "transits",
  },
  {
    id: "timing.peak_years",
    domain: "timing",
    label: { en: "Best Upcoming Years (100-Yr Map)", hi: "आने वाले श्रेष्ठ वर्ष", bn: "সামনের সেরা বছরগুলো" },
    sample: { en: "Which upcoming years are my golden/peak years?", hi: "मेरे आने वाले सबसे अच्छे और शुभ वर्ष कौन से हैं?", bn: "সামনের কোন বছরগুলো আমার জন্য সবচেয়ে ভালো?" },
    phrases: ["best years", "golden period", "peak years", "upcoming years", "future turning"],
    keywords: ["future", "golden", "best", "turning", "upcoming", "luck", "luckiest", "bhagya"],
    jumpTab: "predictions",
  },
  {
    id: "timing.mahadasha",
    domain: "timing",
    label: { en: "Active Mahadasha & Antardasha Reading", hi: "वर्तमान महादशा व अन्तर्दशा फल", bn: "বর্তমান মহাদশা ও অন্তর্দশার ফল" },
    sample: { en: "How will my current Mahadasha and Antardasha be?", hi: "मेरी वर्तमान महादशा और अन्तर्दशा कैसी रहेगी?", bn: "আমার বর্তমান মহাদশা ও অন্তর্দশা কেমন ফল দেবে?" },
    phrases: ["current dasha", "current mahadasha", "antardasha", "pratyantardasha", "dasha result"],
    keywords: ["mahadasha", "antardasha", "vimshottari", "md", "ad", "दशा", "দশা"],
    jumpTab: "dashas",
  },

  // 8. REMEDIES & NUMBERS (4)
  {
    id: "remedies.gemstone",
    domain: "remedies",
    label: { en: "Safe Gemstone Check (Wear or Avoid)", hi: "रत्न सुझाव (कौन सा पहनें/बचें)", bn: "রত্ন পরামর্শ (কী পরবেন ও এড়াবেন)" },
    sample: { en: "Which gemstone should I wear or avoid?", hi: "मुझे कौन सा रत्न पहनना चाहिए और किससे बचना चाहिए?", bn: "আমার কোন রত্ন পরা উচিত এবং কোনটি এড়ানো উচিত?" },
    phrases: ["which gemstone", "wear stone", "neelam", "pukhraj", "moonga", "panna", "manik", "diamond"],
    keywords: ["gem", "gemstone", "ratna", "stone", "ring", "neelam", "pukhraj", "coral", "emerald", "ruby", "रत्न", "রত্ন"],
    jumpTab: "character",
  },
  {
    id: "remedies.upaya",
    domain: "remedies",
    label: { en: "Mantra, Puja & Daily Upaya", hi: "मंत्र, पूजा व सरल उपाय", bn: "মন্ত্র, পূজা ও সহজ প্রতিকার" },
    sample: { en: "What simple mantras or remedies should I follow?", hi: "मुझे कौन से सरल मंत्र और उपाय करने चाहिए?", bn: "আমার কী কী সহজ মন্ত্র ও প্রতিকার করা উচিত?" },
    phrases: ["what remedy", "daily mantra", "puja", "upaya", "lal kitab remedy"],
    keywords: ["remedy", "remedies", "upaya", "upay", "mantra", "puja", "charity", "dana", "उपाय", "প্রতিকার"],
    jumpTab: "lalkitab",
  },
  {
    id: "remedies.numerology",
    domain: "remedies",
    label: { en: "Lucky Numbers, Days & Colors", hi: "शुभ अंक, दिन व रंग", bn: "শুভ সংখ্যা, দিন ও রঙ" },
    sample: { en: "What are my lucky numbers, days, and colors?", hi: "मेरे शुभ अंक, दिन और रंग कौन से हैं?", bn: "আমার শুভ সংখ্যা, দিন ও রঙ কী কী?" },
    phrases: ["lucky number", "lucky color", "lucky day", "lo shu", "mulank", "bhagyank"],
    keywords: ["lucky", "number", "numbers", "color", "colour", "numerology", "loshu", "mulank", "bhagyank", "अंक", "সংখ্যা"],
    jumpTab: "character",
  },
  {
    id: "remedies.name_number",
    domain: "remedies",
    label: { en: "Name Vibration & Personal Year", hi: "नाम अंक व व्यक्तिगत वर्ष", bn: "নাম সংখ্যা ও ব্যক্তিগত বছর" },
    sample: { en: "Does my name number match my birth numbers?", hi: "क्या मेरा नाम अंक मेरे मूलांक व भाग्यांक से मेल खाता है?", bn: "আমার নামের সংখ্যা কি জন্ম সংখ্যার সাথে মেলে?" },
    phrases: ["name number", "name spelling", "personal year", "chaldean"],
    keywords: ["name", "spelling", "chaldean", "vibration", "signature"],
    jumpTab: "character",
  },

  // 9. LEGAL, EXAMS & COMPETITION (4)
  {
    id: "legal.court",
    domain: "legal",
    label: { en: "Court Case & Legal Outcome", hi: "कोर्ट केस व कानूनी मामला", bn: "মামলা-মোকদ্দমা ও আইনি ফল" },
    sample: { en: "What does my chart show for court cases or legal wins?", hi: "कोर्ट केस या कानूनी मामले में कुंडली क्या कहती है?", bn: "মামলা বা আইনি বিষয়ে আমার কুণ্ডলী কী বলে?" },
    phrases: ["court case", "legal issue", "lawsuit", "police", "litigation"],
    keywords: ["court", "legal", "case", "lawyer", "judge", "litigation", "lawsuit", "मुकदमा", "মামলা"],
    complexTrigger: true,
    jumpTab: "kp",
  },
  {
    id: "legal.exams",
    domain: "legal",
    label: { en: "Competitive Exams & Interviews", hi: "प्रतियोगी परीक्षा व साक्षात्कार", bn: "প্রতিযোগিতামূলক পরীক্ষা ও ইন্টারভিউ" },
    sample: { en: "Will I clear my competitive exam or interview?", hi: "क्या मैं प्रतियोगी परीक्षा या इंटरव्यू पास कर पाऊँगा?", bn: "আমি কি প্রতিযোগিতামূলক পরীক্ষা বা ইন্টারভিউতে সফল হব?" },
    phrases: ["competitive exam", "clear exam", "pass interview", "crack exam"],
    keywords: ["exam", "exams", "interview", "result", "selection", "competition", "test", "परीक्षा", "পরীক্ষা"],
    jumpTab: "strengths",
  },
  {
    id: "legal.enemies",
    domain: "legal",
    label: { en: "Hidden Enemies & Office Politics", hi: "गुप्त शत्रु व राजनीति", bn: "গুপ্ত শত্রু ও কর্মক্ষেত্রের রাজনীতি" },
    sample: { en: "How should I handle rivals or hidden politics?", hi: "विरोधियों या गुप्त शत्रुओं से कैसे बचें?", bn: "শত্রু বা কর্মক্ষেত্রের রাজনীতি থেকে কীভাবে সাবধান থাকব?" },
    phrases: ["hidden enemy", "office politics", "jealous people", "backstabbing"],
    keywords: ["enemy", "enemies", "rival", "politics", "jealous", "evil eye", "nazar"],
    jumpTab: "basics",
  },
  {
    id: "legal.loan_approval",
    domain: "legal",
    label: { en: "Loan Approval & Credit Timing", hi: "लोन स्वीकृति व ऋण योग", bn: "ঋণ মঞ্জুরি ও লোন যোগ" },
    sample: { en: "Will my bank loan or mortgage get approved?", hi: "क्या मेरा बैंक लोन या होम लोन पास होगा?", bn: "আমার ব্যাংক লোন বা গৃহঋণ কি অনুমোদন পাবে?" },
    phrases: ["loan approval", "bank loan", "home loan", "mortgage", "get loan"],
    keywords: ["approve", "approval", "credit", "bank", "mortgage"],
    jumpTab: "kp",
  },

  // 10. SPIRITUALITY & KARMA (4)
  {
    id: "spirit.ishta",
    domain: "spirituality",
    label: { en: "Ishta Devata & Worship Path", hi: "इष्ट देव व पूजा मार्ग", bn: "ইষ্ট দেবতা ও উপাসনা" },
    sample: { en: "Who is my Ishta Devata according to my chart?", hi: "मेरी कुंडली के अनुसार मेरे इष्ट देव कौन हैं?", bn: "আমার কুণ্ডলী অনুযায়ী আমার ইষ্ট দেবতা কে?" },
    phrases: ["ishta devata", "which god", "kuldevta", "who should i worship"],
    keywords: ["ishta", "devata", "deity", "god", "worship", "bhakti", "meditation", "इष्ट", "ইষ্ট"],
    jumpTab: "jaimini",
  },
  {
    id: "spirit.atmakaraka",
    domain: "spirituality",
    label: { en: "Atmakaraka & Soul Purpose", hi: "आत्मकारक व जीवन उद्देश्य", bn: "আত্মকারক ও জীবনের উদ্দেশ্য" },
    sample: { en: "What is my Atmakaraka and main life lesson?", hi: "मेरा आत्मकारक ग्रह और जीवन का मुख्य उद्देश्य क्या है?", bn: "আমার আত্মকারক গ্রহ ও জীবনের মূল উদ্দেশ্য কী?" },
    phrases: ["life purpose", "soul purpose", "atmakaraka", "karakamsha"],
    keywords: ["soul", "purpose", "atmakaraka", "karakamsha", "dharma", "lesson"],
    jumpTab: "jaimini",
  },
  {
    id: "spirit.pitru_rinas",
    domain: "spirituality",
    label: { en: "Lal Kitab Rinas & Ancestral Karma", hi: "लाल किताब ऋण व पितृ कर्म", bn: "লাল কিতাব ঋণ ও পিতৃকর্ম" },
    sample: { en: "Do I have Pitru Dosha or Lal Kitab karmic Rinas?", hi: "क्या मेरी कुंडली में पितृ दोष या लाल किताब ऋण हैं?", bn: "আমার কুণ্ডলীতে কি পিতৃদোষ বা লাল কিতাব ঋণ আছে?" },
    phrases: ["pitru dosha", "pitra dosh", "lal kitab", "karmic debt", "rina"],
    keywords: ["pitru", "pitra", "ancestral", "rina", "rinas", "karma", "kaal sarp", "पितृ", "পিতৃ"],
    jumpTab: "lalkitab",
  },
  {
    id: "spirit.awakening",
    domain: "spirituality",
    label: { en: "Pilgrimage & Spiritual Growth", hi: "तीर्थ यात्रा व आध्यात्मिक उन्नति", bn: "তীর্থযাত্রা ও আধ্যাত্মিক উন্নতি" },
    sample: { en: "When is a good window for pilgrimage or spiritual growth?", hi: "तीर्थ यात्रा और आध्यात्मिक साधना के लिए श्रेष्ठ समय कब है?", bn: "তীর্থযাত্রা বা আধ্যাত্মিক সাধনার সেরা সময় কখন?" },
    phrases: ["pilgrimage", "spiritual growth", "moksha", "temple visit", "sadhana"],
    keywords: ["spiritual", "pilgrimage", "moksha", "sadhana", "guru", "ashram"],
    jumpTab: "dashas",
  },

  // 11. MUHURTA & DAILY TIMING (4)
  {
    id: "muhurta.today_hours",
    domain: "muhurta",
    label: { en: "Best Hours Today (Abhijit & Hora)", hi: "आज का शुभ समय व राहु काल", bn: "আজকের শুভ সময় ও রাহুকাল" },
    sample: { en: "What are the best and avoid hours today?", hi: "आज शुभ मुहूर्त और राहु काल का समय क्या है?", bn: "আজকের শুভ মুহূর্ত ও রাহুকাল কখন?" },
    phrases: ["best time today", "rahu kaal", "abhijit muhurta", "good time today", "shubh muhurat"],
    keywords: ["muhurta", "muhurat", "hora", "choghadiya", "abhijit", "rahu kaal", "today", "मुहूर्त", "মুহূর্ত"],
    jumpTab: "today",
  },
  {
    id: "muhurta.best_days",
    domain: "muhurta",
    label: { en: "Best Days This Month", hi: "इस महीने के शुभ दिन", bn: "এই মাসের শুভ দিনগুলো" },
    sample: { en: "Which days this month are best for big decisions?", hi: "इस महीने बड़े फैसलों के लिए कौन से दिन शुभ हैं?", bn: "এই মাসে বড় সিদ্ধান্তের জন্য কোন দিনগুলো শুভ?" },
    phrases: ["best days this month", "good days this month", "auspicious days"],
    keywords: ["calendar", "dates", "auspicious", "days", "month"],
    jumpTab: "predictions",
  },
  {
    id: "muhurta.launch",
    domain: "muhurta",
    label: { en: "Business / Griha Pravesh Launch", hi: "व्यापार आरंभ व गृह प्रवेश", bn: "ব্যবসা শুরু ও গৃহপ্রবেশ" },
    sample: { en: "How should I pick a date for business launch or Griha Pravesh?", hi: "व्यापार शुरू करने या गृह प्रवेश का मुहूर्त कैसे चुनें?", bn: "ব্যবসা শুরু বা গৃহপ্রবেশের দিন কীভাবে বাছব?" },
    phrases: ["griha pravesh", "business launch", "opening ceremony", "new venture"],
    keywords: ["griha", "pravesh", "ceremony", "inauguration", "launch", "opening"],
    jumpTab: "transits",
  },
  {
    id: "muhurta.tarabala",
    domain: "muhurta",
    label: { en: "Tara Bala & Ghatak Safety", hi: "तारा बल व घातक चक्र जांच", bn: "তারা বল ও ঘাতক বিচার" },
    sample: { en: "What are my Ghatak (caution) weekday, nakshatra & tithi?", hi: "मेरा घातक वार, नक्षत्र और तिथि क्या हैं?", bn: "আমার ঘাতক বার, নক্ষত্র ও তিথি কী কী?" },
    phrases: ["ghatak", "tara bala", "tarabala", "avoid day"],
    keywords: ["ghatak", "tara", "tarabala", "caution", "weekday", "nakshatra"],
    jumpTab: "basics",
  },

  // 12. BUSINESS & STOCKS (4)
  {
    id: "biz.partnership",
    domain: "business",
    label: { en: "Solo vs Partnership Business", hi: "साझेदारी बनाम एकल व्यापार", bn: "অংশীদারি না একক ব্যবসা" },
    sample: { en: "Should I do business solo or with a partner?", hi: "मुझे अकेले व्यापार करना चाहिए या साझेदारी में?", bn: "আমার একা ব্যবসা করা উচিত নাকি পার্টনারশিপে?" },
    phrases: ["partnership business", "business partner", "solo business", "co-founder"],
    keywords: ["partnership", "partner", "cofounder", "solo", "team"],
    jumpTab: "basics",
  },
  {
    id: "biz.industry",
    domain: "business",
    label: { en: "Best Business Sector / Niche", hi: "सर्वश्रेष्ठ व्यापार क्षेत्र", bn: "সেরা ব্যবসার ক্ষেত্র" },
    sample: { en: "Which business or industry suits my chart best?", hi: "मेरी कुंडली के अनुसार कौन सा व्यापार सबसे अच्छा रहेगा?", bn: "আমার কুণ্ডলী অনুযায়ী কোন ব্যবসা সবচেয়ে ভালো চলবে?" },
    phrases: ["which business", "best business", "what business", "industry suits"],
    keywords: ["business", "industry", "trade", "commerce", "agency", "consultancy", "shop"],
    jumpTab: "character",
  },
  {
    id: "biz.stocks",
    domain: "business",
    label: { en: "Share Market & Trading Yoga", hi: "शेयर बाजार व ट्रेडिंग योग", bn: "শেয়ার বাজার ও ট্রেডিং যোগ" },
    sample: { en: "Does my chart favor stock market or long-term investing?", hi: "क्या मेरी कुंडली शेयर बाजार या दीर्घकालिक निवेश के अनुकूल है?", bn: "আমার কুণ্ডলী কি শেয়ার বাজার বা বিনিয়োগের অনুকূল?" },
    phrases: ["stock market", "share market", "trading", "crypto", "intraday", "mutual fund"],
    keywords: ["stock", "stocks", "share", "trading", "invest", "investing", "market", "crypto", "speculation"],
    jumpTab: "strengths",
  },
  {
    id: "biz.side_income",
    domain: "business",
    label: { en: "Side Income & Rental Assets", hi: "अतिरिक्त आय व किराया", bn: "অতিরিক্ত আয় ও ভাড়া" },
    sample: { en: "Can I build passive or side income alongside my job?", hi: "क्या नौकरी के साथ अतिरिक्त या पैसिव आय का योग है?", bn: "চাকরির পাশাপাশি কি বাড়তি আয়ের যোগ আছে?" },
    phrases: ["side income", "passive income", "rental income", "freelance", "side hustle"],
    keywords: ["side", "passive", "rental", "freelance", "extra"],
    jumpTab: "strengths",
  },

  // 13. LOVE & COMPATIBILITY (2)
  {
    id: "love.reconciliation",
    domain: "love",
    label: { en: "Breakup, Reconciliation & Second Chance", hi: "ब्रेकअप, मेल-मिलाप व नया संबंध", bn: "বিচ্ছেদ, পুনর্মিলন ও নতুন সম্পর্ক" },
    sample: { en: "Is there reconciliation or a new relationship ahead?", hi: "क्या पुराने संबंध में सुधार या नया रिश्ता जुड़ने का योग है?", bn: "পুরনো সম্পর্কে মিলন নাকি নতুন সম্পর্কের যোগ আছে?" },
    phrases: ["ex come back", "reconciliation", "breakup", "second marriage", "new relationship"],
    keywords: ["ex", "breakup", "reconcile", "reconciliation", "girlfriend", "boyfriend", "crush", "love"],
    complexTrigger: true,
    jumpTab: "dashas",
  },
  {
    id: "love.matching",
    domain: "love",
    label: { en: "Kundli Matching (Ashtakoota & Nadi)", hi: "कुंडली मिलान (अष्टकूट व नाड़ी)", bn: "কোষ্ঠী মিলন (অষ্টকূট ও নাড়ী)" },
    sample: { en: "How should I check Kundli matching for marriage?", hi: "विवाह के लिए कुंडली मिलान में क्या-क्या देखना चाहिए?", bn: "বিয়ের জন্য কোষ্ঠী মিলনে কী কী দেখা উচিত?" },
    phrases: ["kundli match", "ashtakoota", "guna milan", "nadi dosha", "bhakoot"],
    keywords: ["matching", "match", "ashtakoota", "guna", "compatibility", "kundali milan", "मिलान", "মিলন"],
    jumpTab: "matching",
  },
];

const RASHI_LORD_IDX = [2, 5, 3, 1, 0, 3, 5, 2, 4, 6, 6, 4];
const PLANET_NAMES = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];

function lordOfHouse(lagnaRashi: number, house: number): string {
  return PLANET_NAMES[RASHI_LORD_IDX[(lagnaRashi + house - 1) % 12]];
}

export function answerAstrologyQuestion(
  rawQuestion: string,
  chart: ChartCalculationResponse,
  pred: PredictionResponse | null,
  lang: AppLang = "en"
): QaAnswer {
  const L = (en: string, hi: string, bn: string) => (lang === "hi" ? hi : lang === "bn" ? bn : en);
  const q = rawQuestion.trim();
  const qLower = q.toLowerCase();
  const tokens = qLower.replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);

  // Score all 50 intents
  const scored = QA_INTENTS.map((intent) => {
    let score = 0;
    for (const p of intent.phrases) {
      if (qLower.includes(p)) score += 6;
    }
    for (const kw of intent.keywords) {
      if (tokens.includes(kw) || (kw.length >= 4 && qLower.includes(kw))) score += 2;
    }
    return { intent, score };
  }).sort((a, b) => b.score - a.score);

  const best = scored[0];
  const matchedDomains = new Set(scored.filter((s) => s.score >= 2).map((s) => s.intent.domain));
  const isMultiStory = q.length > 100 || matchedDomains.size >= 2;
  const consultUrl = buildConsultationWhatsAppUrl(chart.birth_data, chart, q || "Personal Kundli Question");

  // Graceful fallback when question is unrecognized
  if (!best || best.score < 2) {
    const topPicks = [QA_INTENTS[0], QA_INTENTS[5], QA_INTENTS[10], QA_INTENTS[24]];
    return {
      intentId: "fallback.custom",
      domain: "timing",
      headline: L("Custom / Complex Question", "व्यक्तिगत / जटिल प्रश्न", "ব্যক্তিগত / জটিল প্রশ্ন"),
      answer: L(
        `Your question doesn't map cleanly to a single standard rule. Tap one of the quick topics below, or send this exact question with ${chart.birth_data.name}'s chart directly to Tarun Sengupta (₹800, 30-min 1-on-1) for a deep human reading.`,
        `आपका प्रश्न एक सामान्य नियम से अधिक विस्तृत है। नीचे दिए त्वरित विषयों में से चुनें, या ${chart.birth_data.name} की कुंडली के साथ यह प्रश्न सीधे तरुण सेनगुप्ता (₹800, 30 मिनट परामर्श) को भेजें।`,
        `আপনার প্রশ্নটি একটি সাধারণ নিয়মের চেয়ে বেশি বিস্তৃত। নিচের দ্রুত বিষয়গুলো বেছে নিন, অথবা ${chart.birth_data.name}-এর কুণ্ডলীসহ সরাসরি তরুণ সেনগুপ্তের (₹৮০০, ৩০ মিনিট পরামর্শ) কাছে পাঠান।`
      ),
      signals: [
        `Active Dasha: ${chart.active_dasha_chain.mahadasha} / ${chart.active_dasha_chain.antardasha} / ${chart.active_dasha_chain.pratyantardasha}`,
        `Lagna: ${localizeRashi(chart.lagna.rashi, lang)} · Moon: ${chart.planets[1].nakshatra_name}`,
      ],
      keyDates: [],
      remedy: L("Pick a focused topic below or book a 1-on-1 consultation.", "नीचे विषय चुनें या परामर्श बुक करें।", "নিচের বিষয় বেছে নিন বা পরামর্শ বুক করুন।"),
      recommendConsult: true,
      consultReason: L("Best answered personally by an astrologer.", "ज्योतिषी से व्यक्तिगत परामर्श उत्तम रहेगा।", "জ্যোতিষীর ব্যক্তিগত পরামর্শ সবচেয়ে উপযোগী।"),
      consultUrl,
      suggestions: topPicks.map((p) => ({ label: p.label[lang], question: p.sample[lang] })),
    };
  }

  const intent = best.intent;
  const lagnaR = chart.lagna.rashi;
  const getP = (name: string) => chart.planets.find((p) => p.name === name)!;
  const savTh = getSavThresholds(chart.ashtakavarga.sav_total);
  const chain = chart.active_dasha_chain;
  const curYear = new Date().getFullYear();
  const age = Math.max(0, Math.min(100, curYear - chart.birth_data.year));
  const yrEntry = pred?.hundred_year[age] ?? pred?.hundred_year.find((y) => y.year === curYear);
  const blueprints = buildLifeReports(chart);
  const doshas = scanDoshas(chart);
  const remedies = computeRemedies(chart);
  const num = computeNumerology(chart.birth_data, lang);
  const whyNow = buildWhyNowSynthesis(chart, pred, lang);

  const fmtP = (name: string) => {
    const p = getP(name);
    return `${localizePlanet(name, lang)} (H${p.house}, ${localizeRashi(p.rashi, lang)}, ${localizeDignity(p.dignity, lang)})`;
  };

  let answer = "";
  const signals: string[] = [];
  const keyDates: string[] = [];
  let remedy = remedies.mantras_and_upayas[0]?.detail || "";
  let recommendConsult = Boolean(intent.complexTrigger || isMultiStory);
  let consultReason = isMultiStory
    ? L("Your question combines multiple life areas — a 30-min 1-on-1 session gives deeper clarity.", "आपके प्रश्न में कई जीवन क्षेत्र जुड़े हैं — 30 मिनट का परामर्श अधिक सटीक मार्गदर्शन देगा।", "আপনার প্রশ্নে একাধিক বিষয় জড়িত — ৩০ মিনিটের সরাসরি পরামর্শে গভীর সমাধান পাবেন।")
    : intent.complexTrigger
      ? L("Sensitive life/legal/relationship matters benefit from personal chart synthesis.", "संवेदनशील कानूनी या पारिवारिक विषयों के लिए व्यक्तिगत परामर्श सर्वोत्तम है।", "সংবেদনশীল আইনি বা পারিবারিক বিষয়ে ব্যক্তিগত পরামর্শই সেরা।")
      : undefined;

  switch (intent.domain) {
    case "career": {
      const l10 = lordOfHouse(lagnaR, 10);
      const h10Sav = chart.ashtakavarga.sav[(lagnaR + 9) % 12];
      const wins = computeTopicPeakWindows(chart, "career");
      const bp = blueprints.find((b) => b.id === "career")!;
      const amkName = chart.planets.find((p) => p.karaka === "AmK")?.name || "Mercury";
      signals.push(`10L: ${fmtP(l10)}`, `AmK: ${fmtP(amkName)}`, `H10 SAV: ${h10Sav} (${h10Sav >= savTh.high ? "Strong" : "Moderate"})`);
      wins.forEach((w) => keyDates.push(`${localizePlanet(w.md, lang)}–${localizePlanet(w.ad, lang)}: ${w.start_date.slice(0, 7)} → ${w.end_date.slice(0, 7)}`));
      if (intent.id === "career.govt_job") {
        const sun = getP("Sun");
        const sat = getP("Saturn");
        const sunStrong = ["Exalted", "Own Sign", "Moolatrikona", "Friend"].includes(sun.dignity) || [1, 4, 5, 9, 10, 11].includes(sun.house);
        answer = L(
          `Government / institutional authority depends on Sun (${fmtP("Sun")}), Saturn (H${sat.house}), and 10th Lord ${localizePlanet(l10, lang)}. ${sunStrong ? "Sun is supportive for steady institutional or government roles." : "Private/corporate or specialized roles may reward you faster than rigid government exams."} Career Score: ${bp.score}/100.`,
          `सरकारी या प्रशासनिक सेवा सूर्य (${fmtP("Sun")}), शनि (भाव ${sat.house}) और दशमेश ${localizePlanet(l10, lang)} पर निर्भर है। ${sunStrong ? "सूर्य सरकारी/प्रशासनिक पद के लिए अनुकूल है।" : "कॉर्पोरेट या विशेषज्ञ क्षेत्र में तेज उन्नति के योग हैं।"} करियर स्कोर: ${bp.score}/100।`,
          `সরকারি বা প্রশাসনিক যোগ সূর্য (${fmtP("Sun")}), শনি (ভাব ${sat.house}) এবং দশমপতি ${localizePlanet(l10, lang)}-এর ওপর নির্ভরশীল। ${sunStrong ? "সূর্য সরকারি/প্রশাসনিক পদের জন্য অনুকূল।" : "বেসরকারি বা বিশেষায়িত ক্ষেত্রে দ্রুত উন্নতির যোগ বেশি।"} কর্ম স্কোর: ${bp.score}/100।`
        );
      } else {
        answer = L(
          `${bp.headline} (Score ${bp.score}/100). Your 10th Lord is ${fmtP(l10)} and Amatyakaraka is ${fmtP(amkName)}. Running ${chain.mahadasha}–${chain.antardasha} Dasha; ${wins[0] ? `top growth window runs ${wins[0].start_date.slice(0, 7)} to ${wins[0].end_date.slice(0, 7)}.` : bp.timing}`,
          `${bp.headline} (स्कोर ${bp.score}/100)। दशमेश ${fmtP(l10)} व अमात्यकारक ${fmtP(amkName)} हैं। वर्तमान दशा ${chain.mahadasha}–${chain.antardasha} है; ${wins[0] ? `प्रमुख उन्नति अवधि ${wins[0].start_date.slice(0, 7)} से ${wins[0].end_date.slice(0, 7)} है।` : bp.timing}`,
          `${bp.headline} (স্কোর ${bp.score}/100)। দশমপতি ${fmtP(l10)} এবং অমাত্যকারক ${fmtP(amkName)}। বর্তমান দশা ${chain.mahadasha}–${chain.antardasha}; ${wins[0] ? `শীর্ষ উন্নতির সময় ${wins[0].start_date.slice(0, 7)} থেকে ${wins[0].end_date.slice(0, 7)}।` : bp.timing}`
        );
      }
      break;
    }

    case "marriage":
    case "love": {
      const l7 = lordOfHouse(lagnaR, 7);
      const l5 = lordOfHouse(lagnaR, 5);
      const manglik = doshas.find((d) => d.name.toLowerCase().includes("manglik"));
      const wins = computeTopicPeakWindows(chart, "marriage");
      const bp = blueprints.find((b) => b.id === "marriage")!;
      const dkName = chart.planets.find((p) => p.karaka === "DK")?.name || "Venus";
      signals.push(`7L: ${fmtP(l7)}`, `Venus: ${fmtP("Venus")}`, `DK: ${fmtP(dkName)}`, `Manglik: ${manglik?.status || "Clear"}`);
      wins.forEach((w) => keyDates.push(`${localizePlanet(w.md, lang)}–${localizePlanet(w.ad, lang)}: ${w.start_date.slice(0, 7)} → ${w.end_date.slice(0, 7)}`));
      const loveLink = getP(l5).house === 7 || getP(l7).house === 5 || getP("Venus").house === 5;
      answer = L(
        `${bp.headline} (Score ${bp.score}/100). 7th Lord is ${fmtP(l7)}, Darakaraka is ${fmtP(dkName)}, and Manglik status is ${manglik?.status || "Clear"}. ${intent.id === "marriage.love_arranged" ? (loveLink ? "5th–7th connection favors love or self-chosen marriage." : "Stronger 7th/Upapada setup favors family-assisted or traditional marriage.") : ""} ${wins[0] ? `Key relationship window: ${wins[0].start_date.slice(0, 7)} → ${wins[0].end_date.slice(0, 7)}.` : ""}`,
        `विवाह स्कोर ${bp.score}/100। सप्तमेश ${fmtP(l7)}, दारकारक ${fmtP(dkName)} और मांगलिक स्थिति "${manglik?.status || "Clear"}" है। ${wins[0] ? `प्रमुख विवाह/संबंध अवधि: ${wins[0].start_date.slice(0, 7)} → ${wins[0].end_date.slice(0, 7)}।` : ""}`,
        `বিবাহ স্কোর ${bp.score}/100। সপ্তমপতি ${fmtP(l7)}, দারকারক ${fmtP(dkName)} এবং মাঙ্গলিক অবস্থা "${manglik?.status || "Clear"}"। ${wins[0] ? `প্রধান সময়কাল: ${wins[0].start_date.slice(0, 7)} → ${wins[0].end_date.slice(0, 7)}।` : ""}`
      );
      if (manglik?.status === "Active") recommendConsult = true;
      break;
    }

    case "wealth":
    case "business": {
      const l2 = lordOfHouse(lagnaR, 2);
      const l4 = lordOfHouse(lagnaR, 4);
      const l11 = lordOfHouse(lagnaR, 11);
      const wins = computeTopicPeakWindows(chart, "wealth");
      const bp = blueprints.find((b) => b.id === "wealth")!;
      signals.push(`2L: ${fmtP(l2)}`, `11L: ${fmtP(l11)}`, `4L (Property): ${fmtP(l4)}`, `SAV H2/H11: ${chart.ashtakavarga.sav[(lagnaR + 1) % 12]}/${chart.ashtakavarga.sav[(lagnaR + 10) % 12]}`);
      wins.forEach((w) => keyDates.push(`${localizePlanet(w.md, lang)}–${localizePlanet(w.ad, lang)}: ${w.start_date.slice(0, 7)} → ${w.end_date.slice(0, 7)}`));
      answer = L(
        `${bp.headline} (Score ${bp.score}/100). Wealth 2nd Lord is ${fmtP(l2)}, Gains 11th Lord is ${fmtP(l11)}, and Property 4th Lord is ${fmtP(l4)}. ${intent.id === "biz.stocks" ? "For stock market/trading, keep 80%+ in long-term compounding and avoid leverage during 6/8/12 Antardashas." : ""} ${wins[0] ? `Strongest financial window: ${wins[0].start_date.slice(0, 7)} → ${wins[0].end_date.slice(0, 7)}.` : ""}`,
        `${bp.headline} (स्कोर ${bp.score}/100)। धनेश ${fmtP(l2)}, लाभेश ${fmtP(l11)} व चतुर्थेश ${fmtP(l4)} हैं। ${wins[0] ? `प्रमुख आर्थिक अवधि: ${wins[0].start_date.slice(0, 7)} → ${wins[0].end_date.slice(0, 7)}।` : ""}`,
        `${bp.headline} (স্কোর ${bp.score}/100)। ধনপতি ${fmtP(l2)}, লাভপতি ${fmtP(l11)} এবং চতুর্থপতি ${fmtP(l4)}। ${wins[0] ? `সেরা আর্থিক সময়কাল: ${wins[0].start_date.slice(0, 7)} → ${wins[0].end_date.slice(0, 7)}।` : ""}`
      );
      break;
    }

    case "education": {
      const l4 = lordOfHouse(lagnaR, 4);
      const l5 = lordOfHouse(lagnaR, 5);
      const l9 = lordOfHouse(lagnaR, 9);
      const l12 = lordOfHouse(lagnaR, 12);
      const rahu = getP("Rahu");
      const foreignHit = [9, 12].includes(getP(l9).house) || [9, 12].includes(getP(l12).house) || [9, 12, 4].includes(rahu.house);
      signals.push(`5L: ${fmtP(l5)}`, `9L: ${fmtP(l9)}`, `12L: ${fmtP(l12)}`, `Mercury: ${fmtP("Mercury")}`);
      answer = L(
        intent.id === "edu.foreign"
          ? `Foreign travel & settlement look at 9th Lord ${fmtP(l9)}, 12th Lord ${fmtP(l12)}, and Rahu (H${rahu.house}). ${foreignHit ? "Your chart carries active 9th/12th/Rahu mobility signals supporting overseas travel or settlement during Rahu, Moon, or 9L/12L Antardashas." : "Short-term overseas work/study trips are more likely than permanent relocation unless a 9L/12L Dasha runs."}`
          : `Education & intelligence are steered by 4th Lord ${fmtP(l4)}, 5th Lord ${fmtP(l5)}, and Mercury (${fmtP("Mercury")}). Best focus fields: ${chart.character.career_inclinations.slice(0, 3).join(", ")}.`,
        `शिक्षा व विदेश योग चतुर्थेश ${fmtP(l4)}, पंचमेश ${fmtP(l5)}, नवमेश ${fmtP(l9)} और द्वादशेश ${fmtP(l12)} से देखे जाते हैं। ${foreignHit ? "कुंडली में विदेश यात्रा/स्थानांतरण के सक्रिय संकेत हैं।" : "नियमित अध्ययन और 5/9/10 भाव की दशा में अच्छी सफलता मिलेगी।"}`,
        `শিক্ষা ও বিদেশ যোগ চতুর্থপতি ${fmtP(l4)}, পঞ্চমপতি ${fmtP(l5)}, নবমপতি ${fmtP(l9)} এবং দ্বাদশপতি ${fmtP(l12)} দ্বারা বিচার্য। ${foreignHit ? "কুণ্ডলীতে বিদেশ যাত্রা বা বসবাসের সক্রিয় যোগ রয়েছে।" : "নিয়মিত অধ্যয়ন ও ৫ম/৯ম দশায় ভালো সাফল্য আসবে।"}`
      );
      break;
    }

    case "health": {
      const l1 = lordOfHouse(lagnaR, 1);
      const l6 = lordOfHouse(lagnaR, 6);
      const moon = getP("Moon");
      signals.push(`Lagna Lord: ${fmtP(l1)}`, `Moon: ${fmtP("Moon")}`, `6L: ${fmtP(l6)}`);
      if (yrEntry) keyDates.push(`Current Year ${yrEntry.year}: ${yrEntry.score}/100 (${yrEntry.phase_label})`);
      answer = L(
        `Vitality is anchored by Lagna Lord ${fmtP(l1)} and Moon (${fmtP("Moon")}). ${yrEntry?.sade_sati ? "Sade Sati is active this year, so pace sleep and stress carefully." : "Keep steady daily routine; avoid over-exertion during 6th/8th/12th Antardashas."} (Astrology complements, never replaces, medical advice.)`,
        `स्वास्थ्य का आधार लग्नेश ${fmtP(l1)} व चंद्र (${fmtP("Moon")}) हैं। ${yrEntry?.sade_sati ? "इस वर्ष साढ़ेसाती सक्रिय है — नींद और तनाव का ध्यान रखें।" : "नियमित दिनचर्या रखें; 6/8/12 भाव की दशा में सावधानी बरतें।"}`,
        `স্বাস্থ্যের মূল ভিত্তি লগ্নপতি ${fmtP(l1)} এবং চন্দ্র (${fmtP("Moon")})। ${yrEntry?.sade_sati ? "এই বছর সাড়েসাতি চলছে — ঘুম ও মানসিক চাপের যত্ন নিন।" : "নিয়মিত রুটিন মেনে চলুন; ৬/৮/১২ দশায় সতর্ক থাকুন।"}`
      );
      break;
    }

    case "family": {
      const l5 = lordOfHouse(lagnaR, 5);
      const jup = getP("Jupiter");
      const l4 = lordOfHouse(lagnaR, 4);
      signals.push(`4L (Home): ${fmtP(l4)}`, `5L (Progeny): ${fmtP(l5)}`, `Jupiter: ${fmtP("Jupiter")}`);
      answer = L(
        intent.id === "family.children"
          ? `Progeny & children are seen from 5th Lord ${fmtP(l5)}, Jupiter (${fmtP("Jupiter")}), and Saptamsha (D-7). Periods of Jupiter, 5th Lord, or Putra Karaka bring the strongest family expansion support.`
          : `Home harmony & parents depend on 4th Lord ${fmtP(l4)}, Moon (${fmtP("Moon")}), and Sun (${fmtP("Sun")}). Patience during Saturn/Rahu transits protects domestic peace.`,
        `परिवार व संतान सुख चतुर्थेश ${fmtP(l4)}, पंचमेश ${fmtP(l5)} और गुरु (${fmtP("Jupiter")}) से देखे जाते हैं। गुरु व पंचमेश की दशा परिवार के लिए शुभ रहती है।`,
        `পরিবার ও সন্তান সুখ চতুর্থপতি ${fmtP(l4)}, পঞ্চমপতি ${fmtP(l5)} এবং বৃহস্পতি (${fmtP("Jupiter")}) থেকে বিচার করা হয়। বৃহস্পতি ও পঞ্চমপতির দশা পরিবারের জন্য শুভ।`
      );
      break;
    }

    case "timing": {
      const topYrs = [...(pred?.hundred_year || [])]
        .filter((y) => y.year >= curYear && y.year <= curYear + 15)
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);
      topYrs.forEach((y) => keyDates.push(`${y.year} (Age ${y.age}): ${y.score}/100 · ${y.mahadasha}/${y.antardasha}`));
      signals.push(`Active: ${chain.mahadasha} / ${chain.antardasha} / ${chain.pratyantardasha}`, ...(yrEntry ? [`${yrEntry.year}: ${yrEntry.score}/100 (${yrEntry.sade_sati ? "Sade Sati" : "Saturn Clear"})`] : []));
      answer = whyNow.summary + (topYrs.length > 0 ? L(` Upcoming peak years: ${topYrs.map((y) => `${y.year} (${y.score}/100)`).join(", ")}.`, ` आने वाले श्रेष्ठ वर्ष: ${topYrs.map((y) => `${y.year} (${y.score}/100)`).join(", ")}।`, ` সামনের সেরা বছর: ${topYrs.map((y) => `${y.year} (${y.score}/100)`).join(", ")}।`) : "");
      break;
    }

    case "remedies": {
      signals.push(`Ishta Devata: ${remedies.ishta_devata}`, `Mulank: ${num.mulank} · Bhagyank: ${num.bhagyank}`);
      if (intent.id === "remedies.gemstone") {
        const rec = remedies.gemstones.map((g) => `${g.gem} (${g.planet}, ${g.role})`).join("; ");
        const avd = remedies.avoid_gems.slice(0, 3).join("; ");
        answer = L(
          `Safe functional-benefic gemstones: ${rec || "Prefer Mantras/Dana"}. Avoid: ${avd || "6th/8th/12th lord stones without personal review"}.`,
          `सुरक्षित शुभ रत्न: ${rec || "मंत्र व दान उत्तम हैं"}। बचें: ${avd || "बिना परामर्श 6/8/12 भाव के रत्न न पहनें"}।`,
          `নিরাপদ শুভ রত্ন: ${rec || "মন্ত্র ও দানই শ্রেয়"}। এড়িয়ে চলুন: ${avd || "পরামর্শ ছাড়া ৬/৮/১২ ভাবের রত্ন পরবেন না"}।`
        );
      } else if (intent.id.startsWith("remedies.num") || intent.id === "remedies.name_number") {
        answer = `${num.summary} ${L("Lucky Days:", "शुभ दिन:", "শুভ দিন:")} ${num.luckyDays} · ${L("Colors:", "रंग:", "রঙ:")} ${num.luckyColors} · ${L("Personal Year:", "व्यक्तिगत वर्ष:", "ব্যক্তিগত বছর:")} ${num.personalYear}.`;
      } else {
        answer = remedies.mantras_and_upayas.map((u) => `${u.title}: ${u.detail}`).join(" ");
      }
      break;
    }

    case "legal": {
      const l6 = lordOfHouse(lagnaR, 6);
      const l11 = lordOfHouse(lagnaR, 11);
      const h6Sav = chart.ashtakavarga.sav[(lagnaR + 5) % 12];
      const h11Sav = chart.ashtakavarga.sav[(lagnaR + 10) % 12];
      signals.push(`6L: ${fmtP(l6)}`, `11L: ${fmtP(l11)}`, `SAV H6/H11: ${h6Sav}/${h11Sav}`);
      answer = L(
        `Competition, exams, and disputes compare 6th House (SAV ${h6Sav}, Lord ${localizePlanet(l6, lang)}) against 11th House gains (SAV ${h11Sav}, Lord ${localizePlanet(l11, lang)}). ${h11Sav >= h6Sav ? "11th house support favors overcoming obstacles and clearing exams with steady preparation." : "6th house pressure requires extra documentation, patience, and disciplined effort."}`,
        `प्रतियोगिता, परीक्षा व विवाद में षष्ठमेश ${localizePlanet(l6, lang)} (SAV ${h6Sav}) व एकादशेश ${localizePlanet(l11, lang)} (SAV ${h11Sav}) की तुलना होती है। ${h11Sav >= h6Sav ? "एकादश भाव का बल सफलता व विजय के पक्ष में है।" : "धैर्य व व्यवस्थित प्रयास आवश्यक है।"}`,
        `প্রতিযোগিতা, পরীক্ষা ও বিবাদে ষষ্ঠপতি ${localizePlanet(l6, lang)} (SAV ${h6Sav}) ও একাদশপতি ${localizePlanet(l11, lang)} (SAV ${h11Sav}) দেখা হয়। ${h11Sav >= h6Sav ? "একাদশ ভাবের বল সাফল্য ও জয়ের পক্ষে।" : "ধৈর্য, নথিপত্র ও শৃঙ্খলাবদ্ধ পরিশ্রম জরুরি।"}`
      );
      break;
    }

    case "spirituality": {
      const ak = chart.jaimini.atmakaraka;
      const rinas = chart.lal_kitab?.rinas.filter((r) => r.present) || [];
      signals.push(`Ishta Devata: ${remedies.ishta_devata}`, `Atmakaraka: ${localizePlanet(ak, lang)}`, `Active Rinas: ${rinas.length}`);
      answer = L(
        `Your Atmakaraka (soul planet) is ${fmtP(ak)}, guiding spiritual growth through ${remedies.ishta_devata}. ${rinas.length > 0 ? `Lal Kitab notes ${rinas.length} karmic Rina(s): ${rinas.map((r) => r.name).join(", ")}.` : "No major Lal Kitab Rina active."}`,
        `आपका आत्मकारक ग्रह ${fmtP(ak)} है और इष्ट देव ${remedies.ishta_devata} हैं। ${rinas.length > 0 ? `लाल किताब में ${rinas.length} ऋण सक्रिय हैं: ${rinas.map((r) => r.name).join(", ")}।` : "कोई प्रमुख लाल किताब ऋण सक्रिय नहीं है।"}`,
        `আপনার আত্মকারক গ্রহ ${fmtP(ak)} এবং ইষ্ট দেবতা ${remedies.ishta_devata}। ${rinas.length > 0 ? `লাল কিতাবে ${rinas.length}টি ঋণ সক্রিয়: ${rinas.map((r) => r.name).join(", ")}।` : "বড় কোনো লাল কিতাব ঋণ সক্রিয় নেই।"}`
      );
      break;
    }

    case "muhurta": {
      const todayD = pred?.daily_week[0];
      const topH = (pred?.hourly || []).filter((h) => h.is_day && h.score >= 70).slice(0, 2);
      const bestCal = [...(pred?.month_calendar || [])].sort((a, b) => b.score - a.score).slice(0, 3);
      bestCal.forEach((d) => keyDates.push(`${d.date}: ${d.score}/100 (${d.tithi})`));
      signals.push(`Abhijit: ${pred?.panchanga.abhijit_muhurta || chart.panchanga.abhijit_muhurta}`, `Rahu Kaal: ${todayD?.rahu_kaal || chart.panchanga.rahu_kaal}`);
      answer = L(
        `Today's Abhijit Muhurta is ${pred?.panchanga.abhijit_muhurta || chart.panchanga.abhijit_muhurta}. Avoid new starts during Rahu Kaal (${todayD?.rahu_kaal || chart.panchanga.rahu_kaal}). ${topH.length ? `Top day slots: ${topH.map((h) => `${h.time_window} (${h.hora_lord})`).join(", ")}.` : ""}`,
        `आज अभिजित मुहूर्त ${pred?.panchanga.abhijit_muhurta || chart.panchanga.abhijit_muhurta} है। राहु काल (${todayD?.rahu_kaal || chart.panchanga.rahu_kaal}) में नए कार्य टालें।`,
        `আজকের অভিজিৎ মুহূর্ত ${pred?.panchanga.abhijit_muhurta || chart.panchanga.abhijit_muhurta}। রাহুকাল (${todayD?.rahu_kaal || chart.panchanga.rahu_kaal})-এ নতুন কাজ এড়িয়ে চলুন।`
      );
      break;
    }
  }

  // Note role of active Mahadasha lord
  const mdRole = classifyFunctionalRole(lagnaR, chain.mahadasha);
  signals.push(`${localizePlanet(chain.mahadasha, lang)} Role: ${mdRole}`);

  return {
    intentId: intent.id,
    domain: intent.domain,
    headline: intent.label[lang],
    answer,
    signals,
    keyDates,
    remedy,
    recommendConsult,
    consultReason,
    consultUrl,
    jumpTab: intent.jumpTab,
  };
}
