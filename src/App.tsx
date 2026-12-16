import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  Clock,
  Compass,
  Download,
  Edit3,
  FileText,
  Gem,
  Grid,
  Heart,
  Home,
  Layers,
  MessageCircle,
  Moon,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Target,
  Timer,
  TrendingUp,
  Upload,
  User,
  Wrench,
} from "lucide-react";
import {
  calculateChart,
  deleteDiskChart,
  exportJhdFile,
  importJhdFile,
  listDiskCharts,
  saveDiskChart,
} from "./services/api";
import type { BirthData, ChartCalculationResponse, ChartStyle, ReaderMode, UiView } from "./types/jyotish";
import { OpeningIntake } from "./components/OpeningIntake";
import { AryabhattWorkspace } from "./components/aryabhatt/AryabhattWorkspace";
import { BirthDataModal } from "./components/BirthDataModal";
import { BtrModal } from "./components/BtrModal";
import { CuriosityGate } from "./components/CuriosityGate";
import { PaywallModal } from "./components/PaywallModal";
import { PrintReportModal } from "./components/PrintReportModal";
import { BasicsTab } from "./components/tabs/BasicsTab";
import { CharacterTab } from "./components/tabs/CharacterTab";
import { VargasTab } from "./components/tabs/VargasTab";
import { DashasTab } from "./components/tabs/DashasTab";
import { StrengthsTab } from "./components/tabs/StrengthsTab";
import { TransitsTab } from "./components/tabs/TransitsTab";
import { KpTab } from "./components/tabs/KpTab";
import { JaiminiTab } from "./components/tabs/JaiminiTab";
import { LalKitabTab } from "./components/tabs/LalKitabTab";
import { MatchingTab } from "./components/tabs/MatchingTab";
import { PredictionsTab } from "./components/tabs/PredictionsTab";
import { ReportsTab } from "./components/tabs/ReportsTab";
import { TodayBriefTab } from "./components/tabs/TodayBriefTab";
import { buildConsultationWhatsAppUrl } from "./utils/whatsapp";
import { UI_STRINGS, type AppLang } from "./utils/i18n";
import { PRICING_CONFIG } from "./config/pricing";
import { clearUnlock, grantUnlock, isReaderUnlocked, processUrlAutoUnlock } from "./utils/accessGate";
import { decodeBirthFromUrl, normalizeBirthData, syncBirthToUrl } from "./utils/birthSync";

const DEFAULT_BIRTH: BirthData = {
  name: "Native Chart",
  year: 1995,
  month: 5,
  day: 14,
  hour: 10,
  minute: 30,
  second: 0,
  tz_offset: 5.5,
  latitude: 23.6739,
  longitude: 86.9524,
  altitude: 97,
  place: "Asansol, India",
  ayanamsha: "Lahiri",
  node_type: "Mean",
  sunrise_mode: "CenterNoRefraction",
  dasha_year_days: 360,
  dasha_year_mode: "Calendar360",
  masa_mode: "Purnimanta",
  sav_include_lagna: true,
  node_dignity_mode: "Classical",
};

type TabKey =
  | "today"
  | "character"
  | "dosha"
  | "blueprints"
  | "remedies"
  | "basics"
  | "predictions"
  | "vargas"
  | "dashas"
  | "strengths"
  | "transits"
  | "kp"
  | "jaimini"
  | "lalkitab"
  | "matching";

const READER_TABS: TabKey[] = [
  "today",
  "character",
  "dosha",
  "blueprints",
  "remedies",
  "basics",
  "predictions",
];

function shiftBirthSeconds(b: BirthData, deltaSec: number): BirthData {
  const dt = new Date(Date.UTC(b.year, b.month - 1, b.day, b.hour, b.minute, b.second));
  dt.setUTCSeconds(dt.getUTCSeconds() + deltaSec);
  return {
    ...b,
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
    hour: dt.getUTCHours(),
    minute: dt.getUTCMinutes(),
    second: dt.getUTCSeconds(),
  };
}

