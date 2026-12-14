import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, ListOrdered, Printer } from "lucide-react";
import type { BirthData, ChartCalculationResponse, DivisionalChart } from "../../types/jyotish";
import { localizeDignity, type AppLang } from "../../utils/i18n";
import { getSavThresholds } from "../../utils/lifeInsights";
import { build12HousePhaladesh, buildClassicalRemediesAndGuardrails } from "../../utils/phaladesh";
import { EastIndianChart } from "../charts/EastIndianChart";
import { PlanetHouseDrawer, type ReadingDrawerTarget } from "../PlanetHouseDrawer";
import { SouthIndianChart } from "../charts/SouthIndianChart";
import { WesternWheelChart } from "../charts/WesternWheelChart";
import { AryabhattDashaBooklet } from "./AryabhattDashaBooklet";
import {
  Page13TransitsAndSadeSati,
  Page14MatchingPatrika,
  Page15VarshaphalaAndRemedies,
} from "./AryabhattExtraPages";
import { AryabhattKundliChart } from "./AryabhattKundliChart";
import { AryabhattSudarshanaChart } from "./AryabhattSudarshanaChart";
import {
  buildRotatedChart,
  formatAryaPlanet,
  formatAryaRashi,
  formatAryaRashiAbbr,
  formatBalanceDasha,
  formatDmyDate,
  formatSpeedDms,
  getPlanetColor,
  type PlanetVisualStyle,
  RASHI_LORD_COLORS,
} from "./aryabhattTheme";

interface Props {
  data: ChartCalculationResponse;
  birth: BirthData;
  savedCharts?: BirthData[];
  lang: AppLang;
  onUpdateBirth: (next: BirthData) => void;
  onSwitchToUpkar: () => void;
}

type KundliSubStyle = "lotus" | "straight" | "east" | "south" | "western";
type FontScale = "normal" | "large" | "xlarge";

const TOTAL_PAGES = 15;
const DEFAULT_PAGE_ORDER = Array.from({ length: TOTAL_PAGES }, (_, i) => i + 1);

const PAGE_LABELS: Record<AppLang, string[]> = {
  en: [
    "1. Birth & Panchanga",
    "2. Avakahada & Tara",
    "3. Graha & Lagna",
    "4. Avastha & Jaimini",
    "5. Chandra & Chalit",
    "6. Sudarshana",
    "7. Mahadasha (3×3)",
    "8. Pratyantardasha",
    "9. Shodashvarga",
    "10. Ashtakavarga & Bala",
    "11. KP Paddhati",
    "12. Yogas & Phaladesh",
    "13. Transits & Sade Sati",
    "14. Kundli Matching",
    "15. Varshaphala & Remedies",
  ],
  hi: [
    "1. जन्म विवरण",
    "2. अवहकड़ा / तारा",
    "3. ग्रह व लग्न",
    "4. अवस्था व कारकांश",
    "5. चन्द्र / चलित",
    "6. सुदर्शन चक्र",
    "7. महादशा (3×3)",
    "8. प्रत्यन्तर दशा",
    "9. षोडशवर्ग",
    "10. अष्टकवर्ग व बल",
    "11. कृष्णमूर्ति",
    "12. योग व फलादेश",
    "13. गोचर व साढ़ेसाती",
    "14. कुण्डली मिलान",
    "15. वर्षफल व उपाय",
  ],
  bn: [
    "1. জন্ম বিবরণ",
    "2. অবহকড়া / তারা",
    "3. গ্রহ ও লগ্ন",
    "4. অবস্থা ও জৈমিনি",
    "5. চন্দ্র / চলিত",
    "6. সুদর্শন চক্র",
    "7. মহাদশা (৩×৩)",
    "8. প্রত্যন্তর দশা",
    "9. ষোড়শবর্গ",
    "10. অষ্টকবর্গ ও বল",
    "11. কৃষ্ণমূর্তি",
    "12. যোগ ও ফলাদেশ",
    "13. গোচর ও সাড়েসাতি",
    "14. কুণ্ডলী মিলন",
    "15. বর্ষফল ও প্রতিকার",
  ],
};

function fmtCoord(val: number, posDir: string, negDir: string): string {
  const dir = val >= 0 ? posDir : negDir;
  const abs = Math.abs(val);
  const d = Math.floor(abs);
  const mf = (abs - d) * 60;
  const m = Math.floor(mf);
  const s = Math.round((mf - m) * 60);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d}°${p(m)}'${p(s === 60 ? 0 : s)}" ${dir}`;
}

