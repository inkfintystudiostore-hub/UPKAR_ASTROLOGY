import React from "react";
import { daysInMonth } from "../utils/birthSync";

interface Props {
  year: number;
  month: number;
  day: number;
  hour: number; // 0..23
  minute: number; // 0..59
  second: number; // 0..59
  unknownTime?: boolean;
  onToggleUnknownTime?: (unknown: boolean) => void;
  showSeconds?: boolean;
  onChange: (next: {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
  }) => void;
}

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/**
 * Simple, identical-across-all-devices Date (Day / Month / Year)
 * and 12-Hour Time (Hour / Min / AM-PM) selector.
 * Eliminates iOS / Android / Desktop native <input type="date"|"time"> inconsistencies.
 */
export const DateTimeFields: React.FC<Props> = ({
  year,
  month,
  day,
  hour,
  minute,
  second,
  unknownTime = false,
  onToggleUnknownTime,
  showSeconds = false,
  onChange,
}) => {
  const safeYear = Number.isFinite(year) && year >= 1800 && year <= 2200 ? year : 1995;
  const safeMonth = Math.max(1, Math.min(12, month || 1));
  const maxDay = daysInMonth(safeYear, safeMonth);
  const safeDay = Math.max(1, Math.min(maxDay, day || 1));

  // Convert 24h (0..23) -> 12h (1..12) + AM/PM
  const isPm = hour >= 12;
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;

  const emit = (patch: Partial<{ year: number; month: number; day: number; hour: number; minute: number; second: number }>) => {
    const ny = patch.year ?? year;
    const nm = patch.month ?? safeMonth;
    const maxD = daysInMonth(ny, nm);
    const nd = Math.max(1, Math.min(maxD, patch.day ?? safeDay));
    onChange({
      year: ny,
      month: nm,
      day: nd,
      hour: patch.hour ?? hour,
      minute: patch.minute ?? minute,
      second: patch.second ?? second,
    });
  };

  const setHour12AndMeridiem = (h12: number, pm: boolean) => {
    const h24 = (h12 % 12) + (pm ? 12 : 0);
    emit({ hour: h24 });
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12, marginBottom: 12 }}>
      {/* Simple Date of Birth */}
      <div className="form-field">
        <label>Date of Birth (Day · Month · Year)</label>
        <div style={{ display: "grid", gridTemplateColumns: "0.85fr 1.15fr 1.1fr", gap: 6 }}>
          <select
            aria-label="Birth Day"
            value={safeDay}
            onChange={(e) => emit({ day: Number(e.target.value) })}
          >
            {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>
                {String(d).padStart(2, "0")}
              </option>
            ))}
          </select>

          <select
            aria-label="Birth Month"
            value={safeMonth}
            onChange={(e) => emit({ month: Number(e.target.value) })}
          >
            {MONTHS.map((mName, idx) => (
              <option key={mName} value={idx + 1}>
                {String(idx + 1).padStart(2, "0")} — {mName}
              </option>
            ))}
          </select>

          <input
            aria-label="Birth Year"
            type="number"
            inputMode="numeric"
            min={1800}
            max={2200}
            value={year || ""}
            placeholder="YYYY"
            onChange={(e) => emit({ year: Number(e.target.value) })}
            style={{ fontWeight: 600 }}
          />
        </div>
      </div>

      {/* Simple 12-Hour Time of Birth (AM / PM) */}
      <div className="form-field">
        <label>Time of Birth (12-Hour AM / PM)</label>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: showSeconds ? "1fr 1fr 1fr auto" : "1fr 1fr auto",
            gap: 6,
            alignItems: "center",
          }}
        >
          <select
            aria-label="Birth Hour"
            value={unknownTime ? 12 : hour12}
            disabled={unknownTime}
            onChange={(e) => setHour12AndMeridiem(Number(e.target.value), isPm)}
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, "0")} hr
              </option>
            ))}
          </select>

          <select
            aria-label="Birth Minute"
            value={unknownTime ? 0 : minute}
            disabled={unknownTime}
            onChange={(e) => emit({ minute: Number(e.target.value) })}
          >
            {Array.from({ length: 60 }, (_, i) => i).map((m) => (
              <option key={m} value={m}>
                {String(m).padStart(2, "0")} min
              </option>
            ))}
          </select>

          {showSeconds && (
            <select
              aria-label="Birth Second"
              value={unknownTime ? 0 : second}
              disabled={unknownTime}
              onChange={(e) => emit({ second: Number(e.target.value) })}
            >
              {Array.from({ length: 60 }, (_, i) => i).map((s) => (
                <option key={s} value={s}>
                  {String(s).padStart(2, "0")} s
                </option>
              ))}
            </select>
          )}

          <div
            style={{
              display: "inline-flex",
              border: "1px solid var(--border)",
              borderRadius: 6,
              overflow: "hidden",
              opacity: unknownTime ? 0.5 : 1,
            }}
          >
            <button
              type="button"
              disabled={unknownTime}
              onClick={() => setHour12AndMeridiem(hour12, false)}
              style={{
                padding: "6px 9px",
                fontSize: 12,
                fontWeight: 700,
                border: "none",
                cursor: unknownTime ? "default" : "pointer",
                background: !isPm && !unknownTime ? "var(--accent)" : "var(--bg-surface-2)",
                color: !isPm && !unknownTime ? "#fff" : "var(--text-secondary)",
              }}
            >
              AM
            </button>
            <button
              type="button"
              disabled={unknownTime}
              onClick={() => setHour12AndMeridiem(hour12, true)}
              style={{
                padding: "6px 9px",
                fontSize: 12,
                fontWeight: 700,
                border: "none",
                borderLeft: "1px solid var(--border)",
                cursor: unknownTime ? "default" : "pointer",
                background: isPm || unknownTime ? "var(--accent)" : "var(--bg-surface-2)",
                color: isPm || unknownTime ? "#fff" : "var(--text-secondary)",
              }}
            >
              PM
            </button>
          </div>
        </div>

        {onToggleUnknownTime && (
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              marginTop: 5,
              fontSize: 11.5,
              color: "var(--text-secondary)",
              textTransform: "none",
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={unknownTime}
              onChange={(e) => {
                const next = e.target.checked;
                onToggleUnknownTime(next);
                if (next) emit({ hour: 12, minute: 0, second: 0 });
              }}
            />
            Don&apos;t know exact time (uses 12:00 PM Moon Chart)
          </label>
        )}
      </div>
    </div>
  );
};
