import React, { useState } from "react";
import type { ChartCalculationResponse, ChartStyle } from "../../types/jyotish";
import { ChartView } from "../charts/ChartView";

interface Props {
  data: ChartCalculationResponse;
  chartStyle: ChartStyle;
}

const SIGN_SHORT = ["Ari", "Tau", "Gem", "Can", "Leo", "Vir", "Lib", "Sco", "Sag", "Cap", "Aqu", "Pis"];

export const VargasTab: React.FC<Props> = ({ data, chartStyle }) => {
  const [mode, setMode] = useState<"grid" | "table">("grid");
  const [preset, setPreset] = useState<"shodasha" | "key6" | "all">("key6");

  const key6Codes = ["D1", "D9", "D10", "D7", "D12", "D60"];
  const shodashaCodes = [
    "D1", "D2", "D3", "D4", "D7", "D9", "D10", "D12",
    "D16", "D20", "D24", "D27", "D30", "D40", "D45", "D60",
  ];

  const visibleVargas =
    preset === "key6"
      ? data.vargas.filter((v) => key6Codes.includes(v.code))
      : preset === "shodasha"
        ? data.vargas.filter((v) => shodashaCodes.includes(v.code))
        : data.vargas;

  return (
    <div>
      <div className="subtabs" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 6 }}>
          <button
            className={`btn btn-sm ${mode === "grid" ? "btn-active" : ""}`}
            onClick={() => setMode("grid")}
          >
            Charts Grid
          </button>
          <button
            className={`btn btn-sm ${mode === "table" ? "btn-active" : ""}`}
            onClick={() => setMode("table")}
          >
            Varga Sign Matrix (D1–D60)
          </button>
        </div>

        {mode === "grid" && (
          <div style={{ display: "flex", gap: 6 }}>
            <button
              className={`btn btn-sm ${preset === "key6" ? "btn-active" : ""}`}
              onClick={() => setPreset("key6")}
            >
              Key 6 (D1, D9, D10, D7, D12, D60)
            </button>
            <button
              className={`btn btn-sm ${preset === "shodasha" ? "btn-active" : ""}`}
              onClick={() => setPreset("shodasha")}
            >
              Shodashavarga (16)
            </button>
            <button
              className={`btn btn-sm ${preset === "all" ? "btn-active" : ""}`}
              onClick={() => setPreset("all")}
            >
              All 20 Vargas
            </button>
          </div>
        )}
      </div>

      {mode === "grid" ? (
        <div className="grid-3">
          {visibleVargas.map((v) => (
            <div key={v.code}>
              <ChartView
                chart={v}
                style={chartStyle}
                size={275}
                title={v.sanskrit_name}
                headerRight={
                  <span style={{ fontSize: 10.5, color: "var(--text-muted)", fontWeight: 400 }}>
                    {v.signification.split(",")[0]}
                  </span>
                }
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="card">
          <div className="card-header">
            <span>Divisional Sign Matrix (Parashara D1–D60)</span>
            <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
              Highlighted cells = same sign as D-1 (Vargottama / Svakshetra match)
            </span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Body</th>
                  {data.vargas.map((v) => (
                    <th key={v.code} title={v.signification}>
                      {v.code}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.vargas[0].placements.map((base, rowIdx) => (
                  <tr key={base.id}>
                    <td style={{ fontWeight: 700 }}>{base.id}</td>
                    {data.vargas.map((v) => {
                      const pl = v.placements[rowIdx];
                      const sameAsD1 = v.code !== "D1" && pl.rashi === base.rashi;
                      return (
                        <td
                          key={v.code}
                          style={{
                            fontWeight: sameAsD1 ? 700 : 400,
                            background: sameAsD1 ? "var(--accent-soft)" : undefined,
                            color: sameAsD1 ? "var(--accent)" : undefined,
                          }}
                        >
                          {SIGN_SHORT[pl.rashi]}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
