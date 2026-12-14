import React, { useState } from "react";
import type { ChartCalculationResponse, ChartStyle } from "../types/jyotish";
import { NorthIndianChart } from "./charts/NorthIndianChart";
import { SouthIndianChart } from "./charts/SouthIndianChart";
import { EastIndianChart } from "./charts/EastIndianChart";
import { SudarshanaChakra } from "./charts/SudarshanaChakra";
import { buildLifeReports, computeRemedies, scanDoshas } from "../utils/lifeInsights";
import { computeNumerology } from "../utils/numerology";
import { build12HousePhaladesh } from "../utils/phaladesh";
import { localizeDignity, localizePlanet, localizeRashi, PRINT_STRINGS, type AppLang } from "../utils/i18n";
import { buildClientDigestWhatsAppUrl } from "../utils/whatsapp";

interface Props {
  data: ChartCalculationResponse;
  chartStyle: ChartStyle;
  lang?: AppLang;
  onClose: () => void;
}

type SectionKey =
  | "charts"
  | "chalit"
  | "sudarshana"
  | "planets"
  | "dashas"
  | "strengths"
  | "ashtakavarga"
  | "character"
  | "blueprints"
  | "phaladesh"
  | "numerology"
  | "remedies";

const SIGN_SHORT = ["Ari", "Tau", "Gem", "Can", "Leo", "Vir", "Lib", "Sco", "Sag", "Cap", "Aqu", "Pis"];

const PRESETS: Record<"quick" | "complete" | "pro", Record<SectionKey, boolean>> = {
  quick: {
    charts: true,
    chalit: false,
    sudarshana: false,
    planets: true,
    dashas: true,
    strengths: false,
    ashtakavarga: false,
    character: true,
    blueprints: false,
    phaladesh: false,
    numerology: false,
    remedies: true,
  },
  complete: {
    charts: true,
    chalit: true,
    sudarshana: true,
    planets: true,
    dashas: true,
    strengths: true,
    ashtakavarga: false,
    character: true,
    blueprints: true,
    phaladesh: true,
    numerology: true,
    remedies: true,
  },
  pro: {
    charts: true,
    chalit: true,
    sudarshana: true,
    planets: true,
    dashas: true,
    strengths: true,
    ashtakavarga: true,
    character: true,
    blueprints: true,
    phaladesh: true,
    numerology: true,
    remedies: true,
  },
};

