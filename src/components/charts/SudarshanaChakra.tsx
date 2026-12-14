import React, { useState } from "react";
import type { ChartCalculationResponse } from "../../types/jyotish";

interface Props {
  data: ChartCalculationResponse;
  size?: number;
  title?: string;
  headerRight?: React.ReactNode;
}

const RASHI_NUM_SHORT = ["Ar", "Ta", "Ge", "Cn", "Le", "Vi", "Li", "Sc", "Sg", "Cp", "Aq", "Pi"];

function polarToXY(cx: number, cy: number, r: number, angleDeg: number): [number, number] {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function sectorPath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number
): string {
  const [x1, y1] = polarToXY(cx, cy, rOuter, startDeg);
  const [x2, y2] = polarToXY(cx, cy, rOuter, endDeg);
  const [x3, y3] = polarToXY(cx, cy, rInner, endDeg);
  const [x4, y4] = polarToXY(cx, cy, rInner, startDeg);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${rOuter} ${rOuter} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} L ${x3.toFixed(2)} ${y3.toFixed(2)} A ${rInner} ${rInner} 0 0 0 ${x4.toFixed(2)} ${y4.toFixed(2)} Z`;
}

/**
 * Classical 3-Ring Sudarshana Chakra:
 * - Inner Ring:  Lagna Chart (Ascendant = H1)
 * - Middle Ring: Chandra Chart (Moon = H1)
 * - Outer Ring:  Surya Chart (Sun = H1)
 * House 1 sits at top (12 o'clock) and progresses counter-clockwise per Vedic convention.
 */
export const SudarshanaChakra: React.FC<Props> = ({ data, size = 320, title, headerRight }) => {
  const [hoveredHouse, setHoveredHouse] = useState<number | null>(null);

  const lagnaRashi = data.lagna.rashi;
  const sunRashi = data.planets.find((p) => p.id === "Sun" || p.name === "Sun")?.rashi ?? lagnaRashi;
  const moonRashi = data.planets.find((p) => p.id === "Moon" || p.name === "Moon")?.rashi ?? lagnaRashi;

  const planetsByRashi = (r: number): string[] => {
    const out: string[] = [];
    if (data.lagna.rashi === r) out.push("As");
    for (const p of data.planets) {
      if (p.rashi === r) out.push(p.retrograde ? `${p.abbr}*` : p.abbr);
    }
    return out;
  };

  const cx = 180;
  const cy = 180;
  const r0 = 34;
  const r1 = 78; // Inner: Lagna
  const r2 = 122; // Middle: Chandra
  const r3 = 166; // Outer: Surya

  // Counter-clockwise houses: H1 centered at 0° (-15°..+15°), H2 centered at -30° (330°), etc.
  const houseAngles = (houseIdx: number): [number, number, number] => {
    const mid = (360 - houseIdx * 30) % 360;
    const start = (mid - 15 + 360) % 360;
    const end = (mid + 15) % 360;
    return [start, end, mid];
  };

  const rings = [
    { key: "Lagna", baseRashi: lagnaRashi, rIn: r0, rOut: r1, fill: "rgba(212, 160, 23, 0.11)" },
    { key: "Chandra", baseRashi: moonRashi, rIn: r1, rOut: r2, fill: "rgba(42, 111, 151, 0.09)" },
    { key: "Surya", baseRashi: sunRashi, rIn: r2, rOut: r3, fill: "rgba(180, 83, 9, 0.08)" },
  ];

  const renderSvg = () => (
    <svg
      viewBox="0 0 360 360"
      width={size}
      height={size}
      style={{ display: "block", margin: "0 auto", maxWidth: "100%" }}
      role="img"
      aria-label="Sudarshana Chakra (Lagna, Moon, Sun 3-Ring Wheel)"
    >
      {/* Background circles */}
      <circle cx={cx} cy={cy} r={r3} fill="var(--bg-surface, #fffdf8)" stroke="var(--chart-line, #8c6d3f)" strokeWidth={1.5} />

      {/* 12 house sectors across 3 rings */}
      {Array.from({ length: 12 }, (_, h) => {
        const [start, end, mid] = houseAngles(h);
        const isHot = hoveredHouse === h + 1;
        return (
          <g
            key={h}
            onMouseEnter={() => setHoveredHouse(h + 1)}
            onMouseLeave={() => setHoveredHouse(null)}
            style={{ cursor: "pointer" }}
          >
            {rings.map((ring) => {
              const rashi = (ring.baseRashi + h) % 12;
              const pls = planetsByRashi(rashi);
              const rMid = (ring.rIn + ring.rOut) / 2;
              const [tx, ty] = polarToXY(cx, cy, rMid, mid);
              const [rx, ry] = polarToXY(cx, cy, ring.rIn + 10, mid);
              return (
                <g key={ring.key}>
                  <path
                    d={sectorPath(cx, cy, ring.rIn, ring.rOut, start, end)}
                    fill={isHot ? "rgba(180, 83, 9, 0.22)" : ring.fill}
                    stroke="var(--chart-line, #8c6d3f)"
                    strokeWidth={0.8}
                  />
                  {/* Sign number/abbr */}
                  <text
                    x={rx}
                    y={ry}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={7.2}
                    fill="var(--text-muted, #666)"
                    fontWeight={600}
                  >
                    {rashi + 1}
                  </text>
                  {/* Planets */}
                  {pls.length > 0 && (
                    <text
                      x={tx}
                      y={ty + 2}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={pls.length > 3 ? 6.8 : 8}
                      fontWeight={700}
                      fill="var(--text-primary, #1f1a14)"
                    >
                      {pls.length <= 2 ? (
                        pls.join(" ")
                      ) : (
                        <>
                          <tspan x={tx} dy="-3.5">
                            {pls.slice(0, 2).join(" ")}
                          </tspan>
                          <tspan x={tx} dy="8.5">
                            {pls.slice(2, 5).join(" ")}
                          </tspan>
                        </>
                      )}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Outer rim House number */}
            {(() => {
              const [hx, hy] = polarToXY(cx, cy, r3 + 9, mid);
              return (
                <text
                  x={hx}
                  y={hy}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={8.5}
                  fontWeight={isHot ? 800 : 600}
                  fill={isHot ? "var(--accent, #9a3412)" : "var(--text-secondary, #555)"}
                >
                  H{h + 1}
                </text>
              );
            })()}
          </g>
        );
      })}

      {/* Center hub */}
      <circle cx={cx} cy={cy} r={r0} fill="var(--bg-surface-2, #f7f2e7)" stroke="var(--chart-line, #8c6d3f)" strokeWidth={1.3} />
      <text x={cx} y={cy - 8} textAnchor="middle" fontSize={7.5} fontWeight={700} fill="var(--accent, #8c3b10)">
        SUDARSHANA
      </text>
      <text x={cx} y={cy + 2} textAnchor="middle" fontSize={6.5} fill="var(--text-muted, #555)">
        In: Lagna ({RASHI_NUM_SHORT[lagnaRashi]})
      </text>
      <text x={cx} y={cy + 10} textAnchor="middle" fontSize={6.5} fill="var(--text-muted, #555)">
        Mid: Moon ({RASHI_NUM_SHORT[moonRashi]})
      </text>
      <text x={cx} y={cy + 18} textAnchor="middle" fontSize={6.5} fill="var(--text-muted, #555)">
        Out: Sun ({RASHI_NUM_SHORT[sunRashi]})
      </text>
    </svg>
  );

  if (!title && !headerRight) {
    return renderSvg();
  }

  return (
    <div className="card">
      <div className="card-header">
        <span>{title || "Sudarshana Chakra (Lagna · Moon · Sun)"}</span>
        {headerRight}
      </div>
      <div className="card-body" style={{ padding: 10 }}>
        {renderSvg()}
        <div style={{ textAlign: "center", fontSize: 10.5, color: "var(--text-muted)", marginTop: 4 }}>
          {hoveredHouse
            ? `House ${hoveredHouse} — Lagna: ${RASHI_NUM_SHORT[(lagnaRashi + hoveredHouse - 1) % 12]} · Chandra: ${RASHI_NUM_SHORT[(moonRashi + hoveredHouse - 1) % 12]} · Surya: ${RASHI_NUM_SHORT[(sunRashi + hoveredHouse - 1) % 12]}`
            : "Hover any wedge to compare Lagna, Chandra & Surya houses simultaneously"}
        </div>
      </div>
    </div>
  );
};
