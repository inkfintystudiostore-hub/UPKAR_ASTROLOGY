import type { BirthData } from "../types/jyotish";
import type { AppLang } from "./i18n";

export interface LoShuPlane {
  name: string;
  numbers: [number, number, number];
  complete: boolean;
  meaning: string;
}

export interface NumerologyResult {
  mulank: number; // Psychic / Birth Day number (1..9)
  bhagyank: number; // Destiny / Full DOB number (1..9)
  nameCompound: number;
  nameNumber: number; // Chaldean Name number (1..9)
  personalYear: number;
  rulerPlanet: string;
  friendlyNumbers: number[];
  enemyNumbers: number[];
  luckyDays: string;
  luckyColors: string;
  luckyGem: string;
  summary: string;
  loShuCounts: Record<number, number>; // 1..9 -> frequency
  missingNumbers: number[];
  missingRemedies: { num: number; planet: string; remedy: string }[];
  planes: LoShuPlane[];
}

const CHALDEAN: Record<string, number> = {
  A: 1, I: 1, J: 1, Q: 1, Y: 1,
  B: 2, K: 2, R: 2,
  C: 3, G: 3, L: 3, S: 3,
  D: 4, M: 4, T: 4,
  E: 5, H: 5, N: 5, X: 5,
  U: 6, V: 6, W: 6,
  O: 7, Z: 7,
  F: 8, P: 8,
};

function reduce1To9(n: number): number {
  let v = Math.abs(Math.floor(n));
  if (v === 0) return 9;
  while (v > 9) {
    let s = 0;
    while (v > 0) {
      s += v % 10;
      v = Math.floor(v / 10);
    }
    v = s;
  }
  return v;
}

const NUM_META: Record<
  number,
  {
    planet: string;
    friends: number[];
    enemies: number[];
    days: string;
    colors: string;
    gem: string;
    en: string;
    bn: string;
    hi: string;
    missingRemedy: string;
  }
