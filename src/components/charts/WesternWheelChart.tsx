import React, { useMemo, useState } from "react";
import type { DivisionalChart, DivisionalPlacement } from "../../types/jyotish";

interface Props {
  chart: DivisionalChart;
  sav?: number[];
  size?: number;
  selectedHouse?: number | null;
  onSelectHouse?: (houseNum: number, rashi: number) => void;
  onSelectPlanet?: (planetId: string) => void;
}

const SIGN_GLYPHS = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"];
const SIGN_ABBR = ["Ari", "Tau", "Gem", "Can", "Leo", "Vir", "Lib", "Sco", "Sag", "Cap", "Aqu", "Pis"];
// Fire, Earth, Air, Water subtle tints
const ELEMENT_FILLS = [
  "rgba(217, 93, 24, 0.10)",  // Fire (Ari, Leo, Sag)
  "rgba(47, 133, 90, 0.10)",  // Earth (Tau, Vir, Cap)
  "rgba(43, 108, 176, 0.10)", // Air (Gem, Lib, Aqu)
  "rgba(107, 70, 193, 0.10)", // Water (Can, Sco, Pis)
];
const ELEMENT_STROKES = ["#d95d18", "#2f855a", "#2b6cb0", "#6b46c1"];

const PLANET_GLYPHS: Record<string, string> = {
  As: "AC",
  Su: "☉",
  Mo: "☽",
  Ma: "♂",
  Me: "☿",
  Ju: "♃",
  Ve: "♀",
  Sa: "♄",
  Ra: "☊",
  Ke: "☋",
};

const PLANET_COLORS: Record<string, string> = {
  As: "#b84a14",
  Su: "#d95d18",
  Mo: "#2b6cb0",
  Ma: "#c53030",
  Me: "#2f855a",
  Ju: "#b7791f",
  Ve: "#97266d",
  Sa: "#4a5568",
  Ra: "#6b46c1",
  Ke: "#744210",
};

interface AspectDef {
  name: string;
  symbol: string;
  angle: number;
  orb: number;
  color: string;
  dash?: string;
}

const WESTERN_ASPECTS: AspectDef[] = [
  { name: "Conjunction", symbol: "☌", angle: 0, orb: 8, color: "#d97706" },
  { name: "Sextile", symbol: "⚹", angle: 60, orb: 6, color: "#2563eb" },
  { name: "Square", symbol: "□", angle: 90, orb: 7, color: "#dc2626" },
  { name: "Trine", symbol: "△", angle: 120, orb: 8, color: "#16a34a" },
  { name: "Opposition", symbol: "☍", angle: 180, orb: 8, color: "#ea580c", dash: "4 2" },
];

interface ComputedAspect {
  a: DivisionalPlacement;
  b: DivisionalPlacement;
  def: AspectDef;
  orb: number;
  lonA: number;
  lonB: number;
}

const CX = 160;
const CY = 160;
const R_OUTER = 152;
const R_SIGN_INNER = 128;
const R_HOUSE_INNER = 110;
const R_PLANET = 93;
const R_ASPECT = 72;

/**
 * Convert ecliptic longitude (0..360) to SVG angle in radians,
 * anchoring `ascLon` at 9 o'clock (180 deg) with counter-clockwise zodiac progression.
 */
function lonToRad(lon: number, ascLon: number): number {
  const rel = ((lon - ascLon) % 360 + 360) % 360;
  // 9 o'clock in SVG is 180 deg; counter-clockwise in screen coords (y-down) means subtracting rel
  const svgDeg = 180 - rel;
  return (svgDeg * Math.PI) / 180;
}

function polar(r: number, rad: number): [number, number] {
  return [CX + r * Math.cos(rad), CY + r * Math.sin(rad)];
}

