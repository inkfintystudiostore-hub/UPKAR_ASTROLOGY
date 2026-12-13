import React from "react";
import type { ChartCalculationResponse, ReaderMode } from "../../types/jyotish";

interface Props {
  data: ChartCalculationResponse;
  readerMode: ReaderMode;
}

export const KpTab: React.FC<Props> = ({ data, readerMode }) => {
  const { kp } = data;

  return (
    <div>
      {/* KP Life-Promise & Timing Evaluator (5 Core Topics) */}
      {kp.topic_evaluations && kp.topic_evaluations.length > 0 && (
        <div className="card" style={{ marginBottom: 12, borderLeft: "4px solid var(--accent)" }}>
          <div className="card-header">
            <span>KP Life-Promise &amp; Timing Evaluator (Cusp Sub-Lord Analysis)</span>
            <span className="badge badge-accent">
              {readerMode === "reader" ? "Plain-English Promise & Window" : "Placidus CSL Significators"}
            </span>
          </div>
          <div className="card-body">
            <div className="grid-3">
              {kp.topic_evaluations.map((ev) => {
                const badgeCls = ev.promise.startsWith("Strong")
                  ? "badge-exalted"
                  : ev.promise.startsWith("Moderate")
                    ? "badge-own"
                    : "badge-warn";
                return (
                  <div
                    key={ev.topic}
                    style={{
                      border: "1px solid var(--border)",
                      borderRadius: 6,
                      padding: "10px 12px",
                      background: "var(--bg-surface-2)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, marginBottom: 6 }}>
                      <strong style={{ fontSize: 12.5 }}>{ev.topic}</strong>
                      <span className={`badge ${badgeCls}`}>{ev.promise}</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--accent)", fontWeight: 600, marginBottom: 4 }}>
                      Next Window: {ev.timing_window}
                    </div>
                    {readerMode === "astrologer" ? (
                      <div style={{ fontSize: 11, color: "var(--text-secondary)" }} className="mono">
                        H{ev.primary_cusp} CSL: <strong>{ev.sub_lord}</strong> · Signifies [{ev.signified_houses.join(",")}]
                      </div>
                    ) : (
                      <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>{ev.summary}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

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