> = {
  1: {
    planet: "Sun",
    friends: [1, 2, 3, 5, 9],
    enemies: [8],
    days: "Sunday, Monday",
    colors: "Gold, Saffron, Warm Yellow",
    gem: "Ruby (Manik)",
    en: "Natural leader, independent thinker, ambitious, and drawn to authority and original work.",
    bn: "জন্মগত নেতৃত্বগুণ, স্বাধীনচেতা, উচ্চাকাঙ্ক্ষী এবং মৌলিক কর্মে সফল।",
    hi: "स्वाभाविक नेतृत्व क्षमता, स्वतंत्र विचार, महत्वाकांक्षी एवं मौलिक कार्यों में सफल।",
    missingRemedy: "Offer morning water to the Sun; place a small water fountain or mirror in the North.",
  },
  2: {
    planet: "Moon",
    friends: [1, 2, 3, 5],
    enemies: [4, 8, 9],
    days: "Monday, Friday",
    colors: "White, Cream, Pearl",
    gem: "Pearl (Moti)",
    en: "Intuitive, diplomatic, emotionally perceptive, and gifted in partnerships and creative harmony.",
    bn: "সংবেদনশীল, কূটনৈতিক, গভীর অন্তর্দৃষ্টিসম্পন্ন এবং সম্পর্ক ও সৃজনশীলতায় দক্ষ।",
    hi: "संवेदनशील, कूटनीतिक, सहज अंतर्ज्ञान से युक्त तथा साझेदारी व रचनात्मकता में निपुण।",
    missingRemedy: "Drink water from a silver vessel; keep South-West clutter-free and respect elders.",
  },
  3: {
    planet: "Jupiter",
    friends: [1, 2, 3, 9],
    enemies: [5, 6],
    days: "Thursday, Tuesday",
    colors: "Yellow, Ochre, Violet",
    gem: "Yellow Sapphire (Pukhraj)",
    en: "Wise, expressive, disciplined mentor who thrives in teaching, advisory, finance, and growth.",
    bn: "জ্ঞানী, বাকপটু, শৃঙ্খলাপরায়ণ এবং শিক্ষা, পরামর্শ, অর্থ ও নেতৃত্বমূলক ক্ষেত্রে উজ্জ্বল।",
    hi: "ज्ञानी, वाक्पटु, अनुशासित मार्गदर्शक जो शिक्षा, परामर्श, वित्त और विकास में चमकते हैं।",
    missingRemedy: "Keep a green plant in the East; wear a touch of yellow on Thursdays.",
  },
  4: {
    planet: "Rahu",
    friends: [1, 5, 6, 7],
    enemies: [2, 9],
    days: "Saturday, Sunday",
    colors: "Electric Blue, Grey, Khaki",
    gem: "Hessonite (Gomed)",
    en: "Systematic, unconventional problem-solver with strong practical grit and sudden breakthroughs.",
    bn: "বাস্তববাদী, ব্যতিক্রমী চিন্তাবিদ, দৃঢ় পরিশ্রমী এবং অপ্রত্যাশিত সাফল্যের অধিকারী।",
    hi: "व्यावहारिक, अपरंपरागत समस्या-समाधानकर्ता, दृढ़ परिश्रमी एवं अचानक बड़ी सफलता के कारक।",
    missingRemedy: "Keep a wooden pen or bamboo in South-East; maintain structured daily checklists.",
  },
  5: {
    planet: "Mercury",
    friends: [1, 2, 5, 6],
    enemies: [3],
    days: "Wednesday, Friday",
    colors: "Emerald Green, Light Grey, White",
    gem: "Emerald (Panna)",
    en: "Adaptable, sharp communicator, business-minded, and energized by travel, trade, and variety.",
    bn: "চতুর, বাগ্মী, ব্যবসাবুদ্ধিসম্পন্ন এবং ভ্রমণ, যোগাযোগ ও নতুন সুযোগে দ্রুত মানিয়ে নিতে সক্ষম।",
    hi: "चतुर, प्रभावशाली वक्ता, व्यापार-कुशल तथा यात्रा, संचार व नए अवसरों में शीघ्र सफल।",
    missingRemedy: "Wear green accents on Wednesdays; keep the center (Brahmasthan) of the home open.",
  },
  6: {
    planet: "Venus",
    friends: [4, 5, 6, 8],
    enemies: [1, 2, 3],
    days: "Friday, Wednesday",
    colors: "Pastel Blue, Pink, Ivory",
    gem: "Diamond / White Opal",
    en: "Magnetic, artistic, family-centered, and naturally inclined toward beauty, luxury, and hospitality.",
    bn: "আকর্ষণীয়, শিল্পমনা, পরিবারপ্রিয় এবং সৌন্দর্য, স্বাচ্ছন্দ্য ও আতিথেয়তায় সমৃদ্ধ।",
    hi: "आकर्षक, कलाप्रेमी, परिवार-निष्ठ तथा सौंदर्य, सुख-सुविधा और आतिथ्य में समृद्ध।",
    missingRemedy: "Wear a golden/metallic watch; keep North-West tidy and practice Friday charity.",
  },
  7: {
    planet: "Ketu",
    friends: [1, 4, 5, 6],
    enemies: [2, 8],
    days: "Monday, Thursday",
    colors: "Sea Green, Soft Yellow, White",
    gem: "Cat's Eye (Lehsunia)",
    en: "Analytical researcher, spiritual seeker, deeply observant, and successful in specialized fields.",
    bn: "গবেষণামনস্ক, আধ্যাত্মিক, গভীর পর্যবেক্ষক এবং বিশেষজ্ঞ ও বিশ্লেষণাত্মক কাজে সফল।",
    hi: "गहन शोधकर्ता, आध्यात्मिक, सूक्ष्म पर्यवेक्षक तथा विशेषज्ञ व विश्लेषणात्मक क्षेत्रों में सफल।",
    missingRemedy: "Feed stray dogs; wear a silver ring or keep a metal wind-chime in the West.",
  },
  8: {
    planet: "Saturn",
    friends: [4, 5, 6, 8],
    enemies: [1, 2, 9],
    days: "Saturday, Friday",
    colors: "Navy Blue, Black, Deep Purple",
    gem: "Blue Sapphire (Neelam)",
    en: "Karmic builder with immense endurance, justice-oriented mindset, and lasting material mastery.",
    bn: "অসীম ধৈর্যশীল, ন্যায়পরায়ণ, কর্মযোগী এবং দীর্ঘমেয়াদি স্থায়ী সাফল্যের নির্মাতা।",
    hi: "असीम धैर्यवान, न्यायप्रिय, कर्मयोगी तथा दीर्घकालिक स्थायी सफलता के निर्माता।",
    missingRemedy: "Donate black sesame/mustard oil on Saturdays; keep North-East clean and bright.",
  },
  9: {
    planet: "Mars",
    friends: [1, 2, 3, 9],
    enemies: [2, 4, 8],
    days: "Tuesday, Thursday",
    colors: "Crimson, Coral Red, Saffron",
    gem: "Red Coral (Moonga)",
    en: "Courageous, humanitarian, dynamic achiever driven by purpose, courage, and bold execution.",
    bn: "সাহসী, মানবতাবাদী, উদ্যমী এবং মহৎ উদ্দেশ্য ও দৃঢ় পদক্ষেপে লক্ষ্য অর্জনে সক্ষম।",
    hi: "साहसी, मानवतावादी, ऊर्जावान तथा उच्च उद्देश्य और दृढ़ संकल्प से लक्ष्य सिद्ध करने वाले।",
    missingRemedy: "Keep a warm lamp in the South; share sweets on Tuesdays.",
  },
};

