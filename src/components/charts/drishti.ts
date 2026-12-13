import type { DivisionalPlacement } from "../../types/jyotish";

/**
 * Compute Vedic Graha Drishti (aspect) target rashis (0..11) for a planet.
 * All planets aspect 7th; Mars +4/8; Jupiter +5/9; Saturn +3/10; Rahu/Ketu +5/9.
 */
export function getDrishtiRashis(p: DivisionalPlacement): number[] {
  if (p.abbr === "As") return [];
  const offsets = [6]; // 7th house = +6
  if (p.abbr === "Ma") offsets.push(3, 7); // 4th & 8th
  if (p.abbr === "Ju" || p.abbr === "Ra" || p.abbr === "Ke") offsets.push(4, 8); // 5th & 9th
  if (p.abbr === "Sa") offsets.push(2, 9); // 3rd & 10th
  return offsets.map((o) => (p.rashi + o) % 12);
}
