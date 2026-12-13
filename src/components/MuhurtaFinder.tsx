import React, { useMemo, useState } from "react";
import { CalendarCheck } from "lucide-react";
import type { CalendarDayScore } from "../types/jyotish";

type GoalKey = "business" | "contract" | "travel" | "marriage" | "griha" | "vehicle";

const GOALS: { key: GoalKey; label: string; goodWeekdays: string[]; preferShukla: boolean; note: string }[] = [
  { key: "business", label: "Business Launch / New Venture", goodWeekdays: ["Mon", "Wed", "Thu", "Fri"], preferShukla: true, note: "Favors Mercury/Jupiter/Venus days & waxing Moon" },
  { key: "contract", label: "Sign Contract / Financial Deal", goodWeekdays: ["Mon", "Wed", "Thu", "Fri"], preferShukla: true, note: "Prioritizes clear Tara Bala & non-Rikta Tithis" },
  { key: "travel", label: "Important Travel / Relocation", goodWeekdays: ["Mon", "Wed", "Thu", "Fri"], preferShukla: false, note: "Avoids Chandrashtama & adverse Tara windows" },
  { key: "marriage", label: "Marriage / Engagement Talk", goodWeekdays: ["Mon", "Wed", "Thu", "Fri"], preferShukla: true, note: "Favors Shubha weekdays & harmonious Moon house" },
  { key: "griha", label: "Housewarming (Griha Pravesh)", goodWeekdays: ["Mon", "Wed", "Thu", "Fri", "Sat"], preferShukla: true, note: "Strong Shukla Paksha & stable Moon placement" },
  { key: "vehicle", label: "Buy Vehicle / Property", goodWeekdays: ["Mon", "Wed", "Thu", "Fri"], preferShukla: true, note: "Favors Venus/Jupiter days & high SAV support" },
];

interface Props {
  days: CalendarDayScore[];
  onPickDay?: (day: CalendarDayScore) => void;
}

export const MuhurtaFinder: React.FC<Props> = ({ days, onPickDay }) => {
  const [goal, setGoal] = useState<GoalKey>("business");

  const ranked = useMemo(() => {
    const spec = GOALS.find((g) => g.key === goal) || GOALS[0];
    return days
      .map((d) => {
        let mScore = d.score;
        const reasons: string[] = [];
        if (d.chandrashtama) {
          mScore -= 30;
          reasons.push("Chandrashtama (avoid)");
        }
        const isRikta =
          d.tithi.includes("Chaturthi") ||
          d.tithi.includes("Navami") ||
          d.tithi.includes("Chaturdashi") ||
          d.tithi === "Amavasya";
        if (isRikta) {
          mScore -= 18;
          reasons.push("Rikta/Amavasya Tithi");
        } else {
          mScore += 5;
        }
        if (spec.goodWeekdays.includes(d.weekday)) {
          mScore += 8;
          reasons.push(`${d.weekday} favorable`);
        }
        if (spec.preferShukla && d.tithi.startsWith("S-")) {
          mScore += 6;
          reasons.push("Shukla Paksha");
        }
        if (["Sampat", "Kshema", "Sadhana", "Mitra", "P. Mitra"].includes(d.tara_name)) {
          mScore += 6;
          reasons.push(`${d.tara_name} Tara`);
        }
        return {
          day: d,
          muhurtaScore: Math.max(10, Math.min(99, mScore)),
          reasons: reasons.slice(0, 3).join(" · "),
        };
      })
      .filter((x) => !x.day.chandrashtama)
      .sort((a, b) => b.muhurtaScore - a.muhurtaScore)
      .slice(0, 5);
  }, [days, goal]);

  const activeGoal = GOALS.find((g) => g.key === goal) || GOALS[0];

  return (
    <div className="card" style={{ marginBottom: 12 }}>
      <div className="card-header" style={{ flexWrap: "wrap", gap: 8 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <CalendarCheck size={14} /> Event Muhurta Finder — Top 5 Best Days This Month
        </span>
        <select
          value={goal}
          onChange={(e) => setGoal(e.target.value as GoalKey)}
          style={{ fontSize: 12, fontWeight: 600 }}
        >
          {GOALS.map((g) => (
            <option key={g.key} value={g.key}>
              {g.label}
            </option>
          ))}
        </select>
      </div>
      <div className="card-body">
        <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginBottom: 8 }}>
          Criteria: {activeGoal.note}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))", gap: 8 }}>
          {ranked.map(({ day, muhurtaScore, reasons }, idx) => (
            <button
              key={day.date}
              type="button"
              onClick={() => onPickDay?.(day)}
              style={{
                textAlign: "left",
                padding: "9px 11px",
                borderRadius: 7,
                background: "var(--bg-surface-2)",
                border: idx === 0 ? "1.5px solid var(--success)" : "1px solid var(--border)",
                cursor: "pointer",
                color: "var(--text-primary)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
                <strong className="mono" style={{ fontSize: 12.5 }}>
                  #{idx + 1} · {day.date} ({day.weekday})
                </strong>
                <span className={`badge ${muhurtaScore >= 76 ? "badge-exalted" : "badge-own"}`}>
                  {muhurtaScore}
                </span>
              </div>
              <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                {day.tithi} · Moon H{day.moon_house}
              </div>
              <div style={{ fontSize: 10.5, color: "var(--accent)", marginTop: 2 }}>{reasons}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
