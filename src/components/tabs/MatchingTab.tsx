import React, { useEffect, useState } from "react";
import { calculateMatch } from "../../services/api";
import type { BirthData, ChartStyle, MatchResult } from "../../types/jyotish";
import { ChartView } from "../charts/ChartView";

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

export const MatchingTab: React.FC<Props> = ({ primaryBirth, savedCharts, chartStyle }) => {
  const [partnerB, setPartnerB] = useState<BirthData>(() => {
    const other = savedCharts.find((c) => c.name !== primaryBirth.name);
    return other || DEFAULT_PARTNER;
  });
  const [result, setResult] = useState<MatchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const runMatch = async () => {
    setLoading(true);
    setErr(null);
    try {
      // Ensure both charts are compared using the same ayanamsha & node system
      const syncedPartnerB: BirthData = {
        ...partnerB,
        ayanamsha: primaryBirth.ayanamsha,
        node_type: primaryBirth.node_type,
      };
      const res = await calculateMatch(primaryBirth, syncedPartnerB);
      setResult(res);
    } catch (e) {
      setErr(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runMatch();
  }, [primaryBirth]);

  return (
    <div>
      {/* Partner B Input Strip */}
      <div className="card" style={{ marginBottom: 12 }}>
        <div className="card-header">
          <span>Ashtakoota Kundli Matching (Vivaha Milan) — {primaryBirth.name} vs {partnerB.name}</span>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            {savedCharts.length > 0 && (
              <select
                value=""
                onChange={(e) => {
                  const found = savedCharts[Number(e.target.value)];
                  if (found) setPartnerB(found);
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
            <button className="btn btn-sm btn-primary" onClick={runMatch} disabled={loading}>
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
        </div>
      </div>

      {err && (
        <div className="card" style={{ marginBottom: 12, borderColor: "var(--danger)" }}>
          <div className="card-body" style={{ color: "var(--danger)" }}>{err}</div>
        </div>
      )}

      {result && (
        <div>
          {/* Score Summary + Koota Table */}
          <div className="grid-2" style={{ marginBottom: 12 }}>
            <div className="card">
              <div className="card-header">
                <span>Ashtakoota Guna Milan Score</span>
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
                        <div className="bar-track" style={{ width: 80 }}>
                          <div
                            className="bar-fill"
                            style={{
                              width: `${(k.obtained / k.max) * 100}%`,
                              background: k.obtained >= k.max * 0.6 ? "var(--success)" : k.obtained > 0 ? "var(--warning)" : "var(--danger)",
                            }}
                          />
                        </div>
                      </td>
                      <td style={{ color: "var(--text-secondary)", fontSize: 11.5 }}>{k.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="card">
              <div className="card-header"><span>Manglik &amp; Moon Sign Comparison</span></div>
              <div className="card-body">
                <div className="kv-row" style={{ marginBottom: 8 }}>
                  <span className="kv-label">{result.person_a.birth_data.name} Moon</span>
                  <span className="kv-val">
                    {result.person_a.planets[1].rashi_name} · {result.person_a.planets[1].nakshatra_name} P{result.person_a.planets[1].pada}
                  </span>
                </div>
                <div className="kv-row" style={{ marginBottom: 8 }}>
                  <span className="kv-label">{result.person_b.birth_data.name} Moon</span>
                  <span className="kv-val">
                    {result.person_b.planets[1].rashi_name} · {result.person_b.planets[1].nakshatra_name} P{result.person_b.planets[1].pada}
                  </span>
                </div>
                <div className="kv-row" style={{ marginBottom: 12 }}>
                  <span className="kv-label">Manglik / Kuja Dosha</span>
                  <span className="kv-val">
                    <span className={`badge ${result.manglik_a === result.manglik_b ? "badge-exalted" : "badge-warn"}`}>
                      {result.manglik_a === result.manglik_b ? "Compatible" : "Mismatch"}
                    </span>
                  </span>
                </div>
                <p style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 14 }}>
                  {result.manglik_note}
                </p>

                <div className="grid-2">
                  <ChartView
                    chart={result.person_a.vargas[0]}
                    style={chartStyle}
                    size={215}
                    title={`${result.person_a.birth_data.name} (D-1)`}
                  />
                  <ChartView
                    chart={result.person_b.vargas[0]}
                    style={chartStyle}
                    size={215}
                    title={`${result.person_b.birth_data.name} (D-1)`}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
