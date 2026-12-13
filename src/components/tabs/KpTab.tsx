import React from "react";
import type { ChartCalculationResponse } from "../../types/jyotish";

interface Props {
  data: ChartCalculationResponse;
}

export const KpTab: React.FC<Props> = ({ data }) => {
  const { kp } = data;

  return (
    <div>
      {/* Ruling Planets Banner */}
      <div className="card" style={{ marginBottom: 12 }}>
        <div className="card-header">
          <span>KP Ruling Planets (RP) — Placidus Nirayana Bhava Chalit</span>
          <span className="badge badge-accent">Ayanamsha: {data.birth_data.ayanamsha}</span>
        </div>
        <div className="card-body" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {kp.ruling_planets.map((rp) => (
            <span key={rp} className="badge badge-own" style={{ fontSize: 12, padding: "4px 10px" }}>
              {rp}
            </span>
          ))}
        </div>
      </div>

      <div className="grid-2">
        {/* Placidus House Cusps */}
        <div className="card">
          <div className="card-header">
            <span>12 Placidus House Cusps (Sign / Star / Sub / Sub-Sub)</span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Cusp</th>
                  <th>Rashi</th>
                  <th>Deg</th>
                  <th>Sign L.</th>
                  <th>Star L.</th>
                  <th>Sub L.</th>
                  <th>Sub-Sub</th>
                </tr>
              </thead>
              <tbody>
                {kp.cusps.map((c) => (
                  <tr key={c.house}>
                    <td style={{ fontWeight: 700 }}>H{c.house}</td>
                    <td>{c.rashi_name.split(" ")[0]}</td>
                    <td className="mono">{c.dms}</td>
                    <td>{c.sign_lord}</td>
                    <td>{c.star_lord}</td>
                    <td style={{ fontWeight: 700, color: "var(--accent)" }}>{c.sub_lord}</td>
                    <td style={{ color: "var(--text-secondary)" }}>{c.sub_sub_lord}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* KP Planets & Significators */}
        <div className="card">
          <div className="card-header">
            <span>KP Planetary Lords &amp; House Significators (A–D)</span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Planet</th>
                  <th>Bhava</th>
                  <th>Star L.</th>
                  <th>Sub L.</th>
                  <th>Sub-Sub</th>
                  <th>Signifies Houses</th>
                </tr>
              </thead>
              <tbody>
                {kp.planets.map((p) => (
                  <tr key={p.planet}>
                    <td style={{ fontWeight: 700 }}>{p.planet}</td>
                    <td style={{ textAlign: "center", fontWeight: 600 }}>{p.bhava}</td>
                    <td>{p.star_lord}</td>
                    <td style={{ fontWeight: 700, color: "var(--accent)" }}>{p.sub_lord}</td>
                    <td style={{ color: "var(--text-secondary)" }}>{p.sub_sub_lord}</td>
                    <td className="mono" style={{ fontWeight: 600 }}>
                      {p.significators.join(", ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
