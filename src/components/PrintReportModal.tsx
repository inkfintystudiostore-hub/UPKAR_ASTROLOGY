import React from "react";
import type { ChartCalculationResponse, ChartStyle } from "../types/jyotish";
import { NorthIndianChart } from "./charts/NorthIndianChart";
import { SouthIndianChart } from "./charts/SouthIndianChart";
import { EastIndianChart } from "./charts/EastIndianChart";
import { buildLifeReports, computeRemedies, scanDoshas } from "../utils/lifeInsights";

interface Props {
  data: ChartCalculationResponse;
  chartStyle: ChartStyle;
  onClose: () => void;
}

export const PrintReportModal: React.FC<Props> = ({ data, chartStyle, onClose }) => {
  const b = data.birth_data;
  const p = data.panchanga;
  const d1 = data.vargas[0];
  const d9 = data.vargas.find((v) => v.code === "D9") || d1;
  const vim = data.dashas[0];
  const doshas = scanDoshas(data);
  const remedies = computeRemedies(data);
  const blueprints = buildLifeReports(data);

  const renderChart = (chart: typeof d1) => {
    if (chartStyle === "south") return <SouthIndianChart chart={chart} size={250} />;
    if (chartStyle === "east") return <EastIndianChart chart={chart} size={250} />;
    return <NorthIndianChart chart={chart} size={250} />;
  };

  return (
    <div className="modal-backdrop print-root" onClick={onClose}>
      <div className="modal-box print-sheet" style={{ width: 900 }} onClick={(e) => e.stopPropagation()}>
        <div className="card-header no-print">
          <span>Janma Kundli Report Preview — {b.name}</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-sm btn-primary" onClick={() => window.print()}>
              Print / Save as PDF
            </button>
            <button className="btn btn-sm" onClick={onClose}>
              Close
            </button>
          </div>
        </div>

        <div className="modal-body" style={{ background: "#fff", color: "#1a1410", padding: 24 }}>
          <div style={{ textAlign: "center", borderBottom: "2px solid #3f401c", paddingBottom: 12, marginBottom: 16 }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
              <img src="/brand/lotus.png" alt="Upkar Astrology" style={{ width: 34, height: 26, objectFit: "contain" }} />
              <div style={{ fontFamily: "Marcellus, Georgia, serif", fontSize: 21, letterSpacing: "0.08em", color: "#3f401c" }}>
                UPKAR ASTROLOGY — JANMA KUNDLI REPORT
              </div>
            </div>
            <div style={{ fontSize: 11.5, color: "#7a7656", marginTop: 2 }}>
              Vedic Astrology · Since 1990 · By Tarun Sengupta (Gold Medalist, Jyotish Ratna) · Asansol, West Bengal · +91 70019 14791
            </div>
            <div style={{ fontSize: 13, marginTop: 4 }}>
              <strong>{b.name}</strong> · {b.year}-{String(b.month).padStart(2, "0")}-{String(b.day).padStart(2, "0")}{" "}
              {String(b.hour).padStart(2, "0")}:{String(b.minute).padStart(2, "0")}:{String(b.second).padStart(2, "0")} (UTC
              {b.tz_offset >= 0 ? "+" : ""}
              {b.tz_offset}) · {b.place} ({Math.abs(b.latitude).toFixed(2)}°{b.latitude >= 0 ? "N" : "S"},{" "}
              {Math.abs(b.longitude).toFixed(2)}°{b.longitude >= 0 ? "E" : "W"})
            </div>
            <div style={{ fontSize: 11.5, color: "#555", marginTop: 2 }}>
              Ayanamsha: {b.ayanamsha} ({p.ayanamsha_dms}) · {p.vara} · {p.paksha} {p.tithi_name} · {p.nakshatra_name} P{p.nakshatra_pada} · {p.yoga_name} Yoga
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 18 }}>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>Rashi Chart (D-1)</div>
              {renderChart(d1)}
            </div>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>Navamsha Chart (D-9)</div>
              {renderChart(d9)}
            </div>
          </div>

          <h4 style={{ marginBottom: 6, color: "#8c3b10" }}>Graha Sthiti (Planetary Longitudes)</h4>
          <table className="data-table" style={{ marginBottom: 16, border: "1px solid #ddd" }}>
            <thead>
              <tr>
                <th>Body</th>
                <th>Rashi</th>
                <th>Longitude</th>
                <th>Nakshatra</th>
                <th>House</th>
                <th>Dignity</th>
                <th>Karaka</th>
              </tr>
            </thead>
            <tbody>
              {[data.lagna, ...data.planets].map((pl) => (
                <tr key={pl.id}>
                  <td style={{ fontWeight: 700 }}>{pl.name}</td>
                  <td>{pl.rashi_name}</td>
                  <td className="mono">{pl.dms}</td>
                  <td>{pl.nakshatra_name} P{pl.pada}</td>
                  <td>{pl.house}</td>
                  <td>{pl.dignity}</td>
                  <td>{pl.karaka}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
            <div>
              <h4 style={{ marginBottom: 6, color: "#8c3b10" }}>Vimshottari Mahadasha</h4>
              <table className="data-table" style={{ border: "1px solid #ddd" }}>
                <thead>
                  <tr>
                    <th>Lord</th>
                    <th>Start</th>
                    <th>End</th>
                    <th>Yrs</th>
                  </tr>
                </thead>
                <tbody>
                  {vim.mahadashas.map((m, i) => (
                    <tr key={i} style={{ background: m.is_current ? "#fff3e0" : undefined }}>
                      <td style={{ fontWeight: 700 }}>{m.lord}</td>
                      <td className="mono">{m.start_date}</td>
                      <td className="mono">{m.end_date}</td>
                      <td className="mono">{m.duration_years}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <h4 style={{ marginBottom: 6, color: "#8c3b10" }}>Shadbala &amp; Key Yogas</h4>
              <table className="data-table" style={{ border: "1px solid #ddd", marginBottom: 10 }}>
                <thead>
                  <tr>
                    <th>Planet</th>
                    <th>Rupas</th>
                    <th>Ratio</th>
                    <th>Strength</th>
                  </tr>
                </thead>
                <tbody>
                  {data.shadbala.map((s) => (
                    <tr key={s.planet}>
                      <td style={{ fontWeight: 700 }}>{s.planet}</td>
                      <td className="mono">{s.total_rupas.toFixed(2)}</td>
                      <td className="mono">{s.ratio.toFixed(2)}x</td>
                      <td>{s.strength_label}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ fontSize: 11.5 }}>
                <strong>Detected Yogas:</strong>{" "}
                {data.yogas.map((y) => y.name).join(" · ") || "None"}
              </div>
            </div>
          </div>

          <div style={{ borderTop: "1px solid #ddd", paddingTop: 12, marginBottom: 14 }}>
            <h4 style={{ marginBottom: 4, color: "#3f401c" }}>
              Character Profile — {data.character.headline_archetype}
            </h4>
            <p style={{ fontSize: 12, marginBottom: 6 }}>{data.character.core_essence}</p>
            <div style={{ fontSize: 11.5, color: "#444" }}>
              <strong>Gana:</strong> {data.character.gana} · <strong>Nadi:</strong> {data.character.nadi} ·{" "}
              <strong>Yoni:</strong> {data.character.yoni} · <strong>Ishta Devata:</strong> {remedies.ishta_devata} ·{" "}
              <strong>Active 5-Level Dasha:</strong> {data.active_dasha_chain.mahadasha} /{" "}
              {data.active_dasha_chain.antardasha} / {data.active_dasha_chain.pratyantardasha} /{" "}
              {data.active_dasha_chain.sookshma} / {data.active_dasha_chain.prana}
            </div>
          </div>

          <div style={{ borderTop: "1px solid #ddd", paddingTop: 12, marginBottom: 14 }}>
            <h4 style={{ marginBottom: 6, color: "#8c3b10" }}>Life Blueprints (Career · Marriage · Wealth)</h4>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
              {blueprints.map((bp) => (
                <div key={bp.id} style={{ border: "1px solid #e2ddd2", borderRadius: 6, padding: 8, fontSize: 11 }}>
                  <div style={{ fontWeight: 700, marginBottom: 3 }}>
                    {bp.title} ({bp.score}/100)
                  </div>
                  <div style={{ color: "#444", marginBottom: 4 }}>{bp.headline}</div>
                  <div style={{ color: "#666" }}>
                    <strong>Window:</strong> {bp.timing}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, borderTop: "1px solid #ddd", paddingTop: 12 }}>
            <div>
              <h4 style={{ marginBottom: 6, color: "#8c3b10" }}>Dosha &amp; Parihara Scanner</h4>
              <table className="data-table" style={{ border: "1px solid #ddd" }}>
                <thead>
                  <tr>
                    <th>Dosha</th>
                    <th>Status</th>
                    <th>Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {doshas.map((d) => (
                    <tr key={d.name}>
                      <td style={{ fontWeight: 700 }}>{d.name}</td>
                      <td style={{ fontWeight: 700 }}>{d.status}</td>
                      <td style={{ fontSize: 10.5 }}>{d.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <h4 style={{ marginBottom: 6, color: "#8c3b10" }}>Gemstones (Ratna) &amp; Upayas</h4>
              <div style={{ fontSize: 11, display: "flex", flexDirection: "column", gap: 6 }}>
                {remedies.gemstones.map((g) => (
                  <div key={g.role} style={{ border: "1px solid #e2ddd2", borderRadius: 5, padding: 6 }}>
                    <strong>{g.role}:</strong> {g.gem} ({g.sanskrit}) — {g.metal}, {g.finger}, {g.day}
                  </div>
                ))}
                {remedies.avoid_gems.length > 0 && (
                  <div style={{ color: "#9b1c1c" }}>
                    <strong>Avoid:</strong> {remedies.avoid_gems.join(" · ")}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 14, paddingTop: 10, borderTop: "2px solid #3f401c", textAlign: "center", fontSize: 11, color: "#555" }}>
            For personal 1-on-1 consultation &amp; gemstone verification: <strong>Tarun Sengupta (Jyotish Ratna)</strong> · WhatsApp / Call <strong>+91 70019 14791</strong> · https://upkar-jyotish-suite.vercel.app
          </div>
        </div>
      </div>
    </div>
  );
};
