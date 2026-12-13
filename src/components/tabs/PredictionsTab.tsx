import React, { useEffect, useState } from "react";
import { calculatePredictions } from "../../services/api";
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

export const PredictionsTab: React.FC<Props> = ({ birth, readerMode, onRenamePerson }) => {
  const [sub, setSub] = useState<"100yr" | "turning" | "calendar" | "monthly" | "daily" | "hourly">("100yr");
  const now = new Date();
  const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const [focusDate, setFocusDate] = useState(localToday);
  const [nameDraft, setNameDraft] = useState(birth.name);
  const [data, setData] = useState<PredictionResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [selectedAge, setSelectedAge] = useState<number>(() => Math.max(0, Math.min(100, now.getFullYear() - birth.year)));
  const [yearFilter, setYearFilter] = useState<"all" | "peak" | "sadesati">("all");
  const [selectedCalDay, setSelectedCalDay] = useState<CalendarDayScore | null>(null);

  useEffect(() => {
    setNameDraft(birth.name);
    setSelectedAge(Math.max(0, Math.min(100, now.getFullYear() - birth.year)));
  }, [birth]);

  const load = async () => {
    const [y, m, d] = focusDate.split("-").map(Number);
    if (!y || !m || !d) return;
    setLoading(true);
    setErr(null);
    try {
      const res = await calculatePredictions(birth, y, m, d);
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
  }, [birth, focusDate]);

  const selectedYearEntry: YearlyLifeEntry | undefined =
    data?.hundred_year[selectedAge] || data?.hundred_year[0];

  const filteredYears = (data?.hundred_year || []).filter((y) => {
    if (yearFilter === "peak") return y.score >= 76;
    if (yearFilter === "sadesati") return y.sade_sati;
    return true;
  });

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
            <button className="btn btn-sm" onClick={load} disabled={loading}>
              {loading ? "Updating..." : "Refresh"}
            </button>
          </div>

          {data && (
            <div style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center" }}>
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
            <div className="card-header">
              <span>
                100-Year Astrological Life Chart — <strong>{data.person_name}</strong> ({birth.year}–{birth.year + 100})
              </span>
              <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
                Click any bar (Age 0–100) to inspect · Red dots = Sade Sati
              </span>
            </div>
            <div className="card-body" style={{ overflowX: "auto" }}>
              <svg viewBox="0 0 1030 190" width="100%" style={{ minWidth: 760, display: "block" }}>
                {/* Guide lines */}
                {[25, 50, 75, 100].map((v) => {
                  const y = 155 - v * 1.3;
                  return (
                    <g key={v}>
                      <line x1="25" y1={y} x2="1025" y2={y} stroke="var(--border)" strokeDasharray="3 3" />
                      <text x="4" y={y + 3} fontSize="9" fill="var(--text-muted)">
                        {v}
                      </text>
                    </g>
                  );
                })}

                {data.hundred_year.map((yr) => {
                  const x = 28 + yr.age * 9.85;
                  const h = yr.score * 1.3;
                  const y = 155 - h;
                  const isSel = yr.age === selectedAge;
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
                        fill={scoreColor(yr.score)}
                        opacity={isSel ? 1 : 0.78}
                        stroke={isSel ? "var(--text-primary)" : "none"}
                        strokeWidth={isSel ? 1.5 : 0}
                      >
                        <title>{`Age ${yr.age} (${yr.year}) · Score ${yr.score}/100 · ${yr.mahadasha}/${yr.antardasha}${yr.sade_sati ? " · Sade Sati" : ""}`}</title>
                      </rect>
                      {yr.sade_sati && (
                        <circle cx={x + 3.6} cy={162} r="2.2" fill="var(--danger)" />
                      )}
                      {yr.age % 10 === 0 && (
                        <text x={x + 3} y={178} textAnchor="middle" fontSize="9.5" fill="var(--text-secondary)" fontWeight="600">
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
              <div className="card-header">
                <span>
                  {data.person_name} — Age {selectedYearEntry.age} ({selectedYearEntry.year}) · {selectedYearEntry.phase_label}
                </span>
                <span className={scoreBadge(selectedYearEntry.score)}>Score: {selectedYearEntry.score} / 100</span>
              </div>
              <div className="card-body">
                <p style={{ marginBottom: 10, fontSize: 13 }}>{selectedYearEntry.summary}</p>
                {selectedYearEntry.domains && (
                  <div style={{ marginBottom: 10 }}>
                    <DomainBifurcationGrid domains={selectedYearEntry.domains} />
                  </div>
                )}
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <span className="badge badge-accent">
                    Dasha: {selectedYearEntry.mahadasha} / {selectedYearEntry.antardasha}
                  </span>
                  <span className="badge badge-own">
                    Jupiter: {selectedYearEntry.jupiter_rashi} (H{selectedYearEntry.jupiter_house} from Moon)
                  </span>
                  <span className="badge badge-neutral">
                    Saturn: {selectedYearEntry.saturn_rashi} (H{selectedYearEntry.saturn_house} from Moon)
                  </span>
                  <span className="badge badge-neutral">Muntha: {selectedYearEntry.muntha_rashi}</span>
                  {selectedYearEntry.milestones.map((m) => (
                    <span key={m} className="badge badge-warn">
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Full 100-Year Table */}
          <div className="card">
            <div className="card-header">
              <span>Year-by-Year 100-Year Ledger ({filteredYears.length} years)</span>
              <div style={{ display: "flex", gap: 6 }}>
                <button className={`btn btn-sm ${yearFilter === "all" ? "btn-active" : ""}`} onClick={() => setYearFilter("all")}>
                  All 101 Years
                </button>
                <button className={`btn btn-sm ${yearFilter === "peak" ? "btn-active" : ""}`} onClick={() => setYearFilter("peak")}>
                  Golden Peak Years
                </button>
                <button className={`btn btn-sm ${yearFilter === "sadesati" ? "btn-active" : ""}`} onClick={() => setYearFilter("sadesati")}>
                  Sade Sati Years
                </button>
              </div>
            </div>
            <div style={{ maxHeight: 360, overflowY: "auto" }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Age</th>
                    <th>Year</th>
                    <th>MD / AD</th>
                    <th>Jupiter</th>
                    <th>Saturn</th>
                    <th>Muntha</th>
                    <th>Score</th>
                    <th>Phase &amp; Cycles</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredYears.map((yr) => (
                    <tr
                      key={yr.age}
                      style={{
                        cursor: "pointer",
                        background: yr.age === selectedAge ? "var(--accent-soft)" : undefined,
                      }}
                      onClick={() => setSelectedAge(yr.age)}
                    >
                      <td className="mono" style={{ fontWeight: 700 }}>{yr.age}</td>
                      <td className="mono">{yr.year}</td>
                      <td style={{ fontWeight: 600 }}>{yr.mahadasha} / {yr.antardasha}</td>
                      <td>{yr.jupiter_rashi} (H{yr.jupiter_house})</td>
                      <td>{yr.saturn_rashi} (H{yr.saturn_house})</td>
                      <td>{yr.muntha_rashi}</td>
                      <td>
                        <span className={scoreBadge(yr.score)}>{yr.score}</span>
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
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 1B. EXACT TURNING POINTS & DOUBLE TRANSIT TIMELINE */}
      {sub === "turning" && data && (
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
      )}

      {/* 1C. MONTHLY ACTION CALENDAR (GREEN / AMBER / RED HEATMAP) */}
      {sub === "calendar" && data && (
        <div>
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
