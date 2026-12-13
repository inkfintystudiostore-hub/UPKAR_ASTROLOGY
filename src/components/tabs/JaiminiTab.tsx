import React from "react";
import type { ChartCalculationResponse } from "../../types/jyotish";

interface Props {
  data: ChartCalculationResponse;
}

export const JaiminiTab: React.FC<Props> = ({ data }) => {
  const { jaimini, upagrahas } = data;
  const karakaOrder = ["AK", "AmK", "BK", "MK", "PK", "GK", "DK"];
  const karakas = data.planets
    .filter((p) => p.karaka)
    .sort((a, b) => karakaOrder.indexOf(a.karaka) - karakaOrder.indexOf(b.karaka));

  return (
    <div>
      {/* Top Jaimini Highlights */}
      <div className="grid-3" style={{ marginBottom: 12 }}>
        <div className="card">
          <div className="card-header"><span>Atmakaraka &amp; Karakamsa</span></div>
          <div className="card-body">
            <div className="kv-row" style={{ marginBottom: 6 }}>
              <span className="kv-label">Atmakaraka (AK)</span>
              <span className="kv-val"><span className="badge badge-accent">{jaimini.atmakaraka}</span></span>
            </div>
            <div className="kv-row" style={{ marginBottom: 6 }}>
              <span className="kv-label">Karakamsa (AK in D-9)</span>
              <span className="kv-val">{jaimini.karakamsa_rashi_name}</span>
            </div>
            <div className="kv-row">
              <span className="kv-label">Planets in Karakamsa</span>
              <span className="kv-val">
                {jaimini.karakamsa_planets.length ? jaimini.karakamsa_planets.join(", ") : "None"}
              </span>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header"><span>Chara Karakas (7-Planet Scheme)</span></div>
          <div className="card-body" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {karakas.map((k) => (
              <span key={k.karaka} className="badge badge-own" style={{ fontSize: 11.5, padding: "3px 8px" }}>
                <strong>{k.karaka}</strong>: {k.name} ({k.dms})
              </span>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header"><span>Rashi Drishti on Lagna</span></div>
          <div className="card-body">
            {jaimini.lagna_rashi_drishti.length > 0 ? (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {jaimini.lagna_rashi_drishti.map((d) => (
                  <span key={d} className="badge badge-neutral" style={{ fontSize: 11.5, padding: "3px 8px" }}>
                    {d}
                  </span>
                ))}
              </div>
            ) : (
              <span style={{ color: "var(--text-muted)" }}>No planets casting Rashi Drishti on Lagna.</span>
            )}
          </div>
        </div>
      </div>

      {/* Arudha Padas (A1-A12) + Argala */}
      <div className="grid-2" style={{ marginBottom: 12 }}>
        <div className="card">
          <div className="card-header"><span>All 12 Arudha Padas (AL, A2–A11, UL)</span></div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Pada</th>
                <th>House</th>
                <th>Rashi</th>
                <th>House from Lagna</th>
              </tr>
            </thead>
            <tbody>
              {jaimini.arudhas.map((a) => (
                <tr key={a.code}>
                  <td style={{ fontWeight: 700, color: a.house_num === 1 || a.house_num === 12 ? "var(--accent)" : undefined }}>
                    {a.code}
                  </td>
                  <td>H{a.house_num}</td>
                  <td>{a.rashi_name}</td>
                  <td style={{ fontWeight: 600 }}>House {a.house_from_lagna}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="card-header"><span>Argala &amp; Virodhargala on Lagna</span></div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Argala</th>
                <th>Argala Planets</th>
                <th>Virodha (Obstruction)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {jaimini.argalas.map((ar) => (
                <tr key={ar.argala_type}>
                  <td style={{ fontWeight: 600 }}>{ar.argala_type}</td>
                  <td>{ar.argala_planets.length ? ar.argala_planets.join(", ") : "—"}</td>
                  <td>{ar.virodha_planets.length ? ar.virodha_planets.join(", ") : "—"}</td>
                  <td>
                    <span
                      className={`badge ${
                        ar.status.startsWith("Unobstructed")
                          ? "badge-exalted"
                          : ar.status.startsWith("Obstructed")
                            ? "badge-debilitated"
                            : "badge-neutral"
                      }`}
                    >
                      {ar.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Upagrahas, Gulika, Mandi, Bhrigu Bindu, Yogi/Avayogi */}
      <div className="card">
        <div className="card-header">
          <span>Upagrahas, Aprakashita Grahas &amp; Sensitive Points</span>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Point</th>
                <th>Rashi</th>
                <th>Longitude</th>
                <th>House</th>
                <th>Signification</th>
              </tr>
            </thead>
            <tbody>
              {upagrahas.map((u) => (
                <tr key={u.abbr}>
                  <td style={{ fontWeight: 700 }}>
                    {u.name} <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>({u.abbr})</span>
                  </td>
                  <td>{u.rashi_name}</td>
                  <td className="mono">{u.dms}</td>
                  <td style={{ textAlign: "center", fontWeight: 600 }}>{u.house}</td>
                  <td style={{ color: "var(--text-secondary)" }}>{u.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
