import React, { useEffect, useState } from "react";
import { calculatePredictions, calculateTransits, calculateVarshaphala } from "../../services/api";
import type {
  BirthData,
  CalendarDayScore,
  ChartStyle,
  DivisionalChart,
  TransitAndMuhurtaResponse,
  VarshaphalaResponse,
} from "../../types/jyotish";
import { ChartView } from "../charts/ChartView";

function vratLabelForTithi(tithi: string): string | null {
  if (tithi.includes("Ekadashi")) return "Ekadashi Vrat";
  if (tithi.includes("Purnima")) return "Purnima";
  if (tithi.includes("Amavasya")) return "Amavasya";
  if (tithi.includes("Trayodashi")) return "Pradosh Vrat";
  if (tithi.includes("Chaturdashi") && (tithi.includes("Krishna") || tithi.startsWith("K-"))) return "Masik Shivaratri";
  if (tithi.includes("Chaturthi")) return (tithi.includes("Krishna") || tithi.startsWith("K-")) ? "Sankashti Chaturthi" : "Vinayaka Chaturthi";
  if (tithi.includes("Ashtami")) return "Ashtami";
  return null;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

interface Props {
  birth: BirthData;
  chartStyle: ChartStyle;
}

export const TransitsTab: React.FC<Props> = ({ birth, chartStyle }) => {
  const [sub, setSub] = useState<"gochara" | "muhurta" | "tajaka" | "almanac">("gochara");

  const now = new Date();
  const [almYear, setAlmYear] = useState(now.getFullYear());
  const [almMonth, setAlmMonth] = useState(now.getMonth() + 1);
  const [almanacDays, setAlmanacDays] = useState<CalendarDayScore[]>([]);
  const [almLoading, setAlmLoading] = useState(false);
  const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const [tDate, setTDate] = useState(localToday);
  const [tTime, setTTime] = useState(
    `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
  );
  const [transitData, setTransitData] = useState<TransitAndMuhurtaResponse | null>(null);
  const [tLoading, setTLoading] = useState(false);

  const [targetYear, setTargetYear] = useState(now.getFullYear());
  const [varshaData, setVarshaData] = useState<VarshaphalaResponse | null>(null);
  const [vLoading, setVLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const loadTransits = async () => {
    setTLoading(true);
    setErr(null);
    try {
      const [y, m, d] = tDate.split("-").map(Number);
      const [hh, mm] = tTime.split(":").map(Number);
      if (!y || !m || !d) return;
      const res = await calculateTransits({
        birth_data: birth,
        year: y,
        month: m,
        day: d,
        hour: Number.isFinite(hh) ? hh : 0,
        minute: Number.isFinite(mm) ? mm : 0,
        tz_offset: birth.tz_offset,
        latitude: birth.latitude,
        longitude: birth.longitude,
      });
      setTransitData(res);
    } catch (e) {
      setErr(String(e));
    } finally {
      setTLoading(false);
    }
  };

  const loadVarshaphala = async (yr: number) => {
    setVLoading(true);
    setErr(null);
    try {
      const res = await calculateVarshaphala(birth, yr);
      setVarshaData(res);
    } catch (e) {
      setErr(String(e));
    } finally {
      setVLoading(false);
    }
  };

  useEffect(() => {
    loadTransits();
  }, [birth]);

  const loadAlmanac = async (yr: number, mo: number) => {
    setAlmLoading(true);
    setErr(null);
    try {
      const res = await calculatePredictions(birth, yr, mo, 15);
      setAlmanacDays(res.month_calendar || []);
    } catch (e) {
      setErr(String(e));
    } finally {
      setAlmLoading(false);
    }
  };

  useEffect(() => {
    if (sub === "tajaka") {
      loadVarshaphala(targetYear);
    } else if (sub === "almanac") {
      loadAlmanac(almYear, almMonth);
    }
  }, [sub, birth, targetYear, almYear, almMonth]);

  const transitChart: DivisionalChart | null = transitData
    ? {
        code: "Gochara",
        name: "Transit Chart",
        sanskrit_name: `Gochara (${transitData.transit_datetime.slice(0, 16)})`,
        signification: "Current planetary transits",
        lagna_rashi: transitData.transit_lagna_rashi,
        placements: [
          {
            id: "Asc",
            abbr: "As",
            rashi: transitData.transit_lagna_rashi,
            degree_in_rashi: 0,
            retrograde: false,
            combust: false,
            dignity: "Lagna",
            vargottama: false,
          },
          ...transitData.transit_planets.map((tp) => ({
            id: tp.id,
            abbr: tp.abbr,
            rashi: tp.rashi,
            degree_in_rashi: tp.degree_in_rashi,
            retrograde: tp.retrograde,
            combust: false,
            dignity: tp.favorable ? "Friend" : "Neutral",
            vargottama: false,
          })),
        ],
      }
    : null;

  return (
    <div>
      <div className="subtabs" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 6 }}>
          <button
            className={`btn btn-sm ${sub === "gochara" ? "btn-active" : ""}`}
            onClick={() => setSub("gochara")}
          >
            Gochara (Transits &amp; Vedha)
          </button>
          <button
            className={`btn btn-sm ${sub === "muhurta" ? "btn-active" : ""}`}
            onClick={() => setSub("muhurta")}
          >
            Muhurta (Choghadiya &amp; Hora)
          </button>
          <button
            className={`btn btn-sm ${sub === "tajaka" ? "btn-active" : ""}`}
            onClick={() => setSub("tajaka")}
          >
            Tajaka (Varshaphala / Solar Return)
          </button>
          <button
            className={`btn btn-sm ${sub === "almanac" ? "btn-active" : ""}`}
            onClick={() => setSub("almanac")}
          >
            Monthly Almanac (Vrat &amp; Ekadashi)
          </button>
        </div>

        {sub === "almanac" ? (
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <select value={almMonth} onChange={(e) => setAlmMonth(Number(e.target.value))}>
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={almYear}
              min={1900}
              max={2150}
              onChange={(e) => setAlmYear(Number(e.target.value) || now.getFullYear())}
              style={{ width: 80 }}
            />
            <button
              className="btn btn-sm btn-primary"
              onClick={() => loadAlmanac(almYear, almMonth)}
              disabled={almLoading}
            >
              {almLoading ? "Loading..." : "Refresh"}
            </button>
          </div>
        ) : sub !== "tajaka" ? (
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <input type="date" value={tDate} onChange={(e) => setTDate(e.target.value)} />
            <input type="time" value={tTime} onChange={(e) => setTTime(e.target.value)} />
            <button className="btn btn-sm btn-primary" onClick={loadTransits} disabled={tLoading}>
              {tLoading ? "Calculating..." : "Update Transit"}
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>Target Year:</label>
            <input
              type="number"
              value={targetYear}
              min={birth.year}
              max={birth.year + 120}
              onChange={(e) => setTargetYear(Number(e.target.value))}
              style={{ width: 88 }}
            />
            <button
              className="btn btn-sm btn-primary"
              onClick={() => loadVarshaphala(targetYear)}
              disabled={vLoading}
            >
              {vLoading ? "Computing..." : "Compute Solar Return"}
            </button>
          </div>
        )}
      </div>

      {err && (
        <div className="card" style={{ marginBottom: 12, borderColor: "var(--danger)" }}>
          <div className="card-body" style={{ color: "var(--danger)" }}>
            {err}
          </div>
        </div>
      )}

      {sub === "gochara" && transitData && transitChart && (
        <div>
          <div className="grid-3" style={{ marginBottom: 12 }}>
            <div className="card">
              <div className="card-header"><span>Sade Sati / Saturn Transit</span></div>
              <div className="card-body">
                <strong style={{ color: transitData.sade_sati_status.startsWith("Active") ? "var(--danger)" : "var(--success)" }}>
                  {transitData.sade_sati_status}
                </strong>
              </div>
            </div>
            <div className="card">
              <div className="card-header"><span>Tara Bala (Transit Moon)</span></div>
              <div className="card-body">
                <strong style={{ color: transitData.tara_bala_favorable ? "var(--success)" : "var(--danger)" }}>
                  {transitData.tara_bala_name}
                </strong>
              </div>
            </div>
            <div className="card">
              <div className="card-header"><span>Chandra Bala &amp; Chandrashtama</span></div>
              <div className="card-body">
                Moon in House <strong>{transitData.chandra_bala_house}</strong> from Natal Moon{" "}
                {transitData.chandrashtama ? (
                  <span className="badge badge-debilitated">Chandrashtama Active</span>
                ) : (
                  <span className={`badge ${transitData.chandra_bala_favorable ? "badge-exalted" : "badge-warn"}`}>
                    {transitData.chandra_bala_favorable ? "Favorable" : "Moderate"}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="split-sidebar-left">
            <ChartView chart={transitChart} style={chartStyle} size={300} />

            <div className="card">
              <div className="card-header">
                <span>Gochara Analysis (Vedha &amp; Ashtakavarga Bindus)</span>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Planet</th>
                      <th>Transit Rashi</th>
                      <th>Deg</th>
                      <th>H / Lagna</th>
                      <th>H / Moon</th>
                      <th>BAV / SAV</th>
                      <th>Kakshya (3°45')</th>
                      <th>Status</th>
                      <th>Vedha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transitData.transit_planets.map((tp) => (
                      <tr key={tp.id}>
                        <td style={{ fontWeight: 700 }}>
                          {tp.name} {tp.retrograde && tp.abbr !== "Ra" && tp.abbr !== "Ke" ? "(R)" : ""}
                        </td>
                        <td>{tp.rashi_name.split(" ")[0]}</td>
                        <td className="mono">{tp.dms}</td>
                        <td style={{ textAlign: "center" }}>{tp.house_from_lagna}</td>
                        <td style={{ textAlign: "center", fontWeight: 700 }}>{tp.house_from_moon}</td>
                        <td className="mono">
                          {tp.bav_bindus} / {tp.sav_bindus}
                        </td>
                        <td>
                          {tp.kakshya_lord ? (
                            <span
                              className={`badge ${
                                tp.abbr === "Ra" || tp.abbr === "Ke"
                                  ? "badge-neutral"
                                  : tp.kakshya_bindu
                                    ? "badge-exalted"
                                    : "badge-warn"
                              }`}
                            >
                              {tp.kakshya_lord.slice(0, 3)}{" "}
                              {tp.abbr === "Ra" || tp.abbr === "Ke" ? "" : tp.kakshya_bindu ? "✓1" : "·0"}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              tp.favorable && !tp.vedha_blocked
                                ? "badge-exalted"
                                : tp.vedha_blocked
                                  ? "badge-warn"
                                  : "badge-neutral"
                            }`}
                          >
                            {tp.favorable && !tp.vedha_blocked
                              ? "Favorable"
                              : tp.vedha_blocked
                                ? "Vedha Blocked"
                                : "Neutral/Tough"}
                          </span>
                        </td>
                        <td style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                          {tp.vedha_by ? `By ${tp.vedha_by}` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {sub === "muhurta" && transitData && (
        <div>
          <div className="card" style={{ marginBottom: 12 }}>
            <div className="card-header">
              <span>Electional Muhurta Quality — {transitData.transit_datetime}</span>
              <span className={`badge ${transitData.muhurta_score >= 65 ? "badge-exalted" : "badge-warn"}`}>
                Score: {transitData.muhurta_score} / 100
              </span>
            </div>
            <div className="card-body">
              <div className="kv-grid">
                <div className="kv-row">
                  <span className="kv-label">Tithi</span>
                  <span className="kv-val">{transitData.panchanga.paksha.split(" ")[0]} {transitData.panchanga.tithi_name}</span>
                </div>
                <div className="kv-row">
                  <span className="kv-label">Nakshatra</span>
                  <span className="kv-val">{transitData.panchanga.nakshatra_name}</span>
                </div>
                <div className="kv-row">
                  <span className="kv-label">Yoga / Karana</span>
                  <span className="kv-val">{transitData.panchanga.yoga_name} · {transitData.panchanga.karana_name}</span>
                </div>
                <div className="kv-row">
                  <span className="kv-label">Rahu Kaal / Abhijit</span>
                  <span className="kv-val mono">{transitData.panchanga.rahu_kaal} | {transitData.panchanga.abhijit_muhurta}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header"><span>Choghadiya (Day &amp; Night)</span></div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Period</th>
                    <th>Name</th>
                    <th>Ruler</th>
                    <th>Time</th>
                    <th>Quality</th>
                  </tr>
                </thead>
                <tbody>
                  {transitData.choghadiya.map((c, idx) => (
                    <tr key={idx}>
                      <td>{c.is_day ? "Day" : "Night"}</td>
                      <td style={{ fontWeight: 700 }}>{c.name}</td>
                      <td>{c.ruler}</td>
                      <td className="mono">{c.start} – {c.end}</td>
                      <td>
                        <span className={`badge ${c.auspicious ? "badge-exalted" : "badge-debilitated"}`}>
                          {c.auspicious ? "Auspicious" : "Avoid"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="card">
              <div className="card-header"><span>24 Planetary Horas</span></div>
              <div style={{ maxHeight: 460, overflowY: "auto" }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Part</th>
                      <th>Hora Lord</th>
                      <th>Window</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transitData.horas.map((h) => (
                      <tr key={h.hour_index}>
                        <td className="mono">{h.hour_index}</td>
                        <td>{h.is_day ? "Day" : "Night"}</td>
                        <td style={{ fontWeight: 700 }}>{h.lord}</td>
                        <td className="mono">{h.start} – {h.end}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {sub === "tajaka" && varshaData && (
        <div>
          <div className="grid-basics">
            <ChartView
              chart={varshaData.varga_d1}
              style={chartStyle}
              title={`Varshaphala ${varshaData.target_year} (Age ${varshaData.age})`}
              size={300}
            />

            <div className="card">
              <div className="card-header"><span>Annual Key Indicators</span></div>
              <div className="card-body">
                <div className="kv-row" style={{ marginBottom: 8 }}>
                  <span className="kv-label">Exact Solar Return</span>
                  <span className="kv-val mono">{varshaData.solar_return_datetime}</span>
                </div>
                <div className="kv-row" style={{ marginBottom: 8 }}>
                  <span className="kv-label">Varsha Lagna</span>
                  <span className="kv-val">{varshaData.lagna.rashi_name} ({varshaData.lagna.dms})</span>
                </div>
                <div className="kv-row" style={{ marginBottom: 8 }}>
                  <span className="kv-label">Muntha</span>
                  <span className="kv-val">
                    {varshaData.muntha_rashi_name} (House {varshaData.muntha_house})
                  </span>
                </div>
                <div className="kv-row" style={{ marginBottom: 8 }}>
                  <span className="kv-label">Muntha Lord</span>
                  <span className="kv-val">{varshaData.muntha_lord}</span>
                </div>
                <div className="kv-row" style={{ marginBottom: 12 }}>
                  <span className="kv-label">Varsheshwara (Year Lord)</span>
                  <span className="kv-val">
                    <span className="badge badge-accent">{varshaData.varsheshwara}</span>
                  </span>
                </div>

                <div style={{ fontWeight: 600, fontSize: 11.5, marginBottom: 6, color: "var(--text-secondary)" }}>
                  Panchavargeeya Bala
                </div>
                {varshaData.panchavargeeya_bala.map((pb) => (
                  <div key={pb.planet} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                    <span style={{ width: 65, fontSize: 12, fontWeight: 600 }}>{pb.planet}</span>
                    <div className="bar-track" style={{ flex: 1 }}>
                      <div className="bar-fill" style={{ width: `${Math.min(100, (pb.score / 20) * 100)}%` }} />
                    </div>
                    <span className="mono" style={{ width: 38, textAlign: "right", fontSize: 11.5 }}>
                      {pb.score.toFixed(1)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="card-header"><span>Mudda Dasha (1-Year Cycle)</span></div>
              <div style={{ maxHeight: 340, overflowY: "auto" }}>
                {varshaData.mudda_dasha.map((m, i) => (
                  <div key={i} className={`dasha-row ${m.is_current ? "current" : ""}`}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{m.lord}</div>
                      <div className="mono" style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                        {m.start_date} → {m.end_date}
                      </div>
                    </div>
                    <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                      {(m.duration_years * 365.24).toFixed(0)}d
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><span>Tajaka Sahams (Sensitive Points)</span></div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Saham</th>
                  <th>Signification</th>
                  <th>Rashi</th>
                  <th>Longitude</th>
                </tr>
              </thead>
              <tbody>
                {varshaData.sahams.map((s) => (
                  <tr key={s.sanskrit}>
                    <td style={{ fontWeight: 700 }}>{s.sanskrit}</td>
                    <td>{s.name}</td>
                    <td>{s.rashi_name}</td>
                    <td className="mono">{s.dms}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sub === "almanac" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="card">
            <div className="card-header">
              <span>
                Vrat, Ekadashi &amp; Auspicious Days — {MONTH_NAMES[almMonth - 1]} {almYear}
              </span>
              <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
                Personalized with your Tara Bala, Chandrashtama &amp; daily score
              </span>
            </div>
            <div className="card-body" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {almanacDays
                .map((d) => ({ ...d, vrat: vratLabelForTithi(d.tithi) }))
                .filter((d) => d.vrat)
                .map((d) => (
                  <span key={d.date} className="badge badge-accent" style={{ fontSize: 11.5 }}>
                    {d.date.slice(5)} ({d.weekday.slice(0, 3)}) — {d.vrat}
                  </span>
                ))}
            </div>
          </div>

          <div className="card">
            <div style={{ overflowX: "auto" }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Day</th>
                    <th>Tithi</th>
                    <th>Vrat / Festival</th>
                    <th>Tara Bala</th>
                    <th>Score</th>
                    <th>Best For</th>
                  </tr>
                </thead>
                <tbody>
                  {almanacDays.map((d) => {
                    const vrat = vratLabelForTithi(d.tithi);
                    return (
                      <tr key={d.date} style={{ background: vrat ? "var(--bg-surface-2)" : undefined }}>
                        <td className="mono" style={{ fontWeight: 700 }}>{d.date}</td>
                        <td>{d.weekday.slice(0, 3)}</td>
                        <td>{d.tithi}</td>
                        <td>
                          {vrat ? <span className="badge badge-accent">{vrat}</span> : <span style={{ color: "var(--text-muted)" }}>—</span>}
                        </td>
                        <td>
                          {d.chandrashtama ? (
                            <span className="badge badge-debilitated">Chandrashtama</span>
                          ) : (
                            d.tara_name
                          )}
                        </td>
                        <td className="mono" style={{ fontWeight: 700, color: d.score >= 70 ? "var(--success)" : d.score <= 45 ? "var(--danger)" : undefined }}>
                          {d.score}
                        </td>
                        <td style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>{d.best_for}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
