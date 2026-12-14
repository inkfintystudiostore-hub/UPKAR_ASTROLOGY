import React, { useEffect, useState } from "react";
import { CalendarPlus } from "lucide-react";
import { calculatePredictions } from "../../services/api";
import { downloadPredictionsIcs } from "../../utils/calendarExport";
import { MuhurtaFinder } from "../MuhurtaFinder";
import { SadeSatiTimeline } from "../SadeSatiTimeline";
import type {
  BirthData,
  CalendarDayScore,
  DomainScores,
  PredictionResponse,
  ReaderMode,
  YearlyLifeEntry,
} from "../../types/jyotish";

interface Props {
  birth: BirthData;
  readerMode: ReaderMode;
  onRenamePerson: (newName: string) => void;
}

function scoreColor(score: number): string {
  if (score >= 76) return "var(--success)";
  if (score >= 58) return "var(--accent-2)";
  if (score >= 44) return "var(--warning)";
  return "var(--danger)";
}

function scoreBadge(score: number): string {
  if (score >= 76) return "badge badge-exalted";
  if (score >= 58) return "badge badge-own";
  if (score >= 44) return "badge badge-warn";
  return "badge badge-debilitated";
}

function DomainBifurcationGrid({ domains, compact = false }: { domains: DomainScores; compact?: boolean }) {
  const items: [string, number][] = [
    ["Career", domains.career],
    ["Wealth", domains.wealth],
    ["Love", domains.love],
    ["Health", domains.health],
    ["Home", domains.home],
    ["Spiritual", domains.spiritual],
  ];
  return (
    <div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: compact ? "repeat(3, minmax(0, 1fr))" : "repeat(6, minmax(0, 1fr))",
          gap: compact ? 6 : 8,
        }}
      >
        {items.map(([label, val]) => (
          <div
            key={label}
            style={{
              background: "var(--bg-surface-2)",
              border: "1px solid var(--border)",
              borderRadius: 6,
              padding: compact ? "4px 6px" : "7px 9px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: compact ? 10.5 : 11.5, marginBottom: 3 }}>
              <span style={{ fontWeight: 600 }}>{label}</span>
              <span className="mono" style={{ fontWeight: 700, color: scoreColor(val) }}>
                {val}
              </span>
            </div>
            <div className="bar-track" style={{ height: compact ? 5 : 6 }}>
              <div className="bar-fill" style={{ width: `${val}%`, background: scoreColor(val) }} />
            </div>
          </div>
        ))}
      </div>
      {!compact && (
        <div style={{ display: "flex", gap: 12, marginTop: 6, fontSize: 11.5, color: "var(--text-secondary)" }}>
          <span>
            Strongest: <strong style={{ color: "var(--success)" }}>{domains.best_domain}</strong>
          </span>
          <span>
            Needs Care: <strong style={{ color: "var(--warning)" }}>{domains.caution_domain}</strong>
          </span>
        </div>
      )}
    </div>
  );
}

type ChartMetric = "overall" | "career" | "wealth" | "love" | "health" | "home" | "spiritual";

const MD_BAND_COLORS: Record<string, string> = {
  Sun: "rgba(245, 158, 11, 0.11)",
  Moon: "rgba(96, 165, 250, 0.11)",
  Mars: "rgba(239, 68, 68, 0.10)",
  Mercury: "rgba(16, 185, 129, 0.10)",
  Jupiter: "rgba(234, 179, 8, 0.12)",
  Venus: "rgba(236, 72, 153, 0.10)",
  Saturn: "rgba(99, 102, 241, 0.12)",
  Rahu: "rgba(139, 92, 246, 0.11)",
  Ketu: "rgba(148, 163, 184, 0.12)",
};

function computeExactAge(birth: BirthData, ref: Date): number {
  let age = ref.getFullYear() - birth.year;
  const m = ref.getMonth() + 1;
  const d = ref.getDate();
  if (m < birth.month || (m === birth.month && d < birth.day)) {
    age -= 1;
  }
  return Math.max(0, Math.min(100, age));
}

function getMetricScore(yr: YearlyLifeEntry, metric: ChartMetric): number {
  if (metric === "overall") return yr.score;
  return yr.domains?.[metric] ?? yr.score;
}

