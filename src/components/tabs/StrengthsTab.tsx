import React, { useState } from "react";
import type { ChartCalculationResponse, ChartStyle } from "../../types/jyotish";
import { getSavThresholds } from "../../utils/lifeInsights";
import { ChartView } from "../charts/ChartView";

interface Props {
  data: ChartCalculationResponse;
  chartStyle: ChartStyle;
}

const SIGN_SHORT = ["Ari", "Tau", "Gem", "Can", "Leo", "Vir", "Lib", "Sco", "Sag", "Cap", "Aqu", "Pis"];
const PAV_CONTRIBUTORS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Lagna"];
const KAKSHYA_LORDS = ["Sat", "Jup", "Mar", "Sun", "Ven", "Mer", "Moo", "Asc"];

function maitriBadgeClass(rel: string): string {
  if (rel === "Adhi Mitra") return "badge badge-exalted";
  if (rel === "Mitra") return "badge badge-own";
  if (rel === "Adhi Shatru") return "badge badge-debilitated";
  if (rel === "Shatru") return "badge badge-warn";
  return "badge badge-neutral";
}

export const StrengthsTab: React.FC<Props> = ({ data, chartStyle }) => {
  const [sub, setSub] = useState<"shadbala" | "avasthas" | "ashtakavarga" | "yogas">("shadbala");
  const [avMode, setAvMode] = useState<"raw" | "trikona" | "ekadhipatya">("raw");
  const [pavPlanet, setPavPlanet] = useState<string>("Jupiter");
  const [yogaFilter, setYogaFilter] = useState<string>("All");

  const categories = ["All", "Rajayoga", "Mahapurusha", "Dhana", "Chandra", "Surya", "Special", "Dosha"];
  const filteredYogas =
    yogaFilter === "All" ? data.yogas : data.yogas.filter((y) => y.category === yogaFilter);

  return (
    <div>
      <div className="subtabs">
        <button
          className={`btn btn-sm ${sub === "shadbala" ? "btn-active" : ""}`}
          onClick={() => setSub("shadbala")}
        >
          Shadbala · Bhava · Vimsopaka
        </button>
        <button
          className={`btn btn-sm ${sub === "avasthas" ? "btn-active" : ""}`}
          onClick={() => setSub("avasthas")}
        >
          Avasthas &amp; Panchadha Maitri
        </button>
        <button
          className={`btn btn-sm ${sub === "ashtakavarga" ? "btn-active" : ""}`}
          onClick={() => setSub("ashtakavarga")}
        >
          Ashtakavarga (BAV / PAV / SAV = {data.ashtakavarga.sav_total})
        </button>
        <button
          className={`btn btn-sm ${sub === "yogas" ? "btn-active" : ""}`}
          onClick={() => setSub("yogas")}
        >
          Yogas &amp; Doshas ({data.yogas.length})
        </button>
      </div>

      {sub === "shadbala" && (
        <div className="card">
          <div className="card-header">
            <span>Shadbala Summary (Virupas &amp; Rupas)</span>
            <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
              60 Virupas = 1 Rupa · Ratio ≥ 1.0 meets Parashara minimum
            </span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Planet</th>
                  <th>Sthana</th>
                  <th>Dig</th>
                  <th>Kala</th>
                  <th>Chesta</th>
                  <th>Naisargika</th>
                  <th>Drik</th>
                  <th>Total Virupas</th>
                  <th>Rupas</th>
                  <th>Min Req</th>
                  <th>Ratio</th>
                  <th>Strength</th>
                  <th>Ishta / Kashta</th>
                </tr>
              </thead>
              <tbody>
                {data.shadbala.map((s) => (
                  <tr key={s.planet}>
                    <td style={{ fontWeight: 700 }}>{s.planet}</td>
                    <td className="mono">{s.sthana_bala.toFixed(1)}</td>
                    <td className="mono">{s.dig_bala.toFixed(1)}</td>
                    <td className="mono">{s.kala_bala.toFixed(1)}</td>
                    <td className="mono">{s.chesta_bala.toFixed(1)}</td>
                    <td className="mono">{s.naisargika_bala.toFixed(1)}</td>
                    <td className="mono">{s.drik_bala.toFixed(1)}</td>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {s.total_virupas.toFixed(1)}
                    </td>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {s.total_rupas.toFixed(2)}
                    </td>
                    <td className="mono">{s.required_rupas.toFixed(1)}</td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <div className="bar-track" style={{ width: 70 }}>
                          <div
                            className="bar-fill"
                            style={{
                              width: `${Math.min(100, s.ratio * 65)}%`,
                              background:
                                s.ratio >= 1.0 ? "var(--success)" : s.ratio >= 0.85 ? "var(--warning)" : "var(--danger)",
                            }}
                          />
                        </div>
                        <span className="mono">{s.ratio.toFixed(2)}x</span>
                      </div>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          s.ratio >= 1.0 ? "badge-exalted" : s.ratio >= 0.85 ? "badge-warn" : "badge-debilitated"
                        }`}
                      >
                        {s.strength_label}
                      </span>
                    </td>
                    <td className="mono">
                      {s.ishta_phala.toFixed(1)} / {s.kashta_phala.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sub === "shadbala" && data.vimsopaka && data.vimsopaka.length > 0 && (
        <div className="card" style={{ marginTop: 14 }}>
          <div className="card-header">
            <span>Vimsopaka Bala (20-Point Divisional Dignity Strength)</span>
            <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
              Classical BPHS weighted score across 6, 7, 10 &amp; 16 Vargas (max 20.0)
            </span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Planet</th>
                  <th>Shadvarga (6)</th>
                  <th>Saptavarga (7)</th>
                  <th>Dashavarga (10)</th>
                  <th>Shodashavarga (16)</th>
                  <th>Rating</th>
                </tr>
              </thead>
              <tbody>
                {data.vimsopaka.map((v) => (
                  <tr key={v.planet}>
                    <td style={{ fontWeight: 700 }}>{v.planet}</td>
                    <td className="mono">{v.shadvarga.toFixed(2)}</td>
                    <td className="mono">{v.saptavarga.toFixed(2)}</td>
                    <td className="mono">{v.dashavarga.toFixed(2)}</td>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {v.shodashavarga.toFixed(2)}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          v.shodashavarga >= 13
                            ? "badge-exalted"
                            : v.shodashavarga >= 10
                              ? "badge-warn"
                              : "badge-debilitated"
                        }`}
                      >
                        {v.label}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sub === "shadbala" && data.bhava_bala && data.bhava_bala.length > 0 && (
        <div className="card" style={{ marginTop: 14 }}>
          <div className="card-header">
            <span>Bhava Bala (12-House Strength Ranking)</span>
            <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
              Bhavadhipati + Bhava Dig + Bhava Drishti · Rank #1 = Strongest House
            </span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>House</th>
                  <th>Rashi</th>
                  <th>Lord</th>
                  <th>Bhavadhipati</th>
                  <th>Bhava Dig</th>
                  <th>Bhava Drishti</th>
                  <th>Total Virupas</th>
                  <th>Rupas</th>
                  <th>Rank</th>
                </tr>
              </thead>
              <tbody>
                {data.bhava_bala.map((b) => (
                  <tr key={b.house}>
                    <td style={{ fontWeight: 700 }}>H{b.house}</td>
                    <td>{b.rashi_name}</td>
                    <td>{b.lord}</td>
                    <td className="mono">{b.bhavadhipati_bala.toFixed(1)}</td>
                    <td className="mono">{b.bhava_dig_bala.toFixed(1)}</td>
                    <td className="mono">{b.bhava_drishti_bala.toFixed(1)}</td>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {b.total_virupas.toFixed(1)}
                    </td>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {b.total_rupas.toFixed(2)}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          b.rank <= 3 ? "badge-exalted" : b.rank >= 10 ? "badge-debilitated" : "badge-neutral"
                        }`}
                      >
                        #{b.rank}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sub === "avasthas" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {data.avasthas && data.avasthas.length > 0 && (
            <div className="card">
              <div className="card-header">
                <span>Planetary Avasthas (Baladi · Jagradadi · Deeptadi · Lajjitadi · Shayanadi)</span>
                <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
                  Classical Parashara maturity, alertness &amp; mood states
                </span>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Planet</th>
                      <th>Baladi (Age)</th>
                      <th>Delivery Capacity</th>
                      <th>Jagradadi (Alertness)</th>
                      <th>Deeptadi (Mood)</th>
                      <th>Lajjitadi</th>
                      <th>Shayanadi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.avasthas.map((a) => (
                      <tr key={a.planet}>
                        <td style={{ fontWeight: 700 }}>{a.planet}</td>
                        <td>{a.baladi}</td>
                        <td className="mono">{a.baladi_effect}</td>
                        <td>{a.jagradadi}</td>
                        <td>
                          <span className="badge badge-neutral">{a.deeptadi}</span>
                        </td>
                        <td>{a.lajjitadi || "—"}</td>
                        <td>{a.shayanadi || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {data.panchadha_maitri && data.panchadha_maitri.length > 0 && (
            <div className="card">
              <div className="card-header">
                <span>Panchadha Maitri Chakra (5-Fold Compound Friendship)</span>
                <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
                  Naisargika (Natural) + Tatkalika (Temporary)
                </span>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Planet \ To</th>
                      {data.panchadha_maitri.map((r) => (
                        <th key={r.planet} style={{ textAlign: "center" }}>
                          {r.planet}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.panchadha_maitri.map((row) => (
                      <tr key={row.planet}>
                        <td style={{ fontWeight: 700 }}>{row.planet}</td>
                        {row.relations.map((rel, idx) => (
                          <td key={idx} style={{ textAlign: "center" }}>
                            {rel === "Self" ? (
                              <span style={{ color: "var(--text-muted)" }}>—</span>
                            ) : (
                              <span className={maitriBadgeClass(rel)}>{rel}</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {sub === "ashtakavarga" && (
        <div className="split-sidebar-right">
          <div className="card">
            <div className="card-header">
              <span>Bhinnashtakavarga (BAV) &amp; Sarvashtakavarga (SAV)</span>
              <div style={{ display: "flex", gap: 4 }}>
                {(["raw", "trikona", "ekadhipatya"] as const).map((m) => (
                  <button
                    key={m}
                    className={`btn btn-sm ${avMode === m ? "btn-active" : ""}`}
                    onClick={() => setAvMode(m)}
                  >
                    {m === "raw" ? "Raw Bindus" : m === "trikona" ? "Trikona Shodhana" : "Ekadhipatya"}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Planet</th>
                    {SIGN_SHORT.map((s) => (
                      <th key={s} style={{ textAlign: "center" }}>
                        {s}
                      </th>
                    ))}
                    <th style={{ textAlign: "center" }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.ashtakavarga.bav.map((row) => {
                    const arr =
                      avMode === "raw"
                        ? row.bindus
                        : avMode === "trikona"
                          ? row.trikona_reduced
                          : row.ekadhipatya_reduced;
                    const tot = arr.reduce((a, b) => a + b, 0);
                    return (
                      <tr key={row.planet}>
                        <td style={{ fontWeight: 700 }}>{row.planet}</td>
                        {arr.map((v, i) => (
                          <td
                            key={i}
                            className="mono"
                            style={{
                              textAlign: "center",
                              fontWeight: v >= 5 ? 700 : 400,
                              background:
                                avMode === "raw" && v >= 5
                                  ? "var(--success-soft)"
                                  : avMode === "raw" && v <= 2
                                    ? "var(--danger-soft)"
                                    : undefined,
                            }}
                          >
                            {v}
                          </td>
                        ))}
                        <td className="mono" style={{ textAlign: "center", fontWeight: 700 }}>
                          {tot}
                        </td>
                      </tr>
                    );
                  })}
                  {avMode === "raw" && data.ashtakavarga.lagna_bav && (
                    <tr style={{ color: "var(--text-secondary)" }}>
                      <td style={{ fontWeight: 600 }}>
                        Lagna BAV {data.birth_data.sav_include_lagna ? "(in SAV)" : "(ref)"}
                      </td>
                      {data.ashtakavarga.lagna_bav.map((v, i) => (
                        <td key={i} className="mono" style={{ textAlign: "center" }}>
                          {v}
                        </td>
                      ))}
                      <td className="mono" style={{ textAlign: "center", fontWeight: 700 }}>
                        {data.ashtakavarga.lagna_bav.reduce((a, b) => a + b, 0)}
                      </td>
                    </tr>
                  )}
                  {(() => {
                    const colTotals = Array.from({ length: 12 }, (_, r) =>
                      avMode === "raw"
                        ? data.ashtakavarga.sav[r]
                        : data.ashtakavarga.bav.reduce((sum, row) => {
                            const arr =
                              avMode === "trikona"
                                ? row.trikona_reduced
                                : row.ekadhipatya_reduced;
                            return sum + arr[r];
                          }, 0)
                    );
                    const grandTotal = colTotals.reduce((a, b) => a + b, 0);
                    const savTh = getSavThresholds(data.ashtakavarga.sav_total);
                    return (
                      <tr style={{ background: "var(--bg-surface-2)", fontWeight: 700 }}>
                        <td>{avMode === "raw" ? "SAV Total" : avMode === "trikona" ? "Trikona Total" : "Ekadhipatya Total"}</td>
                        {colTotals.map((v, i) => (
                          <td
                            key={i}
                            className="mono"
                            style={{
                              textAlign: "center",
                              color:
                                avMode === "raw"
                                  ? v >= savTh.high
                                    ? "var(--success)"
                                    : v <= savTh.low
                                      ? "var(--danger)"
                                      : "var(--text-primary)"
                                  : "var(--text-primary)",
                            }}
                          >
                            {v}
                          </td>
                        ))}
                        <td className="mono" style={{ textAlign: "center", color: "var(--accent)" }}>
                          {grandTotal}
                        </td>
                      </tr>
                    );
                  })()}
                </tbody>
              </table>
            </div>
          </div>

          <ChartView
            chart={data.vargas[0]}
            style={chartStyle}
            sav={data.ashtakavarga.sav}
            title="Rashi + SAV Bindus"
            size={300}
          />
        </div>
      )}

      {sub === "ashtakavarga" && (() => {
        const tbl = data.ashtakavarga.bav.find((b) => b.planet === pavPlanet) || data.ashtakavarga.bav[0];
        if (!tbl?.prastara || tbl.prastara.length !== 8) return null;
        return (
          <div className="card" style={{ marginTop: 14 }}>
            <div className="card-header">
              <span>Prastarashtakavarga (PAV) &amp; Kakshya Matrix — {tbl.planet}</span>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {data.ashtakavarga.bav.map((b) => (
                  <button
                    key={b.planet}
                    className={`btn btn-sm ${tbl.planet === b.planet ? "btn-active" : ""}`}
                    onClick={() => setPavPlanet(b.planet)}
                  >
                    {b.planet}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Contributor (Kakshya)</th>
                    {SIGN_SHORT.map((s) => (
                      <th key={s} style={{ textAlign: "center" }}>
                        {s}
                      </th>
                    ))}
                    <th style={{ textAlign: "center" }}>Sum</th>
                  </tr>
                </thead>
                <tbody>
                  {PAV_CONTRIBUTORS.map((contrib, rIdx) => {
                    const row = tbl.prastara![rIdx];
                    const rowSum = row.reduce((a, b) => a + b, 0);
                    return (
                      <tr key={contrib}>
                        <td style={{ fontWeight: 600 }}>
                          {contrib}{" "}
                          <span style={{ fontSize: 10.5, color: "var(--text-muted)", fontWeight: 400 }}>
                            (K{rIdx + 1}: {KAKSHYA_LORDS[rIdx]})
                          </span>
                        </td>
                        {row.map((v, cIdx) => (
                          <td
                            key={cIdx}
                            className="mono"
                            style={{
                              textAlign: "center",
                              fontWeight: v ? 700 : 400,
                              background: v ? "var(--success-soft)" : undefined,
                              color: v ? "var(--success)" : "var(--text-muted)",
                            }}
                          >
                            {v ? "1" : "·"}
                          </td>
                        ))}
                        <td className="mono" style={{ textAlign: "center", fontWeight: 700 }}>
                          {rowSum}
                        </td>
                      </tr>
                    );
                  })}
                  <tr style={{ background: "var(--bg-surface-2)", fontWeight: 700 }}>
                    <td>{tbl.planet} BAV Total</td>
                    {tbl.bindus.map((v, i) => (
                      <td key={i} className="mono" style={{ textAlign: "center" }}>
                        {v}
                      </td>
                    ))}
                    <td className="mono" style={{ textAlign: "center", color: "var(--accent)" }}>
                      {tbl.total}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {sub === "yogas" && (
        <div>
          <div className="subtabs">
            {categories.map((cat) => (
              <button
                key={cat}
                className={`btn btn-sm ${yogaFilter === cat ? "btn-active" : ""}`}
                onClick={() => setYogaFilter(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid-2">
            {filteredYogas.map((y, idx) => (
              <div className="card" key={`${y.name}-${idx}`}>
                <div className="card-header">
                  <span>{y.name}</span>
                  <div style={{ display: "flex", gap: 6 }}>
                    <span className="badge badge-neutral">{y.category}</span>
                    <span
                      className={`badge ${
                        y.category === "Dosha"
                          ? "badge-debilitated"
                          : y.strength === "Strong"
                            ? "badge-exalted"
                            : "badge-accent"
                      }`}
                    >
                      {y.strength}
                    </span>
                  </div>
                </div>
                <div className="card-body">
                  <p style={{ marginBottom: 6, color: "var(--text-primary)" }}>{y.description}</p>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                    Planets involved: <strong>{y.planets.join(", ")}</strong>
                  </div>
                </div>
              </div>
            ))}
            {filteredYogas.length === 0 && (
              <div className="card">
                <div className="card-body" style={{ color: "var(--text-muted)" }}>
                  No yogas found in this category for the current chart.
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
