import React from "react";
import type { ChartCalculationResponse } from "../../types/jyotish";

interface Props {
  data: ChartCalculationResponse;
}

export const CharacterTab: React.FC<Props> = ({ data }) => {
  const c = data.character;

  return (
    <div>
      {/* Hero Archetype Banner */}
      <div className="card" style={{ marginBottom: 14, borderTop: "3px solid var(--accent)" }}>
        <div className="card-body" style={{ padding: "18px 20px" }}>
          <div className="eyebrow" style={{ marginBottom: 4 }}>
            8-Factor Vedic Character &amp; Personality Profile
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
            <h2 style={{ fontSize: 24, color: "var(--text-primary)" }}>
              {c.person_name} — <span className="serif-italic" style={{ color: "var(--accent)", fontSize: 27 }}>{c.headline_archetype}</span>
            </h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              <span className="badge badge-accent">Gana: {c.gana}</span>
              <span className="badge badge-own">Nadi: {c.nadi}</span>
              <span className="badge badge-neutral">Yoni: {c.yoni}</span>
              <span className="badge badge-exalted">Deity: {c.nakshatra_deity}</span>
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
            <span>Elemental Balance (Pancha Tatva across Lagna &amp; 9 Grahas)</span>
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
            <span>Modality Balance (Chara / Sthira / Dwiswabhava)</span>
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
              Dominant Natal Planet: <strong style={{ color: "var(--text-primary)" }}>{c.dominant_planet}</strong>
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
          <div className="card-header"><span>Core Strengths &amp; Career Inclinations</span></div>
          <div className="card-body">
            <div style={{ fontWeight: 700, fontSize: 12, color: "var(--accent)", marginBottom: 5, textTransform: "uppercase" }}>
              Core Strengths
            </div>
            <ul style={{ paddingLeft: 18, marginBottom: 12 }}>
              {c.strengths.map((s, i) => (
                <li key={i} style={{ marginBottom: 4 }}>{s}</li>
              ))}
            </ul>
            <div style={{ fontWeight: 700, fontSize: 12, color: "var(--accent)", marginBottom: 5, textTransform: "uppercase" }}>
              Career &amp; Vocation
            </div>
            <ul style={{ paddingLeft: 18 }}>
              {c.career_inclinations.map((ci, i) => (
                <li key={i} style={{ marginBottom: 4 }}>{ci}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="card">
          <div className="card-header"><span>Relationships &amp; Personal Growth Advice</span></div>
          <div className="card-body">
            <div style={{ fontWeight: 700, fontSize: 12, color: "var(--accent)", marginBottom: 5, textTransform: "uppercase" }}>
              Relationship &amp; Emotional Style
            </div>
            <p style={{ marginBottom: 12 }}>{c.relationship_style}</p>
            <div style={{ fontWeight: 700, fontSize: 12, color: "var(--accent)", marginBottom: 5, textTransform: "uppercase" }}>
              Blind Spots &amp; Conscious Growth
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
