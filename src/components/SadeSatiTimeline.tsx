import React, { useMemo } from "react";
import { ShieldAlert } from "lucide-react";
import type { YearlyLifeEntry } from "../types/jyotish";

interface Props {
  years: YearlyLifeEntry[];
  currentAge: number;
  onSelectAge?: (age: number) => void;
}

interface CycleSpan {
  kind: "Sade Sati" | "Dhaiya / Ashtama";
  startYear: number;
  endYear: number;
  startAge: number;
  endAge: number;
  status: "Past" | "Active Now" | "Upcoming";
  avgScore: number;
}

export const SadeSatiTimeline: React.FC<Props> = ({ years, currentAge, onSelectAge }) => {
  const spans = useMemo(() => {
    const out: CycleSpan[] = [];
    const extract = (pred: (y: YearlyLifeEntry) => boolean, kind: CycleSpan["kind"]) => {
      let cur: YearlyLifeEntry[] = [];
      const flush = () => {
        if (cur.length === 0) return;
        const first = cur[0];
        const last = cur[cur.length - 1];
        const avg = Math.round(cur.reduce((s, x) => s + x.score, 0) / cur.length);
        const status: CycleSpan["status"] =
          currentAge >= first.age && currentAge <= last.age
            ? "Active Now"
            : last.age < currentAge
              ? "Past"
              : "Upcoming";
        out.push({
          kind,
          startYear: first.year,
          endYear: last.year,
          startAge: first.age,
          endAge: last.age,
          status,
          avgScore: avg,
        });
        cur = [];
      };
      for (const y of years) {
        if (pred(y)) {
          cur.push(y);
        } else {
          flush();
        }
      }
      flush();
    };
    extract((y) => y.sade_sati, "Sade Sati");
    extract((y) => Boolean(y.dhaiya) && !y.sade_sati, "Dhaiya / Ashtama");
    out.sort((a, b) => a.startAge - b.startAge);
    return out;
  }, [years, currentAge]);

  const sadeSpans = spans.filter((s) => s.kind === "Sade Sati");
  const dhaiyaSpans = spans.filter((s) => s.kind === "Dhaiya / Ashtama");

  return (
    <div className="card" style={{ marginBottom: 12 }}>
      <div className="card-header" style={{ flexWrap: "wrap", gap: 6 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <ShieldAlert size={14} /> Lifetime Sade Sati (7.5-Yr) &amp; Dhaiya Map (Age 0–100)
        </span>
        <span className="badge badge-neutral">
          {sadeSpans.length} Sade Sati · {dhaiyaSpans.length} Dhaiya Cycles
        </span>
      </div>
      <div className="card-body">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 8 }}>
          {sadeSpans.map((sp, idx) => {
            const isNow = sp.status === "Active Now";
            return (
              <button
                key={`ss-${sp.startYear}`}
                type="button"
                onClick={() => onSelectAge?.(sp.startAge)}
                style={{
                  textAlign: "left",
                  padding: "9px 11px",
                  borderRadius: 7,
                  background: isNow ? "var(--danger-soft)" : "var(--bg-surface-2)",
                  border: isNow ? "1.5px solid var(--danger)" : "1px solid var(--border)",
                  cursor: "pointer",
                  color: "var(--text-primary)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
                  <strong style={{ fontSize: 12 }}>Sade Sati Cycle #{idx + 1}</strong>
                  <span
                    className={`badge ${
                      isNow ? "badge-debilitated" : sp.status === "Past" ? "badge-neutral" : "badge-warn"
                    }`}
                  >
                    {sp.status}
                  </span>
                </div>
                <div className="mono" style={{ fontSize: 12, fontWeight: 700 }}>
                  {sp.startYear} – {sp.endYear} (Age {sp.startAge}–{sp.endAge})
                </div>
                <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>
                  Avg Life Score: {sp.avgScore}/100 · Rising → Peak → Setting
                </div>
              </button>
            );
          })}
        </div>
        {dhaiyaSpans.length > 0 && (
          <div style={{ marginTop: 8, fontSize: 11.5, color: "var(--text-secondary)" }}>
            <strong>Dhaiya / Ashtama Shani (2.5-Yr) Windows:</strong>{" "}
            {dhaiyaSpans.map((d) => `${d.startYear}–${d.endYear} (Age ${d.startAge}–${d.endAge})`).join(" · ")}
          </div>
        )}
      </div>
    </div>
  );
};
