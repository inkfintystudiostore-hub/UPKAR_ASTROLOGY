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
  const [viewMode, setViewMode] = useState<"drill" | "100yr">("drill");
  const [mdIdx, setMdIdx] = useState(0);
  const [adIdx, setAdIdx] = useState(0);
  const [pdIdx, setPdIdx] = useState(0);
  const [sdIdx, setSdIdx] = useState(0);

  const [sookshmas, setSookshmas] = useState<DashaPeriod[]>([]);
  const [comboReading, setComboReading] = useState<string>(data.active_dasha_chain.reading);
  const [loadingSub, setLoadingSub] = useState(false);

  const system = data.dashas[sysIdx] || data.dashas[0];
  const isNakshatra5Level =
    !system.system_name.includes("Chara") &&
    !system.system_name.includes("Narayana") &&
    !system.system_name.includes("Kaalchakra");
  const birthJd = system.mahadashas[0]?.start_jd || 0;
  const ageAt = (jd?: number) => {
    if (!jd || !birthJd) return "0.0";
    return Math.max(0, (jd - birthJd) / 365.2425).toFixed(1);
  };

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

  useEffect(() => {
    if (!isNakshatra5Level || !selectedPd || !selectedPd.start_jd || !selectedPd.end_jd) {
      setSookshmas([]);
      if (!isNakshatra5Level && selectedMd && selectedAd) {
        setComboReading(
          `${system.system_name}: ${selectedMd.lord} Mahadasha / ${selectedAd.lord} Antardasha (${selectedAd.start_date} → ${selectedAd.end_date}).`
        );
      } else {
        setComboReading(data.active_dasha_chain.reading);
      }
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
      pd_raw_start_yr: selectedPd.raw_start_yr,
      pd_raw_end_yr: selectedPd.raw_end_yr,
      dasha_year_mode: data.birth_data.dasha_year_mode,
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
  const totalSpanYrs = system.mahadashas.length
    ? Math.round(((system.mahadashas[system.mahadashas.length - 1].end_jd || 0) - birthJd) / 365.2425)
    : 100;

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
              4. Sookshma (Vidasha): {chain.sookshma}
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

      {/* System Switcher + View Mode Toggle */}
      <div className="subtabs" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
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

        <div style={{ display: "flex", gap: 6 }}>
          <button
            className={`btn btn-sm ${viewMode === "drill" ? "btn-active" : ""}`}
            onClick={() => setViewMode("drill")}
          >
            5-Level Drill-Down
          </button>
          <button
            className={`btn btn-sm ${viewMode === "100yr" ? "btn-active" : ""}`}
            onClick={() => setViewMode("100yr")}
          >
            100-Year Full Schedule ({totalSpanYrs}y)
          </button>
        </div>
      </div>

      {viewMode === "100yr" ? (
        <div className="card">
          <div className="card-header">
            <span>
              {system.system_name} — Complete 100-Year Schedule for {data.birth_data.name} (Age 0 → {totalSpanYrs} yrs)
            </span>
            <span className="badge badge-neutral">{system.mahadashas.length} Mahadashas</span>
          </div>
          <div style={{ overflowX: "auto", maxHeight: 560, overflowY: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Mahadasha</th>
                  <th>Antardasha</th>
                  <th>Age Span</th>
                  <th>Start Date</th>
                  <th>End Date</th>
                  <th>Duration</th>
                  <th>Drill Down</th>
                </tr>
              </thead>
              <tbody>
                {system.mahadashas.map((md, mi) =>
                  md.sub_periods.map((ad, ai) => (
                    <tr
                      key={`${mi}-${ai}`}
                      style={{
                        background: ad.is_current
                          ? "var(--accent-soft)"
                          : ai === 0
                            ? "var(--bg-surface-2)"
                            : undefined,
                      }}
                    >
                      <td style={{ fontWeight: 700 }}>
                        {md.lord} {md.is_current && ai === 0 && <span className="badge badge-accent">Now</span>}
                      </td>
                      <td style={{ fontWeight: ad.is_current ? 700 : 500 }}>
                        {ad.lord} {ad.is_current && <span className="badge badge-exalted">Active</span>}
                      </td>
                      <td className="mono">
                        {ageAt(ad.start_jd)}y → {ageAt(ad.end_jd)}y
                      </td>
                      <td className="mono">{ad.start_date}</td>
                      <td className="mono">{ad.end_date}</td>
                      <td className="mono">{fmtSpanDuration(ad.duration_years)}</td>
                      <td>
                        <button
                          className="btn btn-sm"
                          onClick={() => {
                            setMdIdx(mi);
                            setAdIdx(ai);
                            setPdIdx(0);
                            setViewMode("drill");
                          }}
                        >
                          PD / Sookshma / Prana →
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* 5-Column Drill-Down (MD -> AD -> PD -> Sookshma -> Prana) */
        <div className={isNakshatra5Level ? "dasha-grid-5" : "dasha-grid-2"}>
          {/* Level 1: Mahadasha */}
          <div className="card">
            <div className="card-header">
              <span>1. Mahadasha</span>
              <span className="badge badge-neutral">{totalSpanYrs}y</span>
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
                    <div className="mono" style={{ fontSize: 10, color: "var(--text-muted)" }}>
                      Age {ageAt(m.start_jd)}y → {ageAt(m.end_jd)}y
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
                    <div className="mono" style={{ fontSize: 10, color: "var(--text-muted)" }}>
                      Age {ageAt(a.start_jd)}y → {ageAt(a.end_jd)}y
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

          {/* Level 4: Sookshma (Vidasha) */}
          {isNakshatra5Level && (
            <div className="card">
              <div className="card-header">
                <span>4. Sookshma / Vidasha ({selectedPd?.lord})</span>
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
      )}
    </div>
  );
};
