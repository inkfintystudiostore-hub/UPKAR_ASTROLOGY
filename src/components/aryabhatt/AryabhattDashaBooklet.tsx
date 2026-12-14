import React, { useEffect, useMemo, useState } from "react";
import { calculateDashaSublevels } from "../../services/api";
import type { ChartCalculationResponse, DashaPeriod, DashaSystemResult } from "../../types/jyotish";
import type { AppLang } from "../../utils/i18n";
import {
  formatAryaPlanet,
  formatBalanceDasha,
  formatDmyDate,
  formatDmyDateTime,
  getPlanetColor,
} from "./aryabhattTheme";

function jdToIsoDate(jd: number): string {
  const z = Math.floor(jd + 0.5);
  let a = z;
  if (z >= 2299161) {
    const alpha = Math.floor((z - 1867216.25) / 36524.25);
    a = z + 1 + alpha - Math.floor(alpha / 4);
  }
  const b = a + 1524;
  const c = Math.floor((b - 122.1) / 365.25);
  const d = Math.floor(365.25 * c);
  const e = Math.floor((b - d) / 30.6001);
  const day = b - d - Math.floor(30.6001 * e);
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? c - 4716 : c - 4715;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${year}-${p(month)}-${p(day)}`;
}

function buildTribhagiSystem(vim: DashaSystemResult): DashaSystemResult | null {
  if (!vim || vim.mahadashas.length === 0) return null;
  const baseJd = vim.mahadashas[0].start_jd;
  if (!baseJd) return null;
  const nowJd = Date.now() / 86400000 + 2440587.5;

  const scalePeriod = (p: DashaPeriod): DashaPeriod => {
    const sJd = p.start_jd ? baseJd + (p.start_jd - baseJd) / 3 : undefined;
    const eJd = p.end_jd ? baseJd + (p.end_jd - baseJd) / 3 : undefined;
    const isCur = sJd !== undefined && eJd !== undefined ? nowJd >= sJd && nowJd < eJd : false;
    return {
      ...p,
      start_jd: sJd,
      end_jd: eJd,
      start_date: sJd ? jdToIsoDate(sJd) : p.start_date,
      end_date: eJd ? jdToIsoDate(eJd) : p.end_date,
      start_datetime: undefined,
      end_datetime: undefined,
      duration_years: p.duration_years / 3,
      balance_hms: undefined,
      is_current: isCur,
      sub_periods: p.sub_periods.map(scalePeriod),
    };
  };

  return {
    system_name: "Tribhagi (40y)",
    description: "1/3rd Vimshottari (40-year cycle × 3)",
    total_years: 40,
    mahadashas: vim.mahadashas.map(scalePeriod),
  };
}

interface Props {
  data: ChartCalculationResponse;
  lang: AppLang;
  initialMode?: "mahadasha" | "pratyantar" | "sookshma";
}

interface SelectedPdTarget {
  mdLord: string;
  adLord: string;
  pd: DashaPeriod;
}

export const AryabhattDashaBooklet: React.FC<Props> = ({
  data,
  lang,
  initialMode = "mahadasha",
}) => {
  const [sysIdx, setSysIdx] = useState(0);
  const [mode, setMode] = useState<"mahadasha" | "pratyantar" | "sookshma">(initialMode);
  const [mdFilter, setMdFilter] = useState<string>("current");
  const [yearSearch, setYearSearch] = useState("");
  const [selectedPd, setSelectedPd] = useState<SelectedPdTarget | null>(null);
  const [sookshmas, setSookshmas] = useState<DashaPeriod[]>([]);
  const [selectedSookshmaIdx, setSelectedSookshmaIdx] = useState(0);
  const [pdReading, setPdReading] = useState<string>(data.active_dasha_chain.reading);
  const [loadingSub, setLoadingSub] = useState(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const dashaSystems = useMemo(() => {
    const base = data.dashas || [];
    const vim = base.find((d) => d.system_name.toLowerCase().includes("vimshottari")) || base[0];
    const tribhagi = vim ? buildTribhagiSystem(vim) : null;
    return tribhagi ? [...base, tribhagi] : base;
  }, [data.dashas]);

  const system = dashaSystems[sysIdx] || dashaSystems[0];
  const isNakshatra5Level =
    !system.system_name.includes("Chara") &&
    !system.system_name.includes("Narayana") &&
    !system.system_name.includes("Kaalchakra");

  const currentMdIdx = useMemo(() => {
    const idx = system.mahadashas.findIndex((m) => m.is_current);
    return idx >= 0 ? idx : 0;
  }, [system]);

  // Find default active PD for Sookshma/Prana lookup
  const activePdTarget = useMemo<SelectedPdTarget | null>(() => {
    const md = system.mahadashas[currentMdIdx] || system.mahadashas[0];
    if (!md) return null;
    const ad = md.sub_periods.find((a) => a.is_current) || md.sub_periods[0];
    if (!ad) return null;
    const pd = ad.sub_periods.find((p) => p.is_current) || ad.sub_periods[0];
    if (!pd) return null;
    return { mdLord: md.lord, adLord: ad.lord, pd };
  }, [system, currentMdIdx]);

  useEffect(() => {
    setSelectedPd(null);
    setSookshmas([]);
  }, [sysIdx, data]);

  const effectivePd = selectedPd || (mode === "sookshma" ? activePdTarget : null);

  useEffect(() => {
    if (!isNakshatra5Level || !effectivePd || !effectivePd.pd.start_jd || !effectivePd.pd.end_jd) {
      return;
    }
    let cancelled = false;
    setLoadingSub(true);
    calculateDashaSublevels({
      system_name: system.system_name,
      pd_lord: effectivePd.pd.lord,
      pd_start_jd: effectivePd.pd.start_jd,
      pd_end_jd: effectivePd.pd.end_jd,
      tz_offset: data.birth_data.tz_offset,
      birth_data: data.birth_data,
      md_lord: effectivePd.mdLord,
      ad_lord: effectivePd.adLord,
      pd_raw_start_yr: effectivePd.pd.raw_start_yr,
      pd_raw_end_yr: effectivePd.pd.raw_end_yr,
      dasha_year_mode: data.birth_data.dasha_year_mode,
    })
      .then((res) => {
        if (cancelled) return;
        setSookshmas(res.sookshmas);
        setPdReading(res.reading);
        const curS = res.sookshmas.findIndex((s) => s.is_current);
        setSelectedSookshmaIdx(curS >= 0 ? curS : 0);
      })
      .catch(() => {
        if (!cancelled) setSookshmas([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSub(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    isNakshatra5Level,
    system.system_name,
    effectivePd?.mdLord,
    effectivePd?.adLord,
    effectivePd?.pd.lord,
    effectivePd?.pd.start_jd,
    data,
  ]);

  const bhogyaText = formatBalanceDasha(
    system.mahadashas[0],
    lang,
    data.birth_data.dasha_year_days ?? 360
  );
  const chain = data.active_dasha_chain;

  // Build filtered (MD, AD) blocks for Pratyantardasha 3-col booklet
  const pratyantarBlocks = useMemo(() => {
    const blocks: { mdIdx: number; md: DashaPeriod; adIdx: number; ad: DashaPeriod }[] = [];
    const targetYear = yearSearch.trim();
    system.mahadashas.forEach((md, mi) => {
      if (mdFilter === "current" && mi !== currentMdIdx) return;
      if (mdFilter !== "all" && mdFilter !== "current" && Number(mdFilter) !== mi) return;
      md.sub_periods.forEach((ad, ai) => {
        if (targetYear && /^\d{4}$/.test(targetYear)) {
          const sy = ad.start_date.slice(0, 4);
          const ey = ad.end_date.slice(0, 4);
          if (targetYear < sy || targetYear > ey) return;
        }
        blocks.push({ mdIdx: mi, md, adIdx: ai, ad });
      });
    });
    return blocks;
  }, [system, mdFilter, currentMdIdx, yearSearch]);

  const activeLabel = lang === "hi" ? "वर्तमान" : lang === "bn" ? "বর্তমান" : "NOW";
  const mdSuffix = lang === "hi" ? "महा दशा" : lang === "bn" ? "মহাদশা" : "Mahadasha";
  const adSuffix = lang === "hi" ? "अन्तर" : lang === "bn" ? "অন্তর" : "Antar";

  return (
    <div>
      {/* Patrika Header Strip: Balance of Dasha & Running Chain */}
      <div
        style={{
          border: "1.5px solid #111",
          padding: "8px 12px",
          marginBottom: 10,
          background: "#FFFEFA",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
        }}
      >
        <div style={{ fontSize: 12.5 }}>
          <strong>
            {lang === "hi" ? "भोग्य दशा काल:" : lang === "bn" ? "ভোগ্য দশা কাল:" : "Balance of Dasha:"}
          </strong>{" "}
          <span style={{ color: getPlanetColor(system.mahadashas[0]?.lord || ""), fontWeight: 700 }}>
            {bhogyaText}
          </span>
        </div>

        <div style={{ fontSize: 12, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4 }}>
          <strong>
            {lang === "hi" ? "वर्तमान दशा:" : lang === "bn" ? "বর্তমান দশা:" : "Running:"}
          </strong>
          {[chain.mahadasha, chain.antardasha, chain.pratyantardasha, chain.sookshma, chain.prana]
            .filter(Boolean)
            .map((lord, idx) => (
              <React.Fragment key={`${lord}-${idx}`}>
                {idx > 0 && <span style={{ color: "#666" }}>–</span>}
                <span style={{ color: getPlanetColor(lord), fontWeight: 700 }}>
                  {formatAryaPlanet(lord, lang)}
                </span>
              </React.Fragment>
            ))}
        </div>
      </div>

      {/* Controls (Hidden when printing) */}
      <div
        className="no-print"
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          marginBottom: 10,
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          {dashaSystems.map((ds, i) => (
            <button
              key={ds.system_name}
              className={`btn btn-sm ${i === sysIdx ? "btn-active" : ""}`}
              onClick={() => setSysIdx(i)}
            >
              {ds.system_name}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          <button
            className={`btn btn-sm ${mode === "mahadasha" ? "btn-active" : ""}`}
            onClick={() => setMode("mahadasha")}
          >
            {lang === "hi" ? "महादशा (3×3)" : lang === "bn" ? "মহাদশা (৩×৩)" : "Mahadasha (3×3)"}
          </button>
          <button
            className={`btn btn-sm ${mode === "pratyantar" ? "btn-active" : ""}`}
            onClick={() => setMode("pratyantar")}
          >
            {lang === "hi" ? "प्रत्यन्तर पुस्तिका" : lang === "bn" ? "প্রত্যন্তর পুস্তিকা" : "Pratyantardasha Booklet"}
          </button>
          <button
            className={`btn btn-sm ${mode === "sookshma" ? "btn-active" : ""}`}
            onClick={() => setMode("sookshma")}
          >
            {lang === "hi" ? "सूक्ष्म (विदशा) व प्राण" : lang === "bn" ? "সূক্ষ্ম (বিদশা) ও প্রাণ" : "Sookshma (Vidasha) & Prana"}
          </button>
        </div>
      </div>

      {/* MODE 1: 3x3 Mahadasha & Antardasha Ledger */}
      {mode === "mahadasha" && (
        <div className="arya-dasha-grid">
          {system.mahadashas.map((md, mi) => {
            const mdColor = getPlanetColor(md.lord);
            const mdName = formatAryaPlanet(md.lord, lang);
            return (
              <div
                key={`${md.lord}-${mi}`}
                className="arya-dasha-cell"
                style={{
                  background: md.is_current ? "#FFFDF2" : "#FFFFFF",
                }}
              >
                <div className="arya-dasha-cell-hdr" style={{ color: mdColor }}>
                  <div>
                    {mdName} {mdSuffix}{" "}
                    {md.is_current && <span className="arya-now-pill">{activeLabel}</span>}
                  </div>
                  <div className="mono" style={{ fontSize: 10.5, color: "#444", fontWeight: 500 }}>
                    {formatDmyDate(md.start_date)} – {formatDmyDate(md.end_date)}
                  </div>
                </div>

                <div>
                  {md.sub_periods.map((ad, ai) => {
                    const adColor = getPlanetColor(ad.lord);
                    const adName = formatAryaPlanet(ad.lord, lang);
                    return (
                      <div
                        key={`${ad.lord}-${ai}`}
                        className={`arya-dasha-line ${ad.is_current ? "arya-dasha-active" : ""}`}
                        style={{ cursor: isNakshatra5Level && ad.sub_periods.length > 0 ? "pointer" : "default" }}
                        title={`${formatDmyDate(ad.start_date)} → ${formatDmyDate(ad.end_date)}`}
                        onClick={() => {
                          if (isNakshatra5Level && ad.sub_periods.length > 0) {
                            setMdFilter(String(mi));
                            setYearSearch("");
                            setMode("pratyantar");
                          }
                        }}
                      >
                        <span style={{ color: mdColor, fontWeight: 600 }}>{mdName}</span>
                        <span style={{ color: adColor, fontWeight: 600 }}>{adName}</span>
                        <span className="mono" style={{ color: adColor, fontWeight: ad.is_current ? 700 : 500, textAlign: "right" }}>
                          {formatDmyDate(ad.end_date)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODE 2: Classic Aryabhatt 3-Column Pratyantardasha Booklet (like Page 25) */}
      {mode === "pratyantar" && (
        <div>
          {!isNakshatra5Level || system.mahadashas.every((m) => m.sub_periods.every((a) => a.sub_periods.length === 0)) ? (
            <div style={{ border: "1.5px solid #111", padding: 14, textAlign: "center", background: "#FFFDF7" }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>
                {system.system_name} provides 2 levels (Mahadasha &amp; Antardasha).
              </div>
              <button className="btn btn-sm btn-primary" onClick={() => setMode("mahadasha")}>
                View {system.system_name} 3×3 Mahadasha Grid
              </button>
            </div>
          ) : (
            <>
              <div
                className="no-print"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 10,
                  padding: "7px 10px",
                  border: "1px solid #ccc",
                  background: "#FAF8F3",
                }}
              >
                <label style={{ fontSize: 12, fontWeight: 600 }}>
                  {lang === "hi" ? "महादशा चुनें:" : lang === "bn" ? "মহাদশা বাছুন:" : "Mahadasha:"}{" "}
                  <select
                    value={mdFilter}
                    onChange={(e) => setMdFilter(e.target.value)}
                    style={{ marginLeft: 4, padding: "3px 6px", fontSize: 12 }}
                  >
                    <option value="current">
                      Current ({formatAryaPlanet(system.mahadashas[currentMdIdx]?.lord || "", lang)})
                    </option>
                    <option value="all">All Mahadashas (Full Booklet)</option>
                    {system.mahadashas.map((md, mi) => (
                      <option key={`${md.lord}-${mi}`} value={String(mi)}>
                        {mi + 1}. {formatAryaPlanet(md.lord, lang)} ({formatDmyDate(md.start_date)} – {formatDmyDate(md.end_date)})
                      </option>
                    ))}
                  </select>
                </label>

                <label style={{ fontSize: 12, fontWeight: 600 }}>
                  {lang === "hi" ? "वर्ष खोजें:" : lang === "bn" ? "সাল খুঁজুন:" : "Year:"}{" "}
                  <input
                    type="text"
                    placeholder="e.g. 2026"
                    value={yearSearch}
                    onChange={(e) => setYearSearch(e.target.value)}
                    style={{ width: 78, padding: "3px 6px", fontSize: 12 }}
                  />
                </label>

                <button
                  className="btn btn-sm"
                  onClick={() => {
                    setMdFilter("current");
                    setYearSearch("");
                  }}
                >
                  Jump to Current
                </button>
                <span style={{ marginLeft: "auto", fontSize: 11, color: "#555" }}>
                  Click any row to open Sookshma &amp; Prana
                </span>
              </div>

              <div className="arya-dasha-grid">
                {pratyantarBlocks.map(({ mdIdx, md, adIdx, ad }) => {
                  const mdColor = getPlanetColor(md.lord);
                  const adColor = getPlanetColor(ad.lord);
                  const mdName = formatAryaPlanet(md.lord, lang);
                  const adName = formatAryaPlanet(ad.lord, lang);
                  return (
                    <div
                      key={`${mdIdx}-${adIdx}`}
                      className="arya-dasha-cell"
                      style={{ background: ad.is_current ? "#FFFDF2" : "#FFFFFF" }}
                    >
                      <div className="arya-dasha-cell-hdr">
                        <span style={{ color: mdColor }}>{mdName} {mdSuffix}</span>
                        {" – "}
                        <span style={{ color: adColor }}>{adName} {adSuffix}</span>
                        {ad.is_current && <span className="arya-now-pill" style={{ marginLeft: 5 }}>{activeLabel}</span>}
                      </div>

                      <div>
                        {ad.sub_periods.map((pd, pi) => {
                          const pdColor = getPlanetColor(pd.lord);
                          const pdName = formatAryaPlanet(pd.lord, lang);
                          const isClicked =
                            selectedPd?.mdLord === md.lord &&
                            selectedPd?.adLord === ad.lord &&
                            selectedPd?.pd.start_date === pd.start_date;
                          return (
                            <div
                              key={`${pd.lord}-${pi}`}
                              className={`arya-dasha-line-4 ${pd.is_current ? "arya-dasha-active" : ""}`}
                              style={{
                                cursor: "pointer",
                                outline: isClicked ? "1.5px solid #1A237E" : undefined,
                              }}
                              title={`${formatDmyDate(pd.start_date)} → ${formatDmyDate(pd.end_date)} (Click for Sookshma & Prana)`}
                              onClick={() => setSelectedPd({ mdLord: md.lord, adLord: ad.lord, pd })}
                            >
                              <span style={{ color: mdColor }}>{mdName}</span>
                              <span style={{ color: adColor }}>{adName}</span>
                              <span style={{ color: pdColor }}>{pdName}</span>
                              <span className="mono" style={{ color: pdColor, fontWeight: pd.is_current ? 700 : 500, textAlign: "right" }}>
                                {formatDmyDate(pd.end_date)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {pratyantarBlocks.length === 0 && (
                <div style={{ border: "1px solid #ccc", padding: 12, textAlign: "center", color: "#555" }}>
                  No Pratyantardasha blocks match year "{yearSearch}". Try switching Mahadasha to "All Mahadashas".
                </div>
              )}

              {/* Inline Sookshma & Prana Drilldown Drawer inside Pratyantar view */}
              {selectedPd && (
                <div style={{ marginTop: 14, border: "1.5px solid #111", padding: 12, background: "#FFFEFA" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <strong style={{ color: "#D84315", fontSize: 13 }}>
                      Sookshma &amp; Prana Dasha — {formatAryaPlanet(selectedPd.mdLord, lang)} /{" "}
                      {formatAryaPlanet(selectedPd.adLord, lang)} / {formatAryaPlanet(selectedPd.pd.lord, lang)} (
                      {formatDmyDate(selectedPd.pd.start_date)} – {formatDmyDate(selectedPd.pd.end_date)})
                    </strong>
                    <button className="btn btn-sm" onClick={() => setSelectedPd(null)}>
                      Close
                    </button>
                  </div>
                  <SookshmaPranaLedger
                    lang={lang}
                    loading={loadingSub}
                    sookshmas={sookshmas}
                    selectedIdx={selectedSookshmaIdx}
                    onSelectIdx={setSelectedSookshmaIdx}
                    reading={pdReading}
                  />
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* MODE 3: Active Sookshma & Prana */}
      {mode === "sookshma" && (
        <div style={{ border: "1.5px solid #111", padding: 12, background: "#FFFEFA" }}>
          <div style={{ fontWeight: 700, color: "#D84315", marginBottom: 8, fontSize: 13 }}>
            {effectivePd
              ? `${formatAryaPlanet(effectivePd.mdLord, lang)} → ${formatAryaPlanet(effectivePd.adLord, lang)} → ${formatAryaPlanet(effectivePd.pd.lord, lang)} (${formatDmyDate(effectivePd.pd.start_date)} – ${formatDmyDate(effectivePd.pd.end_date)})`
              : "Sookshma & Prana Dasha"}
          </div>
          {!isNakshatra5Level ? (
            <div style={{ color: "#444" }}>
              5-level Sookshma &amp; Prana drilldown applies to Nakshatra Dashas (Vimshottari, Yogini, Ashtottari).
            </div>
          ) : (
            <SookshmaPranaLedger
              lang={lang}
              loading={loadingSub}
              sookshmas={sookshmas}
              selectedIdx={selectedSookshmaIdx}
              onSelectIdx={setSelectedSookshmaIdx}
              reading={pdReading}
            />
          )}
        </div>
      )}
    </div>
  );
};

interface SookshmaProps {
  lang: AppLang;
  loading: boolean;
  sookshmas: DashaPeriod[];
  selectedIdx: number;
  onSelectIdx: (idx: number) => void;
  reading: string;
}

const SookshmaPranaLedger: React.FC<SookshmaProps> = ({
  lang,
  loading,
  sookshmas,
  selectedIdx,
  onSelectIdx,
  reading,
}) => {
  if (loading) {
    return <div style={{ fontSize: 12, color: "#555" }}>Computing Sookshma &amp; Prana windows...</div>;
  }
  const activeSookshma = sookshmas[selectedIdx];
  const pranas = activeSookshma?.sub_periods || [];
  return (
    <div>
      {reading && (
        <div style={{ fontSize: 12, color: "#222", marginBottom: 10, padding: "6px 8px", border: "1px solid #ddd", background: "#FFF" }}>
          <strong>Phaladesh Note:</strong> {reading}
        </div>
      )}
      <div className="arya-varga-grid">
        <div>
          <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 4, color: "#1B5E20" }}>
            {lang === "hi" ? "सूक्ष्म (विदशा) — प्राण हेतु पंक्ति चुनें" : lang === "bn" ? "সূক্ষ্ম (বিদশা) — প্রাণের জন্য ক্লিক করুন" : "Sookshma (Vidasha) — Click row for Prana"}
          </div>
          <table className="arya-table">
            <thead>
              <tr>
                <th>Lord</th>
                <th>Start</th>
                <th>End</th>
              </tr>
            </thead>
            <tbody>
              {sookshmas.map((s, i) => (
                <tr
                  key={`${s.lord}-${i}`}
                  onClick={() => onSelectIdx(i)}
                  style={{
                    cursor: "pointer",
                    background: i === selectedIdx ? "#FFF9DB" : s.is_current ? "#F1F8E9" : "#FFFFFF",
                  }}
                >
                  <td style={{ color: getPlanetColor(s.lord), fontWeight: 700 }}>
                    {formatAryaPlanet(s.lord, lang)} {s.is_current ? "•" : ""}
                  </td>
                  <td className="mono">{formatDmyDateTime(s.start_datetime, s.start_date)}</td>
                  <td className="mono">{formatDmyDateTime(s.end_datetime, s.end_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 4, color: "#1B5E20" }}>
            Prana Dasha ({activeSookshma ? formatAryaPlanet(activeSookshma.lord, lang) : "—"})
          </div>
          <table className="arya-table">
            <thead>
              <tr>
                <th>Lord</th>
                <th>Start</th>
                <th>End</th>
              </tr>
            </thead>
            <tbody>
              {pranas.map((p, i) => (
                <tr
                  key={`${p.lord}-${i}`}
                  style={{ background: p.is_current ? "#FFF9DB" : "#FFFFFF" }}
                >
                  <td style={{ color: getPlanetColor(p.lord), fontWeight: 700 }}>
                    {formatAryaPlanet(p.lord, lang)} {p.is_current ? "•" : ""}
                  </td>
                  <td className="mono">{formatDmyDateTime(p.start_datetime, p.start_date)}</td>
                  <td className="mono">{formatDmyDateTime(p.end_datetime, p.end_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
