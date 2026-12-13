import type { BirthData, ChartCalculationResponse } from "../types/jyotish";

export const TARUN_WHATSAPP_NUMBER = "917001914791";

export function buildConsultationWhatsAppUrl(
  birth: BirthData,
  chart?: ChartCalculationResponse | null,
  topic = "Personal Janma Kundli Consultation"
): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const lines = [
    `Namaste Tarun ji, I would like to book a consultation via Upkar Astrology.`,
    `Topic: ${topic}`,
    `Name: ${birth.name}`,
    `DOB: ${birth.year}-${pad(birth.month)}-${pad(birth.day)} at ${pad(birth.hour)}:${pad(birth.minute)} (UTC${birth.tz_offset >= 0 ? "+" : ""}${birth.tz_offset})`,
    `Place: ${birth.place}`,
  ];
  if (chart) {
    lines.push(
      `Lagna: ${chart.lagna.rashi_name} (${chart.lagna.dms})`,
      `Moon: ${chart.planets[1].rashi_name} · ${chart.planets[1].nakshatra_name} P${chart.planets[1].pada}`,
      `Active Dasha: ${chart.active_dasha_chain.mahadasha} / ${chart.active_dasha_chain.antardasha} / ${chart.active_dasha_chain.pratyantardasha}`
    );
  }
  return `https://wa.me/${TARUN_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
}
