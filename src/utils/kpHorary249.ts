export interface KpHoraryEntry {
  seed: number; // 1..249
  startDeg: number;
  endDeg: number;
  rashi: number; // 0..11
  rashiName: string;
  signLord: string;
  starLord: string;
  subLord: string;
}

const VIM_ORDER: [string, number][] = [
  ["Ketu", 7],
  ["Venus", 20],
  ["Sun", 6],
  ["Moon", 10],
  ["Mars", 7],
  ["Rahu", 18],
  ["Jupiter", 16],
  ["Saturn", 19],
  ["Mercury", 17],
];

const RASHI_NAMES = [
  "Mesha (Aries)",
  "Vrishabha (Taurus)",
  "Mithuna (Gemini)",
  "Karka (Cancer)",
  "Simha (Leo)",
  "Kanya (Virgo)",
  "Tula (Libra)",
  "Vrishchika (Scorpio)",
  "Dhanu (Sagittarius)",
  "Makara (Capricorn)",
  "Kumbha (Aquarius)",
  "Meena (Pisces)",
];

const RASHI_LORDS = [
  "Mars",
  "Venus",
  "Mercury",
  "Moon",
  "Sun",
  "Mercury",
  "Venus",
  "Mars",
  "Jupiter",
  "Saturn",
  "Saturn",
  "Jupiter",
];

function buildKp249Table(): KpHoraryEntry[] {
  const entries: KpHoraryEntry[] = [];
  const nakSpan = 360 / 27; // 13.333333...°
  const eps = 1e-6;

  for (let nak = 0; nak < 27; nak++) {
    const nakStart = nak * nakSpan;
    const starIdx = nak % 9;
    const starLord = VIM_ORDER[starIdx][0];
    let cur = nakStart;

    for (let step = 0; step < 9; step++) {
      const subIdx = (starIdx + step) % 9;
      const [subLord, yrs] = VIM_ORDER[subIdx];
      const span = (nakSpan * yrs) / 120;
      const segStart = cur;
      const segEnd = cur + span;
      cur = segEnd;

      const startSign = Math.floor((segStart + eps) / 30) % 12;
      const endSign = Math.floor((segEnd - eps) / 30) % 12;

      if (startSign !== endSign) {
        const boundary = ((startSign + 1) % 12) * 30 || 360;
        entries.push({
          seed: entries.length + 1,
          startDeg: segStart,
          endDeg: boundary,
          rashi: startSign,
          rashiName: RASHI_NAMES[startSign],
          signLord: RASHI_LORDS[startSign],
          starLord,
          subLord,
        });
        entries.push({
          seed: entries.length + 1,
          startDeg: boundary % 360,
          endDeg: segEnd,
          rashi: endSign,
          rashiName: RASHI_NAMES[endSign],
          signLord: RASHI_LORDS[endSign],
          starLord,
          subLord,
        });
      } else {
        entries.push({
          seed: entries.length + 1,
          startDeg: segStart,
          endDeg: segEnd,
          rashi: startSign,
          rashiName: RASHI_NAMES[startSign],
          signLord: RASHI_LORDS[startSign],
          starLord,
          subLord,
        });
      }
    }
  }
  return entries;
}

export const KP_HORARY_249: KpHoraryEntry[] = buildKp249Table();

export function lookupKpHorarySeed(seed: number): KpHoraryEntry | null {
  if (!Number.isInteger(seed) || seed < 1 || seed > KP_HORARY_249.length) return null;
  return KP_HORARY_249[seed - 1];
}
