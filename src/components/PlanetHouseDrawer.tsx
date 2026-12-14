import React from "react";
import { X } from "lucide-react";
import type { ChartCalculationResponse } from "../types/jyotish";
import { localizeDignity, localizePlanet, localizeRashi, type AppLang } from "../utils/i18n";
import { getSavThresholds } from "../utils/lifeInsights";
import { build12HousePhaladesh, classifyFunctionalRole } from "../utils/phaladesh";

export type ReadingDrawerTarget =
  | { type: "planet"; planetId: string }
  | { type: "house"; house: number };

interface Props {
  data: ChartCalculationResponse;
  target: ReadingDrawerTarget | null;
  lang?: AppLang;
  onClose: () => void;
}

const HOUSE_TOPICS: Record<number, { en: string; hi: string; bn: string }> = {
  1: { en: "Self, Health & Personality", hi: "स्वयं, स्वास्थ्य व व्यक्तित्व", bn: "ব্যক্তিত্ব, স্বাস্থ্য ও আত্মপরিচয়" },
  2: { en: "Wealth, Family & Speech", hi: "धन, परिवार व वाणी", bn: "ধন, পরিবার ও বাণী" },
  3: { en: "Courage, Skills & Siblings", hi: "साहस, कौशल व भाई-बहन", bn: "সাহস, দক্ষতা ও ভ্রাতা-ভগিনী" },
  4: { en: "Home, Mother & Peace", hi: "गृह, माता व सुख", bn: "গৃহ, মাতা ও মানসিক শান্তি" },
  5: { en: "Intellect, Children & Creativity", hi: "बुद्धि, संतान व रचनात्मकता", bn: "বুদ্ধি, সন্তান ও সৃজনশীলতা" },
  6: { en: "Service, Health & Competition", hi: "सेवा, रोग व प्रतिस्पर्धा", bn: "কর্মসেবা, স্বাস্থ্য ও প্রতিযোগিতা" },
  7: { en: "Marriage & Partnerships", hi: "विवाह व साझेदारी", bn: "বিবাহ ও অংশীদারিত্ব" },
  8: { en: "Transformation & Longevity", hi: "परिवर्तन व आयु", bn: "রূপান্তর ও দীর্ঘায়ু" },
  9: { en: "Fortune, Dharma & Mentors", hi: "भाग्य, धर्म व गुरु", bn: "ভাগ্য, ধর্ম ও গুরুকৃপা" },
  10: { en: "Career, Status & Karma", hi: "करियर, प्रतिष्ठा व कर्म", bn: "কর্মজীবন, সম্মান ও কর্মফল" },
  11: { en: "Gains, Income & Allies", hi: "लाभ, आय व मित्र", bn: "আয়, লাভ ও সুহৃদ" },
  12: { en: "Expenses, Travel & Moksha", hi: "व्यय, विदेश व मोक्ष", bn: "ব্যয়, বিদেশ ও আধ্যাত্মিকতা" },
};

const PLANET_REMEDIES: Record<string, { en: string; hi: string; bn: string }> = {
  Sun: { en: "Offer morning water (Arghya) to Sun; Sunday charity.", hi: "प्रातः सूर्य को अर्घ्य दें; रविवार दान करें।", bn: "সকালে সূর্যার্ঘ্য দিন; রবিবার দান করুন।" },
  Moon: { en: "Hydration, calm breathing & Monday milk/rice charity.", hi: "जल सेवा, शांत प्राणायाम व सोमवार दान।", bn: "মন শান্ত রাখুন ও সোমবার দুধ/চাল দান করুন।" },
  Mars: { en: "Hanuman Chalisa & Tuesday physical discipline.", hi: "हनुमान चालीसा पाठ व मंगलवार अनुशासन।", bn: "হনুমান চালিসা পাঠ ও মঙ্গলবার সংযম।" },
  Mercury: { en: "Clear speech, journaling & Wednesday green-gram charity.", hi: "सत्य वाणी, अध्ययन व बुधवार मूंग दान।", bn: "স্পষ্ট কথা, অধ্যয়ন ও বুধবার সবুজ মুগ দান।" },
  Jupiter: { en: "Respect mentors & Thursday yellow-item charity.", hi: "गुरुजनों का सम्मान व गुरुवार पीली वस्तु दान।", bn: "গুরুজনের সম্মান ও বৃহস্পতিবার হলুদ দ্রব্য দান।" },
  Venus: { en: "Cleanliness, harmony & Friday white-sweet charity.", hi: "स्वच्छता, मधुर व्यवहार व शुक्रवार सफेद दान।", bn: "পরিচ্ছন্নতা, সৌহার্দ্য ও শুক্রবার সাদা মিষ্টি দান।" },
  Saturn: { en: "Service to elders/workers & Saturday sesame-oil lamp.", hi: "सेवा भाव व शनिवार तिल-तेल का दीपक।", bn: "শ্রমজীবী ও প্রবীণদের সেবা ও শনিবার তিল তেলের প্রদীপ।" },
  Rahu: { en: "Grounded routine & Maa Durga meditation.", hi: "नियमित दिनचर्या व माँ दुर्गा का स्मरण।", bn: "নিয়মিত রুটিন ও মা দুর্গার স্মরণ।" },
  Ketu: { en: "Mindfulness, Lord Ganesha prayer & dog feeding.", hi: "ध्यान, गणेश वंदना व श्वान सेवा।", bn: "ধ্যান, গণেশ বন্দনা ও সারমেয় সেবা।" },
};

