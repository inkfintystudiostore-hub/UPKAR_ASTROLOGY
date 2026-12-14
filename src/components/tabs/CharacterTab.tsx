import React from "react";
import type { ChartCalculationResponse } from "../../types/jyotish";
import type { AppLang } from "../../utils/i18n";

interface Props {
  data: ChartCalculationResponse;
  lang?: AppLang;
}

export const CharacterTab: React.FC<Props> = ({ data, lang = "en" }) => {
  const c = data.character;
  const L = (en: string, hi: string, bn: string) => (lang === "hi" ? hi : lang === "bn" ? bn : en);

  return (
    <div>
      {/* Hero Archetype Banner */}
      <div className="card" style={{ marginBottom: 14, borderTop: "3px solid var(--accent)" }}>
        <div className="card-body" style={{ padding: "18px 20px" }}>
          <div className="eyebrow" style={{ marginBottom: 4 }}>
            {L("8-Factor Vedic Character & Personality Profile", "8-आयामी वैदिक व्यक्तित्व एवं स्वभाव विवरण", "৮-সূত্রী বৈদিক চরিত্র ও ব্যক্তিত্ব বিশ্লেষণ")}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
            <h2 style={{ fontSize: 24, color: "var(--text-primary)" }}>
              {c.person_name} — <span className="serif-italic" style={{ color: "var(--accent)", fontSize: 27 }}>{c.headline_archetype}</span>
            </h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              <span className="badge badge-accent">{L("Gana", "गण", "গণ")}: {c.gana}</span>
              <span className="badge badge-own">{L("Nadi", "नाड़ी", "নাড়ী")}: {c.nadi}</span>
              <span className="badge badge-neutral">{L("Yoni", "योनि", "যোনি")}: {c.yoni}</span>
              <span className="badge badge-exalted">{L("Deity", "इष्ट देव", "দেবতা")}: {c.nakshatra_deity}</span>
            </div>
          </div>
          <p style={{ marginTop: 8, fontSize: 14, color: "var(--text-secondary)" }}>
            {c.core_essence}
          </p>
        </div>
      </div>

      {/* Element (Tatva) & Modality (Guna) Balance */}
      <div className="grid-2" style={{ marginBottom: 14 }}>
        <div className="card">
          <div className="card-header">
            <span>{L("Elemental Balance (Pancha Tatva across Lagna & 9 Grahas)", "पञ्चतत्व संतुलन (लग्न व 9 ग्रह)", "পঞ্চতত্ত্ব ভারসাম্য (লগ্ন ও ৯ গ্রহ)")}</span>
          </div>
          <div className="card-body">
            {c.elements.map((el) => (
              <div key={el.label} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <span style={{ width: 120, fontWeight: 600, fontSize: 12.5 }}>{el.label}</span>
                <div className="bar-track" style={{ flex: 1, height: 10 }}>
                  <div className="bar-fill" style={{ width: `${el.percent}%` }} />
                </div>
                <span className="mono" style={{ width: 62, textAlign: "right" }}>
                  {el.percent}% ({el.count})
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <span>{L("Modality Balance (Chara / Sthira / Dwiswabhava)", "स्वभाव संतुलन (चर / स्थिर / द्विस्वभाव)", "রাশি প্রকৃতি ভারসাম্য (চর / স্থির / দ্বিস্বভাব)")}</span>
          </div>
          <div className="card-body">
            {c.modalities.map((m) => (
              <div key={m.label} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                <span style={{ width: 145, fontWeight: 600, fontSize: 12.5 }}>{m.label}</span>
                <div className="bar-track" style={{ flex: 1, height: 10 }}>
                  <div className="bar-fill" style={{ width: `${m.percent}%`, background: "var(--accent-2)" }} />
                </div>
                <span className="mono" style={{ width: 62, textAlign: "right" }}>
                  {m.percent}% ({m.count})
                </span>
              </div>
            ))}
            <div style={{ marginTop: 8, fontSize: 12, color: "var(--text-muted)" }}>
              {L("Dominant Natal Planet", "प्रमुख जन्म ग्रह", "প্রধান জন্মগ্রহ")}: <strong style={{ color: "var(--text-primary)" }}>{c.dominant_planet}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* 6 Deep Natal Factor Cards */}
      <div className="grid-2" style={{ marginBottom: 14 }}>
        {c.sections.map((sec) => (
          <div className="card" key={sec.title}>
            <div className="card-header">
              <span>{sec.title}</span>
              <span className="badge badge-neutral" style={{ fontSize: 10.5 }}>{sec.basis}</span>
            </div>
            <div className="card-body">
              <p style={{ marginBottom: 10, fontSize: 13 }}>{sec.summary}</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {sec.traits.map((t) => (
                  <span key={t} className="badge badge-accent">{t}</span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Practical Life Synthesis: Strengths, Career, Relationships, Growth */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header"><span>{L("Core Strengths & Career Inclinations", "मुख्य शक्तियाँ एवं कार्य क्षेत्र", "মূল শক্তি ও কর্মক্ষেত্র")}</span></div>
          <div className="card-body">
            <div style={{ fontWeight: 700, fontSize: 12, color: "var(--accent)", marginBottom: 5, textTransform: "uppercase" }}>
              {L("Core Strengths", "प्रमुख शक्तियाँ", "মূল শক্তি")}
            </div>
            <ul style={{ paddingLeft: 18, marginBottom: 12 }}>
              {c.strengths.map((s, i) => (
                <li key={i} style={{ marginBottom: 4 }}>{s}</li>
              ))}
            </ul>
            <div style={{ fontWeight: 700, fontSize: 12, color: "var(--accent)", marginBottom: 5, textTransform: "uppercase" }}>
              {L("Career & Vocation", "करियर व व्यवसाय", "কর্ম ও পেশা")}
            </div>
            <ul style={{ paddingLeft: 18 }}>
              {c.career_inclinations.map((ci, i) => (
                <li key={i} style={{ marginBottom: 4 }}>{ci}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="card">
          <div className="card-header"><span>{L("Relationships & Personal Growth Advice", "संबंध एवं आत्म-विकास सुझाव", "সম্পর্ক ও আত্ম-উন্নয়ন পরামর্শ")}</span></div>
          <div className="card-body">
            <div style={{ fontWeight: 700, fontSize: 12, color: "var(--accent)", marginBottom: 5, textTransform: "uppercase" }}>
              {L("Relationship & Emotional Style", "संबंध एवं भावनात्मक शैली", "সম্পর্ক ও মানসিক ধরণ")}
            </div>
            <p style={{ marginBottom: 12 }}>{c.relationship_style}</p>
            <div style={{ fontWeight: 700, fontSize: 12, color: "var(--accent)", marginBottom: 5, textTransform: "uppercase" }}>
              {L("Blind Spots & Conscious Growth", "सावधानी एवं प्रगति पथ", "সতর্কতা ও উন্নতির পথ")}
            </div>
            <ul style={{ paddingLeft: 18 }}>
              {c.growth_advice.map((g, i) => (
                <li key={i} style={{ marginBottom: 4 }}>{g}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