export function computeNumerology(birth: BirthData, lang: AppLang = "en"): NumerologyResult {
  const mulank = reduce1To9(birth.day);
  const dobDigits = `${birth.day}${birth.month}${birth.year}`
    .split("")
    .map((c) => Number(c))
    .filter((n) => Number.isFinite(n));
  const bhagyank = reduce1To9(dobDigits.reduce((a, b) => a + b, 0));

  let nameCompound = 0;
  for (const ch of birth.name.toUpperCase()) {
    if (CHALDEAN[ch]) nameCompound += CHALDEAN[ch];
  }
  const nameNumber = nameCompound > 0 ? reduce1To9(nameCompound) : mulank;

  const curYear = new Date().getFullYear();
  const personalYear = reduce1To9(birth.day + birth.month + reduce1To9(curYear));

  // Lo Shu Grid counts (DOB digits + Mulank + Bhagyank)
  const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };
  for (const d of dobDigits) {
    if (d >= 1 && d <= 9) counts[d] += 1;
  }
  if (birth.day > 9 && birth.day !== 10 && birth.day !== 20 && birth.day !== 30) {
    counts[mulank] += 1;
  }
  counts[bhagyank] += 1;

  const missingNumbers = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => counts[n] === 0);
  const missingRemedies = missingNumbers.map((n) => ({
    num: n,
    planet: NUM_META[n].planet,
    remedy: NUM_META[n].missingRemedy,
  }));

  const has = (a: number, b: number, c: number) => counts[a] > 0 && counts[b] > 0 && counts[c] > 0;
  const planes: LoShuPlane[] = [
    { name: "Raj Yoga (Golden 4-5-6)", numbers: [4, 5, 6], complete: has(4, 5, 6), meaning: "Exceptional material fortune, luxury & execution." },
    { name: "Silver Yoga (2-5-8)", numbers: [2, 5, 8], complete: has(2, 5, 8), meaning: "Property, land assets & steady real-estate wealth." },
    { name: "Mental Plane (4-9-2)", numbers: [4, 9, 2], complete: has(4, 9, 2), meaning: "Sharp memory, strategic intellect & foresight." },
    { name: "Emotional Plane (3-5-7)", numbers: [3, 5, 7], complete: has(3, 5, 7), meaning: "Deep heart, spiritual wisdom & artistic empathy." },
    { name: "Practical Plane (8-1-6)", numbers: [8, 1, 6], complete: has(8, 1, 6), meaning: "Grounded career success & reliable execution." },
    { name: "Willpower Plane (9-5-1)", numbers: [9, 5, 1], complete: has(9, 5, 1), meaning: "Unstoppable determination & leadership grit." },
  ];

  const meta = NUM_META[mulank];
  return {
    mulank,
    bhagyank,
    nameCompound,
    nameNumber,
    personalYear,
    rulerPlanet: meta.planet,
    friendlyNumbers: meta.friends,
    enemyNumbers: meta.enemies,
    luckyDays: meta.days,
    luckyColors: meta.colors,
    luckyGem: meta.gem,
    summary: meta[lang] || meta.en,
    loShuCounts: counts,
    missingNumbers,
    missingRemedies,
    planes,
  };
}