function fmtSigned(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`;
}

export const PredictionsTab: React.FC<Props> = ({ birth, readerMode, onRenamePerson }) => {
  const [sub, setSub] = useState<"100yr" | "turning" | "calendar" | "monthly" | "daily" | "hourly">("100yr");
  const now = new Date();
  const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const [focusDate, setFocusDate] = useState(localToday);
  const dashaYearDays = 360;
  const [nameDraft, setNameDraft] = useState(birth.name);
  const [data, setData] = useState<PredictionResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const currentAge = computeExactAge(birth, now);
  const [selectedAge, setSelectedAge] = useState<number>(() => computeExactAge(birth, now));
  const [yearFilter, setYearFilter] = useState<"all" | "peak" | "sadesati" | "dhaiya" | "double">("all");
  const [chartMetric, setChartMetric] = useState<ChartMetric>("overall");
  const [selectedCalDay, setSelectedCalDay] = useState<CalendarDayScore | null>(null);
  const [verifyYear, setVerifyYear] = useState<number>(() => Math.min(now.getFullYear(), birth.year + 25));

  useEffect(() => {
    setNameDraft(birth.name);
    setSelectedAge(computeExactAge(birth, new Date()));
  }, [birth]);

  const load = async () => {
    const [y, m, d] = focusDate.split("-").map(Number);
    if (!y || !m || !d) return;
    setLoading(true);
    setErr(null);
    try {
      const res = await calculatePredictions(birth, y, m, d, dashaYearDays);
      setData(res);
      setSelectedCalDay(res.month_calendar.find((c) => c.date === res.focus_date) || res.month_calendar[0] || null);
    } catch (e) {
      setErr(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [birth, focusDate, dashaYearDays]);

  const selectedYearEntry: YearlyLifeEntry | undefined =
    data?.hundred_year[selectedAge] || data?.hundred_year[0];

  const filteredYears = (data?.hundred_year || []).filter((y) => {
    if (yearFilter === "peak") return getMetricScore(y, chartMetric) >= 76;
    if (yearFilter === "sadesati") return y.sade_sati;
    if (yearFilter === "dhaiya") return Boolean(y.dhaiya);
    if (yearFilter === "double")
      return Boolean(y.double_transit_houses?.some((h) => [1, 5, 7, 9, 10, 11].includes(h)));
    return true;
  });

  // Group contiguous Mahadasha spans for background bands on the 100-year chart
  const mdBands: { lord: string; startAge: number; endAge: number }[] = [];
  if (data?.hundred_year) {
    for (const yr of data.hundred_year) {
      const last = mdBands[mdBands.length - 1];
      if (last && last.lord === yr.mahadasha) {
        last.endAge = yr.age;
      } else {
        mdBands.push({ lord: yr.mahadasha, startAge: yr.age, endAge: yr.age });
      }
    }
  }

  return (
    <div>
      {/* Person Name & Target Date Control Bar */}
      <div className="card" style={{ marginBottom: 12 }}>
        <div className="card-body" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, padding: "10px 14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <label style={{ fontSize: 11.5, fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase" }}>
              Person Name:
            </label>
            <input
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={() => nameDraft.trim() && nameDraft !== birth.name && onRenamePerson(nameDraft.trim())}
              onKeyDown={(e) => {
                if (e.key === "Enter" && nameDraft.trim()) onRenamePerson(nameDraft.trim());
              }}
              placeholder="Enter person's name..."
              style={{ width: 210, fontWeight: 600 }}
            />
            {nameDraft.trim() !== birth.name && (
              <button
                className="btn btn-sm btn-primary"
                onClick={() => nameDraft.trim() && onRenamePerson(nameDraft.trim())}
              >
                Apply Name
              </button>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <label style={{ fontSize: 11.5, fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase" }}>
              Forecast Date:
            </label>
            <input type="date" value={focusDate} onChange={(e) => setFocusDate(e.target.value)} />
            <span className="badge" style={{ fontSize: 11 }} title="Aryabhatt 6.0 Standard 360-day Calendar Dasha">
              360d Cal (Aryabhatt)
            </span>
            <button className="btn btn-sm" onClick={load} disabled={loading}>
              {loading ? "Updating..." : "Refresh"}
            </button>
          </div>

          {data && (
            <div style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <button
                className="btn btn-sm"
                onClick={() => downloadPredictionsIcs(data)}
                title="Export personal Turning Points, Sade Sati & Peak Days to Google/Apple Calendar (.ics)"
                style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
              >
                <CalendarPlus size={13} /> Export .ics
              </button>
              <span className="badge badge-accent">Active Dasha: {data.active_dasha}</span>
              <span className="badge badge-neutral">Born {birth.year} → {birth.year + 100}</span>
            </div>
          )}
        </div>
      </div>

      {/* Current 6-Area Life Bifurcation Banner */}
      {data?.current_domains && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div className="card-header">
            <span>
              6-Area Time Bifurcation ({data.focus_date.slice(0, 7)}) — {readerMode === "reader" ? "How Each Area of Life Flows Now" : "Dasha × Transit × BAV Domain Matrix"}
            </span>
            <span className="badge badge-accent">{data.active_dasha}</span>
          </div>
          <div className="card-body">
            <DomainBifurcationGrid domains={data.current_domains} />
          </div>
        </div>
      )}

      {data && sub === "100yr" && (() => {
        const clampedYr = Math.max(birth.year, Math.min(birth.year + 100, verifyYear));
        const yrEntry = data.hundred_year.find((y) => y.year === clampedYr);
        const nearbyShift = data.turning_points.find((tp) => Math.abs((Number(tp.date.slice(0, 4)) || clampedYr) - clampedYr) <= 1);
        return (
          <div className="card" style={{ marginBottom: 12, borderLeft: "4px solid var(--accent)" }}>
            <div className="card-header" style={{ flexWrap: "wrap", gap: 8 }}>
              <span>Verify Past Life Events (Test Any Year Against Your Life)</span>
              <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                {[
                  ["Age 22 (Career)", birth.year + 22],
                  ["Age 27 (Shift)", birth.year + 27],
                  ["Age 32", birth.year + 32],
                ].map(([lbl, y]) => (
                  <button
                    key={String(lbl)}
                    type="button"
                    className={`btn btn-sm ${clampedYr === Number(y) ? "btn-active" : ""}`}
                    onClick={() => setVerifyYear(Number(y))}
                  >
                    {lbl}
                  </button>
                ))}
                <input
                  type="number"
                  min={birth.year}
                  max={birth.year + 100}
                  value={clampedYr}
                  onChange={(e) => setVerifyYear(Number(e.target.value) || birth.year)}
                  style={{ width: 78 }}
                />
              </div>
            </div>
            {yrEntry && (
              <div className="card-body" style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", fontSize: 12.5 }}>
                <span className="badge badge-accent">Year {yrEntry.year} (Age {yrEntry.age})</span>
                <span className="badge badge-own">Dasha: {yrEntry.mahadasha} / {yrEntry.antardasha}</span>
                <span className="badge badge-neutral">Muntha: {yrEntry.muntha_rashi}</span>
                <span className="badge badge-neutral">Score: {yrEntry.score}/100 ({yrEntry.phase_label})</span>
                {yrEntry.sade_sati && <span className="badge badge-debilitated">Sade Sati</span>}
                {yrEntry.dhaiya && <span className="badge badge-warn">Dhaiya</span>}
                {nearbyShift && <span style={{ color: "var(--text-secondary)" }}>Turning Point: <strong>{nearbyShift.title}</strong> ({nearbyShift.date})</span>}
              </div>
            )}
          </div>
        );
      })()}

      {/* Sub-navigation: 100-Year | Turning Points | Action Calendar | Monthly | Daily | Hourly */}
      <div className="subtabs">
        <button className={`btn btn-sm ${sub === "100yr" ? "btn-active" : ""}`} onClick={() => setSub("100yr")}>
          100-Year Life Chart
        </button>
        <button className={`btn btn-sm ${sub === "turning" ? "btn-active" : ""}`} onClick={() => setSub("turning")}>
          Turning Points &amp; Double Transit
        </button>
        <button className={`btn btn-sm ${sub === "calendar" ? "btn-active" : ""}`} onClick={() => setSub("calendar")}>
          Action Calendar (Heatmap)
        </button>
        <button className={`btn btn-sm ${sub === "monthly" ? "btn-active" : ""}`} onClick={() => setSub("monthly")}>
          Monthly (12 Mo)
        </button>
        <button className={`btn btn-sm ${sub === "daily" ? "btn-active" : ""}`} onClick={() => setSub("daily")}>
          Daily (7 Days)
        </button>
        <button className={`btn btn-sm ${sub === "hourly" ? "btn-active" : ""}`} onClick={() => setSub("hourly")}>
          Hourly (24 Hr)
        </button>
      </div>

      {err && (
        <div className="card" style={{ marginBottom: 12, borderColor: "var(--danger)" }}>
          <div className="card-body" style={{ color: "var(--danger)" }}>{err}</div>
        </div>
      )}

      {/* 1. 100-YEAR LIFE CHART */}
      {sub === "100yr" && data && (
        <div>
          <div className="card" style={{ marginBottom: 12 }}>
            <div className="card-header" style={{ flexWrap: "wrap", gap: 8 }}>
              <span>
                100-Year Astrological Life Chart — <strong>{data.person_name}</strong> ({birth.year}–{birth.year + 100})
              </span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center" }}>
                {(
                  [
                    ["overall", "Overall"],
                    ["career", "Career"],
                    ["wealth", "Wealth"],
                    ["love", "Love"],
                    ["health", "Health"],
                    ["home", "Home"],
                    ["spiritual", "Spiritual"],
                  ] as [ChartMetric, string][]
                ).map(([mKey, mLabel]) => (
                  <button
                    key={mKey}
                    className={`btn btn-sm ${chartMetric === mKey ? "btn-active" : ""}`}
                    style={{ padding: "2px 7px", fontSize: 11 }}
                    onClick={() => setChartMetric(mKey)}
                  >
                    {mLabel}
                  </button>
                ))}
              </div>
            </div>
            <div className="card-body" style={{ overflowX: "auto" }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: 11, color: "var(--text-muted)", marginBottom: 6 }}>
                <span>Shaded bands = Mahadasha chapters</span>
                <span><span style={{ color: "var(--danger)" }}>●</span> Sade Sati</span>
                <span><span style={{ color: "var(--warning)" }}>●</span> Dhaiya / Ashtama</span>
                <span><span style={{ color: "var(--accent)" }}>◆</span> Double Transit</span>
                <span>Whiskers = Q1–Q4 range</span>
                <span>Click any bar (Age 0–100) to inspect</span>
              </div>
              <svg viewBox="0 0 1065 218" width="100%" style={{ minWidth: 780, display: "block" }}>
                {/* Mahadasha Chapter Background Bands */}
                {mdBands.map((band) => {
                  const bx = 27 + band.startAge * 9.85;
                  const bw = (band.endAge - band.startAge + 1) * 9.85;
                  const fill = MD_BAND_COLORS[band.lord] || "rgba(148,163,184,0.08)";
                  return (
                    <g key={`${band.lord}-${band.startAge}`}>
                      <rect x={bx} y={18} width={bw} height={149} fill={fill} />
                      <line x1={bx} y1={18} x2={bx} y2={167} stroke="var(--border)" strokeWidth="0.7" opacity="0.7" />
                      {bw >= 26 && (
                        <text
                          x={bx + bw / 2}
                          y={12}
                          textAnchor="middle"
                          fontSize="8.8"
                          fontWeight="700"
                          fill="var(--text-secondary)"
                        >
                          {band.lord} MD
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Guide lines */}
                {[25, 50, 75, 100].map((v) => {
                  const y = 167 - v * 1.3;
                  return (
                    <g key={v}>
                      <line x1="25" y1={y} x2="1050" y2={y} stroke="var(--border)" strokeDasharray="3 3" />
                      <text x="4" y={y + 3} fontSize="9" fill="var(--text-muted)">
                        {v}
                      </text>
                    </g>
                  );
                })}

                {/* Current Age Marker */}
                {(() => {
                  const cx = 28 + currentAge * 9.85 + 3.6;
                  return (
                    <g>
                      <line x1={cx} y1={18} x2={cx} y2={167} stroke="var(--accent)" strokeWidth="1.2" strokeDasharray="2 2" />
                      <text x={cx} y={208} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--accent)">
                        NOW ({currentAge}y)
                      </text>
                    </g>
                  );
                })()}

                {data.hundred_year.map((yr) => {
                  const x = 28 + yr.age * 9.85;
                  const val = getMetricScore(yr, chartMetric);
                  const h = val * 1.3;
                  const y = 167 - h;
                  const isSel = yr.age === selectedAge;
                  const hasKeyDT = Boolean(yr.double_transit_houses?.some((dh) => [1, 5, 7, 9, 10, 11].includes(dh)));
                  const showWhisker =
                    chartMetric === "overall" &&
                    yr.score_min != null &&
                    yr.score_max != null &&
                    yr.score_max - yr.score_min >= 6;
                  return (
                    <g
                      key={yr.age}
                      style={{ cursor: "pointer" }}
                      onClick={() => setSelectedAge(yr.age)}
                    >
                      <rect
                        x={x}
                        y={y}
                        width={isSel ? 8.2 : 7.2}
                        height={h}
                        rx="1.5"
                        fill={scoreColor(val)}
                        opacity={isSel ? 1 : 0.8}
                        stroke={isSel ? "var(--text-primary)" : "none"}
                        strokeWidth={isSel ? 1.5 : 0}
                      >
                        <title>{`Age ${yr.age} (${yr.year}) · ${chartMetric.toUpperCase()} ${val}/100${
                          yr.score_min != null && yr.score_max != null && chartMetric === "overall"
                            ? ` (Q1–Q4: ${yr.score_min}–${yr.score_max})`
                            : ""
                        } · ${yr.mahadasha}/${yr.antardashas?.join("→") || yr.antardasha}${
                          yr.sade_sati ? " · Sade Sati" : yr.dhaiya ? " · Dhaiya/Ashtama" : ""
                        }${hasKeyDT ? " · Double Transit" : ""}`}</title>
                      </rect>
                      {showWhisker && (
                        <line
                          x1={x + 3.6}
                          y1={167 - yr.score_max! * 1.3}
                          x2={x + 3.6}
                          y2={167 - yr.score_min! * 1.3}
                          stroke="var(--text-primary)"
                          strokeWidth="1"
                          opacity="0.45"
                        />
                      )}
                      {yr.sade_sati ? (
                        <circle cx={x + 3.6} cy={174} r="2.2" fill="var(--danger)" />
                      ) : yr.dhaiya ? (
                        <circle cx={x + 3.6} cy={174} r="2.0" fill="var(--warning)" />
                      ) : null}
                      {hasKeyDT && (
                        <polygon
                          points={`${x + 3.6},178 ${x + 5.8},180.5 ${x + 3.6},183 ${x + 1.4},180.5`}
                          fill="var(--accent)"
                        />
                      )}
                      {yr.age % 10 === 0 && (
                        <text x={x + 3} y={196} textAnchor="middle" fontSize="9.5" fill="var(--text-secondary)" fontWeight="600">
                          {yr.age}y ({yr.year})
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Selected Year Detail Card */}
          {selectedYearEntry && (
            <div className="card" style={{ marginBottom: 12, borderLeft: `4px solid ${scoreColor(selectedYearEntry.score)}` }}>
              <div className="card-header" style={{ flexWrap: "wrap", gap: 6 }}>
                <span>
                  {data.person_name} — Age {selectedYearEntry.age} ({selectedYearEntry.year}) · {selectedYearEntry.phase_label}
                </span>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  {selectedYearEntry.score_min != null && selectedYearEntry.score_max != null && (
                    <span className="badge badge-neutral" title="Quarterly Q1–Q4 Score Range">
                      Q1–Q4 Range: {selectedYearEntry.score_min}–{selectedYearEntry.score_max}
                    </span>
                  )}
                  {selectedYearEntry.confluence_score != null && (
                    <span className="badge badge-own" title="Vimshottari + Yogini + Chara Dasha agreement">
                      Confluence: {selectedYearEntry.confluence_score}%
                    </span>
                  )}
                  <span className={scoreBadge(selectedYearEntry.score)}>Score: {selectedYearEntry.score} / 100</span>
                </div>
              </div>
              <div className="card-body">
                <p style={{ marginBottom: 10, fontSize: 13 }}>{selectedYearEntry.summary}</p>

                {/* Score Breakdown Bar */}
                {selectedYearEntry.breakdown && (
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 8,
                      padding: "7px 10px",
                      marginBottom: 10,
                      borderRadius: 6,
                      background: "var(--bg-surface-2)",
                      border: "1px solid var(--border)",
                      fontSize: 11.5,
                    }}
                  >
                    <strong style={{ color: "var(--text-secondary)" }}>Score Breakdown:</strong>
                    <span className="mono">Base {selectedYearEntry.breakdown.base}</span>
                    <span className="mono" style={{ color: selectedYearEntry.breakdown.dasha >= 0 ? "var(--success)" : "var(--danger)" }}>
                      Dasha {fmtSigned(selectedYearEntry.breakdown.dasha)}
                    </span>
                    <span className="mono" style={{ color: selectedYearEntry.breakdown.transits >= 0 ? "var(--success)" : "var(--danger)" }}>
                      Transits {fmtSigned(selectedYearEntry.breakdown.transits)}
                    </span>
                    <span className="mono" style={{ color: selectedYearEntry.breakdown.ashtakavarga >= 0 ? "var(--success)" : "var(--danger)" }}>
                      Ashtakavarga {fmtSigned(selectedYearEntry.breakdown.ashtakavarga)}
                    </span>
                    <span className="mono" style={{ color: selectedYearEntry.breakdown.varshaphala >= 0 ? "var(--success)" : "var(--danger)" }}>
                      Varshaphala {fmtSigned(selectedYearEntry.breakdown.varshaphala)}
                    </span>
                    <span className="mono" style={{ color: selectedYearEntry.breakdown.yogas_confluence >= 0 ? "var(--success)" : "var(--danger)" }}>
                      Confluence {fmtSigned(selectedYearEntry.breakdown.yogas_confluence)}
                    </span>
                  </div>
                )}

                {selectedYearEntry.domains && (
                  <div style={{ marginBottom: 10 }}>
                    <DomainBifurcationGrid domains={selectedYearEntry.domains} />
                  </div>
                )}

                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: selectedYearEntry.vedha_notes?.length ? 8 : 0 }}>
                  <span className="badge badge-accent">
                    Vimshottari: {selectedYearEntry.mahadasha} /{" "}
                    {selectedYearEntry.antardashas && selectedYearEntry.antardashas.length > 1
                      ? selectedYearEntry.antardashas.join(" → ")
                      : selectedYearEntry.antardasha}
                  </span>
                  {selectedYearEntry.yogini_dasha && (
                    <span className="badge badge-neutral">Yogini: {selectedYearEntry.yogini_dasha}</span>
                  )}
                  {selectedYearEntry.chara_dasha && (
                    <span className="badge badge-neutral">Chara: {selectedYearEntry.chara_dasha}</span>
                  )}
                  <span className="badge badge-own">
                    Jupiter: {selectedYearEntry.jupiter_rashi} (H{selectedYearEntry.jupiter_house} Moon)
                  </span>
                  <span className="badge badge-neutral">
                    Saturn: {selectedYearEntry.saturn_rashi} (H{selectedYearEntry.saturn_house} Moon)
                  </span>
                  {selectedYearEntry.rahu_rashi && (
                    <span className="badge badge-neutral">
                      Rahu: {selectedYearEntry.rahu_rashi} (H{selectedYearEntry.rahu_house} Moon)
                    </span>
                  )}
                  <span className="badge badge-neutral">
                    Varsha Lagna: {selectedYearEntry.varsha_lagna || "—"} · Muntha: {selectedYearEntry.muntha_rashi}
                    {selectedYearEntry.muntha_house ? ` (H${selectedYearEntry.muntha_house}, Lord ${selectedYearEntry.muntha_lord})` : ""}
                  </span>
                  {selectedYearEntry.milestones.map((m) => (
                    <span key={m} className="badge badge-warn">
                      {m}
                    </span>
                  ))}
                </div>

                {selectedYearEntry.vedha_notes && selectedYearEntry.vedha_notes.length > 0 && (
                  <div style={{ fontSize: 11.5, color: "var(--warning)" }}>
                    <strong>Gochara Vedha (Obstruction):</strong> {selectedYearEntry.vedha_notes.join(" · ")}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Full 100-Year Table */}
          <div className="card">
            <div className="card-header" style={{ flexWrap: "wrap", gap: 6 }}>
              <span>Year-by-Year 100-Year Ledger ({filteredYears.length} years)</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                <button className={`btn btn-sm ${yearFilter === "all" ? "btn-active" : ""}`} onClick={() => setYearFilter("all")}>
                  All 101 Years
                </button>
                <button className={`btn btn-sm ${yearFilter === "peak" ? "btn-active" : ""}`} onClick={() => setYearFilter("peak")}>
                  Golden Peak
                </button>
                <button className={`btn btn-sm ${yearFilter === "sadesati" ? "btn-active" : ""}`} onClick={() => setYearFilter("sadesati")}>
                  Sade Sati
                </button>
                <button className={`btn btn-sm ${yearFilter === "dhaiya" ? "btn-active" : ""}`} onClick={() => setYearFilter("dhaiya")}>
                  Dhaiya / Ashtama
                </button>
                <button className={`btn btn-sm ${yearFilter === "double" ? "btn-active" : ""}`} onClick={() => setYearFilter("double")}>
                  Double Transit
                </button>
              </div>
            </div>
            <div style={{ maxHeight: 360, overflowY: "auto" }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Age</th>
                    <th>Year</th>
                    <th>MD / AD(s)</th>
                    <th>Jupiter</th>
                    <th>Saturn</th>
                    <th>Rahu</th>
                    <th>Varsha / Muntha</th>
                    <th>Score</th>
                    <th>Phase &amp; Cycles</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredYears.map((yr) => {
                    const rowScore = getMetricScore(yr, chartMetric);
                    return (
                      <tr
                        key={yr.age}
                        style={{
                          cursor: "pointer",
                          background: yr.age === selectedAge ? "var(--accent-soft)" : undefined,
                        }}
                        onClick={() => setSelectedAge(yr.age)}
                      >
                        <td className="mono" style={{ fontWeight: 700 }}>
                          {yr.age}
                          {yr.age === currentAge && (
                            <span style={{ color: "var(--accent)", marginLeft: 3, fontSize: 10 }}>●</span>
                          )}
                        </td>
                        <td className="mono">{yr.year}</td>
                        <td style={{ fontWeight: 600 }}>
                          {yr.mahadasha} /{" "}
                          {yr.antardashas && yr.antardashas.length > 1
                            ? yr.antardashas.join("→")
                            : yr.antardasha}
                        </td>
                        <td>{yr.jupiter_rashi} (H{yr.jupiter_house})</td>
                        <td>{yr.saturn_rashi} (H{yr.saturn_house})</td>
                        <td>{yr.rahu_rashi ? `${yr.rahu_rashi} (H${yr.rahu_house})` : "—"}</td>
                        <td>
                          {yr.varsha_lagna || "—"} / {yr.muntha_rashi}
                          {yr.muntha_house ? ` H${yr.muntha_house}` : ""}
                        </td>
                        <td>
                          <span className={scoreBadge(rowScore)}>{rowScore}</span>
                        </td>
                        <td>
                          {yr.phase_label}
                          {yr.milestones.length > 0 && (
                            <span style={{ color: "var(--warning)", marginLeft: 6, fontWeight: 600 }}>
                              [{yr.milestones.join(", ")}]
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 1B. EXACT TURNING POINTS & DOUBLE TRANSIT TIMELINE */}
      {sub === "turning" && data && (
        <div>
          <SadeSatiTimeline
            years={data.hundred_year}
            currentAge={currentAge}
            onSelectAge={(a) => {
              setSelectedAge(a);
              setSub("100yr");
            }}
          />
          <div className="grid-2">
          <div className="card">
            <div className="card-header">
              <span>Exact Upcoming Turning Points (Next 15 Years)</span>
              <span className="badge badge-accent">{data.turning_points.length} shifts</span>
            </div>
            <div style={{ maxHeight: 540, overflowY: "auto" }}>
              {data.turning_points.map((tp, idx) => {
                const isUp = tp.impact === "Upswing";
                const isDown = tp.impact === "Caution Shift";
                return (
                  <div
                    key={`${tp.date}-${idx}`}
                    style={{
                      padding: "10px 14px",
                      borderBottom: "1px solid var(--border)",
                      borderLeft: `4px solid ${isUp ? "var(--success)" : isDown ? "var(--danger)" : "var(--accent-2)"}`,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, marginBottom: 4 }}>
                      <strong style={{ fontSize: 12.5 }}>{tp.title}</strong>
                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>{tp.date}</span>
                        <span className={`badge ${isUp ? "badge-exalted" : isDown ? "badge-debilitated" : "badge-neutral"}`}>
                          {tp.before_score} → {tp.after_score} ({tp.impact})
                        </span>
                      </div>
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{tp.detail}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <span>Jupiter + Saturn Double Transit Windows (Next 12 Years)</span>
              <span className="badge badge-own">Parashara Event Trigger</span>
            </div>
            <div style={{ maxHeight: 540, overflowY: "auto" }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Year</th>
                    <th>Houses Triggered</th>
                    <th>Life Theme</th>
                    {readerMode === "astrologer" && <th>Ju / Sa</th>}
                  </tr>
                </thead>
                <tbody>
                  {data.double_transits.map((dt) => (
                    <tr key={dt.year}>
                      <td className="mono" style={{ fontWeight: 700 }}>{dt.year}</td>
                      <td className="mono" style={{ fontWeight: 600, color: "var(--accent)" }}>
                        {dt.houses_activated.map((h) => `H${h}`).join(", ")}
                      </td>
                      <td style={{ whiteSpace: "normal", fontSize: 12 }}>{dt.theme}</td>
                      {readerMode === "astrologer" && (
                        <td className="mono" style={{ fontSize: 11 }}>
                          {dt.jupiter_rashi} / {dt.saturn_rashi}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          </div>
        </div>
      )}

      {/* 1C. MONTHLY ACTION CALENDAR (GREEN / AMBER / RED HEATMAP) */}
      {sub === "calendar" && data && (
        <div>
          <MuhurtaFinder days={data.month_calendar} onPickDay={(d) => setSelectedCalDay(d)} />
          <div className="card" style={{ marginBottom: 12 }}>
            <div className="card-header">
              <span>Monthly Action Heatmap — {data.focus_date.slice(0, 7)} (Click any date to inspect)</span>
              <div style={{ display: "flex", gap: 6, fontSize: 11 }}>
                <span className="badge badge-exalted">Peak (≥70)</span>
                <span className="badge badge-warn">Steady (48–69)</span>
                <span className="badge badge-debilitated">Caution (&lt;48)</span>
              </div>
            </div>
            <div className="card-body">
              <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 6 }}>
                {data.month_calendar.map((c) => {
                  const bg =
                    c.tier === "Peak"
                      ? "var(--success-soft)"
                      : c.tier === "Caution"
                        ? "var(--danger-soft)"
                        : "var(--bg-surface-2)";
                  const isSel = selectedCalDay?.date === c.date;
                  return (
                    <div
                      key={c.date}
                      onClick={() => setSelectedCalDay(c)}
                      style={{
                        background: bg,
                        border: isSel ? "2px solid var(--accent)" : "1px solid var(--border)",
                        borderRadius: 6,
                        padding: "7px 8px",
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
                        <span className="mono" style={{ fontWeight: 700, fontSize: 12 }}>
                          {c.day} <span style={{ fontWeight: 400, color: "var(--text-muted)", fontSize: 10 }}>{c.weekday}</span>
                        </span>
                        <span className={scoreBadge(c.score)} style={{ fontSize: 10, padding: "1px 5px" }}>
                          {c.score}
                        </span>
                      </div>
                      <div style={{ fontSize: 10, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {c.chandrashtama ? "Chandrashtama" : c.tara_name} · {c.tithi}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {selectedCalDay && (
            <div className="card" style={{ borderLeft: `4px solid ${scoreColor(selectedCalDay.score)}` }}>
              <div className="card-header">
                <span>
                  {selectedCalDay.date} ({selectedCalDay.weekday}) — {selectedCalDay.tier} Day
                </span>
                <span className={scoreBadge(selectedCalDay.score)}>Score: {selectedCalDay.score} / 100</span>
              </div>
              <div className="card-body">
                <p style={{ fontSize: 13, marginBottom: 8 }}>
                  <strong>Best For:</strong> {selectedCalDay.best_for}
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontSize: 11.5 }}>
                  <span className="badge badge-neutral">Tithi: {selectedCalDay.tithi}</span>
                  <span className="badge badge-own">Tara Bala: {selectedCalDay.tara_name}</span>
                  <span className="badge badge-accent">Moon in H{selectedCalDay.moon_house} from Natal Moon</span>
                  {selectedCalDay.chandrashtama && (
                    <span className="badge badge-debilitated">Chandrashtama Active — Avoid Major Risks</span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. MONTHLY PREDICTIONS (12 Months) */}
      {sub === "monthly" && data && (
        <div className="grid-2">
          {data.monthly.map((m) => (
            <div className="card" key={m.month}>
              <div className="card-header">
                <span>{m.month_name}</span>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <span className="badge badge-neutral">{m.active_dasha}</span>
                  <span className={scoreBadge(m.score)}>
                    {m.score}/100 · {m.rating}
                  </span>
                </div>
              </div>
              <div className="card-body">
                <div className="bar-track" style={{ marginBottom: 8 }}>
                  <div className="bar-fill" style={{ width: `${m.score}%`, background: scoreColor(m.score) }} />
                </div>
                {m.domains && (
                  <div style={{ marginBottom: 8 }}>
                    <DomainBifurcationGrid domains={m.domains} compact />
                  </div>
                )}
                <p style={{ fontSize: 12.5 }}>{m.outlook}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 3. DAILY PREDICTIONS (Focus Day + 7-Day Forecast) */}
      {sub === "daily" && data && data.daily_week.length > 0 && (
        <div>
          <div className="card" style={{ marginBottom: 12 }}>
            <div className="card-header">
              <span>
                Daily Reading for <strong>{data.person_name}</strong> — {data.daily_week[0].date} ({data.daily_week[0].weekday})
              </span>
              <span className={scoreBadge(data.daily_week[0].score)}>
                {data.daily_week[0].score}/100 — {data.daily_week[0].summary}
              </span>
            </div>
            <div className="card-body">
              <div className="grid-3" style={{ marginBottom: 10 }}>
                <div className="card">
                  <div className="card-header"><span>Career &amp; Finance</span></div>
                  <div className="card-body">{data.daily_week[0].career}</div>
                </div>
                <div className="card">
                  <div className="card-header"><span>Relationships &amp; Family</span></div>
                  <div className="card-body">{data.daily_week[0].relationships}</div>
                </div>
                <div className="card">
                  <div className="card-header"><span>Health &amp; Timing</span></div>
                  <div className="card-body">
                    {data.daily_week[0].health}
                    <div style={{ marginTop: 6, fontSize: 11.5, color: "var(--danger)" }}>
                      <strong>Rahu Kaal (Caution):</strong> {data.daily_week[0].rahu_kaal}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><span>7-Day Rolling Daily Forecast</span></div>
            <div style={{ overflowX: "auto" }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Day</th>
                    <th>Tithi</th>
                    <th>Moon Nakshatra</th>
                    <th>H/Moon</th>
                    <th>SAV</th>
                    <th>Score</th>
                    <th>Outlook</th>
                  </tr>
                </thead>
                <tbody>
                  {data.daily_week.map((d) => (
                    <tr key={d.date}>
                      <td className="mono" style={{ fontWeight: 700 }}>{d.date}</td>
                      <td>{d.weekday}</td>
                      <td>{d.tithi}</td>
                      <td>{d.moon_nakshatra}</td>
                      <td style={{ textAlign: "center", fontWeight: 600 }}>{d.moon_house}</td>
                      <td className="mono">{d.sav_bindus}</td>
                      <td><span className={scoreBadge(d.score)}>{d.score}</span></td>
                      <td>{d.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. HOURLY PREDICTIONS (24 Hours) */}
      {sub === "hourly" && data && (
        <div className="card">
          <div className="card-header">
            <span>
              24-Hour Hora &amp; Choghadiya Predictions for <strong>{data.person_name}</strong> ({data.focus_date})
            </span>
            <span className="badge badge-neutral">
              Sunrise {data.panchanga.sunrise.slice(0, 5)} · Sunset {data.panchanga.sunset.slice(0, 5)}
            </span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Hr</th>
                  <th>Window</th>
                  <th>Part</th>
                  <th>Hora Lord</th>
                  <th>Choghadiya</th>
                  <th>Score</th>
                  <th>Rating</th>
                  <th>Hourly Guidance</th>
                </tr>
              </thead>
              <tbody>
                {data.hourly.map((h) => (
                  <tr key={h.hour_num}>
                    <td className="mono">{h.hour_num}</td>
                    <td className="mono" style={{ fontWeight: 700 }}>{h.time_window}</td>
                    <td>{h.is_day ? "Day" : "Night"}</td>
                    <td style={{ fontWeight: 700 }}>{h.hora_lord}</td>
                    <td>{h.choghadiya}</td>
                    <td><span className={scoreBadge(h.score)}>{h.score}</span></td>
                    <td style={{ fontWeight: 600 }}>{h.rating}</td>
                    <td style={{ whiteSpace: "normal", minWidth: 260 }}>{h.prediction}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
