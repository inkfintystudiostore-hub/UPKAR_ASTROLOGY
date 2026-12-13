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

const SIGN_CELL: [number, number][] = [
  [1, 0], [2, 0], [3, 0], [3, 1],
  [3, 2], [3, 3], [2, 3], [1, 3],
  [0, 3], [0, 2], [0, 1], [0, 0],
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

export const SouthIndianChart: React.FC<Props> = ({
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

  const cell = 78;
  const pad = 4;

  return (
    <div>
      <svg
        viewBox="0 0 320 320"
        width="100%"
        style={{ maxWidth: size, display: "block", margin: "0 auto" }}
      >
        <rect
          x={pad}
          y={pad}
          width={cell * 4}
          height={cell * 4}
          rx="4"
          fill="var(--chart-bg)"
          stroke="var(--chart-line)"
          strokeWidth="1.8"
        />

        {SIGN_CELL.map(([col, row], rashi) => {
          const x = pad + col * cell;
          const y = pad + row * cell;
          const isLagna = rashi === chart.lagna_rashi;
          const houseNum = ((rashi + 12 - chart.lagna_rashi) % 12) + 1;
          const isHouseSel = selectedHouse === houseNum;
          const isSource = selectedPlanet && selectedPlanet.rashi === rashi;
          const isAspected = aspectRashis.includes(rashi);
          const list = bySign[rashi];

          const fill = isHouseSel
            ? "var(--accent-soft)"
            : isSource
              ? "var(--accent-soft)"
              : isAspected
                ? "var(--accent-2-soft)"
                : isLagna
                  ? "var(--accent-soft)"
                  : "transparent";

          return (
            <g key={rashi}>
              <rect
                x={x}
                y={y}
                width={cell}
                height={cell}
                fill={fill}
                stroke="var(--chart-line)"
                strokeWidth={isHouseSel ? "2.2" : "1.2"}
                style={{ cursor: onSelectHouse ? "pointer" : "default" }}
                onClick={() => onSelectHouse?.(houseNum, rashi)}
              >
                {onSelectHouse && <title>{`House ${houseNum} (${SIGN_SHORT[rashi]}) — Click to read`}</title>}
              </rect>
              {isLagna && (
                <line
                  x1={x}
                  y1={y + 18}
                  x2={x + 18}
                  y2={y}
                  stroke="var(--chart-lagna)"
                  strokeWidth="1.6"
                />
              )}
              <text
                x={x + cell - 5}
                y={y + 12}
                textAnchor="end"
                fontSize="9"
                fill="var(--chart-rashi)"
                fontWeight="600"
              >
                {SIGN_SHORT[rashi]}
                {sav ? `·${sav[rashi]}` : ""}
              </text>

              {list.map((p, idx) => {
                const cols = list.length > 3 ? 2 : 1;
                const r = Math.floor(idx / cols);
                const c = idx % cols;
                const px = cols === 2 ? x + 22 + c * 36 : x + cell / 2;
                const py = y + 26 + r * 14;
                const isSel = selectedId === p.id;
                return (
                  <text
                    key={p.id}
                    x={px}
                    y={py}
                    textAnchor="middle"
                    fontSize={isSel ? "12" : "11"}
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

        <rect
          x={pad + cell}
          y={pad + cell}
          width={cell * 2}
          height={cell * 2}
          fill="var(--bg-surface)"
          stroke="var(--chart-line)"
          strokeWidth="1.4"
        />
        <text x={160} y={146} textAnchor="middle" fontSize="16" fontWeight="700" fill="var(--accent)">
          {chart.code}
        </text>
        <text x={160} y={166} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--text-primary)">
          {chart.name}
        </text>
        <text x={160} y={184} textAnchor="middle" fontSize="10" fill="var(--text-muted)">
          {selectedPlanet ? `${selectedPlanet.id} Drishti` : "South Indian"}
        </text>
      </svg>
    </div>
  );
};
