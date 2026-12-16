import React, { useMemo, useState } from "react";
import { Gem, Grid, MessageCircle, ShieldCheck, Sparkles, User } from "lucide-react";
import type { ChartCalculationResponse } from "../../types/jyotish";
import { buildLifeReports, computeRemedies, computeTopicPeakWindows, getSavThresholds, scanDoshas } from "../../utils/lifeInsights";
import { computeNumerology } from "../../utils/numerology";
import { build12HousePhaladesh, buildClassicalRemediesAndGuardrails } from "../../utils/phaladesh";
import { localizePlanet, type AppLang } from "../../utils/i18n";
import { buildConsultationWhatsAppUrl } from "../../utils/whatsapp";
import { PlanetHouseDrawer, type ReadingDrawerTarget } from "../PlanetHouseDrawer";
import { CharacterTab } from "./CharacterTab";

export type ReportsSection = "blueprints" | "phaladesh" | "numerology" | "doshas" | "remedies" | "character";

interface Props {
  data: ChartCalculationResponse;
  lang?: AppLang;
  initialSub?: ReportsSection;
  singleSection?: boolean;
  onNavigate?: (tab: "dashas" | "predictions") => void;
}

function doshaBadge(status: "Clear" | "Cancelled" | "Mild" | "Active"): string {
  if (status === "Clear") return "badge badge-exalted";
  if (status === "Cancelled") return "badge badge-own";
  if (status === "Mild") return "badge badge-warn";
  return "badge badge-debilitated";
}

function scoreColor(score: number): string {
  if (score >= 76) return "var(--success)";
  if (score >= 58) return "var(--accent-2)";
  return "var(--warning)";
}

