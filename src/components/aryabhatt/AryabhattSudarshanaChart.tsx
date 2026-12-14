import React, { useState } from "react";
import type { ChartCalculationResponse } from "../../types/jyotish";
import type { AppLang } from "../../utils/i18n";
import { SudarshanaChakra } from "../charts/SudarshanaChakra";
import {
  formatPlanetByVisual,
  getPlanetAbbr,
  getPlanetColor,
  type PlanetVisualStyle,
  RASHI_LORD_COLORS,
} from "./aryabhattTheme";

interface Props {
  data: ChartCalculationResponse;
  lang: AppLang;
  size?: number;
  planetVisual?: PlanetVisualStyle;
}

/**
 * Computes polygon points and text anchor center for house h (0..11, counter-clockwise from H1 top-center)
 * in the square ring between half-widths rIn and rOut around center (C, C), with inner center square half-width h0.
 */
function getSquareRingHouseGeometry(
  C: number,
  h0: number,
  rIn: number,
  rOut: number,
  h: number
): { points: string; cx: number; cy: number; rx: number; ry: number } {
  const pts: [number, number][] = [];
  let rx = C;
  let ry = C;
  let overrideCx: number | null = null;
  let overrideCy: number | null = null;
  const isInner = rIn === h0;

  switch (h) {
    case 0: // H1: Top-center rectangle
      pts.push([C - h0, C - rOut], [C + h0, C - rOut], [C + h0, C - rIn], [C - h0, C - rIn]);
      rx = C;
      ry = C - rIn - 9;
      break;
    case 1: // H2: Top-left corner trapezoid/triangle
      pts.push([C - rOut, C - rOut], [C - h0, C - rOut], [C - h0, C - rIn], [C - rIn, C - rIn]);
      if (isInner) {
        rx = C - h0 - 10;
        ry = C - rOut + 10;
        overrideCx = C - h0 - 24;
        overrideCy = C - rOut + 32;
      } else {
        rx = C - h0 - 11;
        ry = C - rIn - 9;
      }
      break;
    case 2: // H3: Left-top corner trapezoid/triangle
      pts.push([C - rOut, C - rOut], [C - rIn, C - rIn], [C - rIn, C - h0], [C - rOut, C - h0]);
      if (isInner) {
        rx = C - rOut + 13;
        ry = C - h0 - 10;
        overrideCx = C - rOut + 34;
        overrideCy = C - h0 - 22;
      } else {
        rx = C - rIn - 12;
        ry = C - h0 - 9;
      }
      break;
    case 3: // H4: Left-center rectangle
      pts.push([C - rOut, C - h0], [C - rIn, C - h0], [C - rIn, C + h0], [C - rOut, C + h0]);
      rx = C - rIn - 11;
      ry = C;
      break;
    case 4: // H5: Left-bottom corner trapezoid/triangle
      pts.push([C - rOut, C + h0], [C - rIn, C + h0], [C - rIn, C + rIn], [C - rOut, C + rOut]);
      if (isInner) {
        rx = C - rOut + 13;
        ry = C + h0 + 10;
        overrideCx = C - rOut + 34;
        overrideCy = C + h0 + 22;
      } else {
        rx = C - rIn - 12;
        ry = C + h0 + 10;
      }
      break;
    case 5: // H6: Bottom-left corner trapezoid/triangle
      pts.push([C - rIn, C + rIn], [C - h0, C + rIn], [C - h0, C + rOut], [C - rOut, C + rOut]);
      if (isInner) {
        rx = C - h0 - 10;
        ry = C + rOut - 10;
        overrideCx = C - h0 - 24;
        overrideCy = C + rOut - 32;
      } else {
        rx = C - h0 - 11;
        ry = C + rIn + 10;
      }
      break;
    case 6: // H7: Bottom-center rectangle
      pts.push([C - h0, C + rIn], [C + h0, C + rIn], [C + h0, C + rOut], [C - h0, C + rOut]);
      rx = C;
      ry = C + rIn + 10;
      break;
    case 7: // H8: Bottom-right corner trapezoid/triangle
      pts.push([C + h0, C + rIn], [C + rIn, C + rIn], [C + rOut, C + rOut], [C + h0, C + rOut]);
      if (isInner) {
        rx = C + h0 + 10;
        ry = C + rOut - 10;
        overrideCx = C + h0 + 24;
        overrideCy = C + rOut - 32;
      } else {
        rx = C + h0 + 11;
        ry = C + rIn + 10;
      }
      break;
    case 8: // H9: Right-bottom corner trapezoid/triangle
      pts.push([C + rIn, C + h0], [C + rOut, C + h0], [C + rOut, C + rOut], [C + rIn, C + rIn]);
      if (isInner) {
        rx = C + rOut - 13;
        ry = C + h0 + 10;
        overrideCx = C + rOut - 34;
        overrideCy = C + h0 + 22;
      } else {
        rx = C + rIn + 12;
        ry = C + h0 + 10;
      }
      break;
    case 9: // H10: Right-center rectangle
      pts.push([C + rIn, C - h0], [C + rOut, C - h0], [C + rOut, C + h0], [C + rIn, C + h0]);
      rx = C + rIn + 11;
      ry = C;
      break;
    case 10: // H11: Right-top corner trapezoid/triangle
      pts.push([C + rIn, C - rIn], [C + rOut, C - rOut], [C + rOut, C - h0], [C + rIn, C - h0]);
      if (isInner) {
        rx = C + rOut - 13;
        ry = C - h0 - 10;
        overrideCx = C + rOut - 34;
        overrideCy = C - h0 - 22;
      } else {
        rx = C + rIn + 12;
        ry = C - h0 - 9;
      }
      break;
    default: // H12: Top-right corner trapezoid/triangle
      pts.push([C + h0, C - rOut], [C + rOut, C - rOut], [C + rIn, C - rIn], [C + h0, C - rIn]);
      if (isInner) {
        rx = C + h0 + 10;
        ry = C - rOut + 10;
        overrideCx = C + h0 + 24;
        overrideCy = C - rOut + 32;
      } else {
        rx = C + h0 + 11;
        ry = C - rIn - 9;
      }
      break;
  }
  const cx = overrideCx ?? pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = overrideCy ?? pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return {
    points: pts.map((p) => `${p[0]},${p[1]}`).join(" "),
    cx,
    cy,
    rx,
    ry,
  };
}

