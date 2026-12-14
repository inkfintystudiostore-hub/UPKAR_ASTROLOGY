import React, { useState } from "react";
import type { DivisionalChart, DivisionalPlacement } from "../../types/jyotish";
import type { AppLang } from "../../utils/i18n";
import { getDrishtiRashis } from "../charts/drishti";
import {
  formatAryaPlanet,
  formatPlanetByVisual,
  getPlanetAbbr,
  getPlanetColor,
  type PlanetVisualStyle,
  RASHI_LORD_COLORS,
} from "./aryabhattTheme";

interface Props {
  chart: DivisionalChart;
  lang: AppLang;
  title?: string;
  sav?: number[];
  size?: number;
  variant?: "lotus" | "straight";
  planetVisual?: PlanetVisualStyle;
  showDegrees?: boolean;
  onSelectPlanet?: (planetId: string) => void;
}

const HOUSE_LOTUS_PATHS: string[] = [
  "M 160 9 Q 216 37 235.5 84.5 L 160 160 L 84.5 84.5 Q 104 37 160 9 Z", // 1
  "M 9 9 L 160 9 Q 104 37 84.5 84.5 Z", // 2
  "M 9 9 L 84.5 84.5 Q 37 104 9 160 Z", // 3
  "M 84.5 84.5 L 160 160 L 84.5 235.5 Q 37 216 9 160 Q 37 104 84.5 84.5 Z", // 4
  "M 9 160 Q 37 216 84.5 235.5 L 9 311 Z", // 5
  "M 9 311 L 84.5 235.5 Q 104 283 160 311 Z", // 6
  "M 160 160 L 235.5 235.5 Q 216 283 160 311 Q 104 283 84.5 235.5 Z", // 7
  "M 160 311 Q 216 283 235.5 235.5 L 311 311 Z", // 8
  "M 311 311 L 235.5 235.5 Q 283 216 311 160 Z", // 9
  "M 235.5 84.5 Q 283 104 311 160 Q 283 216 235.5 235.5 L 160 160 Z", // 10
  "M 311 9 L 311 160 Q 283 104 235.5 84.5 Z", // 11
  "M 160 9 L 311 9 L 235.5 84.5 Q 216 37 160 9 Z", // 12
];

const HOUSE_STRAIGHT_PATHS: string[] = [
  "M 160 9 L 235.5 84.5 L 160 160 L 84.5 84.5 Z",
  "M 9 9 L 160 9 L 84.5 84.5 Z",
  "M 9 9 L 84.5 84.5 L 9 160 Z",
  "M 84.5 84.5 L 160 160 L 84.5 235.5 L 9 160 Z",
  "M 9 160 L 84.5 235.5 L 9 311 Z",
  "M 9 311 L 84.5 235.5 L 160 311 Z",
  "M 160 160 L 235.5 235.5 L 160 311 L 84.5 235.5 Z",
  "M 160 311 L 235.5 235.5 L 311 311 Z",
  "M 311 311 L 235.5 235.5 L 311 160 Z",
  "M 235.5 84.5 L 311 160 L 235.5 235.5 L 160 160 Z",
  "M 311 9 L 311 160 L 235.5 84.5 Z",
  "M 160 9 L 311 9 L 235.5 84.5 Z",
];

const HOUSE_CENTERS: [number, number][] = [
  [160, 78],  // H1
  [82, 36],   // H2
  [36, 82],   // H3
  [78, 160],  // H4
  [36, 238],  // H5
  [82, 282],  // H6
  [160, 242], // H7
  [238, 282], // H8
  [284, 238], // H9
  [242, 160], // H10
  [284, 82],  // H11
  [238, 36],  // H12
];

const RASHI_POS: [number, number][] = [
  [160, 142], // H1
  [82, 68],   // H2
  [68, 84],   // H3
  [142, 160], // H4
  [68, 236],  // H5
  [82, 252],  // H6
  [160, 178], // H7
  [238, 252], // H8
  [252, 236], // H9
  [178, 160], // H10
  [252, 84],  // H11
  [238, 68],  // H12
];

