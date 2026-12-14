import type { BirthData, ChartCalculationResponse } from "../types/jyotish";
import { localizeRashi, type AppLang } from "./i18n";
import { computeNumerology } from "./numerology";
import { computeRemedies } from "./lifeInsights";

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

/** 1-click formatted Client Kundli Digest for sharing via WhatsApp in EN / BN / HI */
export function buildClientDigestWhatsAppUrl(
  chart: ChartCalculationResponse,
  lang: AppLang = "en"
): string {
  const b = chart.birth_data;
  const pad = (n: number) => String(n).padStart(2, "0");
  const num = computeNumerology(b, lang);
  const rem = computeRemedies(chart);
  const topHouses = chart.bhava_bala
    ? [...chart.bhava_bala]
        .sort((a, b2) => a.rank - b2.rank)
        .slice(0, 3)
        .map((h) => `H${h.house}`)
        .join(", ")
    : "";

  const header =
    lang === "bn"
      ? `*উপকার জ্যোতিষ — জন্ম কুষ্ঠি সংক্ষিপ্তসার*`
      : lang === "hi"
        ? `*उपकार ज्योतिष — जन्म कुंडली सारांश*`
        : `*Upkar Astrology — Janma Kundli Digest*`;

  const lines = [
    header,
    `• ${b.name} (${b.year}-${pad(b.month)}-${pad(b.day)} ${pad(b.hour)}:${pad(b.minute)}, ${b.place})`,
    `• Lagna: ${localizeRashi(chart.lagna.rashi, lang)} (${chart.lagna.dms})`,
    `• Moon: ${localizeRashi(chart.planets[1].rashi, lang)} · ${chart.planets[1].nakshatra_name} P${chart.planets[1].pada}`,
    `• Active Dasha: ${chart.active_dasha_chain.mahadasha} / ${chart.active_dasha_chain.antardasha} / ${chart.active_dasha_chain.pratyantardasha}`,
    topHouses ? `• Strongest Houses (Bhava Bala): ${topHouses}` : "",
    `• Numerology: Mulank ${num.mulank} · Bhagyank ${num.bhagyank} · Lucky: ${num.luckyDays}`,
    `• Ishta Devata: ${rem.ishta_devata}`,
    rem.gemstones[0] ? `• Primary Ratna: ${rem.gemstones[0].gem} (${rem.gemstones[0].sanskrit})` : "",
    `— Tarun Sengupta (Jyotish Ratna) · +91 70019 14791 · https://upkar-jyotish-suite.vercel.app`,
  ].filter(Boolean);

  return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
}