export const PrintReportModal: React.FC<Props> = ({ data, chartStyle, lang = "en", onClose }) => {
  const [printLang, setPrintLang] = useState<AppLang>(lang);
  const [preset, setPreset] = useState<"quick" | "complete" | "pro">("complete");
  const [sections, setSections] = useState<Record<SectionKey, boolean>>(PRESETS.complete);
  const ps = PRINT_STRINGS[printLang];

  const applyPreset = (p: "quick" | "complete" | "pro") => {
    setPreset(p);
    setSections(PRESETS[p]);
  };

  const toggleSection = (k: SectionKey) => {
    setSections((prev) => ({ ...prev, [k]: !prev[k] }));
  };

  const b = data.birth_data;
  const p = data.panchanga;
  const d1 = data.vargas[0];
  const d9 = data.vargas.find((v) => v.code === "D9") || d1;
  const vim = data.dashas[0];
  const doshas = scanDoshas(data);
  const remedies = computeRemedies(data);
  const blueprints = buildLifeReports(data);
  const phaladesh = build12HousePhaladesh(data, printLang);
  const numerology = computeNumerology(data.birth_data, printLang);

  const renderChart = (chart: typeof d1) => {
    if (chartStyle === "south") return <SouthIndianChart chart={chart} size={250} />;
    if (chartStyle === "east") return <EastIndianChart chart={chart} size={250} />;
    return <NorthIndianChart chart={chart} size={250} />;
  };

  return (
    <div className="modal-backdrop print-root" onClick={onClose}>
      <div className="modal-box print-sheet" style={{ width: 900 }} onClick={(e) => e.stopPropagation()}>
        <div className="card-header no-print">
          <span>Janma Kundli Booklet Builder — {b.name}</span>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <select
              value={printLang}
              onChange={(e) => setPrintLang(e.target.value as AppLang)}
              style={{ padding: "2px 6px", fontSize: 11 }}
              title="Booklet Language"
            >
              <option value="en">EN</option>
              <option value="bn">বাংলা</option>
              <option value="hi">हिन्दी</option>
            </select>
            <button
              className={`btn btn-sm ${preset === "quick" ? "btn-active" : ""}`}
              onClick={() => applyPreset("quick")}
            >
              Quick Summary
            </button>
            <button
              className={`btn btn-sm ${preset === "complete" ? "btn-active" : ""}`}
              onClick={() => applyPreset("complete")}
            >
              Complete Kundli
            </button>
            <button
              className={`btn btn-sm ${preset === "pro" ? "btn-active" : ""}`}
              onClick={() => applyPreset("pro")}
            >
              Pro Astrologer
            </button>
            <a
              href={buildClientDigestWhatsAppUrl(data, printLang)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sm"
              style={{ textDecoration: "none" }}
              title="Send formatted summary via WhatsApp"
            >
              WhatsApp Digest
            </a>
            <button className="btn btn-sm btn-primary" onClick={() => window.print()}>
              Print / Save as PDF
            </button>
            <button className="btn btn-sm" onClick={onClose}>
              Close
            </button>
          </div>
        </div>

        <div
          className="no-print"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            padding: "8px 16px",
            background: "var(--bg-surface-2)",
            borderBottom: "1px solid var(--border)",
            fontSize: 11.5,
          }}
        >
          {(
            [
              ["charts", "D-1 & D-9"],
              ["chalit", "Bhava Chalit"],
              ["sudarshana", "Sudarshana Chakra"],
              ["planets", "Graha Sthiti"],
              ["dashas", "Mahadasha"],
              ["strengths", "Shadbala / Bhava / Vimsopaka"],
              ["ashtakavarga", "Ashtakavarga"],
              ["character", "Character"],
              ["blueprints", "Life Blueprints"],
              ["phaladesh", "12-House Phaladesh"],
              ["numerology", "Numerology"],
              ["remedies", "Doshas & Remedies"],
            ] as [SectionKey, string][]
          ).map(([key, label]) => (
            <label key={key} style={{ display: "inline-flex", alignItems: "center", gap: 4, cursor: "pointer" }}>
              <input type="checkbox" checked={sections[key]} onChange={() => toggleSection(key)} />
              {label}
            </label>
          ))}
        </div>

        <div className="modal-body" style={{ background: "#fff", color: "#1a1410", padding: 24 }}>
          <div style={{ textAlign: "center", borderBottom: "2px solid #3f401c", paddingBottom: 12, marginBottom: 16 }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
              <img src="/brand/lotus.png" alt="Upkar Astrology" style={{ width: 34, height: 26, objectFit: "contain" }} />
              <div style={{ fontFamily: "Marcellus, Georgia, serif", fontSize: 21, letterSpacing: "0.08em", color: "#3f401c" }}>
                {ps.reportTitle}
              </div>
            </div>
            <div style={{ fontSize: 11.5, color: "#7a7656", marginTop: 2 }}>
              {ps.subtitle}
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

          {sections.charts && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 18 }}>
              <div style={{ textAlign: "center" }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>{ps.rashiChart}</div>
                {renderChart(d1)}
              </div>
              <div style={{ textAlign: "center" }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>{ps.navamshaChart}</div>
                {renderChart(d9)}
              </div>
            </div>
          )}

          {(sections.chalit || sections.sudarshana) && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: sections.chalit && sections.sudarshana ? "1fr 1fr" : "1fr",
                gap: 16,
                marginBottom: 18,
                alignItems: "center",
              }}
            >
              {sections.chalit && data.bhava_chalit && (
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontWeight: 700, marginBottom: 6 }}>{ps.chalitChart}</div>
                  {renderChart(data.bhava_chalit.chart)}
                  <div style={{ fontSize: 10.5, color: "#555", marginTop: 4 }}>
                    Shifted:{" "}
                    {data.bhava_chalit.placements
                      .filter((pl) => pl.shifted)
                      .map((pl) => `${pl.abbr} (H${pl.rashi_house}→H${pl.chalit_house})`)
                      .join(", ") || "None"}
                  </div>
                </div>
              )}
              {sections.sudarshana && (
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontWeight: 700, marginBottom: 6 }}>{ps.sudarshanaTitle}</div>
                  <SudarshanaChakra data={data} size={250} />
                </div>
              )}
            </div>
          )}

          {sections.planets && (
            <>
              <h4 style={{ marginBottom: 6, color: "#8c3b10" }}>{ps.grahaSthiti}</h4>
              <table className="data-table" style={{ marginBottom: 16, border: "1px solid #ddd" }}>
                <thead>
                  <tr>
                    <th>{ps.colBody}</th>
                    <th>{ps.colRashi}</th>
                    <th>{ps.colLon}</th>
                    <th>{ps.colNak}</th>
                    <th>{ps.colHouse}</th>
                    <th>{ps.colDignity}</th>
                    <th>{ps.colKaraka}</th>
                  </tr>
                </thead>
                <tbody>
                  {[data.lagna, ...data.planets].map((pl) => (
                    <tr key={pl.id}>
                      <td style={{ fontWeight: 700 }}>{localizePlanet(pl.name, printLang)}</td>
                      <td>{localizeRashi(pl.rashi, printLang)}</td>
                      <td className="mono">{pl.dms}</td>
                      <td>{pl.nakshatra_name} P{pl.pada}</td>
                      <td>{pl.house}</td>
                      <td>{localizeDignity(pl.dignity, printLang)}</td>
                      <td>{pl.karaka}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          {(sections.dashas || sections.strengths) && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: sections.dashas && sections.strengths ? "1fr 1fr" : "1fr",
                gap: 16,
                marginBottom: 16,
              }}
            >
              {sections.dashas && (
                <div>
                  <h4 style={{ marginBottom: 6, color: "#8c3b10" }}>{ps.mahadasha}</h4>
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
              )}

              {sections.strengths && (
                <div>
                  <h4 style={{ marginBottom: 6, color: "#8c3b10" }}>{ps.shadbalaTitle}</h4>
                  <table className="data-table" style={{ border: "1px solid #ddd", marginBottom: 10 }}>
                    <thead>
                      <tr>
                        <th>Planet</th>
                        <th>Rupas</th>
                        <th>Ratio</th>
                        <th>Vimsopaka (16)</th>
                        <th>Strength</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.shadbala.map((s) => {
                        const vimEntry = data.vimsopaka?.find((v) => v.planet === s.planet);
                        return (
                          <tr key={s.planet}>
                            <td style={{ fontWeight: 700 }}>{s.planet}</td>
                            <td className="mono">{s.total_rupas.toFixed(2)}</td>
                            <td className="mono">{s.ratio.toFixed(2)}x</td>
                            <td className="mono">{vimEntry ? vimEntry.shodashavarga.toFixed(1) : "—"}</td>
                            <td>{s.strength_label}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <div style={{ fontSize: 11.5 }}>
                    <strong>Detected Yogas:</strong>{" "}
                    {data.yogas.map((y) => y.name).join(" · ") || "None"}
                  </div>
                </div>
              )}
            </div>
          )}

          {sections.ashtakavarga && (
            <div style={{ marginBottom: 16 }}>
              <h4 style={{ marginBottom: 6, color: "#8c3b10" }}>
                {ps.ashtakavargaTitle} ({data.ashtakavarga.sav_total})
              </h4>
              <table className="data-table" style={{ border: "1px solid #ddd" }}>
                <thead>
                  <tr>
                    <th>Planet</th>
                    {SIGN_SHORT.map((s) => (
                      <th key={s} style={{ textAlign: "center" }}>
                        {s}
                      </th>
                    ))}
                    <th style={{ textAlign: "center" }}>Tot</th>
                  </tr>
                </thead>
                <tbody>
                  {data.ashtakavarga.bav.map((row) => (
                    <tr key={row.planet}>
                      <td style={{ fontWeight: 700 }}>{row.planet}</td>
                      {row.bindus.map((v, i) => (
                        <td key={i} className="mono" style={{ textAlign: "center" }}>
                          {v}
                        </td>
                      ))}
                      <td className="mono" style={{ textAlign: "center", fontWeight: 700 }}>
                        {row.total}
                      </td>
                    </tr>
                  ))}
                  <tr style={{ fontWeight: 700, background: "#f7f3eb" }}>
                    <td>SAV</td>
                    {data.ashtakavarga.sav.map((v, i) => (
                      <td key={i} className="mono" style={{ textAlign: "center" }}>
                        {v}
                      </td>
                    ))}
                    <td className="mono" style={{ textAlign: "center" }}>
                      {data.ashtakavarga.sav_total}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {sections.character && (
            <div style={{ borderTop: "1px solid #ddd", paddingTop: 12, marginBottom: 14 }}>
              <h4 style={{ marginBottom: 4, color: "#3f401c" }}>
                {ps.characterTitle} — {data.character.headline_archetype}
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
          )}

          {sections.blueprints && (
            <div style={{ borderTop: "1px solid #ddd", paddingTop: 12, marginBottom: 14 }}>
              <h4 style={{ marginBottom: 6, color: "#8c3b10" }}>{ps.blueprintsTitle}</h4>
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
          )}

          {sections.phaladesh && (
            <div style={{ borderTop: "1px solid #ddd", paddingTop: 12, marginBottom: 14 }}>
              <h4 style={{ marginBottom: 6, color: "#8c3b10" }}>
                {printLang === "bn"
                  ? "দ্বাদশ ভাব ফলাদেশ (১২টি ভাবের বিস্তারিত বিচার)"
                  : printLang === "hi"
                    ? "द्वादश भाव फलादेश (12 भावों का विस्तृत फल)"
                    : "12-House Classical Phaladesh"}
              </h4>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {phaladesh.map((hp) => (
                  <div key={hp.house} style={{ border: "1px solid #e2ddd2", borderRadius: 5, padding: 7, fontSize: 10.5 }}>
                    <div style={{ fontWeight: 700, marginBottom: 2 }}>
                      H{hp.house}: {hp.title} (SAV {hp.sav})
                    </div>
                    <div style={{ color: "#333", lineHeight: 1.45 }}>{hp.text}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {sections.numerology && (
            <div style={{ borderTop: "1px solid #ddd", paddingTop: 12, marginBottom: 14 }}>
              <h4 style={{ marginBottom: 6, color: "#8c3b10" }}>
                {printLang === "bn"
                  ? "বৈদিক সংখ্যা জ্যোতিষ ও লো-শু গ্রিড"
                  : printLang === "hi"
                    ? "वैदिक अंक ज्योतिष एवं लो-शू ग्रिड"
                    : "Vedic Numerology & Lo Shu Summary"}
              </h4>
              <div style={{ fontSize: 11.5, color: "#333", marginBottom: 4 }}>
                <strong>{printLang === "bn" ? "মূলাঙ্ক" : printLang === "hi" ? "मूलांक" : "Mulank"}:</strong>{" "}
                {numerology.mulank} ({localizePlanet(numerology.rulerPlanet, printLang)}) ·{" "}
                <strong>{printLang === "bn" ? "ভাগ্যাঙ্ক" : printLang === "hi" ? "भाग्यांक" : "Bhagyank"}:</strong>{" "}
                {numerology.bhagyank} ·{" "}
                <strong>{printLang === "bn" ? "নামাঙ্ক" : printLang === "hi" ? "नामांक" : "Name #"}:</strong>{" "}
                {numerology.nameNumber} ({numerology.nameCompound}) ·{" "}
                <strong>{printLang === "bn" ? "শুভ দিন" : printLang === "hi" ? "शुभ दिन" : "Lucky Days"}:</strong>{" "}
                {numerology.luckyDays} ·{" "}
                <strong>{printLang === "bn" ? "শুভ রং" : printLang === "hi" ? "शुभ रंग" : "Lucky Colors"}:</strong>{" "}
                {numerology.luckyColors}
              </div>
              <div style={{ fontSize: 11, color: "#444" }}>{numerology.summary}</div>
            </div>
          )}

          {sections.remedies && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, borderTop: "1px solid #ddd", paddingTop: 12 }}>
              <div>
                <h4 style={{ marginBottom: 6, color: "#8c3b10" }}>{ps.doshasTitle}</h4>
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
                <h4 style={{ marginBottom: 6, color: "#8c3b10" }}>{ps.remediesTitle}</h4>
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
          )}

          <div style={{ marginTop: 14, paddingTop: 10, borderTop: "2px solid #3f401c", textAlign: "center", fontSize: 11, color: "#555" }}>
            {ps.footerCta} · https://upkar-jyotish-suite.vercel.app
          </div>
        </div>
      </div>
    </div>
  );
};
