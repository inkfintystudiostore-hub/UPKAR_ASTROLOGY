import type { PredictionResponse } from "../types/jyotish";

function toIcsDate(iso: string): string {
  return iso.replace(/-/g, "").slice(0, 8);
}

function nextIsoDay(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + 1));
  return `${dt.getUTCFullYear()}${String(dt.getUTCMonth() + 1).padStart(2, "0")}${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function escapeIcs(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

export function downloadPredictionsIcs(data: PredictionResponse): void {
  const nowStamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Upkar Astrology//Vedic Timing Calendar//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcs(`Upkar Astrology — ${data.person_name}`)}`,
  ];

  // 1. Turning Points (MD/AD shifts + exact Sade Sati ingresses)
  data.turning_points.forEach((tp, idx) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tp.date)) return;
    lines.push(
      "BEGIN:VEVENT",
      `UID:upkar-tp-${idx}-${toIcsDate(tp.date)}@upkar-astrology`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${toIcsDate(tp.date)}`,
      `DTEND;VALUE=DATE:${nextIsoDay(tp.date)}`,
      `SUMMARY:${escapeIcs(`[Upkar] ${tp.title} (${tp.impact})`)}`,
      `DESCRIPTION:${escapeIcs(`${tp.category}: ${tp.detail}`)}`,
      "END:VEVENT"
    );
  });

  // 2. Peak Action Days in Focus Month (score >= 76, non-Chandrashtama)
  data.month_calendar
    .filter((d) => d.score >= 76 && !d.chandrashtama)
    .forEach((d) => {
      lines.push(
        "BEGIN:VEVENT",
        `UID:upkar-peak-${toIcsDate(d.date)}@upkar-astrology`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART;VALUE=DATE:${toIcsDate(d.date)}`,
        `DTEND;VALUE=DATE:${nextIsoDay(d.date)}`,
        `SUMMARY:${escapeIcs(`[Upkar Peak Day · ${d.score}/100] ${d.best_for}`)}`,
        `DESCRIPTION:${escapeIcs(`Tara: ${d.tara_name} | Tithi: ${d.tithi} | Moon H${d.moon_house}`)}`,
        "END:VEVENT"
      );
    });

  lines.push("END:VCALENDAR");

  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `upkar-${data.person_name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-timing.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
