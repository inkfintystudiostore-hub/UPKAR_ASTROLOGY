import React, { useEffect, useState } from "react";
import { ArrowLeftRight, MapPin } from "lucide-react";
import { calculateMatch } from "../../services/api";
import type { BirthData, ChartStyle, ManglikReport, MatchResult } from "../../types/jyotish";
import { ChartView } from "../charts/ChartView";
import { LocationPicker } from "../LocationPicker";

interface Props {
  primaryBirth: BirthData;
  savedCharts: BirthData[];
  chartStyle: ChartStyle;
}

const DEFAULT_PARTNER: BirthData = {
  name: "Partner B (Sample)",
  year: 1995,
  month: 5,
  day: 14,
  hour: 10,
  minute: 30,
  second: 0,
  tz_offset: 5.5,
  latitude: 19.076,
  longitude: 72.8777,
  altitude: 14,
  place: "Mumbai, India",
  ayanamsha: "Lahiri",
  node_type: "Mean",
};

function statusBadge(status: string): string {
  if (status === "Strong" || status === "Clear") return "badge badge-exalted";
  if (status === "Supportive" || status === "Cancelled" || status === "Mitigated") return "badge badge-own";
  if (status === "Mixed") return "badge badge-warn";
  return "badge badge-debilitated";
}

function ManglikBadgeRow({ name, report }: { name: string; report: ManglikReport }) {
  const isClear = report.severity === "None" || report.cancelled;
  return (
    <div
      style={{
        padding: "8px 10px",
        borderRadius: 6,
        background: "var(--bg-surface-2)",
        border: "1px solid var(--border)",
        marginBottom: 8,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 4 }}>
        <strong style={{ fontSize: 12 }}>{name}</strong>
        <span className={`badge ${isClear ? "badge-exalted" : "badge-warn"}`}>
          {report.severity}
        </span>
      </div>
      <div className="mono" style={{ fontSize: 11, color: "var(--text-secondary)", marginBottom: report.cancellation_reasons.length ? 4 : 0 }}>
        Mars: H{report.mars_house_lagna} Lagna{report.from_lagna ? " (!)" : ""} · H{report.mars_house_moon} Moon{report.from_moon ? " (!)" : ""} · H{report.mars_house_venus} Venus{report.from_venus ? " (!)" : ""}
      </div>
      {report.cancellation_reasons.length > 0 && (
        <div style={{ fontSize: 11, color: "var(--success)" }}>
          Parihara: {report.cancellation_reasons.join(" · ")}
        </div>
      )}
    </div>
  );
}

