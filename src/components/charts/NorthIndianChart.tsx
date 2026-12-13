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

// Polygons for houses 1..12 in 320x320 North Indian diamond
const HOUSE_POLYGONS: string[] = [
  "160,4 238,82 160,160 82,82",     // 1
  "4,4 160,4 82,82",                // 2
  "4,4 82,82 4,160",                // 3
  "82,82 160,160 82,238 4,160",     // 4
  "4,160 82,238 4,316",             // 5
  "4,316 82,238 160,316",           // 6
  "160,160 238,238 160,316 82,238", // 7
  "160,316 238,238 316,316",        // 8
  "316,316 238,238 316,160",        // 9
  "238,82 316,160 238,238 160,160", // 10
  "316,4 316,160 238,82",           // 11
  "160,4 316,4 238,82",             // 12
];

const HOUSE_CENTERS: [number, number][] = [
  [160, 82], [82, 42], [40, 84], [82, 160],
  [40, 236], [82, 278], [160, 238], [238, 278],
  [280, 236], [238, 160], [280, 84], [238, 42],
];

const RASHI_POS: [number, number][] = [
  [160, 146], [80, 70], [66, 84], [144, 160],
  [66, 238], [80, 254], [160, 180], [240, 254],
  [254, 238], [176, 160], [254, 84], [240, 70],
];

function formatLabel(p: DivisionalPlacement): string {
  let s = p.abbr;
  if (p.retrograde && p.abbr !== "Ra" && p.abbr !== "Ke") s += "(R)";
  if (p.combust) s += "^";
  if (p.dignity === "Exalted") s += "↑";
  else if (p.dignity === "Debilitated") s += "↓";
  return s;
}

export const NorthIndianChart: React.FC<Props> = ({
  chart,
  sav,
  size = 310,
  selectedHouse,
  onSelectHouse,
  onSelectPlanet,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const byHouse: DivisionalPlacement[][] = Array.from({ length: 12 }, () => []);
  for (const p of chart.placements) {
    const h = (p.rashi + 12 - chart.lagna_rashi) % 12;
    byHouse[h].push(p);
  }

  const selectedPlanet = chart.placements.find((p) => p.id === selectedId) || null;
  const aspectRashis = selectedPlanet ? getDrishtiRashis(selectedPlanet) : [];

  return (
    <div>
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

        {/* Clickable house polygons + Drishti / selection highlight */}
        {Array.from({ length: 12 }, (_, h) => {
          const rashi = (chart.lagna_rashi + h) % 12;
          const isSource = selectedPlanet && selectedPlanet.rashi === rashi;
          const isAspected = aspectRashis.includes(rashi);
          const isHouseSel = selectedHouse === h + 1;
          const fill = isHouseSel
            ? "var(--accent-soft)"
            : isSource
              ? "var(--accent-soft)"
              : isAspected
                ? "var(--accent-2-soft)"
                : "transparent";
          return (
            <polygon
              key={`hl-${h}`}
              points={HOUSE_POLYGONS[h]}
              fill={fill}
              opacity={fill === "transparent" ? 1 : 0.85}
              style={{ cursor: onSelectHouse ? "pointer" : "default" }}
              onClick={() => onSelectHouse?.(h + 1, rashi)}
            >
              {onSelectHouse && <title>{`House ${h + 1} (Sign ${rashi + 1}) — Click to read`}</title>}
            </polygon>
          );
        })}

        <line x1="4" y1="4" x2="316" y2="316" stroke="var(--chart-line)" strokeWidth="1.2" />
        <line x1="316" y1="4" x2="4" y2="316" stroke="var(--chart-line)" strokeWidth="1.2" />
        <polygon
          points="160,4 316,160 160,316 4,160"
          fill="none"
          stroke="var(--chart-line)"
          strokeWidth="1.4"
        />

        {Array.from({ length: 12 }, (_, h) => {
          const rashi = (chart.lagna_rashi + h) % 12;
          const rashiNum = rashi + 1;
          const [rx, ry] = RASHI_POS[h];
          const [cx, cy] = HOUSE_CENTERS[h];
          const list = byHouse[h];

          return (
            <g key={h}>
              <text
                x={rx}
                y={ry}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="10"
                fontWeight="600"
                fill="var(--chart-rashi)"
              >
                {rashiNum}
                {sav ? `·${sav[rashi]}` : ""}
              </text>

              {list.map((p, idx) => {
                const cols = list.length > 3 ? 2 : 1;
                const row = Math.floor(idx / cols);
                const col = idx % cols;
                const rows = Math.ceil(list.length / cols);
                const xOff = cols === 2 ? (col === 0 ? -20 : 20) : 0;
                const yOff = (row - (rows - 1) / 2) * 14;
                const isSel = selectedId === p.id;
                return (
                  <text
                    key={p.id}
                    x={cx + xOff}
                    y={cy + yOff}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={isSel ? "12.5" : "11.5"}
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
      {selectedPlanet && (
        <div style={{ textAlign: "center", fontSize: 10.5, color: "var(--accent-2)", marginTop: 4 }}>
          <strong>{selectedPlanet.id}</strong> Drishti highlighted ·{" "}
          <span style={{ cursor: "pointer", textDecoration: "underline" }} onClick={() => setSelectedId(null)}>
            Clear
          </span>
        </div>
      )}
    </div>
  );
};
