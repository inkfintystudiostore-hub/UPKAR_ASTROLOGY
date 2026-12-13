import React, { useEffect, useState } from "react";
import { calculateDashaSublevels } from "../../services/api";
import type { ChartCalculationResponse, DashaPeriod } from "../../types/jyotish";

interface Props {
  data: ChartCalculationResponse;
}

function fmtSpanDuration(years: number): string {
  const days = years * 365.2425;
  if (days >= 365) return `${years.toFixed(2)}y`;
  if (days >= 2) return `${days.toFixed(1)}d`;
  const hrs = days * 24;
  if (hrs >= 1) return `${hrs.toFixed(1)}h`;
  return `${Math.max(1, Math.round(hrs * 60))}m`;
}

export const DashasTab: React.FC<Props> = ({ data }) => {
  const [sysIdx, setSysIdx] = useState(0);
  const [mdIdx, setMdIdx] = useState(0);
  const [adIdx, setAdIdx] = useState(0);
  const [pdIdx, setPdIdx] = useState(0);
  const [sdIdx, setSdIdx] = useState(0);

  const [sookshmas, setSookshmas] = useState<DashaPeriod[]>([]);
  const [comboReading, setComboReading] = useState<string>(data.active_dasha_chain.reading);
  const [loadingSub, setLoadingSub] = useState(false);

  const system = data.dashas[sysIdx] || data.dashas[0];
  const isNakshatra5Level = !system.system_name.includes("Chara") && !system.system_name.includes("Narayana");

  // Auto-select currently running MD -> AD -> PD when switching system or chart
  useEffect(() => {
    const curMd = system.mahadashas.findIndex((m) => m.is_current);
    const chosenMd = curMd >= 0 ? curMd : 0;
    setMdIdx(chosenMd);

    const ads = system.mahadashas[chosenMd]?.sub_periods || [];
    const curAd = ads.findIndex((a) => a.is_current);
    const chosenAd = curAd >= 0 ? curAd : 0;
    setAdIdx(chosenAd);

    const pds = ads[chosenAd]?.sub_periods || [];
    const curPd = pds.findIndex((p) => p.is_current);
    setPdIdx(curPd >= 0 ? curPd : 0);
  }, [sysIdx, data]);

  const selectedMd: DashaPeriod | undefined = system.mahadashas[mdIdx];
  const antardashas = selectedMd?.sub_periods || [];
  const selectedAd: DashaPeriod | undefined = antardashas[adIdx];
  const pratyantars = selectedAd?.sub_periods || [];
  const selectedPd: DashaPeriod | undefined = pratyantars[pdIdx];

  // Fetch Level 4 (Sookshma) & Level 5 (Prana) on demand for the selected Pratyantardasha
  useEffect(() => {
    if (!isNakshatra5Level || !selectedPd || !selectedPd.start_jd || !selectedPd.end_jd) {
      setSookshmas([]);
      return;
    }
    let cancelled = false;
    setLoadingSub(true);
    calculateDashaSublevels({
      system_name: system.system_name,
      pd_lord: selectedPd.lord,
      pd_start_jd: selectedPd.start_jd,
      pd_end_jd: selectedPd.end_jd,
      tz_offset: data.birth_data.tz_offset,
      birth_data: data.birth_data,
      md_lord: selectedMd?.lord,
      ad_lord: selectedAd?.lord,
    })
      .then((res) => {
        if (cancelled) return;
        setSookshmas(res.sookshmas);
        setComboReading(res.reading);
        const curS = res.sookshmas.findIndex((s) => s.is_current);
        setSdIdx(curS >= 0 ? curS : 0);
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
  }, [system.system_name, selectedMd?.lord, selectedAd?.lord, selectedPd?.lord, selectedPd?.start_jd, data]);

  const selectedSookshma = sookshmas[sdIdx];
  const pranas = selectedSookshma?.sub_periods || [];
  const chain = data.active_dasha_chain;

  return (
    <div>
      {/* Live 5-Level Active Dasha Chain Banner */}
      <div className="card" style={{ marginBottom: 12, borderLeft: "4px solid var(--accent)" }}>
        <div className="card-header">
          <span>Active 5-Level Vimshottari Chain (Right Now) — {data.birth_data.name}</span>
          {chain.prana_window && (
            <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
              Prana Window: {chain.prana_window}
            </span>
          )}
        </div>
        <div className="card-body">
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 8 }}>
            <span className="badge badge-accent" style={{ fontSize: 12, padding: "4px 9px" }}>
              1. MD: {chain.mahadasha}
            </span>
            <span style={{ color: "var(--text-muted)" }}>→</span>
            <span className="badge badge-own" style={{ fontSize: 12, padding: "4px 9px" }}>
              2. AD: {chain.antardasha}
            </span>
            <span style={{ color: "var(--text-muted)" }}>→</span>
            <span className="badge badge-exalted" style={{ fontSize: 12, padding: "4px 9px" }}>
              3. PD: {chain.pratyantardasha}
            </span>
            <span style={{ color: "var(--text-muted)" }}>→</span>
            <span className="badge badge-warn" style={{ fontSize: 12, padding: "4px 9px" }}>
              4. Sookshma: {chain.sookshma}
            </span>
            <span style={{ color: "var(--text-muted)" }}>→</span>
            <span className="badge badge-neutral" style={{ fontSize: 12, padding: "4px 9px" }}>
              5. Prana: {chain.prana}
            </span>
          </div>
          <p style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
            <strong>Selected Period Reading:</strong> {comboReading}
          </p>
        </div>
      </div>

      {/* System Switcher */}
      <div className="subtabs">
        {data.dashas.map((ds, i) => (
          <button
            key={ds.system_name}
            className={`btn btn-sm ${i === sysIdx ? "btn-active" : ""}`}
            onClick={() => setSysIdx(i)}
          >
            {ds.system_name}
          </button>
        ))}
      </div>

      {/* 5-Column Drill-Down (MD -> AD -> PD -> Sookshma -> Prana) */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: isNakshatra5Level
            ? "repeat(5, minmax(190px, 1fr))"
            : "repeat(2, minmax(0, 1fr))",
          gap: 10,
          overflowX: "auto",
        }}
      >
        {/* Level 1: Mahadasha */}
        <div className="card">
          <div className="card-header">
            <span>1. Mahadasha</span>
            <span className="badge badge-neutral">{system.total_years}y</span>
          </div>
          <div style={{ maxHeight: 460, overflowY: "auto" }}>
            {system.mahadashas.map((m, i) => (
              <div
                key={`${m.lord}-${i}`}
                className={`dasha-row ${m.is_current ? "current" : ""} ${i === mdIdx ? "selected" : ""}`}
                onClick={() => {
                  setMdIdx(i);
                  setAdIdx(0);
                  setPdIdx(0);
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 12.5 }}>
                    {m.lord} {m.is_current && <span className="badge badge-accent">Now</span>}
                  </div>
                  <div className="mono" style={{ fontSize: 10.5, color: "var(--text-secondary)" }}>
                    {m.start_date} → {m.end_date}
                  </div>
                </div>
                <span className="mono" style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
                  {fmtSpanDuration(m.duration_years)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Level 2: Antardasha */}
        <div className="card">
          <div className="card-header">
            <span>2. Antardasha ({selectedMd?.lord})</span>
          </div>
          <div style={{ maxHeight: 460, overflowY: "auto" }}>
            {antardashas.map((a, i) => (
              <div
                key={`${a.lord}-${i}`}
                className={`dasha-row ${a.is_current ? "current" : ""} ${i === adIdx ? "selected" : ""}`}
                onClick={() => {
                  setAdIdx(i);
                  setPdIdx(0);
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: 12.5 }}>
                    {a.lord} {a.is_current && <span className="badge badge-accent">Now</span>}
                  </div>
                  <div className="mono" style={{ fontSize: 10.5, color: "var(--text-secondary)" }}>
                    {a.start_date} → {a.end_date}
                  </div>
                </div>
                <span className="mono" style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
                  {fmtSpanDuration(a.duration_years)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Level 3: Pratyantardasha */}
        {isNakshatra5Level && (
          <div className="card">
            <div className="card-header">
              <span>3. Pratyantardasha ({selectedAd?.lord})</span>
            </div>
            <div style={{ maxHeight: 460, overflowY: "auto" }}>
              {pratyantars.map((pd, i) => (
                <div
                  key={`${pd.lord}-${i}`}
                  className={`dasha-row ${pd.is_current ? "current" : ""} ${i === pdIdx ? "selected" : ""}`}
                  onClick={() => setPdIdx(i)}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 12.5 }}>
                      {pd.lord} {pd.is_current && <span className="badge badge-accent">Now</span>}
                    </div>
                    <div className="mono" style={{ fontSize: 10.5, color: "var(--text-secondary)" }}>
                      {pd.start_date} → {pd.end_date}
                    </div>
                  </div>
                  <span className="mono" style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
                    {fmtSpanDuration(pd.duration_years)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Level 4: Sookshma Dasha */}
        {isNakshatra5Level && (
          <div className="card">
            <div className="card-header">
              <span>4. Sookshma ({selectedPd?.lord})</span>
            </div>
            <div style={{ maxHeight: 460, overflowY: "auto" }}>
              {loadingSub ? (
                <div style={{ padding: 14, color: "var(--text-muted)" }}>Computing Sookshma...</div>
              ) : (
                sookshmas.map((s, i) => (
                  <div
                    key={`${s.lord}-${i}`}
                    className={`dasha-row ${s.is_current ? "current" : ""} ${i === sdIdx ? "selected" : ""}`}
                    onClick={() => setSdIdx(i)}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 12.5 }}>
                        {s.lord} {s.is_current && <span className="badge badge-accent">Now</span>}
                      </div>
                      <div className="mono" style={{ fontSize: 10, color: "var(--text-secondary)" }}>
                        {s.start_datetime}
                        <br />→ {s.end_datetime}
                      </div>
                    </div>
                    <span className="mono" style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
                      {fmtSpanDuration(s.duration_years)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Level 5: Prana Dasha */}
        {isNakshatra5Level && (
          <div className="card">
            <div className="card-header">
              <span>5. Prana ({selectedSookshma?.lord || "—"})</span>
            </div>
            <div style={{ maxHeight: 460, overflowY: "auto" }}>
              {pranas.map((pr, i) => (
                <div
                  key={`${pr.lord}-${i}`}
                  className={`dasha-row ${pr.is_current ? "current" : ""}`}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 12.5 }}>
                      {pr.lord} {pr.is_current && <span className="badge badge-accent">Now</span>}
                    </div>
                    <div className="mono" style={{ fontSize: 10, color: "var(--text-secondary)" }}>
                      {pr.start_datetime}
                      <br />→ {pr.end_datetime}
                    </div>
                  </div>
                  <span className="mono" style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
                    {fmtSpanDuration(pr.duration_years)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