function formatAryaKundliLabel(
  p: DivisionalPlacement,
  lang: AppLang,
  planetVisual: PlanetVisualStyle,
  showDegrees?: boolean
): string {
  let label = formatPlanetByVisual(p.abbr || p.id, lang, planetVisual);
  if (p.retrograde && p.abbr !== "Ra" && p.abbr !== "Ke") {
    label += lang === "hi" ? "(व)" : "(R)";
  }
  if (p.combust) {
    label += "*";
  }
  if (showDegrees) {
    label += ` ${Math.floor(p.degree_in_rashi)}°`;
  }
  return label;
}

export const AryabhattKundliChart: React.FC<Props> = ({
  chart,
  lang,
  title,
  sav,
  size = 320,
  variant = "lotus",
  planetVisual = "text",
  showDegrees = false,
  onSelectPlanet,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const byHouse: DivisionalPlacement[][] = Array.from({ length: 12 }, () => []);
  for (const p of chart.placements) {
    if (p.abbr === "As") continue;
    const h = (p.rashi + 12 - chart.lagna_rashi) % 12;
    byHouse[h].push(p);
  }

  const selectedPlanet = chart.placements.find((p) => p.id === selectedId) || null;
  const aspectRashis = selectedPlanet ? getDrishtiRashis(selectedPlanet) : [];
  const paths = variant === "lotus" ? HOUSE_LOTUS_PATHS : HOUSE_STRAIGHT_PATHS;

  return (
    <div style={{ textAlign: "center" }}>
      {title && (
        <div
          style={{
            color: "#D84315",
            fontWeight: 700,
            fontSize: 13.5,
            marginBottom: 6,
            letterSpacing: "0.02em",
          }}
        >
          {title}
        </div>
      )}
      <svg
        viewBox="0 0 320 320"
        width="100%"
        style={{ maxWidth: size, display: "block", margin: "0 auto" }}
        role="img"
        aria-label={title || chart.sanskrit_name}
      >
        {/* Pure White Paper Surface + Forest Green Outer & Crimson Inner Frames */}
        <rect x="2" y="2" width="316" height="316" fill="#FFFFFF" stroke="#1B7F3A" strokeWidth="4" />
        <rect x="9" y="9" width="302" height="302" fill="#FFFFFF" stroke="#C62828" strokeWidth="1.6" />

        {/* Highlight regions on planet Drishti click */}
        {Array.from({ length: 12 }, (_, h) => {
          const rashi = (chart.lagna_rashi + h) % 12;
          const isSource = selectedPlanet && selectedPlanet.rashi === rashi;
          const isAspected = aspectRashis.includes(rashi);
          const fill = isSource ? "#FFE8CC" : isAspected ? "#FFF9DB" : "transparent";
          return (
            <path
              key={`hl-${h}`}
              d={paths[h]}
              fill={fill}
              onClick={() => setSelectedId(null)}
            />
          );
        })}

        {/* Main Diagonals */}
        <line x1="9" y1="9" x2="311" y2="311" stroke="#C62828" strokeWidth="1.25" />
        <line x1="311" y1="9" x2="9" y2="311" stroke="#C62828" strokeWidth="1.25" />

        {/* Jaipur Lotus Inner Diamond or Straight Diamond */}
        {variant === "lotus" ? (
          <g fill="none" stroke="#C62828" strokeWidth="1.35">
            <path d="M 160 9 Q 104 37 84.5 84.5" />
            <path d="M 160 9 Q 216 37 235.5 84.5" />
            <path d="M 9 160 Q 37 104 84.5 84.5" />
            <path d="M 9 160 Q 37 216 84.5 235.5" />
            <path d="M 160 311 Q 104 283 84.5 235.5" />
            <path d="M 160 311 Q 216 283 235.5 235.5" />
            <path d="M 311 160 Q 283 104 235.5 84.5" />
            <path d="M 311 160 Q 283 216 235.5 235.5" />
          </g>
        ) : (
          <polygon points="160,9 311,160 160,311 9,160" fill="none" stroke="#C62828" strokeWidth="1.35" />
        )}

        {/* House Numbers & Color-Coded Planets */}
        {Array.from({ length: 12 }, (_, h) => {
          const rashi = (chart.lagna_rashi + h) % 12;
          const rashiNum = rashi + 1;
          const [rx, ry] = RASHI_POS[h];
          const [cx, cy] = HOUSE_CENTERS[h];
          const list = byHouse[h];
          const isSideTriangle = h === 2 || h === 4 || h === 8 || h === 10;
          const cols = isSideTriangle ? (list.length > 4 ? 2 : 1) : list.length > 3 ? 2 : 1;
          const fontSize = list.length >= 5 ? 9.2 : list.length >= 3 ? 10.2 : 11.5;

          return (
            <g key={h}>
              <text
                x={rx}
                y={ry}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="10.2"
                fontWeight="700"
                fill={RASHI_LORD_COLORS[rashi]}
              >
                {rashiNum}
                {sav ? `·${sav[rashi]}` : ""}
              </text>

              {list.map((p, idx) => {
                const row = Math.floor(idx / cols);
                const col = idx % cols;
                const rows = Math.ceil(list.length / cols);
                const xSpan = isSideTriangle ? 15 : 22;
                const xOff = cols === 2 ? (col === 0 ? -xSpan : xSpan) : 0;
                const rowStep = list.length >= 4 ? 12.2 : 14;
                const yOff = (row - (rows - 1) / 2) * rowStep;
                const isSel = selectedId === p.id;
                const pColor = getPlanetColor(p.abbr || p.id);
                const px = cx + xOff;
                const py = cy + yOff;

                if (planetVisual === "orb") {
                  const r = list.length >= 4 ? 7.5 : 9;
                  const abbr = getPlanetAbbr(p.abbr || p.id);
                  return (
                    <g
                      key={p.id}
                      style={{ cursor: "pointer" }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(isSel ? null : p.id);
                        onSelectPlanet?.(p.id);
                      }}
                    >
                      <title>{`${p.id} (${p.dignity}) ${p.degree_in_rashi.toFixed(2)}° — Click to toggle Drishti`}</title>
                      <circle
                        cx={px}
                        cy={py}
                        r={r}
                        fill={pColor}
                        stroke={isSel ? "#FFB300" : "#FFFFFF"}
                        strokeWidth={isSel ? 2 : 1}
                      />
                      <circle
                        cx={px - r * 0.28}
                        cy={py - r * 0.28}
                        r={r * 0.28}
                        fill="rgba(255,255,255,0.45)"
                      />
                      <text
                        x={px}
                        y={py + 0.5}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={list.length >= 4 ? 6.5 : 7.5}
                        fontWeight="800"
                        fill="#FFFFFF"
                      >
                        {abbr}
                      </text>
                      {p.retrograde && p.abbr !== "Ra" && p.abbr !== "Ke" && (
                        <text
                          x={px + r + 2}
                          y={py - r + 2}
                          fontSize="6.5"
                          fontWeight="800"
                          fill={pColor}
                        >
                          R
                        </text>
                      )}
                    </g>
                  );
                }

                return (
                  <text
                    key={p.id}
                    x={px}
                    y={py}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={planetVisual === "glyph" ? (isSel ? fontSize + 2.5 : fontSize + 1.5) : isSel ? fontSize + 1 : fontSize}
                    fontWeight={p.abbr === "Sa" ? "800" : "700"}
                    textDecoration={isSel ? "underline" : undefined}
                    style={{ cursor: "pointer" }}
                    fill={pColor}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(isSel ? null : p.id);
                      onSelectPlanet?.(p.id);
                    }}
                  >
                    <title>{`${p.id} (${p.dignity}) ${p.degree_in_rashi.toFixed(2)}° — Click to toggle Drishti`}</title>
                    {formatAryaKundliLabel(p, lang, planetVisual, showDegrees)}
                  </text>
                );
              })}
            </g>
          );
        })}
      </svg>

      {selectedPlanet && (
        <div style={{ fontSize: 11, color: "#C62828", marginTop: 4 }}>
          <strong>{formatAryaPlanet(selectedPlanet.id, lang)}</strong>{" "}
          {lang === "hi" ? "दृष्टि चिह्नित" : lang === "bn" ? "দৃষ্টি চিহ্নিত" : "Drishti highlighted"} ·{" "}
          <span
            style={{ cursor: "pointer", textDecoration: "underline" }}
            onClick={() => setSelectedId(null)}
          >
            {lang === "hi" ? "हटाएं" : lang === "bn" ? "মুছুন" : "Clear"}
          </span>
        </div>
      )}
    </div>
  );
};