export const App: React.FC = () => {
  const urlBirth = useRef<BirthData | null>(decodeBirthFromUrl());
  const [screen, setScreen] = useState<"intake" | "workspace">(() => (urlBirth.current ? "workspace" : "intake"));
  const [birth, setBirth] = useState<BirthData>(() => urlBirth.current || DEFAULT_BIRTH);
  const [savedCharts, setSavedCharts] = useState<BirthData[]>([]);
  const [chartData, setChartData] = useState<ChartCalculationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>("today");
  const [chartStyle, setChartStyle] = useState<ChartStyle>("north");
  const [readerMode, setReaderMode] = useState<ReaderMode>("reader");
  const [uiView, setUiView] = useState<UiView>("upkar");
  const [lang, setLang] = useState<AppLang>("en");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const t = UI_STRINGS[lang];
  const [showBirthModal, setShowBirthModal] = useState(false);
  const [showBtrModal, setShowBtrModal] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showMobileProSheet, setShowMobileProSheet] = useState(false);
  const [readerUnlocked, setReaderUnlocked] = useState<boolean>(() => {
    const auto = processUrlAutoUnlock();
    return Boolean(auto) || isReaderUnlocked();
  });
  const [paywallFeature, setPaywallFeature] = useState<string | null>(null);
  const readerLocked = readerMode === "reader" && !readerUnlocked;
  const [showRectBar, setShowRectBar] = useState(false);
  const [showProMenu, setShowProMenu] = useState(false);
  const calcSeqRef = useRef(0);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("upkar_ui_view", uiView);
  }, [uiView]);

  useEffect(() => {
    listDiskCharts()
      .then((disk) => {
        if (disk.length > 0) {
          setSavedCharts(disk);
        } else {
          const raw = localStorage.getItem("upkar_saved_charts");
          if (raw) setSavedCharts(JSON.parse(raw));
        }
      })
      .catch(() => {
        try {
          const raw = localStorage.getItem("upkar_saved_charts");
          if (raw) setSavedCharts(JSON.parse(raw));
        } catch {
          // ignore
        }
      });
  }, []);

  const runCalc = async (b: BirthData) => {
    const clean = normalizeBirthData(b);
    syncBirthToUrl(clean);
    const reqId = ++calcSeqRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await calculateChart(clean);
      if (reqId === calcSeqRef.current) {
        setChartData(res);
      }
    } catch (e) {
      if (reqId === calcSeqRef.current) {
        setError(String(e));
      }
    } finally {
      if (reqId === calcSeqRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (screen === "workspace") {
      runCalc(birth);
    }
  }, [birth, screen]);

  const handleApplyBirth = async (next: BirthData, saveToLibrary: boolean) => {
    const clean = normalizeBirthData(next);
    setBirth(clean);
    if (saveToLibrary) {
      const updated = [clean, ...savedCharts.filter((c) => c.name !== clean.name)].slice(0, 50);
      setSavedCharts(updated);
      localStorage.setItem("upkar_saved_charts", JSON.stringify(updated));
      saveDiskChart(clean).catch(() => {});
    }
    setShowBirthModal(false);
    setReaderMode("reader");
    setUiView("upkar");
    setActiveTab("today");
    setScreen("workspace");
  };

  const handleDeleteSaved = (idx: number) => {
    const target = savedCharts[idx];
    const updated = savedCharts.filter((_, i) => i !== idx);
    setSavedCharts(updated);
    localStorage.setItem("upkar_saved_charts", JSON.stringify(updated));
    if (target) deleteDiskChart(target.name).catch(() => {});
  };

  const handlePrashnaNow = () => {
    const now = new Date();
    const tz = -now.getTimezoneOffset() / 60;
    const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const prashna: BirthData = {
      ...birth,
      name: `Prashna (${localDate})`,
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
      hour: now.getHours(),
      minute: now.getMinutes(),
      second: now.getSeconds(),
      tz_offset: tz,
    };
    setBirth(prashna);
    setActiveTab("predictions");
    setScreen("workspace");
  };

  const handleExportJhd = async () => {
    try {
      const text = await exportJhdFile(birth);
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${birth.name.replace(/[^a-z0-9_-]/gi, "_")}.jhd`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(String(e));
    }
  };

  const handleQuickImportJhd = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = await importJhdFile(text, file.name.replace(/\.jhd$/i, ""));
      setBirth(parsed);
      setReaderMode("reader");
      setUiView("upkar");
      setActiveTab("today");
      setScreen("workspace");
    } catch (err) {
      setError(String(err));
    }
  };

  if (screen === "intake") {
    return (
      <OpeningIntake
        initial={birth}
        savedCharts={savedCharts}
        theme={theme}
        onToggleTheme={() => setTheme(theme === "light" ? "dark" : "light")}
        onSubmit={handleApplyBirth}
        onQuickPrashna={handlePrashnaNow}
      />
    );
  }

  const pad2 = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="app-shell">
      {/* Heritage Deep-Olive Top Bar */}
      <header className="topbar">
        <div className="brand" onClick={() => setScreen("intake")} title="Return to Opening Intake Screen">
          <img src="/brand/lotus.png" alt="Upkar Astrology" />
          <span>UPKAR ASTROLOGY</span>
        </div>

        <div
          className="chart-summary-pill"
          onClick={() => setShowBirthModal(true)}
          title="Click to edit birth details or switch saved charts"
        >
          <strong>{birth.name}</strong>
          <span>·</span>
          <span className="mono">
            {birth.year}-{pad2(birth.month)}-{pad2(birth.day)} {pad2(birth.hour)}:{pad2(birth.minute)}:{pad2(birth.second)}
          </span>
          <span>·</span>
          <span>{birth.place}</span>
        </div>

        <div className="topbar-actions">
          <div className="view-mode-pill" title="Switch Plain-English Reader Mode vs Full Jyotish Pro Mode">
            <button
              className={readerMode === "reader" ? "active" : ""}
              onClick={() => {
                setReaderMode("reader");
                setUiView("upkar");
                if (!READER_TABS.includes(activeTab)) setActiveTab("today");
              }}
            >
              {t.reader}
            </button>
            <button
              className={readerMode === "astrologer" ? "active" : ""}
              onClick={() => setReaderMode("astrologer")}
            >
              {t.pro}
            </button>
          </div>
          <button
            className="btn btn-topbar"
            onClick={() => setScreen("intake")}
            title="Enter a new person's details"
          >
            <ArrowLeft size={13} /> {t.newPerson}
          </button>
          <button
            className="btn btn-topbar"
            onClick={() => {
              if (readerLocked) {
                setPaywallFeature("Printable Trilingual Janma Kundli Booklet");
              } else {
                setShowPrintModal(true);
              }
            }}
            disabled={!chartData}
            title="Preview & Save Janma Kundli PDF Report"
          >
            <FileText size={13} /> PDF
          </button>
          <button
            className="btn btn-topbar"
            style={{ borderColor: "var(--accent)", color: "#fff", background: "var(--accent)" }}
            onClick={() => setPaywallFeature(readerLocked ? "Full Reader Mode & Consultation" : "30-Min Personal Consultation")}
            title="Unlock Full Reader Mode (₹49) or Book 30-Min Consultation (₹800)"
          >
            <Sparkles size={13} /> {readerLocked ? `Unlock ₹${PRICING_CONFIG.readerPriceInr}` : `Consult ₹${PRICING_CONFIG.consultPriceInr}`}
          </button>
          <a
            href={buildConsultationWhatsAppUrl(birth, chartData)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-topbar"
            style={{ textDecoration: "none" }}
            title="Chat on WhatsApp with Tarun Sengupta"
          >
            <MessageCircle size={13} /> {t.consult}
          </a>
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as AppLang)}
            className="btn btn-topbar"
            style={{ padding: "3px 6px", fontSize: 11.5 }}
            title="Switch Language (English / Bengali / Hindi)"
          >
            <option value="en">EN</option>
            <option value="bn">বাংলা</option>
            <option value="hi">हिन्दी</option>
          </select>
          <div style={{ position: "relative" }}>
            <button
              className={`btn btn-topbar ${showProMenu || showRectBar ? "btn-active" : ""}`}
              onClick={() => setShowProMenu((v) => !v)}
              title="Astrologer Tools: Edit, Rectify, Prashna, .jhd"
            >
              <Wrench size={13} /> {t.tools} <ChevronDown size={11} />
            </button>
            {showProMenu && (
              <div className="pro-tools-menu" onMouseLeave={() => setShowProMenu(false)}>
                <button
                  onClick={() => {
                    setShowProMenu(false);
                    setShowBirthModal(true);
                  }}
                >
                  <Edit3 size={13} /> Edit Birth / Saved Charts
                </button>
                <button
                  onClick={() => {
                    setShowProMenu(false);
                    setShowRectBar((v) => !v);
                  }}
                >
                  <Clock size={13} /> {showRectBar ? "Hide" : "Show"} Birth Rectification
                </button>
                <button
                  onClick={() => {
                    setShowProMenu(false);
                    setShowBtrModal(true);
                  }}
                >
                  <Sparkles size={13} /> Guided BTR (Life Events)
                </button>
                <button
                  onClick={() => {
                    setShowProMenu(false);
                    handlePrashnaNow();
                  }}
                >
                  <Target size={13} /> Cast Prashna (Now)
                </button>
                <label className="pro-tools-file">
                  <Upload size={13} /> Import JHora .jhd
                  <input
                    type="file"
                    accept=".jhd,.txt"
                    onChange={(e) => {
                      setShowProMenu(false);
                      handleQuickImportJhd(e);
                    }}
                    style={{ display: "none" }}
                  />
                </label>
                <button
                  onClick={() => {
                    setShowProMenu(false);
                    handleExportJhd();
                  }}
                >
                  <Download size={13} /> Export JHora .jhd
                </button>
              </div>
            )}
          </div>
          <button
            className="btn btn-topbar"
            onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            title="Toggle Light / Dark theme"
          >
            {theme === "light" ? <Moon size={13} /> : <Sun size={13} />}
          </button>
        </div>
      </header>

      {/* Live Birth-Time Rectification Toolbar */}
      {showRectBar && (
        <div className="rect-bar">
          <strong style={{ color: "var(--accent)", marginRight: 4 }}>Rectification:</strong>
          {[
            ["-1h", -3600],
            ["-5m", -300],
            ["-1m", -60],
            ["-10s", -10],
            ["-1s", -1],
            ["+1s", 1],
            ["+10s", 10],
            ["+1m", 60],
            ["+5m", 300],
            ["+1h", 3600],
          ].map(([label, sec]) => (
            <button
              key={String(label)}
              className="btn btn-sm mono"
              onClick={() => setBirth((b) => shiftBirthSeconds(b, Number(sec)))}
            >
              {label}
            </button>
          ))}
          <button
            className="btn btn-sm btn-primary"
            style={{ marginLeft: 6 }}
            onClick={() => setShowBtrModal(true)}
          >
            Guided BTR Scan
          </button>
          {chartData && (() => {
            const signShort = ["Ari", "Tau", "Gem", "Can", "Leo", "Vir", "Lib", "Sco", "Sag", "Cap", "Aqu", "Pis"];
            const d9 = chartData.vargas.find((v) => v.code === "D9");
            const d60 = chartData.vargas.find((v) => v.code === "D60");
            return (
              <span style={{ marginLeft: "auto", color: "var(--text-secondary)" }} className="mono">
                D1: {chartData.lagna.rashi_name.split(" ")[0]} {chartData.lagna.dms} · D9:{" "}
                {d9 ? signShort[d9.lagna_rashi] : ""} · D60:{" "}
                {d60 ? signShort[d60.lagna_rashi] : ""}
              </span>
            );
          })()}
        </div>
      )}

      {/* Main Navigation Tabs — Upkar Mode Only (Aryabhatt has its own Patrika Page Bar) */}
      {uiView === "upkar" && (
        <nav className="nav-tabs">
        <button className={`nav-tab ${activeTab === "today" ? "active" : ""}`} onClick={() => setActiveTab("today")}>
          <Home size={14} /> {t.today}
        </button>
        <button className={`nav-tab ${activeTab === "character" ? "active" : ""}`} onClick={() => setActiveTab("character")}>
          <User size={14} /> {lang === "hi" ? "व्यक्तित्व" : lang === "bn" ? "ব্যক্তিত্ব" : "Personality Profile"}
        </button>
        <button className={`nav-tab ${activeTab === "dosha" ? "active" : ""}`} onClick={() => setActiveTab("dosha")}>
          <ShieldCheck size={14} /> {lang === "hi" ? "दोष" : lang === "bn" ? "দোষ" : "Dosha"}
        </button>
        <button className={`nav-tab ${activeTab === "blueprints" ? "active" : ""}`} onClick={() => setActiveTab("blueprints")}>
          <Sparkles size={14} /> {lang === "hi" ? "करियर · विवाह · धन" : lang === "bn" ? "কর্ম · বিবাহ · ধন" : "Career · Marriage · Wealth"}
        </button>
        <button className={`nav-tab ${activeTab === "remedies" ? "active" : ""}`} onClick={() => setActiveTab("remedies")}>
          <Gem size={14} /> {lang === "hi" ? "रत्न व उपाय" : lang === "bn" ? "রত্ন ও প্রতিকার" : "Gemstones & Remedies"}
        </button>
        <button className={`nav-tab ${activeTab === "basics" ? "active" : ""}`} onClick={() => setActiveTab("basics")}>
          <Compass size={14} /> {t.kundli}
        </button>
        <button className={`nav-tab ${activeTab === "predictions" ? "active" : ""}`} onClick={() => setActiveTab("predictions")}>
          <TrendingUp size={14} /> {t.life100}
        </button>
        {readerMode === "astrologer" && (
          <>
            <button className={`nav-tab ${activeTab === "vargas" ? "active" : ""}`} onClick={() => setActiveTab("vargas")}>
              <Grid size={14} /> Vargas (D1–D60)
            </button>
            <button className={`nav-tab ${activeTab === "dashas" ? "active" : ""}`} onClick={() => setActiveTab("dashas")}>
              <Timer size={14} /> Dashas
            </button>
            <button className={`nav-tab ${activeTab === "strengths" ? "active" : ""}`} onClick={() => setActiveTab("strengths")}>
              <Sparkles size={14} /> Strengths &amp; AV
            </button>
            <button className={`nav-tab ${activeTab === "transits" ? "active" : ""}`} onClick={() => setActiveTab("transits")}>
              <Layers size={14} /> Transits &amp; Tajaka
            </button>
            <button className={`nav-tab ${activeTab === "kp" ? "active" : ""}`} onClick={() => setActiveTab("kp")}>
              <Star size={14} /> KP System
            </button>
            <button className={`nav-tab ${activeTab === "jaimini" ? "active" : ""}`} onClick={() => setActiveTab("jaimini")}>
              <Compass size={14} /> Jaimini &amp; Upagrahas
            </button>
            <button className={`nav-tab ${activeTab === "lalkitab" ? "active" : ""}`} onClick={() => setActiveTab("lalkitab")}>
              <FileText size={14} /> Lal Kitab &amp; Prashna
            </button>
            <button className={`nav-tab ${activeTab === "matching" ? "active" : ""}`} onClick={() => setActiveTab("matching")}>
              <Heart size={14} /> {t.matching}
            </button>
          </>
        )}

        <div className="nav-spacer" />

        {readerMode === "astrologer" && (
          <div className="style-switcher" title="Switch Visual Interface: Upkar Modern vs Aryabhatt Classic" style={{ marginRight: 6 }}>
            <button
              className={uiView === "upkar" ? "active" : ""}
              onClick={() => setUiView("upkar")}
            >
              {t.viewUpkar}
            </button>
            <button
              className={(uiView as UiView) === "aryabhatt" ? "active" : ""}
              onClick={() => setUiView("aryabhatt")}
            >
              {t.viewAryabhatt}
            </button>
          </div>
        )}

        <div className="style-switcher" title="Switch Chart Style (Vedic & Western)">
          <button className={chartStyle === "north" ? "active" : ""} onClick={() => setChartStyle("north")}>
            North
          </button>
          <button className={chartStyle === "south" ? "active" : ""} onClick={() => setChartStyle("south")}>
            South
          </button>
          <button className={chartStyle === "east" ? "active" : ""} onClick={() => setChartStyle("east")}>
            East
          </button>
            <button className={chartStyle === "western" ? "active" : ""} onClick={() => setChartStyle("western")}>
              Western
            </button>
          </div>
        </nav>
      )}

      {/* Main Workspace */}
      <main className={uiView === "aryabhatt" ? "main-content arya-main" : "main-content"}>
        {error && (
          <div className="card" style={{ marginBottom: 12, borderColor: "var(--danger)" }}>
            <div className="card-body" style={{ color: "var(--danger)" }}>
              <strong>Calculation Error:</strong> {error}
            </div>
          </div>
        )}

        {loading && !chartData ? (
          <div style={{ padding: 48, textAlign: "center", color: "var(--text-muted)" }}>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 18, color: "var(--accent)", marginBottom: 6 }}>
              Casting Janma Kundli &amp; 100-Year Predictions...
            </div>
            Computing Swiss Ephemeris positions, Vargas, Dashas, KP, Jaimini &amp; Ashtakavarga
          </div>
        ) : (
          chartData &&
          (uiView === "aryabhatt" ? (
            <AryabhattWorkspace
              data={chartData}
              birth={birth}
              savedCharts={savedCharts}
              lang={lang}
              onUpdateBirth={(next) => setBirth(next)}
              onSwitchToUpkar={() => setUiView("upkar")}
            />
          ) : (
            <>
              {activeTab === "today" && (
                <>
                  <TodayBriefTab
                    data={chartData}
                    lang={lang}
                    onNavigate={(tKey) => {
                      const mapped: TabKey = tKey === "qa" ? "basics" : tKey;
                      if (!READER_TABS.includes(mapped)) setReaderMode("astrologer");
                      setActiveTab(mapped);
                    }}
                  />
                  {readerLocked && (
                    <div
                      className="card"
                      style={{
                        marginTop: 12,
                        borderLeft: "4px solid var(--accent)",
                        background: "var(--bg-surface-2)",
                      }}
                    >
                      <div
                        className="card-body"
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 10,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13.5, color: "var(--accent)" }}>
                            Curious about your 100-Year Life Curve, Doshas, Numerology &amp; Remedies?
                          </div>
                          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                            Unlock full self-explore Reader Mode for ₹{PRICING_CONFIG.readerPriceInr}, or book a{" "}
                            {PRICING_CONFIG.consultDurationMin}-min 1-on-1 call with Tarun Sengupta for ₹
                            {PRICING_CONFIG.consultPriceInr}.
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <button
                            className="btn btn-sm btn-primary"
                            onClick={() => setPaywallFeature("Full Reader Mode")}
                          >
                            Unlock All — ₹{PRICING_CONFIG.readerPriceInr}
                          </button>
                          <button
                            className="btn btn-sm"
                            style={{ borderColor: "var(--accent)", color: "var(--accent)", fontWeight: 700 }}
                            onClick={() => setPaywallFeature("30-Min Personal Consultation")}
                          >
                            Book 30-Min Call — ₹{PRICING_CONFIG.consultPriceInr}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
              {activeTab === "character" && (
                <CuriosityGate
                  locked={readerLocked}
                  title="8-Factor Vedic Personality Profile"
                  teaser={`Your complete 8-factor Vedic Character & Personality Profile for ${birth.name} is ready.`}
                  onOpenPaywall={(feat) => setPaywallFeature(feat)}
                >
                  <CharacterTab data={chartData} lang={lang} />
                </CuriosityGate>
              )}
              {activeTab === "dosha" && (
                <CuriosityGate
                  locked={readerLocked}
                  title="Classical Dosha Scanner & Parihara Check"
                  teaser={`Your Manglik, Kaal Sarp, Pitra, Kemadruma & Grahan Dosha scan for ${birth.name} is ready.`}
                  onOpenPaywall={(feat) => setPaywallFeature(feat)}
                >
                  <ReportsTab
                    data={chartData}
                    lang={lang}
                    initialSub="doshas"
                    singleSection
                    onNavigate={(tKey) => {
                      if (!READER_TABS.includes(tKey)) setReaderMode("astrologer");
                      setActiveTab(tKey);
                    }}
                  />
                </CuriosityGate>
              )}
              {activeTab === "blueprints" && (
                <CuriosityGate
                  locked={readerLocked}
                  title="Career · Marriage · Wealth Blueprints"
                  teaser={`Your personalized Career, Marriage & Wealth Life Blueprints for ${birth.name} are ready.`}
                  onOpenPaywall={(feat) => setPaywallFeature(feat)}
                >
                  <ReportsTab
                    data={chartData}
                    lang={lang}
                    initialSub="blueprints"
                    singleSection
                    onNavigate={(tKey) => {
                      if (!READER_TABS.includes(tKey)) setReaderMode("astrologer");
                      setActiveTab(tKey);
                    }}
                  />
                </CuriosityGate>
              )}
              {activeTab === "remedies" && (
                <CuriosityGate
                  locked={readerLocked}
                  title="Gemstones (Ratna) & Classical Remedies"
                  teaser={`Your safe Gemstone recommendations, Ishta Devata & Vedic Upayas for ${birth.name} are ready.`}
                  onOpenPaywall={(feat) => setPaywallFeature(feat)}
                >
                  <ReportsTab
                    data={chartData}
                    lang={lang}
                    initialSub="remedies"
                    singleSection
                    onNavigate={(tKey) => {
                      if (!READER_TABS.includes(tKey)) setReaderMode("astrologer");
                      setActiveTab(tKey);
                    }}
                  />
                </CuriosityGate>
              )}
              {activeTab === "basics" && (
                <BasicsTab
                  data={chartData}
                  chartStyle={chartStyle}
                  readerMode={readerMode}
                  lang={lang}
                  readerLocked={readerLocked}
                  onNavigate={(tKey) => {
                    if (!READER_TABS.includes(tKey)) setReaderMode("astrologer");
                    setActiveTab(tKey);
                  }}
                  onOpenPaywall={(feat) => setPaywallFeature(feat)}
                />
              )}
              {activeTab === "predictions" && (
                <CuriosityGate
                  locked={readerLocked}
                  title="100-Year Life Timeline, Turning Points & Sade Sati Map"
                  teaser={`Your complete 100-year life score, career/wealth/marriage windows, and exact Sade Sati dates for ${birth.name} are ready. Unlock full Reader Mode for ₹${PRICING_CONFIG.readerPriceInr} or review them live with Tarun ji for ₹${PRICING_CONFIG.consultPriceInr}.`}
                  onOpenPaywall={(feat) => setPaywallFeature(feat)}
                >
                  <PredictionsTab
                    birth={birth}
                    readerMode={readerMode}
                    onRenamePerson={(newName) => setBirth((prev) => ({ ...prev, name: newName }))}
                  />
                </CuriosityGate>
              )}
              {activeTab === "vargas" && <VargasTab data={chartData} chartStyle={chartStyle} />}
              {activeTab === "dashas" && <DashasTab data={chartData} />}
              {activeTab === "strengths" && <StrengthsTab data={chartData} chartStyle={chartStyle} />}
              {activeTab === "transits" && <TransitsTab birth={birth} chartStyle={chartStyle} />}
              {activeTab === "kp" && <KpTab data={chartData} readerMode={readerMode} />}
              {activeTab === "jaimini" && <JaiminiTab data={chartData} />}
              {activeTab === "lalkitab" && <LalKitabTab data={chartData} birth={birth} chartStyle={chartStyle} />}
              {activeTab === "matching" && (
                <MatchingTab primaryBirth={birth} savedCharts={savedCharts} chartStyle={chartStyle} />
              )}
            </>
          ))
        )}
      </main>

      {/* Mobile Bottom Navigation (< 768px) */}
      {uiView === "upkar" && (
      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        <button className={activeTab === "today" ? "active" : ""} onClick={() => setActiveTab("today")}>
          <Home size={18} />
          <span>{t.today}</span>
        </button>
        <button className={activeTab === "character" ? "active" : ""} onClick={() => setActiveTab("character")}>
          <User size={18} />
          <span>{lang === "hi" ? "व्यक्तित्व" : lang === "bn" ? "ব্যক্তিত্ব" : "Personality"}</span>
        </button>
        <button className={activeTab === "basics" ? "active" : ""} onClick={() => setActiveTab("basics")}>
          <Compass size={18} />
          <span>{t.kundli}</span>
        </button>
        <button className={activeTab === "predictions" ? "active" : ""} onClick={() => setActiveTab("predictions")}>
          <TrendingUp size={18} />
          <span>{t.life100}</span>
        </button>
        <button
          className={showMobileProSheet || !READER_TABS.includes(activeTab) ? "active" : ""}
          onClick={() => setShowMobileProSheet((v) => !v)}
        >
          <Sparkles size={18} />
          <span>{t.pro}</span>
        </button>
      </nav>
      )}

      {/* Mobile Pro Drawer Sheet (< 768px) */}
      {showMobileProSheet && (
        <div
          className="modal-backdrop"
          style={{ alignItems: "flex-end", padding: 0 }}
          onClick={() => setShowMobileProSheet(false)}
        >
          <div
            className="modal-box"
            style={{ width: "100%", maxWidth: "100%", borderRadius: "14px 14px 0 0", margin: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header">
              <span>Jyotish Pro Modules &amp; Tools</span>
              <button className="btn btn-sm" onClick={() => setShowMobileProSheet(false)}>
                Close
              </button>
            </div>
            <div
              className="modal-body"
              style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, paddingBottom: 20 }}
            >
              {(
                [
                  ["vargas", "Vargas (D1–D60)"],
                  ["dashas", "7 Dasha Systems"],
                  ["strengths", "Strengths & PAV"],
                  ["transits", "Transits & Almanac"],
                  ["kp", "KP System"],
                  ["jaimini", "Jaimini & Upagrahas"],
                  ["lalkitab", "Lal Kitab & Prashna"],
                  ["matching", "Kundli Matching"],
                ] as [TabKey, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  className={`btn ${activeTab === key ? "btn-primary" : ""}`}
                  onClick={() => {
                    setReaderMode("astrologer");
                    setActiveTab(key);
                    setShowMobileProSheet(false);
                  }}
                >
                  {label}
                </button>
              ))}
              <button
                className="btn"
                onClick={() => {
                  setShowMobileProSheet(false);
                  setShowBtrModal(true);
                }}
              >
                Guided BTR Scan
              </button>
              <button
                className="btn"
                onClick={() => {
                  setShowMobileProSheet(false);
                  setShowPrintModal(true);
                }}
              >
                Print Booklet (PDF)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Status Bar */}
      <footer className="statusbar">
        <span>
          Upkar Astrology · By Tarun Sengupta (Since 1990) · Ayanamsha: {birth.ayanamsha}{" "}
          {chartData ? `(${chartData.panchanga.ayanamsha_dms})` : ""}
        </span>
        <span>
          {chartData
            ? `Lagna: ${chartData.lagna.rashi_name} ${chartData.lagna.dms} · Moon: ${chartData.planets[1].nakshatra_name} P${chartData.planets[1].pada}`
            : "Ready"}
        </span>
      </footer>

      {showBirthModal && (
        <BirthDataModal
          initial={birth}
          savedCharts={savedCharts}
          onClose={() => setShowBirthModal(false)}
          onApply={handleApplyBirth}
          onDeleteSaved={handleDeleteSaved}
          onImportLibrary={(incoming) => {
            setSavedCharts((prev) => {
              const merged = [...prev];
              for (const item of incoming) {
                if (!merged.some((x) => x.name === item.name && x.year === item.year && x.month === item.month && x.day === item.day)) {
                  merged.push(item);
                  saveDiskChart(item).catch(() => {});
                }
              }
              try {
                localStorage.setItem("upkar_saved_charts", JSON.stringify(merged));
              } catch {
                // ignore
              }
              return merged;
            });
          }}
        />
      )}

      {showBtrModal && (
        <BtrModal
          birth={birth}
          onApplyBirth={(newBirth) => setBirth(newBirth)}
          onClose={() => setShowBtrModal(false)}
        />
      )}

      {paywallFeature && (
        <PaywallModal
          birth={birth}
          chartData={chartData}
          triggerFeature={paywallFeature}
          unlocked={readerUnlocked}
          onUnlock={(tier) => {
            grantUnlock(tier);
            setReaderUnlocked(true);
          }}
          onResetLock={() => {
            clearUnlock();
            setReaderUnlocked(false);
          }}
          onClose={() => setPaywallFeature(null)}
        />
      )}

      {showPrintModal && chartData && (
        <PrintReportModal
          data={chartData}
          chartStyle={chartStyle}
          lang={lang}
          onClose={() => setShowPrintModal(false)}
        />
      )}
    </div>
  );
};