function wedgePath(rOuter: number, rInner: number, startRad: number, endRad: number): string {
  const [x1, y1] = polar(rOuter, startRad);
  const [x2, y2] = polar(rOuter, endRad);
  const [x3, y3] = polar(rInner, endRad);
  const [x4, y4] = polar(rInner, startRad);
  // Sweep counter-clockwise (sweepFlag = 0) for outer arc, clockwise (1) for inner arc
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${rOuter} ${rOuter} 0 0 0 ${x2.toFixed(2)} ${y2.toFixed(2)} L ${x3.toFixed(2)} ${y3.toFixed(2)} A ${rInner} ${rInner} 0 0 1 ${x4.toFixed(2)} ${y4.toFixed(2)} Z`;
}

function angularDiff(a: number, b: number): number {
  const d = Math.abs(((a - b) % 360 + 360) % 360);
  return d > 180 ? 360 - d : d;
}

export const WesternWheelChart: React.FC<Props> = ({
  chart,
  sav,
  size = 310,
  selectedHouse,
  onSelectHouse,
  onSelectPlanet,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Anchor wheel to exact Ascendant if present in placements, otherwise Lagna sign start (Whole Sign)
  const ascLon = useMemo(() => {
    const asc = chart.placements.find((p) => p.abbr === "As" || p.id === "Asc");
    if (asc) return asc.rashi * 30 + asc.degree_in_rashi;
    return chart.lagna_rashi * 30;
  }, [chart]);

  const planetItems = useMemo(() => {
    const raw = chart.placements
      .filter((p) => p.abbr !== "As" && p.id !== "Asc")
      .map((p) => {
        const lon = p.rashi * 30 + (p.degree_in_rashi || 15);
        return { p, lon, displayLon: lon };
      })
      .sort((a, b) => a.lon - b.lon);

    // Iterative angular repulsion so close/conjunct planets don't collide visually
    const minSep = 13.5;
    for (let iter = 0; iter < 6; iter++) {
      for (let i = 0; i < raw.length; i++) {
        const j = (i + 1) % raw.length;
        if (i === j) continue;
        let diff = ((raw[j].displayLon - raw[i].displayLon) % 360 + 360) % 360;
        if (diff < minSep) {
          const push = (minSep - diff) / 2;
          raw[i].displayLon = (raw[i].displayLon - push + 360) % 360;
          raw[j].displayLon = (raw[j].displayLon + push) % 360;
        }
      }
    }
    return raw;
  }, [chart.placements]);

  const aspects = useMemo(() => {
    const list: ComputedAspect[] = [];
    for (let i = 0; i < planetItems.length; i++) {
      for (let j = i + 1; j < planetItems.length; j++) {
        const a = planetItems[i];
        const b = planetItems[j];
        // Skip Rahu-Ketu 180 deg tautology
        if (
          (a.p.abbr === "Ra" && b.p.abbr === "Ke") ||
          (a.p.abbr === "Ke" && b.p.abbr === "Ra")
        ) {
          continue;
        }
        const diff = angularDiff(a.lon, b.lon);
        for (const def of WESTERN_ASPECTS) {
          const orb = Math.abs(diff - def.angle);
          if (orb <= def.orb) {
            list.push({ a: a.p, b: b.p, def, orb, lonA: a.lon, lonB: b.lon });
            break;
          }
        }
      }
    }
    return list;
  }, [planetItems]);

  const selectedAspects = useMemo(() => {
    if (!selectedId) return [];
    return aspects
      .filter((asp) => asp.a.id === selectedId || asp.b.id === selectedId)
      .sort((x, y) => x.orb - y.orb);
  }, [aspects, selectedId]);

  return (
    <div>
      <svg
        viewBox="0 0 320 320"
        width="100%"
        style={{ maxWidth: size, display: "block", margin: "0 auto" }}
      >
        {/* Outer Wheel Background */}
        <circle
          cx={CX}
          cy={CY}
          r={R_OUTER}
          fill="var(--chart-bg)"
          stroke="var(--chart-line)"
          strokeWidth="1.6"
        />

        {/* 12 Zodiac Sign Wedges (Outer Ring) */}
        {Array.from({ length: 12 }, (_, sign) => {
          const startRad = lonToRad(sign * 30, ascLon);
          const endRad = lonToRad((sign + 1) * 30, ascLon);
          const midRad = lonToRad(sign * 30 + 15, ascLon);
          const [tx, ty] = polar((R_OUTER + R_SIGN_INNER) / 2, midRad);
          const elem = sign % 4;
          return (
            <g key={`sign-${sign}`}>
              <path
                d={wedgePath(R_OUTER, R_SIGN_INNER, startRad, endRad)}
                fill={ELEMENT_FILLS[elem]}
                stroke="var(--chart-line)"
                strokeWidth="0.9"
              />
              <text
                x={tx}
                y={ty + 4}
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="700"
                fill={ELEMENT_STROKES[elem]}
              >
                {SIGN_GLYPHS[sign]}
              </text>
              <title>{`${SIGN_ABBR[sign]} (${sign * 30}°–${(sign + 1) * 30}°)`}</title>
            </g>
          );
        })}

        {/* 12 House Wedges (Counter-clockwise from ASC at 9 o'clock) */}
        {Array.from({ length: 12 }, (_, h) => {
          const houseNum = h + 1;
          const rashi = (chart.lagna_rashi + h) % 12;
          const startLon = ascLon + h * 30;
          const endLon = ascLon + (h + 1) * 30;
          const startRad = lonToRad(startLon, ascLon);
          const endRad = lonToRad(endLon, ascLon);
          const midRad = lonToRad(startLon + 15, ascLon);
          const [hx, hy] = polar((R_SIGN_INNER + R_HOUSE_INNER) / 2, midRad);
          const isHouseSel = selectedHouse === houseNum;

          return (
            <g
              key={`house-${houseNum}`}
              style={{ cursor: onSelectHouse ? "pointer" : "default" }}
              onClick={() => {
                setSelectedId(null);
                onSelectHouse?.(houseNum, rashi);
              }}
            >
              <path
                d={wedgePath(R_SIGN_INNER, R_ASPECT, startRad, endRad)}
                fill={isHouseSel ? "var(--accent-soft)" : "transparent"}
                opacity={isHouseSel ? 0.65 : 1}
              />
              <path
                d={wedgePath(R_SIGN_INNER, R_HOUSE_INNER, startRad, endRad)}
                fill={isHouseSel ? "var(--accent-soft)" : "transparent"}
                stroke="var(--chart-line)"
                strokeWidth="0.7"
                opacity="0.75"
              />
              <text
                x={hx}
                y={hy + 3.5}
                textAnchor="middle"
                fontSize="9"
                fontWeight="700"
                fill="var(--text-muted)"
              >
                {houseNum}
              </text>
              {sav && sav[rashi] !== undefined && (
                <text
                  x={hx}
                  y={hy + 12}
                  textAnchor="middle"
                  fontSize="7"
                  fill="var(--accent-2)"
                >
                  {sav[rashi]}
                </text>
              )}
              <title>{`House ${houseNum} · ${SIGN_ABBR[rashi]}`}</title>
            </g>
          );
        })}

        {/* Inner Circle Borders */}
        <circle cx={CX} cy={CY} r={R_SIGN_INNER} fill="none" stroke="var(--chart-line)" strokeWidth="1.2" />
        <circle cx={CX} cy={CY} r={R_HOUSE_INNER} fill="none" stroke="var(--chart-line)" strokeWidth="0.8" opacity="0.6" />
        <circle cx={CX} cy={CY} r={R_ASPECT} fill="var(--bg-surface)" stroke="var(--chart-line)" strokeWidth="1" opacity="0.95" />

        {/* Horizon (ASC–DSC) and Meridian (MC–IC) Cardinal Axes */}
        <line x1={CX - R_SIGN_INNER} y1={CY} x2={CX - R_ASPECT} y2={CY} stroke="var(--accent)" strokeWidth="1.8" />
        <line x1={CX + R_ASPECT} y1={CY} x2={CX + R_SIGN_INNER} y2={CY} stroke="var(--chart-line)" strokeWidth="1.3" />
        <line x1={CX} y1={CY - R_SIGN_INNER} x2={CX} y2={CY - R_ASPECT} stroke="var(--accent-2)" strokeWidth="1.5" />
        <line x1={CX} y1={CY + R_ASPECT} x2={CX} y2={CY + R_SIGN_INNER} stroke="var(--chart-line)" strokeWidth="1.2" />

        {/* Cardinal Labels */}
        <text x={CX - R_HOUSE_INNER + 4} y={CY - 3} fontSize="7.5" fontWeight="800" fill="var(--accent)">
          ASC
        </text>
        <text x={CX + R_HOUSE_INNER - 20} y={CY - 3} fontSize="7" fontWeight="700" fill="var(--text-muted)">
          DSC
        </text>
        <text x={CX + 3} y={CY - R_HOUSE_INNER + 9} fontSize="7.5" fontWeight="800" fill="var(--accent-2)">
          MC
        </text>
        <text x={CX + 3} y={CY + R_HOUSE_INNER - 4} fontSize="7" fontWeight="700" fill="var(--text-muted)">
          IC
        </text>

        {/* Aspect Lines inside Inner Circle */}
        {aspects.map((asp, idx) => {
          const radA = lonToRad(asp.lonA, ascLon);
          const radB = lonToRad(asp.lonB, ascLon);
          const [x1, y1] = polar(R_ASPECT - 2, radA);
          const [x2, y2] = polar(R_ASPECT - 2, radB);
          const isHighlighted =
            !selectedId || asp.a.id === selectedId || asp.b.id === selectedId;
          return (
            <line
              key={`asp-${idx}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={asp.def.color}
              strokeWidth={selectedId && isHighlighted ? 1.5 : 0.9}
              strokeDasharray={asp.def.dash}
              opacity={selectedId ? (isHighlighted ? 0.9 : 0.12) : 0.55}
            >
              <title>{`${asp.a.abbr} ${asp.def.symbol} ${asp.b.abbr} (${asp.def.name}, orb ${asp.orb.toFixed(1)}°)`}</title>
            </line>
          );
        })}

        {/* Planets around Planet Ring */}
        {planetItems.map(({ p, lon, displayLon }) => {
          const exactRad = lonToRad(lon, ascLon);
          const dispRad = lonToRad(displayLon, ascLon);
          const [tickX1, tickY1] = polar(R_HOUSE_INNER, exactRad);
          const [tickX2, tickY2] = polar(R_HOUSE_INNER - 5, exactRad);
          const [px, py] = polar(R_PLANET, dispRad);
          const isSel = selectedId === p.id;
          const color = PLANET_COLORS[p.abbr] || "var(--text-primary)";
          const glyph = PLANET_GLYPHS[p.abbr] || p.abbr;
          const degLabel = `${Math.floor(p.degree_in_rashi)}°`;

          return (
            <g
              key={p.id}
              style={{ cursor: "pointer" }}
              onClick={(e) => {
                e.stopPropagation();
                const next = selectedId === p.id ? null : p.id;
                setSelectedId(next);
                if (next) onSelectPlanet?.(next);
              }}
            >
              <line
                x1={tickX1}
                y1={tickY1}
                x2={tickX2}
                y2={tickY2}
                stroke={color}
                strokeWidth="1.2"
              />
              {isSel && (
                <circle
                  cx={px}
                  cy={py}
                  r="11"
                  fill="var(--accent-soft)"
                  stroke={color}
                  strokeWidth="1.2"
                />
              )}
              <text
                x={px}
                y={py + 1}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fill={color}
              >
                {glyph}
                {p.retrograde && p.abbr !== "Ra" && p.abbr !== "Ke" ? "℞" : ""}
              </text>
              <text
                x={px}
                y={py + 9}
                textAnchor="middle"
                fontSize="6.5"
                fontWeight="600"
                fill="var(--text-secondary)"
              >
                {p.abbr} {degLabel}
              </text>
              <title>{`${p.id} ${SIGN_ABBR[p.rashi]} ${p.degree_in_rashi.toFixed(1)}°${p.retrograde ? " (R)" : ""}`}</title>
            </g>
          );
        })}
      </svg>

      {/* Compact Interactive Aspect Bar */}
      <div
        style={{
          marginTop: 6,
          fontSize: 10.5,
          color: "var(--text-secondary)",
          textAlign: "center",
          lineHeight: 1.4,
        }}
      >
        {selectedId ? (
          selectedAspects.length > 0 ? (
            <span>
              <strong>{selectedId} aspects:</strong>{" "}
              {selectedAspects
                .slice(0, 5)
                .map((a) => {
                  const other = a.a.id === selectedId ? a.b.abbr : a.a.abbr;
                  return `${a.def.symbol}${other} (${a.orb.toFixed(1)}°)`;
                })
                .join(" · ")}
            </span>
          ) : (
            <span>No major Ptolemaic aspects for {selectedId}</span>
          )
        ) : (
          <span style={{ opacity: 0.85 }}>
            ☌ Conj · ⚹ Sextile · □ Square · △ Trine · ☍ Opp · Click planet to filter
          </span>
        )}
      </div>
    </div>
  );
};
