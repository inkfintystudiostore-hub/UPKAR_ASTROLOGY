import React, { useState } from "react";
import type { DivisionalChart, DivisionalPlacement } from "../../types/jyotish";
import { getDrishtiRashis } from "./drishti";

interface Props {
  chart: DivisionalChart;
  sav?: number[];
  size?: number;
  selectedHouse?: number | null;
  onSelectHouse?: (houseNum: number, rashi: number) => void;
  onSelectPlanet?: (planetId: string) => void;
}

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

const SIGN_POLYGONS: string[] = [
  "108,4 212,4 212,108 108,108",    // 0 Aries
  "4,4 108,4 108,108",              // 1 Taurus
  "4,4 108,108 4,108",              // 2 Gemini
  "4,108 108,108 108,212 4,212",    // 3 Cancer
  "4,212 108,212 4,316",            // 4 Leo
  "108,212 108,316 4,316",          // 5 Virgo
  "108,212 212,212 212,316 108,316",// 6 Libra
  "212,212 316,316 212,316",        // 7 Scorpio
  "212,212 316,212 316,316",        // 8 Sagittarius
  "212,108 316,108 316,212 212,212",// 9 Capricorn
  "212,108 316,4 316,108",          // 10 Aquarius
  "212,4 316,4 212,108",            // 11 Pisces
];

const SIGN_CENTERS: [number, number][] = [
  [160, 56], [78, 36], [36, 78], [56, 160],
  [36, 242], [78, 284], [160, 264], [242, 284],
  [284, 242], [264, 160], [284, 78], [242, 36],
];

const SIGN_SHORT = ["Ar", "Ta", "Ge", "Cn", "Le", "Vi", "Li", "Sc", "Sg", "Cp", "Aq", "Pi"];

function formatLabel(p: DivisionalPlacement): string {
  let s = p.abbr;
  if (p.retrograde && p.abbr !== "Ra" && p.abbr !== "Ke") s += "(R)";
  if (p.combust) s += "^";
  if (p.dignity === "Exalted") s += "↑";
  else if (p.dignity === "Debilitated") s += "↓";
  return s;
}

export const EastIndianChart: React.FC<Props> = ({
  chart,
  sav,
  size = 310,
  selectedHouse,
  onSelectHouse,
  onSelectPlanet,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const bySign: DivisionalPlacement[][] = Array.from({ length: 12 }, () => []);
  for (const p of chart.placements) {
    bySign[p.rashi].push(p);
  }

  const selectedPlanet = chart.placements.find((p) => p.id === selectedId) || null;
  const aspectRashis = selectedPlanet ? getDrishtiRashis(selectedPlanet) : [];

  return (
    <svg
      viewBox="0 0 320 320"
      width="100%"
      style={{ maxWidth: size, display: "block", margin: "0 auto" }}
    >
      <rect
        x="4"
        y="4"
        width="312"
        height="312"
        rx="4"
        fill="var(--chart-bg)"
        stroke="var(--chart-line)"
        strokeWidth="1.8"
      />

      {SIGN_POLYGONS.map((pts, rashi) => {
        const houseNum = ((rashi + 12 - chart.lagna_rashi) % 12) + 1;
        const isHouseSel = selectedHouse === houseNum;
        const isSource = selectedPlanet && selectedPlanet.rashi === rashi;
        const isAspected = aspectRashis.includes(rashi);
        const fill = isHouseSel
          ? "var(--accent-soft)"
          : isSource
            ? "var(--accent-soft)"
            : isAspected
              ? "var(--accent-2-soft)"
              : "transparent";
        return (
          <polygon
            key={`hl-${rashi}`}
            points={pts}
            fill={fill}
            opacity={fill === "transparent" ? 1 : 0.85}
            style={{ cursor: onSelectHouse ? "pointer" : "default" }}
            onClick={() => onSelectHouse?.(houseNum, rashi)}
          >
            {onSelectHouse && <title>{`House ${houseNum} (${SIGN_SHORT[rashi]}) — Click to read`}</title>}
          </polygon>
        );
      })}

      <line x1="108" y1="4" x2="108" y2="316" stroke="var(--chart-line)" strokeWidth="1.3" />
      <line x1="212" y1="4" x2="212" y2="316" stroke="var(--chart-line)" strokeWidth="1.3" />
      <line x1="4" y1="108" x2="316" y2="108" stroke="var(--chart-line)" strokeWidth="1.3" />
      <line x1="4" y1="212" x2="316" y2="212" stroke="var(--chart-line)" strokeWidth="1.3" />
      <line x1="4" y1="4" x2="108" y2="108" stroke="var(--chart-line)" strokeWidth="1.2" />
      <line x1="316" y1="4" x2="212" y2="108" stroke="var(--chart-line)" strokeWidth="1.2" />
      <line x1="4" y1="316" x2="108" y2="212" stroke="var(--chart-line)" strokeWidth="1.2" />
      <line x1="316" y1="316" x2="212" y2="212" stroke="var(--chart-line)" strokeWidth="1.2" />

      <rect x="108" y="108" width="104" height="104" fill="var(--bg-surface)" stroke="var(--chart-line)" strokeWidth="1.2" />
      <text x="160" y="148" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--accent)">
        {chart.code}
      </text>
      <text x="160" y="166" textAnchor="middle" fontSize="11.5" fontWeight="600" fill="var(--text-primary)">
        {chart.name}
      </text>
      <text x="160" y="182" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">
        {selectedPlanet ? `${selectedPlanet.id} Drishti` : "East Indian"}
      </text>

      {SIGN_CENTERS.map(([cx, cy], rashi) => {
        const list = bySign[rashi];
        return (
          <g key={rashi}>
            <text
              x={cx}
              y={cy - 22}
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="600"
              fill="var(--chart-rashi)"
            >
              {SIGN_SHORT[rashi]}
              {sav ? `·${sav[rashi]}` : ""}
            </text>
            {list.map((p, idx) => {
              const cols = list.length > 2 ? 2 : 1;
              const r = Math.floor(idx / cols);
              const c = idx % cols;
              const xOff = cols === 2 ? (c === 0 ? -16 : 16) : 0;
              const yOff = (r - (Math.ceil(list.length / cols) - 1) / 2) * 12;
              const isSel = selectedId === p.id;
              return (
                <text
                  key={p.id}
                  x={cx + xOff}
                  y={cy + yOff + 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={isSel ? "11.5" : "10.5"}
                  fontWeight="700"
                  textDecoration={isSel ? "underline" : undefined}
                  style={{ cursor: p.abbr !== "As" ? "pointer" : "default" }}
                  fill={PLANET_COLORS[p.abbr] || "var(--text-primary)"}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (p.abbr !== "As") {
                      setSelectedId(isSel ? null : p.id);
                      onSelectPlanet?.(p.id);
                    } else {
                      onSelectHouse?.(1, chart.lagna_rashi);
                    }
                  }}
                >
                  <title>{`${p.id} (${p.dignity}) ${p.degree_in_rashi.toFixed(2)}° — Click to toggle Drishti`}</title>
                  {formatLabel(p)}
                </text>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
};
