import React, { useState } from "react";
import { calculateChart } from "../services/api";
import type { BirthData, ChartCalculationResponse } from "../types/jyotish";

interface Props {
  birth: BirthData;
  onApplyBirth: (newBirth: BirthData) => void;
  onClose: () => void;
}

interface LifeEvent {
  id: number;
  category: "marriage" | "career" | "child" | "property" | "health";
  date: string; // YYYY-MM-DD
  label: string;
}

interface BtrCandidate {
  offsetMin: number;
  birth: BirthData;
  timeStr: string;
  d1Lagna: string;
  d9Lagna: string;
  d10Lagna: string;
  score: number;
  maxScore: number;
  notes: string[];
}

const SIGN_SHORT = ["Ari", "Tau", "Gem", "Can", "Leo", "Vir", "Lib", "Sco", "Sag", "Cap", "Aqu", "Pis"];

const EVENT_RULES: Record<
  LifeEvent["category"],
  { title: string; primaryCusp: number; houses: number[]; vargaCode: string }
> = {
  marriage: { title: "Marriage / Partnership", primaryCusp: 7, houses: [2, 7, 11], vargaCode: "D9" },
  career: { title: "First Job / Major Promotion", primaryCusp: 10, houses: [2, 6, 10, 11], vargaCode: "D10" },
  child: { title: "Child Birth", primaryCusp: 5, houses: [2, 5, 11], vargaCode: "D7" },
  property: { title: "Home / Property / Relocation", primaryCusp: 4, houses: [4, 11, 12], vargaCode: "D4" },
  health: { title: "Major Health / Surgery", primaryCusp: 6, houses: [1, 6, 8, 12], vargaCode: "D6" },
};

function shiftMinutes(b: BirthData, deltaMin: number): BirthData {
  const dt = new Date(Date.UTC(b.year, b.month - 1, b.day, b.hour, b.minute, b.second));
  dt.setUTCMinutes(dt.getUTCMinutes() + deltaMin);
  return {
    ...b,
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
    hour: dt.getUTCHours(),
    minute: dt.getUTCMinutes(),
    second: dt.getUTCSeconds(),
  };
}

function findActiveMdAdAtDate(chart: ChartCalculationResponse, isoDate: string): [string, string] | null {
  const vim = chart.dashas[0];
  if (!vim) return null;
  for (const md of vim.mahadashas) {
    if (isoDate >= md.start_date && isoDate <= md.end_date) {
      for (const ad of md.sub_periods) {
        if (isoDate >= ad.start_date && isoDate <= ad.end_date) {
          return [md.lord, ad.lord];
        }
      }
      return [md.lord, md.lord];
    }
  }
  return null;
}

