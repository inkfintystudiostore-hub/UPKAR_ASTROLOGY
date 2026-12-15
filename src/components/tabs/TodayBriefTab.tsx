import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Calendar,
  Clock,
  Compass,
  Heart,
  MessageCircle,
  Share2,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import { calculatePredictions } from "../../services/api";
import type { ChartCalculationResponse, PredictionResponse } from "../../types/jyotish";
import { buildConsultationWhatsAppUrl } from "../../utils/whatsapp";
import { downloadCosmicShareCard } from "../../utils/shareCard";
import { localizeRashi, UI_STRINGS, type AppLang } from "../../utils/i18n";
import { buildWhyNowSynthesis } from "../../utils/lifeInsights";
import { GlossaryTerm } from "../GlossaryTerm";

interface Props {
  data: ChartCalculationResponse;
  lang?: AppLang;
  onNavigate: (tab: "qa" | "predictions" | "character" | "basics" | "matching") => void;
}

function scoreColor(score: number): string {
  if (score >= 76) return "var(--success)";
  if (score >= 58) return "var(--accent-2)";
  if (score >= 44) return "var(--warning)";
  return "var(--danger)";
}

export const TodayBriefTab: React.FC<Props> = ({ data, lang = "en", onNavigate }) => {
  const t = UI_STRINGS[lang];
  const [pred, setPred] = useState<PredictionResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    const now = new Date();
    let cancelled = false;
    setLoading(true);
    calculatePredictions(data.birth_data, now.getFullYear(), now.getMonth() + 1, now.getDate(), 360)
      .then((res) => {
        if (!cancelled) setPred(res);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [data.birth_data]);

  const b = data.birth_data;
  const sun = data.planets[0];
  const moon = data.planets[1];
  const chain = data.active_dasha_chain;
  const todayDaily = pred?.daily_week[0];

  const topHours = (pred?.hourly || [])
    .filter((h) => h.is_day && h.score >= 72)
    .sort((a, bSlot) => bSlot.score - a.score)
    .slice(0, 2);

  const now = new Date();
  const nowYear = now.getFullYear();
  let ageCalc = nowYear - b.year;
  if (now.getMonth() + 1 < b.month || (now.getMonth() + 1 === b.month && now.getDate() < b.day)) {
    ageCalc -= 1;
  }
  const currentAge = Math.max(0, Math.min(100, ageCalc));
  const thisYearEntry = pred?.hundred_year[currentAge] ?? pred?.hundred_year.find((y) => y.year === nowYear);
  const nextShift = pred?.turning_points[0];
  const topYogas = data.yogas.filter((y) => y.category !== "Dosha").slice(0, 4);
  const whyNow = buildWhyNowSynthesis(data, pred, lang);
  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

  const toggleSpeak = () => {
    if (!canSpeak) return;
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    synth.cancel();
    const parts = [
      `${b.name}. ${whyNow.summary}`,
      pred?.panchanga.abhijit_muhurta ? `Abhijit Muhurta ${pred.panchanga.abhijit_muhurta}.` : "",
      todayDaily?.rahu_kaal ? `Rahu Kaal ${todayDaily.rahu_kaal}.` : "",
    ].filter(Boolean);
    const utt = new SpeechSynthesisUtterance(parts.join(" "));
    utt.lang = lang === "hi" ? "hi-IN" : lang === "bn" ? "bn-IN" : "en-IN";
    utt.rate = 0.95;
    utt.onend = () => setSpeaking(false);
    utt.onerror = () => setSpeaking(false);
    setSpeaking(true);
    synth.speak(utt);
  };

  const waUrl = buildConsultationWhatsAppUrl(b, data, "Personal Consultation & Life Guidance");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {/* Hero Banner: Big Three + Today's Score */}
      <div
        className="card"
        style={{
          background:
            "linear-gradient(135deg, var(--bg-surface) 0%, var(--bg-surface-2) 100%)",
          borderLeft: "4px solid var(--accent)",
        }}
      >
        <div
          className="card-body"
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1.8fr) minmax(240px, 1fr)",
            gap: 16,
            alignItems: "center",
          }}
        >
          <div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: "var(--accent)",
                marginBottom: 4,
              }}
            >
              {t.todayBrief} · {b.name}
            </div>
            <h2
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 22,
                margin: "0 0 6px 0",
                lineHeight: 1.25,
              }}
            >
              {data.character.headline_archetype}
            </h2>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "0 0 12px 0", lineHeight: 1.5 }}>
              {data.character.core_essence}
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <span className="badge badge-accent">
                <GlossaryTerm term="Lagna">Lagna</GlossaryTerm>: {localizeRashi(data.lagna.rashi, lang)} ({data.lagna.dms})
              </span>
              <span className="badge badge-own">
                Moon: {localizeRashi(moon.rashi, lang)} · {moon.nakshatra_name} P{moon.pada}
              </span>
              <span className="badge badge-neutral">Sun: {localizeRashi(sun.rashi, lang)}</span>
              <span className="badge badge-neutral">
                <GlossaryTerm term="Mahadasha">Dasha</GlossaryTerm>: {chain.mahadasha} / {chain.antardasha} / {chain.pratyantardasha}
              </span>
              {canSpeak && (
                <button
                  type="button"
                  className={`btn btn-sm ${speaking ? "btn-primary" : ""}`}
                  onClick={toggleSpeak}
                  style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                >
                  {speaking ? <VolumeX size={13} /> : <Volume2 size={13} />}
                  {speaking
                    ? lang === "hi" ? "रोकें" : lang === "bn" ? "থামান" : "Stop Audio"
                    : lang === "hi" ? "सुनें" : lang === "bn" ? "শুনুন" : "Listen"}
                </button>
              )}
            </div>
          </div>

          <div
            style={{
              padding: "14px 16px",
              borderRadius: 10,
              background: "var(--bg-surface)",
              border: "1px solid var(--border)",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", color: "var(--text-muted)" }}>
              {t.todayScore}
            </div>
            {loading || !todayDaily ? (
              <div style={{ fontSize: 13, color: "var(--text-muted)", padding: "14px 0" }}>
                Calculating daily transits...
              </div>
            ) : (
              <>
                <div
                  className="mono"
                  style={{
                    fontSize: 38,
                    fontWeight: 800,
                    lineHeight: 1.1,
                    color: scoreColor(todayDaily.score),
                    margin: "4px 0",
                  }}
                >
                  {todayDaily.score}
                  <span style={{ fontSize: 15, color: "var(--text-muted)", fontWeight: 500 }}>/100</span>
                </div>
                <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>{todayDaily.summary}</div>
                <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                  {todayDaily.tithi} · Moon in {todayDaily.moon_nakshatra} (H{todayDaily.moon_house})
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Why Now: Dasha × Transit Synthesis */}
      <div className="card" style={{ borderLeft: "4px solid var(--accent-2)" }}>
        <div className="card-header">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Sparkles size={14} /> {whyNow.title}
          </span>
        </div>
        <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55 }}>{whyNow.summary}</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 8 }}>
            {whyNow.triggers.map((tr) => (
              <div
                key={tr.label}
                style={{
                  padding: "8px 10px",
                  borderRadius: 8,
                  background: "var(--bg-surface-2)",
                  border: `1px solid ${tr.tone === "warn" ? "var(--warning)" : tr.tone === "good" ? "var(--success)" : "var(--border)"}`,
                  fontSize: 12,
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: 2 }}>{tr.label}</div>
                <div style={{ color: "var(--text-secondary)" }}>{tr.detail}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Actionable Timing Row: Best Hours + Avoid Window + Current Year Chapter */}
      <div className="grid-3">
        <div className="card">
          <div className="card-header">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Clock size={14} /> {t.bestWindows}
            </span>
          </div>
          <div className="card-body" style={{ fontSize: 12.5 }}>
            {pred && (
              <div style={{ marginBottom: 8 }}>
                <strong>
                  <GlossaryTerm term="Abhijit Muhurta">Abhijit Muhurta</GlossaryTerm>:
                </strong>{" "}
                <span className="mono" style={{ color: "var(--success)", fontWeight: 700 }}>
                  {pred.panchanga.abhijit_muhurta}
                </span>
              </div>
            )}
            {topHours.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {topHours.map((h) => (
                  <div
                    key={h.hour_num}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "5px 8px",
                      borderRadius: 6,
                      background: "var(--bg-surface-2)",
                    }}
                  >
                    <span className="mono" style={{ fontWeight: 700 }}>{h.time_window}</span>
                    <span style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                      {h.hora_lord} · {h.choghadiya}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ color: "var(--text-muted)" }}>Loading auspicious hours...</div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <ShieldAlert size={14} /> {t.cautionProtect}
            </span>
          </div>
          <div className="card-body" style={{ fontSize: 12.5, display: "flex", flexDirection: "column", gap: 8 }}>
            <div>
              <strong>
                <GlossaryTerm term="Rahu Kaal">Rahu Kaal</GlossaryTerm> Today:
              </strong>{" "}
              <span className="mono" style={{ color: "var(--danger)", fontWeight: 700 }}>
                {todayDaily?.rahu_kaal || pred?.panchanga.rahu_kaal || "—"}
              </span>
            </div>
            <div>
              <strong>
                <GlossaryTerm term="Sade Sati">Sade Sati</GlossaryTerm> / <GlossaryTerm term="Dhaiya">Dhaiya</GlossaryTerm> ({nowYear}):
              </strong>{" "}
              {thisYearEntry ? (
                thisYearEntry.sade_sati ? (
                  <span className="badge badge-debilitated">Sade Sati Active</span>
                ) : thisYearEntry.dhaiya ? (
                  <span className="badge badge-warn">Dhaiya / Ashtama Active</span>
                ) : (
                  <span className="badge badge-exalted">Clear</span>
                )
              ) : (
                "—"
              )}
            </div>
            {nextShift && (
              <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                <strong>Next Major Shift ({nextShift.date}):</strong> {nextShift.title}
              </div>
            )}
            <div style={{ fontSize: 11.5, paddingTop: 4, borderTop: "1px dashed var(--border)", color: "var(--text-secondary)" }}>
              <strong style={{ color: "var(--success)" }}>Do:</strong>{" "}
              {topHours[0] ? `${topHours[0].time_window} (${topHours[0].hora_lord})` : "Key calls in Abhijit"} ·{" "}
              <strong style={{ color: "var(--danger)" }}>Avoid:</strong>{" "}
              {todayDaily?.moon_house === 8 ? "Major signings (Chandrashtama)" : "New starts in Rahu Kaal"}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Calendar size={14} /> {t.currentChapter} ({thisYearEntry ? `Age ${thisYearEntry.age} · ${thisYearEntry.year}` : nowYear})
            </span>
          </div>
          <div className="card-body" style={{ fontSize: 12.5 }}>
            {thisYearEntry ? (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <strong>{thisYearEntry.phase_label}</strong>
                  <span className="mono" style={{ fontWeight: 800, color: scoreColor(thisYearEntry.score) }}>
                    {thisYearEntry.score}/100
                  </span>
                </div>
                <p style={{ fontSize: 11.8, color: "var(--text-secondary)", margin: "0 0 8px 0" }}>
                  Strongest: <strong style={{ color: "var(--success)" }}>{thisYearEntry.domains.best_domain}</strong> ·
                  Needs Care: <strong style={{ color: "var(--warning)" }}>{thisYearEntry.domains.caution_domain}</strong>
                </p>
                <button className="btn btn-sm btn-primary" onClick={() => onNavigate("predictions")}>
                  Open 100-Year Map <ArrowRight size={12} />
                </button>
              </>
            ) : (
              <div style={{ color: "var(--text-muted)" }}>Loading annual life chapter...</div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Explore Grid + Consultation CTA */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Sparkles size={14} /> Key Birth Yogas &amp; Quick Jumps
            </span>
          </div>
          <div className="card-body">
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
              {topYogas.length > 0 ? (
                topYogas.map((y) => (
                  <span key={y.name} className="badge badge-own" title={y.description}>
                    {y.name} ({y.strength})
                  </span>
                ))
              ) : (
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Explore Kundli tab for full yoga breakdown.</span>
              )}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button className="btn btn-sm btn-primary" onClick={() => onNavigate("qa")}>
                <MessageCircle size={13} /> {lang === "hi" ? "प्रश्न पूछें" : lang === "bn" ? "প্রশ্ন করুন" : "Ask Q&A"}
              </button>
              <button className="btn btn-sm" onClick={() => onNavigate("predictions")}>
                <TrendingUp size={13} /> 100-Year Chart
              </button>
              <button className="btn btn-sm" onClick={() => onNavigate("character")}>
                <User size={13} /> Personality Profile
              </button>
              <button className="btn btn-sm" onClick={() => onNavigate("basics")}>
                <Compass size={13} /> Kundli &amp; Planets
              </button>
              <button className="btn btn-sm" onClick={() => onNavigate("matching")}>
                <Heart size={13} /> Matchmaking
              </button>
            </div>
          </div>
        </div>

        <div
          className="card"
          style={{
            borderColor: "var(--accent)",
            background: "linear-gradient(135deg, var(--bg-surface) 0%, var(--accent-soft) 100%)",
          }}
        >
          <div className="card-header">
            <span>Personal Guidance — Tarun Sengupta (Since 1990)</span>
            <span className="badge badge-accent">Gold Medalist · Jyotish Ratna</span>
          </div>
          <div className="card-body">
            <p style={{ fontSize: 12.5, color: "var(--text-secondary)", margin: "0 0 10px 0" }}>
              Need deep clarity on marriage timing, career shifts, Sade Sati, or gemstone remedies? Book a 1-on-1 reading with your exact chart pre-filled.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary"
                style={{ display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none" }}
              >
                <MessageCircle size={14} /> {t.bookWhatsApp}
              </a>
              <button
                className="btn"
                onClick={() => downloadCosmicShareCard(data)}
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                title="Download branded Cosmic Snapshot PNG for WhatsApp / Instagram"
              >
                <Share2 size={14} /> {t.shareCard}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