export const AryabhattSudarshanaChart: React.FC<Props> = ({
  data,
  lang,
  size = 430,
  planetVisual = "text",
}) => {
  const [shape, setShape] = useState<"square" | "circle">("square");
  const [hoveredHouse, setHoveredHouse] = useState<number | null>(null);

  const lagnaRashi = data.lagna.rashi;
  const moonRashi = data.planets.find((p) => p.id === "Moon" || p.name === "Moon")?.rashi ?? lagnaRashi;
  const sunRashi = data.planets.find((p) => p.id === "Sun" || p.name === "Sun")?.rashi ?? lagnaRashi;

  const planetsByRashi = (r: number) =>
    data.planets
      .filter((p) => p.rashi === r)
      .map((p) => ({
        id: p.id,
        abbr: getPlanetAbbr(p.abbr || p.id),
        label:
          formatPlanetByVisual(p.abbr || p.id, lang, planetVisual) +
          (p.retrograde && p.abbr !== "Ra" && p.abbr !== "Ke" ? (lang === "hi" ? "(व)" : "*") : ""),
        color: getPlanetColor(p.abbr || p.id),
      }));

  // Rings ordered Outer -> Middle -> Inner matching Aryabhatt Patrika Page 6:
  // Outer = Lagna, Middle = Chandra, Inner = Surya
  const C = 220;
  const h0 = 28;
  const rings = [
    { key: "Surya", baseRashi: sunRashi, rIn: h0, rOut: 100 },
    { key: "Chandra", baseRashi: moonRashi, rIn: 100, rOut: 158 },
    { key: "Lagna", baseRashi: lagnaRashi, rIn: 158, rOut: 210 },
  ];

  const titleText =
    lang === "hi" ? "सुदर्शन चक्र" : lang === "bn" ? "সুদর্শন চক্র" : "Sudarshana Chakra";

  return (
    <div>
      <div className="no-print" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
        <div style={{ fontSize: 12, color: "#444" }}>
          {lang === "hi"
            ? "बाहरी चक्र: लग्न · मध्य चक्र: चन्द्र · भीतरी चक्र: सूर्य"
            : lang === "bn"
              ? "বাইরের চক্র: লগ্ন · মধ্য চক্র: চন্দ্র · ভেতরের চক্র: রবি"
              : "Outer Ring: Lagna · Middle Ring: Chandra · Inner Ring: Surya"}
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          <button
            className={`btn btn-sm ${shape === "square" ? "btn-active" : ""}`}
            onClick={() => setShape("square")}
          >
            Square (Aryabhatt)
          </button>
          <button
            className={`btn btn-sm ${shape === "circle" ? "btn-active" : ""}`}
            onClick={() => setShape("circle")}
          >
            Circular (3-Ring)
          </button>
        </div>
      </div>

      {shape === "circle" ? (
        <SudarshanaChakra data={data} size={360} title={titleText} />
      ) : (
        <div style={{ textAlign: "center" }}>
          <div style={{ color: "#D84315", fontWeight: 700, fontSize: 14.5, marginBottom: 8 }}>
            {titleText}
          </div>
          <svg
            viewBox="0 0 440 440"
            width="100%"
            style={{ maxWidth: size, display: "block", margin: "0 auto" }}
            role="img"
            aria-label={titleText}
          >
            {/* Outer Green & Red Frames */}
            <rect x="2" y="2" width="436" height="436" fill="#FFFFFF" stroke="#1B7F3A" strokeWidth="4" />
            <rect x="10" y="10" width="420" height="420" fill="#FFFFFF" stroke="#C62828" strokeWidth="1.5" />

            {/* 3 Concentric Rings x 12 Houses */}
            {Array.from({ length: 12 }, (_, h) => {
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
                    const g = getSquareRingHouseGeometry(C, h0, ring.rIn, ring.rOut, h);
                    const isCornerTriangle = h !== 0 && h !== 3 && h !== 6 && h !== 9;
                    const lineStep = pls.length >= 4 ? 9 : 10.5;
                    const fontSize = isCornerTriangle && ring.rIn === h0 ? 7.8 : pls.length >= 3 ? 8.3 : 9.2;
                    const pCenterY =
                      isCornerTriangle && ring.rIn === h0
                        ? g.cy
                        : g.cy + (h === 0 || h === 6 ? (h === 0 ? -4 : 4) : 0);

                    return (
                      <g key={ring.key}>
                        <polygon
                          points={g.points}
                          fill={isHot ? "#FFF8E1" : "#FFFFFF"}
                          stroke="#C62828"
                          strokeWidth="1"
                        />
                        <text
                          x={g.rx}
                          y={g.ry}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize="8.5"
                          fontWeight="700"
                          fill={RASHI_LORD_COLORS[rashi]}
                        >
                          {rashi + 1}
                        </text>
                        {pls.map((pl, pi) => {
                          const cols = pls.length > 3 && !isCornerTriangle ? 2 : 1;
                          const row = Math.floor(pi / cols);
                          const col = pi % cols;
                          const rows = Math.ceil(pls.length / cols);
                          const xOff = cols === 2 ? (col === 0 ? -15 : 15) : 0;
                          const yOff = (row - (rows - 1) / 2) * lineStep;
                          if (planetVisual === "orb") {
                            const r = pls.length >= 4 ? 5.2 : 6.2;
                            return (
                              <g key={pl.id}>
                                <circle
                                  cx={g.cx + xOff}
                                  cy={pCenterY + yOff}
                                  r={r}
                                  fill={pl.color}
                                  stroke="#FFFFFF"
                                  strokeWidth="0.7"
                                />
                                <text
                                  x={g.cx + xOff}
                                  y={pCenterY + yOff + 0.4}
                                  textAnchor="middle"
                                  dominantBaseline="middle"
                                  fontSize={pls.length >= 4 ? 5 : 5.8}
                                  fontWeight="800"
                                  fill="#FFFFFF"
                                >
                                  {pl.abbr}
                                </text>
                              </g>
                            );
                          }
                          return (
                            <text
                              key={pl.id}
                              x={g.cx + xOff}
                              y={pCenterY + yOff}
                              textAnchor="middle"
                              dominantBaseline="middle"
                              fontSize={planetVisual === "glyph" ? fontSize + 1.5 : fontSize}
                              fontWeight="700"
                              fill={pl.color}
                            >
                              {pl.label}
                            </text>
                          );
                        })}
                        <title>{`${ring.key} H${h + 1} · Sign ${rashi + 1}: ${pls.map((x) => x.id).join(", ") || "Empty"}`}</title>
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* Center Om Square */}
            <rect
              x={C - h0}
              y={C - h0}
              width={h0 * 2}
              height={h0 * 2}
              fill="#FFFFFF"
              stroke="#C62828"
              strokeWidth="1.4"
            />
            <text
              x={C}
              y={C + 2}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="30"
              fontWeight="700"
              fill="#C62828"
            >
              ॐ
            </text>
          </svg>
        </div>
      )}
    </div>
  );
};