export const ReportsTab: React.FC<Props> = ({
  data,
  lang = "en",
  initialSub = "blueprints",
  singleSection = false,
  onNavigate,
}) => {
  const [sub, setSub] = useState<ReportsSection>(initialSub);
  const activeSub = singleSection ? initialSub : sub;
  const [drawerTarget, setDrawerTarget] = useState<ReadingDrawerTarget | null>(null);
  const L = (en: string, hi: string, bn: string) => (lang === "hi" ? hi : lang === "bn" ? bn : en);

  const blueprints = useMemo(() => buildLifeReports(data), [data]);
  const peakWindowsByTopic = useMemo(
    () => ({
      career: computeTopicPeakWindows(data, "career"),
      marriage: computeTopicPeakWindows(data, "marriage"),
      wealth: computeTopicPeakWindows(data, "wealth"),
    }),
    [data]
  );
  const doshas = useMemo(() => scanDoshas(data), [data]);
  const remedies = useMemo(() => computeRemedies(data), [data]);
  const numerology = useMemo(() => computeNumerology(data.birth_data, lang), [data.birth_data, lang]);
  const phaladesh = useMemo(() => build12HousePhaladesh(data, lang), [data, lang]);
  const classicalSynthesis = useMemo(() => buildClassicalRemediesAndGuardrails(data, lang), [data, lang]);

  const savTh = getSavThresholds(data.ashtakavarga.sav_total);
  const activeDoshaCount = doshas.filter((d) => d.status === "Active").length;

  return (
    <div>
      {!singleSection && (
      <div className="subtabs">
        <button className={`btn btn-sm ${activeSub === "blueprints" ? "btn-active" : ""}`} onClick={() => setSub("blueprints")}>
          <Sparkles size={13} /> {L("Career · Marriage · Wealth", "करियर · विवाह · धन", "কর্ম · বিবাহ · ধন")}
        </button>
        <button className={`btn btn-sm ${activeSub === "phaladesh" ? "btn-active" : ""}`} onClick={() => setSub("phaladesh")}>
          <Grid size={13} /> {L("12-House Phaladesh", "12-भाव फलादेश", "১২-ভাব ফলাদেশ")}
        </button>
        <button className={`btn btn-sm ${activeSub === "numerology" ? "btn-active" : ""}`} onClick={() => setSub("numerology")}>
          <Sparkles size={13} /> {L("Numerology & Lo Shu", "अंकज्योतिष व लो शू", "সংখ্যাতত্ত্ব ও লো শু")}
        </button>
        <button className={`btn btn-sm ${activeSub === "doshas" ? "btn-active" : ""}`} onClick={() => setSub("doshas")}>
          <ShieldCheck size={13} /> {L("Dosha Scanner", "दोष जांच", "দোষ পরীক্ষা")} {activeDoshaCount > 0 ? `(${activeDoshaCount})` : L("(Clear)", "(शुभ)", "(মুক্ত)")}
        </button>
        <button className={`btn btn-sm ${activeSub === "remedies" ? "btn-active" : ""}`} onClick={() => setSub("remedies")}>
          <Gem size={13} /> {L("Gemstones & Remedies", "रत्न व उपाय", "রত্ন ও প্রতিকার")}
        </button>
        <button className={`btn btn-sm ${activeSub === "character" ? "btn-active" : ""}`} onClick={() => setSub("character")}>
          <User size={13} /> {L("Personality Profile", "व्यक्तित्व", "ব্যক্তিত্ব")}
        </button>
      </div>
      )}

      {/* 1. LIFE BLUEPRINTS */}
      {activeSub === "blueprints" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {data.bhava_bala && data.bhava_bala.length > 0 && (
            <div className="card" style={{ borderLeft: "4px solid var(--accent-2)" }}>
              <div className="card-header">
                <span>Strongest Life Areas (Bhava Bala Top Houses)</span>
                <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
                  Ranked by Classical Bhava Bala (Rupas)
                </span>
              </div>
              <div className="card-body" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {[...data.bhava_bala]
                  .sort((a, b) => a.rank - b.rank)
                  .slice(0, 4)
                  .map((b) => (
                    <span key={b.house} className="badge badge-exalted" style={{ fontSize: 11.5 }}>
                      #{b.rank} House {b.house} ({b.rashi_name.split(" ")[0]} · {b.total_rupas.toFixed(2)} R)
                    </span>
                  ))}
                {[...data.bhava_bala]
                  .sort((a, b) => b.rank - a.rank)
                  .slice(0, 2)
                  .map((b) => (
                    <span key={b.house} className="badge badge-warn" style={{ fontSize: 11.5 }}>
                      Needs Care: House {b.house} (#{b.rank} · {b.total_rupas.toFixed(2)} R)
                    </span>
                  ))}
              </div>
            </div>
          )}
          {blueprints.map((bp) => (
            <div key={bp.id} className="card" style={{ borderLeft: `4px solid ${scoreColor(bp.score)}` }}>
              <div className="card-header" style={{ flexWrap: "wrap", gap: 8 }}>
                <span>{bp.title} — {data.birth_data.name}</span>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span className="badge badge-own">Promise Score: {bp.score}/100</span>
                  <a
                    href={buildConsultationWhatsAppUrl(data.birth_data, data, bp.title)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm"
                    style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    <MessageCircle size={12} /> Ask Tarun ji
                  </a>
                </div>
              </div>
              <div className="card-body">
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>{bp.headline}</div>
                <ul style={{ margin: "0 0 10px 18px", padding: 0, fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.65 }}>
                  {bp.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    gap: 8,
                    padding: "8px 10px",
                    borderRadius: 6,
                    background: "var(--bg-surface-2)",
                    border: "1px solid var(--border)",
                    fontSize: 12,
                  }}
                >
                  <span>
                    <strong>{L("Guidance:", "मार्गदर्शन:", "পরামর্শ:")}</strong> {bp.guidance}
                  </span>
                  <span className="badge badge-accent">{L("Key Window:", "मुख्य समय:", "মূল সময়:")} {bp.timing}</span>
                </div>
                {peakWindowsByTopic[bp.id]?.length > 0 && (
                  <div style={{ marginTop: 10 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: "var(--text-muted)", marginBottom: 6 }}>
                      {L("Top 3 Peak Dasha Windows (When Will This Happen?)", "शीर्ष 3 दशा अवधि (कब घटित होगा?)", "শীর্ষ ৩টি দশা সময়কাল (কখন ঘটবে?)")}
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                      {peakWindowsByTopic[bp.id].map((w) => (
                        <button
                          key={`${w.md}-${w.ad}-${w.start_date}`}
                          type="button"
                          className={`btn btn-sm ${w.is_current ? "btn-primary" : ""}`}
                          onClick={() => onNavigate?.("dashas")}
                          title={w.reason}
                          style={{ fontSize: 11.5 }}
                        >
                          {localizePlanet(w.md, lang)}–{localizePlanet(w.ad, lang)} ({w.start_date.slice(0, 7)} → {w.end_date.slice(0, 7)})
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 1B. 12-HOUSE PHALADESH (EN / BN / HI) */}
      {activeSub === "phaladesh" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="card" style={{ borderLeft: "4px solid var(--accent)" }}>
            <div className="card-header">
              <span>Nakshatra-Pada, Dasha × Shadbala &amp; Manglik Synthesis</span>
              <span className={`badge ${classicalSynthesis.manglik.present && !classicalSynthesis.manglik.cancelled ? "badge-warn" : "badge-exalted"}`}>
                {classicalSynthesis.manglik.present
                  ? classicalSynthesis.manglik.cancelled
                    ? "Manglik Cancelled"
                    : "Active Manglik"
                  : "Manglik Clear"}
              </span>
            </div>
            <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12.5 }}>
              <div><strong>Core Natal Signature:</strong> {classicalSynthesis.nakshatraPadaReading}</div>
              <div><strong>Active Dasha Synthesis:</strong> {classicalSynthesis.activeDashaSynthesis}</div>
              <div><strong>Manglik Parihara Check:</strong> {classicalSynthesis.manglik.verdict}</div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <span>12-House Classical Phaladesh — {data.birth_data.name}</span>
              <span className="badge badge-accent">{lang === "bn" ? "বাংলা" : lang === "hi" ? "हिन्दी" : "English"}</span>
            </div>
            <div className="card-body" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 12 }}>
              {phaladesh.map((hp) => (
                <div
                  key={hp.house}
                  onClick={() => setDrawerTarget({ type: "house", house: hp.house })}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setDrawerTarget({ type: "house", house: hp.house });
                  }}
                  style={{
                    padding: "10px 12px",
                    borderRadius: 8,
                    background: "var(--bg-surface-2)",
                    border: "1px solid var(--border)",
                    cursor: "pointer",
                  }}
                  title={L("Click for deep house & lord reading", "विस्तृत भाव फल के लिए क्लिक करें", "বিস্তারিত ভাব ফলের জন্য ক্লিক করুন")}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <strong style={{ fontSize: 12.5 }}>H{hp.house}: {hp.title}</strong>
                    <span className={`badge ${hp.sav >= savTh.high ? "badge-exalted" : hp.sav <= savTh.low ? "badge-warn" : "badge-neutral"}`}>
                      SAV {hp.sav}{hp.bhavaRank ? ` · #${hp.bhavaRank}` : ""}
                    </span>
                  </div>
                  <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: 0, lineHeight: 1.55 }}>{hp.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 1C. VEDIC NUMEROLOGY & LO SHU GRID */}
      {activeSub === "numerology" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="grid-3">
            <div className="card">
              <div className="card-header"><span>Mulank (Birth Number)</span></div>
              <div className="card-body">
                <div style={{ fontSize: 28, fontWeight: 800, color: "var(--accent)" }}>{numerology.mulank}</div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Ruler: <strong>{numerology.rulerPlanet}</strong></div>
              </div>
            </div>
            <div className="card">
              <div className="card-header"><span>Bhagyank (Destiny Number)</span></div>
              <div className="card-body">
                <div style={{ fontSize: 28, fontWeight: 800, color: "var(--accent-2)" }}>{numerology.bhagyank}</div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Personal Year: <strong>{numerology.personalYear}</strong></div>
              </div>
            </div>
            <div className="card">
              <div className="card-header"><span>Chaldean Name Number</span></div>
              <div className="card-body">
                <div style={{ fontSize: 28, fontWeight: 800, color: "var(--success)" }}>{numerology.nameNumber}</div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Compound: <strong>{numerology.nameCompound}</strong></div>
              </div>
            </div>
          </div>

          <div className="split-sidebar-right">
            <div className="card">
              <div className="card-header"><span>Numerology Profile &amp; Lucky Vibrations</span></div>
              <div className="card-body">
                <p style={{ fontSize: 13, marginBottom: 10 }}>{numerology.summary}</p>
                <div className="kv-grid" style={{ marginBottom: 12 }}>
                  <div className="kv-row">
                    <span className="kv-label">Lucky Days</span>
                    <span className="kv-val">{numerology.luckyDays}</span>
                  </div>
                  <div className="kv-row">
                    <span className="kv-label">Lucky Colors</span>
                    <span className="kv-val">{numerology.luckyColors}</span>
                  </div>
                  <div className="kv-row">
                    <span className="kv-label">Lucky Gemstone</span>
                    <span className="kv-val">{numerology.luckyGem}</span>
                  </div>
                  <div className="kv-row">
                    <span className="kv-label">Friendly / Caution Numbers</span>
                    <span className="kv-val mono">
                      {numerology.friendlyNumbers.join(", ")} / {numerology.enemyNumbers.join(", ")}
                    </span>
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {numerology.planes.map((pl) => (
                    <span key={pl.name} className={`badge ${pl.complete ? "badge-exalted" : "badge-neutral"}`} title={pl.meaning}>
                      {pl.complete ? "✓ " : ""}{pl.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header"><span>Lo Shu Grid (3×3)</span></div>
              <div className="card-body">
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, maxWidth: 240, margin: "0 auto 10px" }}>
                  {[4, 9, 2, 3, 5, 7, 8, 1, 6].map((n) => {
                    const cnt = numerology.loShuCounts[n] || 0;
                    return (
                      <div
                        key={n}
                        style={{
                          aspectRatio: "1",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          borderRadius: 8,
                          border: "1px solid var(--border)",
                          background: cnt > 0 ? "var(--success-soft)" : "var(--bg-surface-2)",
                          fontWeight: 700,
                        }}
                      >
                        <span className="mono" style={{ fontSize: 16, color: cnt > 0 ? "var(--success)" : "var(--text-muted)" }}>
                          {cnt > 0 ? String(n).repeat(Math.min(cnt, 4)) : "—"}
                        </span>
                        <span style={{ fontSize: 9.5, color: "var(--text-muted)" }}>({n})</span>
                      </div>
                    );
                  })}
                </div>
                {numerology.missingRemedies.length > 0 && (
                  <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                    <strong>Missing ({numerology.missingNumbers.join(", ")}):</strong>{" "}
                    {numerology.missingRemedies.slice(0, 2).map((m) => `#${m.num}: ${m.remedy}`).join(" · ")}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. DOSHA SCANNER */}
      {activeSub === "doshas" && (
        <div className="card">
          <div className="card-header" style={{ flexWrap: "wrap", gap: 8 }}>
            <span>Classical Dosha Scanner &amp; Parihara (Cancellation) Check — {data.birth_data.name}</span>
            <span className={`badge ${activeDoshaCount === 0 ? "badge-exalted" : "badge-warn"}`}>
              {activeDoshaCount === 0 ? "No Major Active Doshas" : `${activeDoshaCount} Active Dosha(s)`}
            </span>
          </div>
          <div className="card-body" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 12 }}>
            {doshas.map((d) => (
              <div
                key={d.name}
                style={{
                  padding: "11px 13px",
                  borderRadius: 8,
                  background: "var(--bg-surface-2)",
                  border: "1px solid var(--border)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, marginBottom: 6 }}>
                  <strong style={{ fontSize: 13 }}>{d.name}</strong>
                  <span className={doshaBadge(d.status)}>{d.status}</span>
                </div>
                <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: "0 0 6px 0", lineHeight: 1.5 }}>
                  {d.summary}
                </p>
                {d.status !== "Clear" && (
                  <div style={{ fontSize: 11.5, color: "var(--accent)", borderTop: "1px dashed var(--border)", paddingTop: 6 }}>
                    <strong>Upaya:</strong> {d.remedy}
                  </div>
                )}
              </div>
            ))}
          </div>
          {data.lal_kitab && data.lal_kitab.rinas.some((r) => r.present) && (
            <div style={{ borderTop: "1px solid var(--border)", padding: "12px 14px" }}>
              <div style={{ fontWeight: 700, fontSize: 12.5, marginBottom: 8, color: "var(--accent)" }}>
                Lal Kitab Karmic Debts (Rinas) Detected
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 10 }}>
                {data.lal_kitab.rinas
                  .filter((r) => r.present)
                  .map((r) => (
                    <div
                      key={r.name}
                      style={{
                        padding: "9px 11px",
                        borderRadius: 7,
                        background: "var(--bg-surface-2)",
                        border: "1px solid var(--border)",
                        fontSize: 11.5,
                      }}
                    >
                      <div style={{ fontWeight: 700, marginBottom: 3 }}>{r.name}</div>
                      <div style={{ color: "var(--text-secondary)", marginBottom: 4 }}>{r.effect}</div>
                      <div style={{ color: "var(--accent)" }}>
                        <strong>Upaya:</strong> {r.remedy}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. GEMSTONES & REMEDIES */}
      {activeSub === "remedies" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="card" style={{ borderLeft: "4px solid var(--accent)" }}>
            <div className="card-header">
              <span>Ishta Devata (Guiding Deity from Jaimini Karakamsa)</span>
              <span className="badge badge-accent">{remedies.ishta_devata}</span>
            </div>
            <div className="card-body" style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
              Basis: <strong>{remedies.ishta_basis}</strong>. Connecting with {remedies.ishta_devata} through daily prayer or mantra strengthens spiritual peace and inner resilience.
            </div>
          </div>

          <div className="card">
            <div className="card-header" style={{ flexWrap: "wrap", gap: 8 }}>
              <span>Classical Ratna (Gemstone) Recommendations — {data.lagna.rashi_name} Lagna</span>
              <a
                href={buildConsultationWhatsAppUrl(data.birth_data, data, "Gemstone & Remedy Verification")}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm btn-primary"
                style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}
              >
                <MessageCircle size={12} /> Verify Weight &amp; Trial with Tarun ji
              </a>
            </div>
            <div className="card-body">
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12, marginBottom: 12 }}>
                {remedies.gemstones.map((g) => (
                  <div
                    key={g.role}
                    style={{
                      padding: "12px 14px",
                      borderRadius: 8,
                      background: "var(--bg-surface-2)",
                      border: "1px solid var(--border)",
                    }}
                  >
                    <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: "uppercase", color: "var(--accent)", marginBottom: 2 }}>
                      {g.role}
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>
                      {g.gem} <span style={{ fontWeight: 400, fontSize: 12, color: "var(--text-muted)" }}>({g.sanskrit} · {g.planet})</span>
                    </div>
                    <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: "0 0 8px 0" }}>{g.reason}</p>
                    <div style={{ fontSize: 11.5, display: "flex", flexDirection: "column", gap: 3 }}>
                      <span><strong>Metal:</strong> {g.metal}</span>
                      <span><strong>Finger:</strong> {g.finger}</span>
                      <span><strong>Wearing Time:</strong> {g.day}</span>
                      <span><strong>Mantra:</strong> <em>{g.mantra}</em></span>
                    </div>
                  </div>
                ))}
              </div>

              {remedies.avoid_gems.length > 0 && (
                <div
                  style={{
                    padding: "9px 12px",
                    borderRadius: 6,
                    background: "var(--danger-soft)",
                    border: "1px solid var(--danger)",
                    fontSize: 12,
                    marginBottom: 10,
                  }}
                >
                  <strong style={{ color: "var(--danger)" }}>Stones to Avoid (Dusthana Lords):</strong>{" "}
                  {remedies.avoid_gems.join(" · ")}. Always test Saturn/Rahu/Ketu stones for 3 days before permanent wear.
                </div>
              )}

              <div
                style={{
                  padding: "9px 12px",
                  borderRadius: 6,
                  background: "var(--bg-surface-2)",
                  border: "1px solid var(--border)",
                  fontSize: 12,
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: 4 }}>
                  Functional Benefic Ratna Guardrail ({data.lagna.rashi_name.split(" ")[0]} Lagna)
                </div>
                <div style={{ color: "var(--text-secondary)", marginBottom: 4 }}>
                  <strong>Safe Functional Benefics:</strong>{" "}
                  {classicalSynthesis.recommendedGems.map((g) => `${g.gem} (${g.planet} · ${g.role})`).join(" · ") || "None"}
                </div>
                {classicalSynthesis.avoidedGems.length > 0 && (
                  <div style={{ color: "var(--text-muted)" }}>
                    <strong>Maraka / Dusthana (Do Not Strengthen via Gem):</strong>{" "}
                    {classicalSynthesis.avoidedGems.map((g) => `${g.gem} (${g.planet} · ${g.role})`).join(" · ")}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <span>Traditional Non-Commercial Upayas (Mantras &amp; Dana)</span>
            </div>
            <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {remedies.mantras_and_upayas.map((u) => (
                <div
                  key={u.title}
                  style={{
                    padding: "8px 11px",
                    borderRadius: 6,
                    background: "var(--bg-surface-2)",
                    border: "1px solid var(--border)",
                    fontSize: 12.5,
                  }}
                >
                  <strong>{u.title}:</strong>{" "}
                  <span style={{ color: "var(--text-secondary)" }}>{u.detail}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. PERSONALITY PROFILE */}
      {activeSub === "character" && <CharacterTab data={data} lang={lang} />}

      <PlanetHouseDrawer data={data} target={drawerTarget} lang={lang} onClose={() => setDrawerTarget(null)} />
    </div>
  );
};