export const MatchingTab: React.FC<Props> = ({ primaryBirth, savedCharts, chartStyle }) => {
  const [partnerB, setPartnerB] = useState<BirthData>(() => {
    const other = savedCharts.find((c) => c.name !== primaryBirth.name);
    return other || DEFAULT_PARTNER;
  });
  // When false: primaryBirth = Bride (Partner A), partnerB = Groom (Partner B)
  // When true:  partnerB = Bride (Partner A), primaryBirth = Groom (Partner B)
  const [swappedRoles, setSwappedRoles] = useState(false);
  const [showPlacePicker, setShowPlacePicker] = useState(false);
  const [chartVarga, setChartVarga] = useState<"D1" | "D9">("D1");
  const [result, setResult] = useState<MatchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const runMatch = async (overridePartnerB?: BirthData, overrideSwap?: boolean) => {
    const pB = overridePartnerB ?? partnerB;
    const isSwapped = overrideSwap ?? swappedRoles;
    setLoading(true);
    setErr(null);
    try {
      const syncedPartnerB: BirthData = {
        ...pB,
        ayanamsha: primaryBirth.ayanamsha,
        node_type: primaryBirth.node_type,
      };
      const bride = isSwapped ? syncedPartnerB : primaryBirth;
      const groom = isSwapped ? primaryBirth : syncedPartnerB;
      const res = await calculateMatch(bride, groom);
      setResult(res);
    } catch (e) {
      setErr(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runMatch();
  }, [primaryBirth, swappedRoles]);

  const d9A = result?.person_a.vargas.find((v) => v.code === "D9") || result?.person_a.vargas[0];
  const d9B = result?.person_b.vargas.find((v) => v.code === "D9") || result?.person_b.vargas[0];

  return (
    <div>
      {/* Partner B Input Strip */}
      <div className="card" style={{ marginBottom: 12 }}>
        <div className="card-header" style={{ flexWrap: "wrap", gap: 8 }}>
          <span>
            Ashtakoota &amp; Synastry Matching (Vivaha Milan) —{" "}
            <strong>{swappedRoles ? partnerB.name : primaryBirth.name}</strong> (Bride/A) vs{" "}
            <strong>{swappedRoles ? primaryBirth.name : partnerB.name}</strong> (Groom/B)
          </span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
            <button
              className="btn btn-sm"
              onClick={() => setSwappedRoles((s) => !s)}
              title="Swap Bride (Partner A) and Groom (Partner B) roles for Varna & Gana"
              style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
            >
              <ArrowLeftRight size={12} /> Swap Roles
            </button>
            <button
              className={`btn btn-sm ${showPlacePicker ? "btn-active" : ""}`}
              onClick={() => setShowPlacePicker((v) => !v)}
              style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
            >
              <MapPin size={12} /> {partnerB.place || "Pick City"}
            </button>
            {savedCharts.length > 0 && (
              <select
                value=""
                onChange={(e) => {
                  const found = savedCharts[Number(e.target.value)];
                  if (found) {
                    setPartnerB(found);
                    runMatch(found, swappedRoles);
                  }
                }}
                style={{ fontSize: 11.5, padding: "3px 6px" }}
              >
                <option value="">Load Partner B from library...</option>
                {savedCharts.map((c, i) => (
                  <option key={`${c.name}-${i}`} value={i}>
                    {c.name} ({c.year}-{c.month}-{c.day})
                  </option>
                ))}
              </select>
            )}
            <button className="btn btn-sm btn-primary" onClick={() => runMatch()} disabled={loading}>
              {loading ? "Matching..." : "Compute Match"}
            </button>
          </div>
        </div>
        <div className="card-body">
          <div className="match-partner-grid">
            <div className="form-field">
              <label>Partner B Name</label>
              <input value={partnerB.name} onChange={(e) => setPartnerB({ ...partnerB, name: e.target.value })} />
            </div>
            <div className="form-field">
              <label>Year</label>
              <input type="number" value={partnerB.year} onChange={(e) => setPartnerB({ ...partnerB, year: Number(e.target.value) })} />
            </div>
            <div className="form-field">
              <label>Mon</label>
              <input type="number" min={1} max={12} value={partnerB.month} onChange={(e) => setPartnerB({ ...partnerB, month: Number(e.target.value) })} />
            </div>
            <div className="form-field">
              <label>Day</label>
              <input type="number" min={1} max={31} value={partnerB.day} onChange={(e) => setPartnerB({ ...partnerB, day: Number(e.target.value) })} />
            </div>
            <div className="form-field">
              <label>Hr</label>
              <input type="number" min={0} max={23} value={partnerB.hour} onChange={(e) => setPartnerB({ ...partnerB, hour: Number(e.target.value) })} />
            </div>
            <div className="form-field">
              <label>Min</label>
              <input type="number" min={0} max={59} value={partnerB.minute} onChange={(e) => setPartnerB({ ...partnerB, minute: Number(e.target.value) })} />
            </div>
            <div className="form-field">
              <label>TZ</label>
              <input type="number" step="0.5" value={partnerB.tz_offset} onChange={(e) => setPartnerB({ ...partnerB, tz_offset: Number(e.target.value) })} />
            </div>
            <div className="form-field">
              <label>Lat</label>
              <input type="number" step="0.01" value={partnerB.latitude} onChange={(e) => setPartnerB({ ...partnerB, latitude: Number(e.target.value) })} />
            </div>
            <div className="form-field">
              <label>Lon</label>
              <input type="number" step="0.01" value={partnerB.longitude} onChange={(e) => setPartnerB({ ...partnerB, longitude: Number(e.target.value) })} />
            </div>
          </div>

          {showPlacePicker && (
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)" }}>
              <LocationPicker
                place={partnerB.place}
                latitude={partnerB.latitude}
                longitude={partnerB.longitude}
                altitude={partnerB.altitude ?? 0}
                tzOffset={partnerB.tz_offset}
                year={partnerB.year}
                month={partnerB.month}
                day={partnerB.day}
                onChange={(loc) => {
                  const next = {
                    ...partnerB,
                    place: loc.place,
                    latitude: loc.latitude,
                    longitude: loc.longitude,
                    altitude: loc.altitude,
                    tz_offset: loc.tzOffset,
                  };
                  setPartnerB(next);
                  runMatch(next, swappedRoles);
                }}
              />
            </div>
          )}
        </div>
      </div>

      {err && (
        <div className="card" style={{ marginBottom: 12, borderColor: "var(--danger)" }}>
          <div className="card-body" style={{ color: "var(--danger)" }}>{err}</div>
        </div>
      )}

      {result && (
        <div>
          {/* Score Summary + Koota Table & Manglik / Charts */}
          <div className="grid-2" style={{ marginBottom: 12 }}>
            <div className="card">
              <div className="card-header" style={{ flexWrap: "wrap", gap: 6 }}>
                <span>Ashtakoota Guna Milan (36-Point)</span>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  {result.synastry_score != null && (
                    <span className="badge badge-accent" title="Holistic Compatibility: Ashtakoota + Manglik + D-9 + 7th/DK + Dasha">
                      Holistic: {result.synastry_score}/100
                    </span>
                  )}
                  <span
                    className={`badge ${
                      result.total_score >= 22
                        ? "badge-exalted"
                        : result.total_score >= 18
                          ? "badge-warn"
                          : "badge-debilitated"
                    }`}
                    style={{ fontSize: 12 }}
                  >
                    {result.total_score} / {result.max_score} — {result.verdict}
                  </span>
                </div>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Koota</th>
                      <th>Score</th>
                      <th>Progress</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.kootas.map((k) => (
                      <tr key={k.name}>
                        <td style={{ fontWeight: 700 }}>{k.name}</td>
                        <td className="mono" style={{ fontWeight: 700 }}>
                          {k.obtained} / {k.max}
                        </td>
                        <td>
                          <div className="bar-track" style={{ width: 72 }}>
                            <div
                              className="bar-fill"
                              style={{
                                width: `${(k.obtained / k.max) * 100}%`,
                                background: k.obtained >= k.max * 0.6 ? "var(--success)" : k.obtained > 0 ? "var(--warning)" : "var(--danger)",
                              }}
                            />
                          </div>
                        </td>
                        <td style={{ color: "var(--text-secondary)", fontSize: 11.5, whiteSpace: "normal", minWidth: 160 }}>{k.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Dosha & Classical Parihara Panel */}
              {result.dosha_checks && result.dosha_checks.length > 0 && (
                <div className="card-body" style={{ borderTop: "1px solid var(--border)" }}>
                  <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: "uppercase", color: "var(--text-secondary)", marginBottom: 6 }}>
                    Dosha &amp; Classical Parihara (Cancellation) Checks
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {result.dosha_checks.map((d) => {
                      const label = !d.present ? "Clear" : d.cancelled ? "Cancelled" : "Active";
                      return (
                        <div key={d.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 12 }}>
                          <div>
                            <strong>{d.name}:</strong>{" "}
                            <span style={{ color: "var(--text-secondary)" }}>{d.detail}</span>
                          </div>
                          <span className={statusBadge(label)}>{label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header" style={{ flexWrap: "wrap", gap: 6 }}>
                <span>3-Chart Manglik &amp; Side-by-Side Charts</span>
                <div style={{ display: "flex", gap: 4 }}>
                  <button
                    className={`btn btn-sm ${chartVarga === "D1" ? "btn-active" : ""}`}
                    onClick={() => setChartVarga("D1")}
                  >
                    D-1 Rashi
                  </button>
                  <button
                    className={`btn btn-sm ${chartVarga === "D9" ? "btn-active" : ""}`}
                    onClick={() => setChartVarga("D9")}
                  >
                    D-9 Navamsha
                  </button>
                </div>
              </div>
              <div className="card-body">
                <div className="kv-row" style={{ marginBottom: 6 }}>
                  <span className="kv-label">{result.person_a.birth_data.name} (A) Moon</span>
                  <span className="kv-val">
                    {result.person_a.planets[1].rashi_name} · {result.person_a.planets[1].nakshatra_name} P{result.person_a.planets[1].pada}
                  </span>
                </div>
                <div className="kv-row" style={{ marginBottom: 8 }}>
                  <span className="kv-label">{result.person_b.birth_data.name} (B) Moon</span>
                  <span className="kv-val">
                    {result.person_b.planets[1].rashi_name} · {result.person_b.planets[1].nakshatra_name} P{result.person_b.planets[1].pada}
                  </span>
                </div>
                <div className="kv-row" style={{ marginBottom: 8 }}>
                  <span className="kv-label">Manglik / Kuja Compatibility</span>
                  <span className="kv-val">
                    <span className={`badge ${result.manglik_a === result.manglik_b ? "badge-exalted" : "badge-warn"}`}>
                      {result.manglik_a === result.manglik_b ? "Compatible" : "Mismatch"}
                    </span>
                  </span>
                </div>
                <p style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 10 }}>
                  {result.manglik_note}
                </p>

                {result.manglik_report_a && result.manglik_report_b && (
                  <div style={{ marginBottom: 12 }}>
                    <ManglikBadgeRow name={`${result.person_a.birth_data.name} (A)`} report={result.manglik_report_a} />
                    <ManglikBadgeRow name={`${result.person_b.birth_data.name} (B)`} report={result.manglik_report_b} />
                  </div>
                )}

                <div className="grid-2">
                  <ChartView
                    chart={chartVarga === "D9" && d9A ? d9A : result.person_a.vargas[0]}
                    style={chartStyle}
                    size={215}
                    title={`${result.person_a.birth_data.name} (${chartVarga})`}
                  />
                  <ChartView
                    chart={chartVarga === "D9" && d9B ? d9B : result.person_b.vargas[0]}
                    style={chartStyle}
                    size={215}
                    title={`${result.person_b.birth_data.name} (${chartVarga})`}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Beyond Ashtakoota: Holistic Synastry */}
          {result.synastry_insights && result.synastry_insights.length > 0 && (
            <div className="card">
              <div className="card-header">
                <span>Beyond Ashtakoota — Deep Synastry (D-9, 7th House, Darakaraka &amp; Dasha)</span>
                {result.synastry_score != null && (
                  <span className="badge badge-accent">Holistic Score: {result.synastry_score} / 100</span>
                )}
              </div>
              <div className="card-body">
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                    gap: 10,
                  }}
                >
                  {result.synastry_insights.map((ins) => (
                    <div
                      key={ins.category}
                      style={{
                        padding: "9px 11px",
                        borderRadius: 6,
                        background: "var(--bg-surface-2)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, marginBottom: 4 }}>
                        <strong style={{ fontSize: 12 }}>{ins.category}</strong>
                        <span className={statusBadge(ins.status)}>{ins.status}</span>
                      </div>
                      <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>{ins.detail}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