export const BtrModal: React.FC<Props> = ({ birth, onApplyBirth, onClose }) => {
  const [events, setEvents] = useState<LifeEvent[]>([
    { id: 1, category: "career", date: `${Math.min(new Date().getFullYear(), birth.year + 24)}-06-15`, label: "Career milestone" },
    { id: 2, category: "marriage", date: `${Math.min(new Date().getFullYear(), birth.year + 28)}-02-15`, label: "Relationship / Marriage" },
  ]);
  const [windowMin, setWindowMin] = useState<number>(15);
  const [stepMin, setStepMin] = useState<number>(2);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<BtrCandidate[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const addEvent = () => {
    setEvents((prev) => [
      ...prev,
      { id: Date.now(), category: "property", date: `${Math.min(new Date().getFullYear(), birth.year + 30)}-01-15`, label: "Life event" },
    ]);
  };

  const removeEvent = (id: number) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
  };

  const updateEvent = (id: number, patch: Partial<LifeEvent>) => {
    setEvents((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };

  const runScan = async () => {
    if (events.length === 0) return;
    setRunning(true);
    setErr(null);
    try {
      const candidates: BtrCandidate[] = [];
      for (let offset = -windowMin; offset <= windowMin; offset += stepMin) {
        const candBirth = shiftMinutes(birth, offset);
        const chart = await calculateChart(candBirth);
        let score = 0;
        const maxScore = events.length * 60;
        const notes: string[] = [];

        for (const ev of events) {
          const rule = EVENT_RULES[ev.category];
          const cusp = chart.kp.cusps[rule.primaryCusp - 1];
          const subLord = cusp?.sub_lord || "";
          const subPlanet = chart.kp.planets.find((p) => p.planet === subLord);
          const subSigs = subPlanet?.significators || [];
          const subHits = subSigs.filter((h) => rule.houses.includes(h));

          if (subHits.length >= 2) {
            score += 25;
            notes.push(`${rule.title.split(" ")[0]}: Cusp ${rule.primaryCusp} Sub ${subLord}→H${subHits.join("/")}`);
          } else if (subHits.length === 1) {
            score += 15;
          }

          // Check active Vimshottari MD / AD at event date
          const active = findActiveMdAdAtDate(chart, ev.date);
          if (active) {
            const [md, ad] = active;
            const mdP = chart.kp.planets.find((p) => p.planet === md);
            const adP = chart.kp.planets.find((p) => p.planet === ad);
            if (mdP?.significators.some((h) => rule.houses.includes(h))) score += 15;
            if (adP?.significators.some((h) => rule.houses.includes(h))) score += 15;
          }

          // Check relevant divisional chart lagna strength (D-9 / D-10 / D-7 / D-4)
          const varga = chart.vargas.find((v) => v.code === rule.vargaCode);
          if (varga) {
            const beneficInVargaLagna = varga.placements.some(
              (pl) => pl.rashi === varga.lagna_rashi && ["Ju", "Ve", "Me", "Mo"].includes(pl.abbr)
            );
            if (beneficInVargaLagna) score += 5;
          }
        }

        const d9 = chart.vargas.find((v) => v.code === "D9");
        const d10 = chart.vargas.find((v) => v.code === "D10");
        candidates.push({
          offsetMin: offset,
          birth: candBirth,
          timeStr: `${String(candBirth.hour).padStart(2, "0")}:${String(candBirth.minute).padStart(2, "0")}:${String(candBirth.second).padStart(2, "0")}`,
          d1Lagna: `${SIGN_SHORT[chart.lagna.rashi]} ${chart.lagna.dms.slice(0, 6)}`,
          d9Lagna: d9 ? SIGN_SHORT[d9.lagna_rashi] : "—",
          d10Lagna: d10 ? SIGN_SHORT[d10.lagna_rashi] : "—",
          score,
          maxScore,
          notes,
        });
      }

      candidates.sort((a, b) => b.score - a.score || Math.abs(a.offsetMin) - Math.abs(b.offsetMin));
      setResults(candidates);
    } catch (e) {
      setErr(String(e));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" style={{ width: 780, maxWidth: "95vw" }} onClick={(e) => e.stopPropagation()}>
        <div className="card-header">
          <span>Guided Birth Time Rectification (BTR) — {birth.name}</span>
          <button className="btn btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="modal-body" style={{ maxHeight: "78vh", overflowY: "auto" }}>
          <p style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 10 }}>
            Enter 1–4 dated past life events. Upkar scans candidate times around{" "}
            <strong className="mono">
              {String(birth.hour).padStart(2, "0")}:{String(birth.minute).padStart(2, "0")}
            </strong>{" "}
            checking KP Cusp Sub-Lords, active Vimshottari MD/AD significators, and D-9/D-10 Lagna shifts.
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
            {events.map((ev) => (
              <div
                key={ev.id}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1.4fr 1fr 1.2fr auto",
                  gap: 8,
                  alignItems: "center",
                }}
              >
                <select
                  value={ev.category}
                  onChange={(e) => updateEvent(ev.id, { category: e.target.value as LifeEvent["category"] })}
                >
                  {Object.entries(EVENT_RULES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.title}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={ev.date}
                  onChange={(e) => updateEvent(ev.id, { date: e.target.value })}
                />
                <input
                  value={ev.label}
                  onChange={(e) => updateEvent(ev.id, { label: e.target.value })}
                  placeholder="Optional note"
                />
                <button className="btn btn-sm" onClick={() => removeEvent(ev.id)} disabled={events.length <= 1}>
                  ×
                </button>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 14 }}>
            <button className="btn btn-sm" onClick={addEvent} disabled={events.length >= 5}>
              + Add Past Event
            </button>
            <label style={{ fontSize: 11.5, display: "inline-flex", alignItems: "center", gap: 4 }}>
              Window (±min):
              <select value={windowMin} onChange={(e) => setWindowMin(Number(e.target.value))}>
                <option value={10}>±10 min</option>
                <option value={15}>±15 min</option>
                <option value={30}>±30 min</option>
              </select>
            </label>
            <label style={{ fontSize: 11.5, display: "inline-flex", alignItems: "center", gap: 4 }}>
              Step:
              <select value={stepMin} onChange={(e) => setStepMin(Number(e.target.value))}>
                <option value={1}>1 min</option>
                <option value={2}>2 min</option>
                <option value={5}>5 min</option>
              </select>
            </label>
            <button className="btn btn-primary" onClick={runScan} disabled={running} style={{ marginLeft: "auto" }}>
              {running ? "Scanning Candidate Times..." : "Run BTR Scan"}
            </button>
          </div>

          {err && <div style={{ color: "var(--danger)", fontSize: 12, marginBottom: 10 }}>{err}</div>}

          {results.length > 0 && (
            <div style={{ overflowX: "auto" }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Offset</th>
                    <th>Candidate Time</th>
                    <th>D-1 Lagna</th>
                    <th>D-9</th>
                    <th>D-10</th>
                    <th>Match Score</th>
                    <th>Key Alignment</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {results.slice(0, 12).map((r, idx) => (
                    <tr key={r.offsetMin} style={{ background: idx === 0 ? "var(--success-soft)" : undefined }}>
                      <td className="mono" style={{ fontWeight: 700 }}>
                        {r.offsetMin > 0 ? `+${r.offsetMin}m` : `${r.offsetMin}m`}
                      </td>
                      <td className="mono" style={{ fontWeight: 700 }}>
                        {r.timeStr}
                      </td>
                      <td className="mono">{r.d1Lagna}</td>
                      <td>{r.d9Lagna}</td>
                      <td>{r.d10Lagna}</td>
                      <td>
                        <span className={`badge ${idx === 0 ? "badge-exalted" : "badge-neutral"}`}>
                          {r.score}/{r.maxScore}
                        </span>
                      </td>
                      <td style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                        {r.notes.join(" · ") || "Baseline"}
                      </td>
                      <td>
                        <button
                          className="btn btn-sm btn-primary"
                          onClick={() => {
                            onApplyBirth(r.birth);
                            onClose();
                          }}
                        >
                          Apply
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