export const PlanetHouseDrawer: React.FC<Props> = ({ data, target, lang = "en", onClose }) => {
  if (!target) return null;
  const L = (en: string, hi: string, bn: string) => (lang === "hi" ? hi : lang === "bn" ? bn : en);
  const savTh = getSavThresholds(data.ashtakavarga.sav_total);

  if (target.type === "planet") {
    const p = data.planets.find((pl) => pl.id === target.planetId || pl.name === target.planetId);
    if (!p) return null;
    const sb = data.shadbala.find((s) => s.planet === p.name);
    const av = data.avasthas?.find((a) => a.planet === p.name);
    const role = classifyFunctionalRole(data.lagna.rashi, p.name);
    const md = data.dashas[0]?.mahadashas.find((m) => m.lord === p.name);
    const rem = PLANET_REMEDIES[p.name];

    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
          <div className="card-header">
            <span>
              {localizePlanet(p.name, lang)} ({localizeRashi(p.rashi, lang)} · H{p.house})
            </span>
            <button className="btn btn-sm" onClick={onClose} aria-label="Close">
              <X size={14} />
            </button>
          </div>
          <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 13 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              <span className="badge badge-accent">{localizeDignity(p.dignity, lang)}</span>
              <span className="badge badge-own">{role}</span>
              {p.retrograde && <span className="badge badge-warn">{L("Retrograde", "वक्री", "বক্রী")}</span>}
              {p.combust && <span className="badge badge-debilitated">{L("Combust", "अस्त", "অস্ত")}</span>}
              {p.vargottama && <span className="badge badge-exalted">Vargottama</span>}
            </div>
            <div className="kv-grid">
              <div className="kv-row">
                <span className="kv-label">{L("Degree & Nakshatra", "अंश व नक्षत्र", "ডিগ্রি ও নক্ষত্র")}</span>
                <span className="kv-val mono">{p.dms} · {p.nakshatra_name} P{p.pada}</span>
              </div>
              {sb && (
                <div className="kv-row">
                  <span className="kv-label">Shadbala</span>
                  <span className="kv-val mono">{sb.total_rupas.toFixed(2)} R ({sb.ratio.toFixed(2)}x)</span>
                </div>
              )}
              {av && (
                <div className="kv-row">
                  <span className="kv-label">Avastha</span>
                  <span className="kv-val">{av.baladi} · {av.jagradadi}</span>
                </div>
              )}
              {md && (
                <div className="kv-row">
                  <span className="kv-label">Mahadasha</span>
                  <span className="kv-val mono">{md.start_date} → {md.end_date}</span>
                </div>
              )}
            </div>
            {rem && (
              <div style={{ padding: "8px 10px", borderRadius: 6, background: "var(--bg-surface-2)", border: "1px solid var(--border)" }}>
                <strong>{L("Safe Remedy:", "सरल उपाय:", "সহজ প্রতিকার:")}</strong> {rem[lang]}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const h = target.house;
  const phala = build12HousePhaladesh(data, lang).find((x) => x.house === h);
  const rashiIdx = (data.lagna.rashi + h - 1) % 12;
  const sav = data.ashtakavarga.sav[rashiIdx] ?? 0;
  const bb = data.bhava_bala?.find((b) => b.house === h);
  const occ = data.planets.filter((p) => p.house === h);
  const topic = HOUSE_TOPICS[h]?.[lang] || "";

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560 }}>
        <div className="card-header">
          <span>H{h} — {topic} ({localizeRashi(rashiIdx, lang)})</span>
          <button className="btn btn-sm" onClick={onClose} aria-label="Close">
            <X size={14} />
          </button>
        </div>
        <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 13 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            <span className={`badge ${sav >= savTh.high ? "badge-exalted" : sav <= savTh.low ? "badge-warn" : "badge-neutral"}`}>
              SAV: {sav}
            </span>
            {bb && <span className="badge badge-accent">Bhava Bala: #{bb.rank} ({bb.total_rupas.toFixed(2)} R)</span>}
            {occ.length > 0 && (
              <span className="badge badge-own">
                {L("Planets:", "ग्रह:", "গ্রহ:")} {occ.map((o) => localizePlanet(o.name, lang)).join(", ")}
              </span>
            )}
          </div>
          {phala && <p style={{ margin: 0, lineHeight: 1.6, color: "var(--text-secondary)" }}>{phala.text}</p>}
        </div>
      </div>
    </div>
  );
};