function fmtTz(tz: number): string {
  const sign = tz >= 0 ? "+" : "-";
  const abs = Math.abs(tz);
  const h = Math.floor(abs);
  const m = Math.round((abs - h) * 60);
  return `${sign}${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

const pad2 = (n: number) => String(n).padStart(2, "0");

export const AryabhattWorkspace: React.FC<Props> = ({
  data,
  birth,
  savedCharts = [],
  lang,
  onUpdateBirth,
  onSwitchToUpkar,
}) => {
  const [page, setPage] = useState<number>(1);
  const [pageInput, setPageInput] = useState<string>("1");
  const [viewAllPages, setViewAllPages] = useState<boolean>(false);
  const [fontScale, setFontScale] = useState<FontScale>(() => {
    const saved = localStorage.getItem("upkar_arya_font");
    return saved === "large" || saved === "xlarge" ? saved : "normal";
  });
  const [kundliStyle, setKundliStyle] = useState<KundliSubStyle>("lotus");
  const [planetVisual, setPlanetVisual] = useState<PlanetVisualStyle>(() => {
    const saved = localStorage.getItem("upkar_arya_pvis");
    return saved === "abbr" || saved === "glyph" || saved === "orb" ? saved : "text";
  });
  const [pageOrder, setPageOrder] = useState<number[]>(DEFAULT_PAGE_ORDER);
  const [disabledPages, setDisabledPages] = useState<number[]>([]);
  const [showSequencer, setShowSequencer] = useState<boolean>(false);
  const [selectedBavPlanet, setSelectedBavPlanet] = useState<string>("Jupiter");
  const [drawerTarget, setDrawerTarget] = useState<ReadingDrawerTarget | null>(null);

  useEffect(() => {
    localStorage.setItem("upkar_arya_pvis", planetVisual);
  }, [planetVisual]);

  useEffect(() => {
    setPageInput(String(page));
  }, [page]);

  useEffect(() => {
    localStorage.setItem("upkar_arya_font", fontScale);
  }, [fontScale]);

  const handlePrintPatrika = () => {
    document.body.classList.add("printing-aryabhatt");
    const cleanup = () => {
      document.body.classList.remove("printing-aryabhatt");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
    setTimeout(cleanup, 1200);
  };

  const goPage = (p: number) => {
    const clamped = Math.max(1, Math.min(TOTAL_PAGES, p));
    setPage(clamped);
    setViewAllPages(false);
  };

  const renderKundli = (chart: DivisionalChart, title: string, sav?: number[], size = 315) => {
    if (kundliStyle === "lotus" || kundliStyle === "straight") {
      return (
        <AryabhattKundliChart
          chart={chart}
          lang={lang}
          title={title}
          sav={sav}
          size={size}
          variant={kundliStyle}
          planetVisual={planetVisual}
        />
      );
    }
    return (
      <div style={{ textAlign: "center" }}>
        <div style={{ color: "#D84315", fontWeight: 700, fontSize: 13.5, marginBottom: 6 }}>
          {title}
        </div>
        <div className="arya-alt-chart">
          {kundliStyle === "east" ? (
            <EastIndianChart chart={chart} sav={sav} size={size} />
          ) : kundliStyle === "south" ? (
            <SouthIndianChart chart={chart} sav={sav} size={size} />
          ) : (
            <WesternWheelChart chart={chart} sav={sav} size={size} />
          )}
        </div>
      </div>
    );
  };

  const phaladesh = useMemo(() => build12HousePhaladesh(data, lang), [data, lang]);
  const classicalSynthesis = useMemo(() => buildClassicalRemediesAndGuardrails(data, lang), [data, lang]);

  const birthDateFmt = `${pad2(birth.day)}/${pad2(birth.month)}/${birth.year}`;
  const birthTimeFmt = `${pad2(birth.hour)}:${pad2(birth.minute)}:${pad2(birth.second)}`;
  const invocationText =
    lang === "hi"
      ? "॥ ॐ श्री गणेशाय नमः ॥"
      : lang === "bn"
        ? "॥ ওঁ শ্রী গণেশায় নমঃ ॥"
        : "|| OM SHRI GANESHAYA NAMAH ||";

  const renderPageContent = (pNum: number) => {
    switch (pNum) {
      case 1:
        return <Page1Birth data={data} birth={birth} lang={lang} />;
      case 2:
        return <Page2Chakras data={data} lang={lang} />;
      case 3:
        return <Page3GrahaAndLagna data={data} lang={lang} renderKundli={renderKundli} onInspectPlanet={(id) => setDrawerTarget({ type: "planet", planetId: id })} />;
      case 4:
        return <Page4AvasthaAndJaimini data={data} lang={lang} renderKundli={renderKundli} />;
      case 5:
        return <Page5ChandraAndChalit data={data} lang={lang} renderKundli={renderKundli} />;
      case 6:
        return <AryabhattSudarshanaChart data={data} lang={lang} size={420} planetVisual={planetVisual} />;
      case 7:
        return <AryabhattDashaBooklet data={data} lang={lang} initialMode="mahadasha" />;
      case 8:
        return <AryabhattDashaBooklet data={data} lang={lang} initialMode="pratyantar" />;
      case 9:
        return <Page9Shodashvarga data={data} lang={lang} renderKundli={renderKundli} />;
      case 10:
        return (
          <Page10AshtakavargaAndBala
            data={data}
            lang={lang}
            selectedBavPlanet={selectedBavPlanet}
            onSelectBavPlanet={setSelectedBavPlanet}
          />
        );
      case 11:
        return <Page11KpPaddhati data={data} lang={lang} />;
      case 12:
        return (
          <Page12YogasAndPhaladesh
            data={data}
            lang={lang}
            phaladesh={phaladesh}
            synthesis={classicalSynthesis}
            onInspectHouse={(h) => setDrawerTarget({ type: "house", house: h })}
          />
        );
      case 13:
        return <Page13TransitsAndSadeSati data={data} birth={birth} lang={lang} />;
      case 14:
        return <Page14MatchingPatrika birth={birth} savedCharts={savedCharts} lang={lang} />;
      case 15:
        return (
          <Page15VarshaphalaAndRemedies
            data={data}
            birth={birth}
            lang={lang}
            synthesis={classicalSynthesis}
            renderKundli={renderKundli}
          />
        );
      default:
        return null;
    }
  };

  const renderPatrikaSheet = (pNum: number, addBreak = false) => (
    <section
      key={`sheet-${pNum}`}
      className={`arya-sheet font-${fontScale}${addBreak ? " arya-page-break" : ""}`}
    >
      <div className="arya-sheet-inner">
        <div className="arya-invocation">{invocationText}</div>
        <div className="arya-name-box">
          <div className="arya-name-title">{birth.name}</div>
          <div className="arya-name-sub">
            {birthDateFmt} · {birthTimeFmt} · {birth.place}
          </div>
        </div>

        <div className="arya-page-body">{renderPageContent(pNum)}</div>

        <div className="arya-sheet-footer">
          <span>Upkar Astrology · Aryabhatt Classic Patrika</span>
          <span>
            {lang === "hi" ? `पृष्ठ ${pNum} / ${TOTAL_PAGES}` : lang === "bn" ? `পৃষ্ঠা ${pNum} / ${TOTAL_PAGES}` : `Page ${pNum} of ${TOTAL_PAGES}`}
          </span>
        </div>
      </div>
    </section>
  );

  const pageLabels = PAGE_LABELS[lang];

  return (
    <div className="arya-shell">
      {/* Classic Aryabhatt Page Control Toolbar */}
      <div className="arya-toolbar no-print">
        <div className="arya-toolbar-row">
          <div className="arya-pager">
            <span style={{ fontWeight: 700, fontSize: 12 }}>Page No.</span>
            <input
              type="number"
              min={1}
              max={TOTAL_PAGES}
              value={pageInput}
              onChange={(e) => {
                setPageInput(e.target.value);
                const val = Number(e.target.value);
                if (val >= 1 && val <= TOTAL_PAGES) {
                  setPage(val);
                  setViewAllPages(false);
                }
              }}
              aria-label="Page Number"
              className="arya-page-input"
            />
            <button
              className="btn btn-sm"
              disabled={viewAllPages || page <= 1}
              onClick={() => goPage(page - 1)}
            >
              <ChevronLeft size={13} /> Previous
            </button>
            <button
              className="btn btn-sm"
              disabled={viewAllPages || page >= TOTAL_PAGES}
              onClick={() => goPage(page + 1)}
            >
              Next <ChevronRight size={13} />
            </button>
            <button
              className={`btn btn-sm ${viewAllPages ? "btn-active" : ""}`}
              onClick={() => setViewAllPages((v) => !v)}
              title="Toggle single page vs continuous 12-page booklet"
            >
              All Pages
            </button>
          </div>

          <div className="arya-controls">
            <div className="arya-seg" title="Adjust Patrika text size">
              <button
                className={fontScale === "normal" ? "active" : ""}
                onClick={() => setFontScale("normal")}
              >
                A
              </button>
              <button
                className={fontScale === "large" ? "active" : ""}
                onClick={() => setFontScale("large")}
              >
                A+
              </button>
              <button
                className={fontScale === "xlarge" ? "active" : ""}
                onClick={() => setFontScale("xlarge")}
              >
                A++
              </button>
            </div>

            <div className="arya-seg" title="Kundli Frame Style">
              {(
                [
                  ["lotus", "Lotus"],
                  ["straight", "North"],
                  ["east", "East"],
                  ["south", "South"],
                  ["western", "Western"],
                ] as [KundliSubStyle, string][]
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  className={kundliStyle === k ? "active" : ""}
                  onClick={() => setKundliStyle(k)}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="arya-seg" title="Planet Visual Style">
              {(
                [
                  ["text", "Text"],
                  ["abbr", "2-Let"],
                  ["glyph", "Glyph"],
                  ["orb", "Orb"],
                ] as [PlanetVisualStyle, string][]
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  className={planetVisual === k ? "active" : ""}
                  onClick={() => setPlanetVisual(k)}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <button
              className={`btn btn-sm ${showSequencer ? "btn-active" : ""}`}
              onClick={() => setShowSequencer((v) => !v)}
              title="Customize print/view page sequence"
            >
              <ListOrdered size={13} /> Page Order
            </button>

            <span
              className="btn btn-sm btn-active"
              style={{ cursor: "default", pointerEvents: "none" }}
              title="Aryabhatt 6.0 Standard Engine: Lahiri, Mean Nodes, SE 1.50 Delta-T, 360d Cal Dasha, Purnimanta Masa, SAV 386"
            >
              ✓ Aryabhatt Engine
            </span>

            <button className="btn btn-sm btn-primary" onClick={handlePrintPatrika}>
              <Printer size={13} /> Print Patrika
            </button>

            <button className="btn btn-sm" onClick={onSwitchToUpkar} title="Return to Upkar Modern View">
              <ArrowLeft size={13} /> Upkar View
            </button>
          </div>
        </div>

        <div className="arya-page-tabs" role="tablist" aria-label="Patrika Pages">
          {pageLabels.map((lbl, idx) => {
            const pNum = idx + 1;
            const active = !viewAllPages && page === pNum;
            return (
              <button
                key={pNum}
                role="tab"
                aria-selected={active}
                className={`arya-page-tab ${active ? "active" : ""}`}
                onClick={() => goPage(pNum)}
              >
                {lbl}
              </button>
            );
          })}
        </div>

        {showSequencer && (
          <div
            style={{
              padding: "8px 12px",
              borderTop: "1px solid var(--border)",
              background: "var(--bg-surface-2)",
              fontSize: 11.5,
              display: "flex",
              flexWrap: "wrap",
              gap: 6,
              alignItems: "center",
            }}
          >
            <strong>Print / All-Pages Sequence:</strong>
            {pageOrder.map((pNum, idx) => {
              const enabled = !disabledPages.includes(pNum);
              return (
                <span
                  key={pNum}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 3,
                    padding: "2px 6px",
                    borderRadius: 4,
                    border: "1px solid var(--border)",
                    background: enabled ? "var(--bg-surface)" : "transparent",
                    opacity: enabled ? 1 : 0.5,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={() =>
                      setDisabledPages((prev) =>
                        prev.includes(pNum) ? prev.filter((x) => x !== pNum) : [...prev, pNum]
                      )
                    }
                  />
                  <span>P{pNum}</span>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => {
                      const next = [...pageOrder];
                      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                      setPageOrder(next);
                    }}
                    style={{ border: "none", background: "none", cursor: "pointer", padding: "0 2px" }}
                    title="Move Left"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    disabled={idx === pageOrder.length - 1}
                    onClick={() => {
                      const next = [...pageOrder];
                      [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                      setPageOrder(next);
                    }}
                    style={{ border: "none", background: "none", cursor: "pointer", padding: "0 2px" }}
                    title="Move Right"
                  >
                    ›
                  </button>
                </span>
              );
            })}
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setPageOrder(DEFAULT_PAGE_ORDER);
                setDisabledPages([]);
              }}
            >
              Reset
            </button>
          </div>
        )}
      </div>

      {/* Desk & Patrika Sheets */}
      <div className="arya-desk">
        {viewAllPages
          ? pageOrder
              .filter((pNum) => !disabledPages.includes(pNum))
              .map((pNum, idx, arr) => renderPatrikaSheet(pNum, idx < arr.length - 1))
          : renderPatrikaSheet(page, false)}
      </div>
      <PlanetHouseDrawer data={data} target={drawerTarget} lang={lang} onClose={() => setDrawerTarget(null)} />
    </div>
  );
};

/* ==========================================================================
   PAGE 1: JANMA VIVARAN (BIRTH & PANCHANGA)
   ========================================================================== */
const Page1Birth: React.FC<{ data: ChartCalculationResponse; birth: BirthData; lang: AppLang }> = ({
  data,
  birth,
  lang,
}) => {
  const p = data.panchanga;
  const vim = data.dashas[0];
  const balance = formatBalanceDasha(vim?.mahadashas[0], lang, birth.dasha_year_days ?? 360);
  const leftRows: [string, string][] = [
    [lang === "hi" ? "जन्म दिनाँक" : lang === "bn" ? "জন্ম তারিখ" : "Birth Date", `${pad2(birth.day)}/${pad2(birth.month)}/${birth.year}`],
    [lang === "hi" ? "जन्म दिन" : lang === "bn" ? "জন্ম বার" : "Weekday", p.vara],
    [lang === "hi" ? "जन्म समय" : lang === "bn" ? "জন্ম সময়" : "Birth Time", `${pad2(birth.hour)}:${pad2(birth.minute)}:${pad2(birth.second)}`],
    [lang === "hi" ? "जन्म स्थान" : lang === "bn" ? "জন্ম স্থান" : "Birth Place", birth.place],
    [lang === "hi" ? "अक्षांश" : lang === "bn" ? "অক্ষাংশ" : "Latitude", fmtCoord(birth.latitude, "N", "S")],
    [lang === "hi" ? "रेखांश" : lang === "bn" ? "দ্রাঘিমাংশ" : "Longitude", fmtCoord(birth.longitude, "E", "W")],
    [lang === "hi" ? "समय क्षेत्र" : lang === "bn" ? "টাইম জোন" : "Time Zone", `UTC ${fmtTz(birth.tz_offset)}`],
    [lang === "hi" ? "सूर्योदय" : lang === "bn" ? "সূর্যোদয়" : "Sunrise", p.sunrise],
    [lang === "hi" ? "सूर्यास्त" : lang === "bn" ? "সূর্যাস্ত" : "Sunset", p.sunset],
    [lang === "hi" ? "दिनमान" : lang === "bn" ? "দিনমান" : "Day Duration", p.day_duration],
    [lang === "hi" ? "अयनांश" : lang === "bn" ? "অয়নাংশ" : "Ayanamsha", `${birth.ayanamsha} (${p.ayanamsha_dms})`],
    [lang === "hi" ? "लग्न" : lang === "bn" ? "লগ্ন" : "Lagna", `${formatAryaRashi(data.lagna.rashi, lang)} ${data.lagna.dms}`],
  ];

  const rightRows: [string, string][] = [
    [lang === "hi" ? "संवत्सर" : lang === "bn" ? "সংবৎসর" : "Samvatsara", p.samvatsara],
    [lang === "hi" ? "मास" : lang === "bn" ? "মাস" : "Lunar Masa", p.masa],
    [lang === "hi" ? "पक्ष" : lang === "bn" ? "পক্ষ" : "Paksha", p.paksha],
    [lang === "hi" ? "जन्म तिथि" : lang === "bn" ? "জন্ম তিথি" : "Tithi", `${p.tithi_name} (${p.tithi_percent_left}% left)`],
    [lang === "hi" ? "जन्म नक्षत्र" : lang === "bn" ? "জন্ম নক্ষত্র" : "Nakshatra", `${p.nakshatra_name} P-${p.nakshatra_pada} (${formatAryaPlanet(p.nakshatra_lord, lang)})`],
    [lang === "hi" ? "योग" : lang === "bn" ? "যোগ" : "Yoga", p.yoga_name],
    [lang === "hi" ? "करण" : lang === "bn" ? "করণ" : "Karana", p.karana_name],
    [lang === "hi" ? "होरा स्वामी" : lang === "bn" ? "হোরা অধিপতি" : "Hora Lord", formatAryaPlanet(p.hora_lord, lang)],
    [lang === "hi" ? "राहु काल" : lang === "bn" ? "রাহু কাল" : "Rahu Kaal", p.rahu_kaal],
    [lang === "hi" ? "अभिजित मुहूर्त" : lang === "bn" ? "অভিজিৎ মুহূর্ত" : "Abhijit Muhurta", p.abhijit_muhurta],
    [lang === "hi" ? "गुलिक काल" : lang === "bn" ? "গুলিক কাল" : "Gulika Kaal", p.gulika_kaal],
    [lang === "hi" ? "भोग्य दशा" : lang === "bn" ? "ভোগ্য দশা" : "Dasha Balance", balance],
  ];

  return (
    <div>
      <div className="arya-section-title">
        {lang === "hi" ? "जन्म विवरण एवं पंचांग" : lang === "bn" ? "জন্ম বিবরণ ও পঞ্চাঙ্গ" : "Janma Vivaran & Panchanga"}
      </div>
      <table className="arya-table">
        <tbody>
          {leftRows.map(([lk, lv], i) => {
            const [rk, rv] = rightRows[i];
            return (
              <tr key={lk}>
                <td className="arya-kv-k">{lk}</td>
                <td className="arya-kv-v">{lv}</td>
                <td className="arya-kv-k">{rk}</td>
                <td className="arya-kv-v">{rv}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

/* ==========================================================================
   PAGE 2: GHATAK CHAKRA, AVAKAHADA CHAKRA & 9-TARA CHAKRA
   ========================================================================== */
const Page2Chakras: React.FC<{ data: ChartCalculationResponse; lang: AppLang }> = ({ data, lang }) => {
  const cc = data.classical_chakras;
  if (!cc) {
    return (
      <div style={{ border: "1.5px solid #111", padding: 14, textAlign: "center" }}>
        Classical Chakras unavailable for this calculation payload. Recalculate chart to populate Avakahada, Ghatak &amp; 9-Tara tables.
      </div>
    );
  }
  const av = cc.avakahada;
  const gh = cc.ghatak;
  const vim = data.dashas[0];
  const bhogya = formatBalanceDasha(vim?.mahadashas[0], lang, data.birth_data.dasha_year_days ?? 360);

  const ghatakRows: [string, string][] = [
    ["Rashi", gh.rashi],
    ["Masa", gh.masa],
    ["Tithi", gh.tithi],
    ["Vara", gh.vara],
    ["Nakshatra", gh.nakshatra],
    ["Yoga", gh.yoga],
    ["Karana", gh.karana],
    ["Prahara", gh.prahara],
    ["Lagna", gh.lagna],
    ["Sun (Rashi)", formatAryaRashi(data.planets[0]?.rashi ?? 0, lang)],
    ["Moon (Rashi)", formatAryaRashi(data.planets[1]?.rashi ?? 0, lang)],
    ["Lagna Deg", data.lagna.dms],
  ];

  const avakahadaRows: [string, string][] = [
    ["Lagna Lord", formatAryaPlanet(av.lagna_lord, lang)],
    ["Rashi Lord", formatAryaPlanet(av.rashi_lord, lang)],
    ["Nakshatra-Pada", av.nakshatra_pada],
    ["Nakshatra Lord", formatAryaPlanet(av.nakshatra_lord, lang)],
    ["Gana", av.gana],
    ["Yoni", av.yoni],
    ["Nadi", av.nadi],
    ["Varna", av.varna],
    ["Vashya", av.vashya],
    ["Tatva", av.tatva],
    ["Paya (Rashi / Nak)", `${av.paya_rashi} / ${av.paya_nakshatra}`],
    ["Namakshar", av.namakshar],
    ["Bhayat / Bhabhog", `${av.bhayat} / ${av.bhabhog}`],
    ["Bhogya Dasha", bhogya],
  ];

  const maxRows = Math.max(ghatakRows.length, avakahadaRows.length);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div>
        <table className="arya-table">
          <thead>
            <tr>
              <th colSpan={2} style={{ textAlign: "center", width: "50%" }}>
                {lang === "hi" ? "घात चक्र" : lang === "bn" ? "ঘাত চক্র" : "Ghatak Chakra"}
              </th>
              <th colSpan={2} style={{ textAlign: "center", width: "50%" }}>
                {lang === "hi" ? "अवहकड़ा चक्र" : lang === "bn" ? "অবহকড়া চক্র" : "Avakahada Chakra"}
              </th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: maxRows }, (_, i) => {
              const g = ghatakRows[i];
              const a = avakahadaRows[i];
              return (
                <tr key={i}>
                  <td className="arya-kv-k">{g ? g[0] : ""}</td>
                  <td className="arya-kv-v">{g ? g[1] : ""}</td>
                  <td className="arya-kv-k">{a ? a[0] : ""}</td>
                  <td className="arya-kv-v">{a ? a[1] : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 9-Tara Chakra Grid */}
      <div>
        <div className="arya-section-title">
          {lang === "hi" ? "तारा चक्र (जन्म नक्षत्र से)" : lang === "bn" ? "তারা চক্র (জন্ম নক্ষত্র থেকে)" : "9-Tara Chakra (from Janma Nakshatra)"}
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="arya-table">
            <thead>
              <tr>
                {cc.tara.map((tr) => (
                  <th
                    key={tr.tara_number}
                    style={{
                      textAlign: "center",
                      background: tr.favorable ? "#F1F8E9" : "#FFF8E1",
                      color: tr.favorable ? "#1B5E20" : "#B71C1C",
                    }}
                  >
                    {tr.tara_name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[0, 1, 2].map((cycleIdx) => (
                <tr key={cycleIdx}>
                  {cc.tara.map((tr) => (
                    <td key={tr.tara_number} style={{ textAlign: "center", fontSize: 11.5 }}>
                      {tr.nakshatras[cycleIdx] || "—"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ==========================================================================
   PAGE 3: NIRAYANA GRAHA STHITI & LAGNA + NAVAMSHA KUNDLIS
   ========================================================================== */
const Page3GrahaAndLagna: React.FC<{
  data: ChartCalculationResponse;
  lang: AppLang;
  renderKundli: (chart: DivisionalChart, title: string, sav?: number[], size?: number) => React.ReactNode;
  onInspectPlanet: (planetId: string) => void;
}> = ({ data, lang, renderKundli, onInspectPlanet }) => {
  const rows = [data.lagna, ...data.planets];
  const d1 = data.vargas[0];
  const d9 = data.vargas.find((v) => v.code === "D9") || data.vargas[8] || d1;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div>
        <div className="arya-section-title">
          {lang === "hi" ? "निरयण ग्रह स्पष्ट एवं ग्रहों की स्थिति" : lang === "bn" ? "নিরয়ণ গ্রহ স্ফুট ও অবস্থান" : "Nirayana Graha Sthiti (Planetary Longitudes)"}
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="arya-table">
            <thead>
              <tr>
                <th>{lang === "hi" ? "ग्रह" : lang === "bn" ? "গ্রহ" : "Planet"}</th>
                <th>{lang === "hi" ? "राशि" : lang === "bn" ? "রাশি" : "Rashi"}</th>
                <th>{lang === "hi" ? "अंश" : lang === "bn" ? "অংশ" : "Degree"}</th>
                <th>{lang === "hi" ? "गति" : lang === "bn" ? "গতি" : "Speed"}</th>
                <th>{lang === "hi" ? "नक्षत्र" : lang === "bn" ? "নক্ষত্র" : "Nakshatra"}</th>
                <th style={{ textAlign: "center" }}>{lang === "hi" ? "चरण" : lang === "bn" ? "চরণ" : "Pada"}</th>
                <th>{lang === "hi" ? "स्वामी" : lang === "bn" ? "স্বামী" : "Lord"}</th>
                <th>{lang === "hi" ? "स्थिति" : lang === "bn" ? "অবস্থা" : "Dignity"}</th>
                <th style={{ textAlign: "center" }}>{lang === "hi" ? "अस्त" : lang === "bn" ? "অস্ত" : "Combust"}</th>
                <th style={{ textAlign: "center" }}>{lang === "hi" ? "वक्री/मार्गी" : lang === "bn" ? "বক্রী/মার্গী" : "Motion"}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((pl) => {
                const color = getPlanetColor(pl.abbr || pl.id);
                const isLagna = pl.abbr === "As";
                const motionText = isLagna
                  ? "—"
                  : pl.retrograde
                    ? lang === "hi" ? "वक्री" : lang === "bn" ? "বক্রী" : "Retro"
                    : lang === "hi" ? "मार्गी" : lang === "bn" ? "মার্গী" : "Direct";
                const combustText = isLagna
                  ? "—"
                  : pl.combust
                    ? lang === "hi" ? "अस्त" : lang === "bn" ? "অস্ত" : "Combust"
                    : "—";
                return (
                  <tr
                    key={pl.id}
                    onClick={() => {
                      if (!isLagna) onInspectPlanet(pl.id);
                    }}
                    style={{
                      color,
                      fontWeight: pl.abbr === "Sa" ? 700 : 600,
                      cursor: isLagna ? "default" : "pointer",
                    }}
                    title={isLagna ? undefined : "Click for plain-language planet reading"}
                  >
                    <td>{formatAryaPlanet(pl.abbr || pl.id, lang)}</td>
                    <td>{formatAryaRashi(pl.rashi, lang)}</td>
                    <td className="mono">{pl.dms}</td>
                    <td className="mono">{isLagna ? "—" : formatSpeedDms(pl.speed)}</td>
                    <td>{pl.nakshatra_name}</td>
                    <td style={{ textAlign: "center" }}>{pl.pada}</td>
                    <td>{formatAryaPlanet(pl.nakshatra_lord, lang)}</td>
                    <td>{isLagna ? "—" : localizeDignity(pl.dignity, lang)}</td>
                    <td style={{ textAlign: "center" }}>{combustText}</td>
                    <td style={{ textAlign: "center" }}>{motionText}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div style={{ textAlign: "center", fontSize: 12, marginTop: 6, color: "#333" }}>
          {data.birth_data.ayanamsha} Ayanamsha: <strong className="mono">{data.panchanga.ayanamsha_dms}</strong> ·{" "}
          Nodes: <strong>{data.birth_data.node_type}</strong>
        </div>
      </div>

      <div className="arya-varga-grid">
        {renderKundli(d1, lang === "hi" ? "लग्न कुण्डली (D-1)" : lang === "bn" ? "লগ্ন কুণ্ডলী (D-1)" : "Lagna Kundli (D-1)")}
        {renderKundli(d9, lang === "hi" ? "नवमांश कुण्डली (D-9)" : lang === "bn" ? "নবাংশ কুণ্ডলী (D-9)" : "Navamsha Kundli (D-9)")}
      </div>
    </div>
  );
};

/* ==========================================================================
   PAGE 4: KARAKATVA, AVASTHAS & KARAKAMSHA / SWAMSHA KUNDLIS
   ========================================================================== */
const Page4AvasthaAndJaimini: React.FC<{
  data: ChartCalculationResponse;
  lang: AppLang;
  renderKundli: (chart: DivisionalChart, title: string, sav?: number[], size?: number) => React.ReactNode;
}> = ({ data, lang, renderKundli }) => {
  const d1 = data.vargas[0];
  const d9 = data.vargas.find((v) => v.code === "D9") || d1;
  const kkChart = buildRotatedChart(d1, data.jaimini.karakamsa_rashi, "KK", "Karakamsha", "Karakamsha");
  const swChart = buildRotatedChart(d9, data.jaimini.karakamsa_rashi, "SW", "Swamsha", "Swamsha");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div>
        <div className="arya-section-title">
          {lang === "hi" ? "ग्रह कारकत्व एवं अवस्था" : lang === "bn" ? "গ্রহ কারকত্ব ও অবস্থা" : "Graha Karakatva & Planetary Avasthas"}
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="arya-table">
            <thead>
              <tr>
                <th>Planet</th>
                <th>Chara Karaka</th>
                <th>Baladi</th>
                <th>Jagradadi</th>
                <th>Deeptadi</th>
                <th>Lajjitadi</th>
                <th>Shayanadi</th>
              </tr>
            </thead>
            <tbody>
              {data.planets.map((pl) => {
                const av = data.avasthas?.find((a) => a.planet === pl.name);
                const color = getPlanetColor(pl.abbr || pl.id);
                return (
                  <tr key={pl.id} style={{ color, fontWeight: 600 }}>
                    <td>{formatAryaPlanet(pl.abbr || pl.id, lang)}</td>
                    <td>{pl.karaka || "—"}</td>
                    <td>{av?.baladi || "—"}</td>
                    <td>{av?.jagradadi || "—"}</td>
                    <td>{av?.deeptadi || "—"}</td>
                    <td>{av?.lajjitadi || "—"}</td>
                    <td>{av?.shayanadi || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="arya-varga-grid">
        {renderKundli(kkChart, lang === "hi" ? "कारकांश कुण्डली" : lang === "bn" ? "কারকাংশ কুণ্ডলী" : "Karakamsha Kundli")}
        {renderKundli(swChart, lang === "hi" ? "स्वांश कुण्डली" : lang === "bn" ? "স্বাংশ কুণ্ডলী" : "Swamsha Kundli")}
      </div>

      <div>
        <div className="arya-section-title">Arudha Padas (AL · A2–A11 · UL) — AK: {formatAryaPlanet(data.jaimini.atmakaraka, lang)}</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>
          {data.jaimini.arudhas.map((a) => (
            <span
              key={a.code}
              style={{
                border: "1px solid #333",
                padding: "3px 8px",
                fontSize: 11.5,
                background: a.house_num === 1 || a.house_num === 12 ? "#FFF8E1" : "#FFFFFF",
              }}
            >
              <strong>{a.code}</strong>: {formatAryaRashi(a.rashi, lang)} (H{a.house_from_lagna})
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ==========================================================================
   PAGE 5: CHANDRA, SURYA & NIRAYANA BHAVA CHALIT
   ========================================================================== */
const Page5ChandraAndChalit: React.FC<{
  data: ChartCalculationResponse;
  lang: AppLang;
  renderKundli: (chart: DivisionalChart, title: string, sav?: number[], size?: number) => React.ReactNode;
}> = ({ data, lang, renderKundli }) => {
  const d1 = data.vargas[0];
  const moonRashi = data.planets.find((p) => p.id === "Moon")?.rashi ?? data.lagna.rashi;
  const sunRashi = data.planets.find((p) => p.id === "Sun")?.rashi ?? data.lagna.rashi;
  const chandraChart = buildRotatedChart(d1, moonRashi, "CH", "Chandra", "Chandra");
  const suryaChart = buildRotatedChart(d1, sunRashi, "SU", "Surya", "Surya");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="arya-varga-grid">
        {renderKundli(chandraChart, lang === "hi" ? "चन्द्र कुण्डली" : lang === "bn" ? "চন্দ্র কুণ্ডলী" : "Chandra Kundli")}
        {renderKundli(suryaChart, lang === "hi" ? "सूर्य कुण्डली" : lang === "bn" ? "সূর্য কুণ্ডলী" : "Surya Kundli")}
      </div>

      {data.bhava_chalit && (
        <div className="arya-varga-grid" style={{ alignItems: "start" }}>
          <div style={{ overflowX: "auto" }}>
            <div className="arya-section-title">
              {lang === "hi" ? "निरयण भाव चलित" : lang === "bn" ? "নিরয়ণ ভাব চলিত" : "Nirayana Bhava Chalit (Sripati)"}
            </div>
            <table className="arya-table">
              <thead>
                <tr>
                  <th>Bhava</th>
                  <th>Sandhi</th>
                  <th>Madhya Rashi</th>
                  <th>Deg</th>
                  <th>Planets</th>
                </tr>
              </thead>
              <tbody>
                {data.bhava_chalit.cusps.map((c) => (
                  <tr key={c.house}>
                    <td style={{ fontWeight: 700 }}>{c.house}</td>
                    <td className="mono">{c.sandhi_start_dms}</td>
                    <td style={{ color: RASHI_LORD_COLORS[c.madhya_rashi], fontWeight: 600 }}>
                      {formatAryaRashi(c.madhya_rashi, lang)}
                    </td>
                    <td className="mono">{c.madhya_dms}</td>
                    <td style={{ fontSize: 11.5 }}>{c.planets.map((pl) => formatAryaPlanet(pl, lang)).join(", ") || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {renderKundli(
            data.bhava_chalit.chart,
            lang === "hi" ? "निरयण भाव चलित कुण्डली" : lang === "bn" ? "নিরয়ণ ভাব চলিত কুণ্ডলী" : "Bhava Chalit Kundli"
          )}
        </div>
      )}
    </div>
  );
};

/* ==========================================================================
   PAGE 9: SHODASHVARGA (D1 - D60)
   ========================================================================== */
const Page9Shodashvarga: React.FC<{
  data: ChartCalculationResponse;
  lang: AppLang;
  renderKundli: (chart: DivisionalChart, title: string, sav?: number[], size?: number) => React.ReactNode;
}> = ({ data, renderKundli }) => (
  <div>
    <div className="arya-section-title">Shodashvarga &amp; Divisional Charts (D-1 to D-60)</div>
    <div className="arya-varga-grid">
      {data.vargas.map((v) => (
        <div key={v.code} style={{ breakInside: "avoid" }}>
          {renderKundli(v, v.sanskrit_name, undefined, 290)}
          <div style={{ textAlign: "center", fontSize: 11, color: "#555", marginTop: 3 }}>
            {v.signification}
          </div>
        </div>
      ))}
    </div>
  </div>
);

/* ==========================================================================
   PAGE 10: ASHTAKAVARGA (SAV + PRASTARA BAV + GRAPH) & SHADBALA / BHAVA BALA
   ========================================================================== */
const PAV_CONTRIBUTORS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Lagna"];

const Page10AshtakavargaAndBala: React.FC<{
  data: ChartCalculationResponse;
  lang: AppLang;
  selectedBavPlanet: string;
  onSelectBavPlanet: (planet: string) => void;
}> = ({ data, lang, selectedBavPlanet, onSelectBavPlanet }) => {
  const hasLagnaInSav = Boolean(data.birth_data.sav_include_lagna && data.ashtakavarga.lagna_bav);
  const maxPerSign = hasLagnaInSav ? 64 : 56;
  const prastaraTbl =
    data.ashtakavarga.bav.find((b) => b.planet === selectedBavPlanet) || data.ashtakavarga.bav[0];

  // SVG Bindu Line Chart geometry
  const svgW = 680;
  const svgH = 190;
  const padL = 36;
  const padR = 36;
  const padT = 18;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const yMax = hasLagnaInSav ? 64 : 56;
  const yTicks = hasLagnaInSav ? [0, 8, 16, 24, 32, 40, 48, 56, 64] : [0, 8, 16, 24, 32, 40, 48, 56];

  const savTh = getSavThresholds(data.ashtakavarga.sav_total);
  const savPoints = data.ashtakavarga.sav.map((val, i) => {
    const x = padL + (i + 0.5) * (plotW / 12);
    const y = padT + plotH - (val / yMax) * plotH;
    return { x, y, val };
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Sarvashtakavarga Table */}
      <div>
        <div className="arya-section-title">
          Sarvashtakavarga (SAV Total = {data.ashtakavarga.sav_total})
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="arya-table">
            <thead>
              <tr>
                <th>{lang === "hi" ? "ग्रह" : lang === "bn" ? "গ্রহ" : "Planet"}</th>
                {Array.from({ length: 12 }, (_, r) => (
                  <th key={r} style={{ textAlign: "center", color: RASHI_LORD_COLORS[r] }}>
                    {formatAryaRashiAbbr(r, lang)}
                  </th>
                ))}
                <th style={{ textAlign: "center" }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {data.ashtakavarga.bav.map((row) => (
                <tr key={row.planet}>
                  <td style={{ color: getPlanetColor(row.planet), fontWeight: 700 }}>
                    {formatAryaPlanet(row.planet, lang)}
                  </td>
                  {row.bindus.map((v, i) => (
                    <td key={i} className="mono" style={{ textAlign: "center" }}>
                      {v}
                    </td>
                  ))}
                  <td className="mono" style={{ textAlign: "center", fontWeight: 700 }}>
                    {row.total}
                  </td>
                </tr>
              ))}
              {data.ashtakavarga.lagna_bav && (
                <tr style={{ color: "#444" }}>
                  <td style={{ fontWeight: 700 }}>
                    {formatAryaPlanet("Lagna", lang)} {hasLagnaInSav ? "" : "(ref)"}
                  </td>
                  {data.ashtakavarga.lagna_bav.map((v, i) => (
                    <td key={i} className="mono" style={{ textAlign: "center" }}>
                      {v}
                    </td>
                  ))}
                  <td className="mono" style={{ textAlign: "center", fontWeight: 700 }}>
                    {data.ashtakavarga.lagna_bav.reduce((a, b) => a + b, 0)}
                  </td>
                </tr>
              )}
              <tr style={{ fontWeight: 700, background: "#FFF8E1" }}>
                <td>Shubh (SAV)</td>
                {data.ashtakavarga.sav.map((v, i) => (
                  <td key={i} className="mono" style={{ textAlign: "center", color: v >= savTh.high ? "#1B5E20" : v <= savTh.low ? "#C62828" : "#111" }}>
                    {v}
                  </td>
                ))}
                <td className="mono" style={{ textAlign: "center", color: "#D84315" }}>
                  {data.ashtakavarga.sav_total}
                </td>
              </tr>
              <tr style={{ color: "#555" }}>
                <td>Ashubh</td>
                {data.ashtakavarga.sav.map((v, i) => (
                  <td key={i} className="mono" style={{ textAlign: "center" }}>
                    {maxPerSign - v}
                  </td>
                ))}
                <td className="mono" style={{ textAlign: "center" }}>
                  {maxPerSign * 12 - data.ashtakavarga.sav_total}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* SAV Bindu Line Graph (mirroring Aryabhatt p20) */}
      <div>
        <div className="arya-section-title">Sarvashtakavarga Bindu Graph</div>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} width="100%" style={{ maxWidth: 720, display: "block", margin: "0 auto", border: "1px solid #111", background: "#fff" }}>
          {yTicks.map((t) => {
            const y = padT + plotH - (t / yMax) * plotH;
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#ccc" strokeWidth="1" />
                <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9.5" fill="#333">{t}</text>
                <text x={svgW - padR + 6} y={y + 3} textAnchor="start" fontSize="9.5" fill="#333">{t}</text>
              </g>
            );
          })}
          {/* Average Bindus threshold line (32 with Lagna / 28 without) */}
          <line
            x1={padL}
            y1={padT + plotH - (savTh.avg / yMax) * plotH}
            x2={svgW - padR}
            y2={padT + plotH - (savTh.avg / yMax) * plotH}
            stroke="#D84315"
            strokeDasharray="4 3"
            strokeWidth="1.2"
          />
          {Array.from({ length: 13 }, (_, i) => {
            const x = padL + i * (plotW / 12);
            return <line key={i} x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#ddd" strokeWidth="1" />;
          })}
          <polyline
            fill="none"
            stroke="#1B5E20"
            strokeWidth="2"
            points={savPoints.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(" ")}
          />
          {savPoints.map((pt, i) => (
            <g key={i}>
              <circle cx={pt.x} cy={pt.y} r="3.5" fill={pt.val >= savTh.avg ? "#1B5E20" : "#C62828"} />
              <text x={pt.x} y={pt.y - 7} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#111">
                {pt.val}
              </text>
              <text x={pt.x} y={svgH - 8} textAnchor="middle" fontSize="10" fontWeight="700" fill={RASHI_LORD_COLORS[i]}>
                {formatAryaRashiAbbr(i, lang)}
              </text>
            </g>
          ))}
        </svg>
      </div>

      {/* Individual Planet Prastara BAV Selector */}
      {prastaraTbl?.prastara && prastaraTbl.prastara.length === 8 && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6, marginBottom: 6 }}>
            <span className="arya-section-title" style={{ margin: 0 }}>
              Prastarashtakavarga — {formatAryaPlanet(prastaraTbl.planet, lang)}
            </span>
            <div className="no-print" style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              {data.ashtakavarga.bav.map((b) => (
                <button
                  key={b.planet}
                  className={`btn btn-sm ${prastaraTbl.planet === b.planet ? "btn-active" : ""}`}
                  onClick={() => onSelectBavPlanet(b.planet)}
                >
                  {formatAryaPlanet(b.planet, lang)}
                </button>
              ))}
            </div>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="arya-table">
              <thead>
                <tr>
                  <th>Contributor</th>
                  {Array.from({ length: 12 }, (_, r) => (
                    <th key={r} style={{ textAlign: "center", color: RASHI_LORD_COLORS[r] }}>
                      {formatAryaRashiAbbr(r, lang)}
                    </th>
                  ))}
                  <th style={{ textAlign: "center" }}>Sum</th>
                </tr>
              </thead>
              <tbody>
                {PAV_CONTRIBUTORS.map((c, rIdx) => {
                  const row = prastaraTbl.prastara![rIdx];
                  return (
                    <tr key={c}>
                      <td style={{ color: getPlanetColor(c), fontWeight: 700 }}>{formatAryaPlanet(c, lang)}</td>
                      {row.map((v, cIdx) => (
                        <td key={cIdx} className="mono" style={{ textAlign: "center", fontWeight: v ? 700 : 400, color: v ? "#1B5E20" : "#999" }}>
                          {v ? "1" : "0"}
                        </td>
                      ))}
                      <td className="mono" style={{ textAlign: "center", fontWeight: 700 }}>
                        {row.reduce((a, b) => a + b, 0)}
                      </td>
                    </tr>
                  );
                })}
                <tr style={{ fontWeight: 700, background: "#FFF8E1" }}>
                  <td>Total</td>
                  {prastaraTbl.bindus.map((v, i) => (
                    <td key={i} className="mono" style={{ textAlign: "center" }}>{v}</td>
                  ))}
                  <td className="mono" style={{ textAlign: "center" }}>{prastaraTbl.total}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Shadbala Ledger */}
      <div>
        <div className="arya-section-title">Shadbala (Virupas &amp; Rupas)</div>
        <div style={{ overflowX: "auto" }}>
          <table className="arya-table">
            <thead>
              <tr>
                <th>Planet</th>
                <th>Sthana</th>
                <th>Dig</th>
                <th>Kala</th>
                <th>Chesta</th>
                <th>Naisargika</th>
                <th>Drik</th>
                <th>Total Virupas</th>
                <th>Rupas</th>
                <th>Ratio</th>
                <th>Ishta / Kashta</th>
              </tr>
            </thead>
            <tbody>
              {data.shadbala.map((s) => (
                <tr key={s.planet}>
                  <td style={{ color: getPlanetColor(s.planet), fontWeight: 700 }}>
                    {formatAryaPlanet(s.planet, lang)}
                  </td>
                  <td className="mono">{s.sthana_bala.toFixed(1)}</td>
                  <td className="mono">{s.dig_bala.toFixed(1)}</td>
                  <td className="mono">{s.kala_bala.toFixed(1)}</td>
                  <td className="mono">{s.chesta_bala.toFixed(1)}</td>
                  <td className="mono">{s.naisargika_bala.toFixed(1)}</td>
                  <td className="mono">{s.drik_bala.toFixed(1)}</td>
                  <td className="mono" style={{ fontWeight: 700 }}>{s.total_virupas.toFixed(1)}</td>
                  <td className="mono" style={{ fontWeight: 700 }}>{s.total_rupas.toFixed(2)}</td>
                  <td className="mono" style={{ color: s.ratio >= 1 ? "#1B5E20" : "#C62828", fontWeight: 700 }}>
                    {s.ratio.toFixed(2)}x
                  </td>
                  <td className="mono">{s.ishta_phala.toFixed(1)} / {s.kashta_phala.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bhava Bala Ledger */}
      {data.bhava_bala && data.bhava_bala.length > 0 && (
        <div>
          <div className="arya-section-title">Bhava Bala (12-House Strength)</div>
          <div style={{ overflowX: "auto" }}>
            <table className="arya-table">
              <thead>
                <tr>
                  <th>Bhava</th>
                  <th>Rashi</th>
                  <th>Lord</th>
                  <th>Bhavadhipati</th>
                  <th>Bhava Dig</th>
                  <th>Bhava Drishti</th>
                  <th>Total Virupas</th>
                  <th>Rupas</th>
                  <th>Rank</th>
                </tr>
              </thead>
              <tbody>
                {data.bhava_bala.map((b) => (
                  <tr key={b.house}>
                    <td style={{ fontWeight: 700 }}>H{b.house}</td>
                    <td>{b.rashi_name.split(" ")[0]}</td>
                    <td style={{ color: getPlanetColor(b.lord), fontWeight: 700 }}>{formatAryaPlanet(b.lord, lang)}</td>
                    <td className="mono">{b.bhavadhipati_bala.toFixed(1)}</td>
                    <td className="mono">{b.bhava_dig_bala.toFixed(1)}</td>
                    <td className="mono">{b.bhava_drishti_bala.toFixed(1)}</td>
                    <td className="mono" style={{ fontWeight: 700 }}>{b.total_virupas.toFixed(1)}</td>
                    <td className="mono" style={{ fontWeight: 700 }}>{b.total_rupas.toFixed(2)}</td>
                    <td className="mono" style={{ fontWeight: 700 }}>#{b.rank}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

/* ==========================================================================
   PAGE 11: KP PADDHATI
   ========================================================================== */
const Page11KpPaddhati: React.FC<{ data: ChartCalculationResponse; lang: AppLang }> = ({ data, lang }) => {
  const { kp } = data;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div>
        <div className="arya-section-title">
          {lang === "hi" ? "कृष्णमूर्ति पद्धति — ग्रह स्पष्ट" : lang === "bn" ? "কৃষ্ণমূর্তি পদ্ধতি — গ্রহাদি" : "Krishnamurti Paddhati (KP) — Planets"}
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="arya-table">
            <thead>
              <tr>
                <th>Planet</th>
                <th>Rashi</th>
                <th>Degree</th>
                <th>Bhava</th>
                <th>Sign L.</th>
                <th>Star L.</th>
                <th>Sub L.</th>
                <th>Sub-Sub</th>
                <th>Significators</th>
              </tr>
            </thead>
            <tbody>
              {kp.planets.map((pl) => (
                <tr key={pl.planet}>
                  <td style={{ color: getPlanetColor(pl.planet), fontWeight: 700 }}>
                    {formatAryaPlanet(pl.planet, lang)}
                  </td>
                  <td>{pl.rashi_name.split(" ")[0]}</td>
                  <td className="mono">{pl.dms}</td>
                  <td style={{ textAlign: "center", fontWeight: 700 }}>{pl.bhava}</td>
                  <td style={{ color: getPlanetColor(pl.sign_lord) }}>{formatAryaPlanet(pl.sign_lord, lang)}</td>
                  <td style={{ color: getPlanetColor(pl.star_lord) }}>{formatAryaPlanet(pl.star_lord, lang)}</td>
                  <td style={{ color: getPlanetColor(pl.sub_lord), fontWeight: 700 }}>{formatAryaPlanet(pl.sub_lord, lang)}</td>
                  <td style={{ color: getPlanetColor(pl.sub_sub_lord) }}>{formatAryaPlanet(pl.sub_sub_lord, lang)}</td>
                  <td className="mono">{pl.significators.join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <div className="arya-section-title">12 Placidus House Cusps (Nirayana Bhava Chalit)</div>
        <div style={{ overflowX: "auto" }}>
          <table className="arya-table">
            <thead>
              <tr>
                <th>Bhava</th>
                <th>Rashi</th>
                <th>Degree</th>
                <th>Sign L.</th>
                <th>Star L.</th>
                <th>Sub L.</th>
                <th>Sub-Sub</th>
              </tr>
            </thead>
            <tbody>
              {kp.cusps.map((c) => (
                <tr key={c.house}>
                  <td style={{ fontWeight: 700 }}>{c.house}</td>
                  <td>{c.rashi_name.split(" ")[0]}</td>
                  <td className="mono">{c.dms}</td>
                  <td style={{ color: getPlanetColor(c.sign_lord) }}>{formatAryaPlanet(c.sign_lord, lang)}</td>
                  <td style={{ color: getPlanetColor(c.star_lord) }}>{formatAryaPlanet(c.star_lord, lang)}</td>
                  <td style={{ color: getPlanetColor(c.sub_lord), fontWeight: 700 }}>{formatAryaPlanet(c.sub_lord, lang)}</td>
                  <td style={{ color: getPlanetColor(c.sub_sub_lord) }}>{formatAryaPlanet(c.sub_sub_lord, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ border: "1.5px solid #111", padding: "8px 12px", background: "#FFFEFA" }}>
        <strong>Ruling Planets:</strong>{" "}
        {kp.ruling_planets.map((rp, i) => (
          <React.Fragment key={rp}>
            {i > 0 && " · "}
            <span style={{ color: getPlanetColor(rp), fontWeight: 700 }}>{formatAryaPlanet(rp, lang)}</span>
          </React.Fragment>
        ))}
      </div>

      {kp.topic_evaluations && kp.topic_evaluations.length > 0 && (
        <div>
          <div className="arya-section-title">KP Topic Promise &amp; Timing</div>
          <table className="arya-table">
            <thead>
              <tr>
                <th>Topic</th>
                <th>Cusp Sub-Lord</th>
                <th>Promise</th>
                <th>Window</th>
              </tr>
            </thead>
            <tbody>
              {kp.topic_evaluations.map((ev) => (
                <tr key={ev.topic}>
                  <td style={{ fontWeight: 700 }}>{ev.topic}</td>
                  <td style={{ color: getPlanetColor(ev.sub_lord), fontWeight: 700 }}>
                    H{ev.primary_cusp} · {formatAryaPlanet(ev.sub_lord, lang)}
                  </td>
                  <td>{ev.promise}</td>
                  <td className="mono">{ev.timing_window}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

/* ==========================================================================
   PAGE 12: YOGAS, DOSHAS & CLASSICAL PHALADESH
   ========================================================================== */
const Page12YogasAndPhaladesh: React.FC<{
  data: ChartCalculationResponse;
  lang: AppLang;
  phaladesh: ReturnType<typeof build12HousePhaladesh>;
  synthesis: ReturnType<typeof buildClassicalRemediesAndGuardrails>;
  onInspectHouse: (house: number) => void;
}> = ({ data, lang, phaladesh, synthesis, onInspectHouse }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
    <div style={{ border: "1.5px solid #111", padding: 12, background: "#FFFEFA", display: "flex", flexDirection: "column", gap: 6 }}>
      <div className="arya-section-title" style={{ marginBottom: 4 }}>
        Nakshatra-Pada, Dasha × Shadbala &amp; Manglik Synthesis
      </div>
      <div><strong>Core Natal Signature:</strong> {synthesis.nakshatraPadaReading}</div>
      <div><strong>Active Dasha Synthesis:</strong> {synthesis.activeDashaSynthesis}</div>
      <div><strong>Manglik Parihara Check:</strong> {synthesis.manglik.verdict}</div>
    </div>

    <div className="arya-varga-grid">
      <div style={{ border: "1.5px solid #111", padding: 10 }}>
        <div style={{ fontWeight: 700, color: "#1B5E20", marginBottom: 6 }}>Recommended Functional-Benefic Gems</div>
        {synthesis.recommendedGems.length > 0 ? (
          synthesis.recommendedGems.map((g) => (
            <div key={g.planet} style={{ fontSize: 12, marginBottom: 4 }}>
              <strong style={{ color: getPlanetColor(g.planet) }}>{g.planet} ({g.gem})</strong> — {g.role} · {g.metal}, {g.finger} ({g.day})
            </div>
          ))
        ) : (
          <div style={{ fontSize: 12 }}>No primary gemstone recommended; prefer Mantra/Dana.</div>
        )}
      </div>

      <div style={{ border: "1.5px solid #111", padding: 10 }}>
        <div style={{ fontWeight: 700, color: "#C62828", marginBottom: 6 }}>Avoided Gems (Maraka / Dusthana Guardrail)</div>
        {synthesis.avoidedGems.map((g) => (
          <div key={g.planet} style={{ fontSize: 12, marginBottom: 4 }}>
            <strong style={{ color: getPlanetColor(g.planet) }}>{g.planet} ({g.gem})</strong> — {g.reason}
          </div>
        ))}
      </div>
    </div>

    {data.yogas.length > 0 && (
      <div>
        <div className="arya-section-title">Classical Yogas &amp; Doshas ({data.yogas.length})</div>
        <table className="arya-table">
          <thead>
            <tr>
              <th>Yoga</th>
              <th>Category</th>
              <th>Strength</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            {data.yogas.slice(0, 14).map((y) => (
              <tr key={y.name}>
                <td style={{ fontWeight: 700 }}>{y.name}</td>
                <td>{y.category}</td>
                <td>{y.strength}</td>
                <td style={{ fontSize: 11.5 }}>{y.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}

    <div>
      <div className="arya-section-title">
        {lang === "hi" ? "द्वादश भाव फलादेश" : lang === "bn" ? "দ্বাদশ ভাব ফলাদেশ" : "12-House Classical Phaladesh"}
      </div>
      <table className="arya-table">
        <thead>
          <tr>
            <th>Bhava</th>
            <th>Rashi / Lord</th>
            <th>SAV / Rank</th>
            <th>Interpretation</th>
          </tr>
        </thead>
        <tbody>
          {phaladesh.map((hp) => (
            <tr
              key={hp.house}
              onClick={() => onInspectHouse(hp.house)}
              style={{ cursor: "pointer" }}
              title="Click for deep house & lord reading"
            >
              <td style={{ fontWeight: 700, whiteSpace: "nowrap" }}>H{hp.house}</td>
              <td style={{ whiteSpace: "nowrap" }}>{hp.rashi.split(" ")[0]} · {formatAryaPlanet(hp.lord, lang)}</td>
              <td className="mono" style={{ whiteSpace: "nowrap" }}>
                {hp.sav}{hp.bhavaRank ? ` (#${hp.bhavaRank})` : ""}
              </td>
              <td style={{ fontSize: 12, lineHeight: 1.5 }}>{hp.text}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);
