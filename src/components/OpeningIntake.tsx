import React, { useState } from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  Moon,
  Sparkles,
  Sun,
  Target,
  Upload,
} from "lucide-react";
import { importJhdFile } from "../services/api";
import type { AyanamshaType, BirthData, UiView } from "../types/jyotish";
import { normalizeBirthData } from "../utils/birthSync";
import { DateTimeFields } from "./DateTimeFields";
import { LocationPicker } from "./LocationPicker";

interface Props {
  initial: BirthData;
  savedCharts: BirthData[];
  theme: "light" | "dark";
  uiView?: UiView;
  onChangeUiView?: (v: UiView) => void;
  onToggleTheme: () => void;
  onSubmit: (data: BirthData, saveToLibrary: boolean) => void;
  onQuickPrashna: () => void;
}

export const OpeningIntake: React.FC<Props> = ({
  initial,
  savedCharts,
  theme,
  uiView = "upkar",
  onChangeUiView,
  onToggleTheme,
  onSubmit,
  onQuickPrashna,
}) => {
  const [name, setName] = useState(initial.name === "India Independence" ? "" : initial.name);
  const [year, setYear] = useState(initial.year);
  const [month, setMonth] = useState(initial.month);
  const [day, setDay] = useState(initial.day);
  const [hour, setHour] = useState(initial.hour);
  const [minute, setMinute] = useState(initial.minute);
  const [second, setSecond] = useState(initial.second);
  const [place, setPlace] = useState(initial.place);
  const [latitude, setLatitude] = useState(initial.latitude);
  const [longitude, setLongitude] = useState(initial.longitude);
  const [altitude, setAltitude] = useState(initial.altitude ?? 97);
  const [tzOffset, setTzOffset] = useState(initial.tz_offset);
  const [ayanamsha, setAyanamsha] = useState<AyanamshaType>(initial.ayanamsha);
  const [nodeType, setNodeType] = useState<"Mean" | "True">(initial.node_type);
  const [saveToLib, setSaveToLib] = useState(true);
  const [unknownTime, setUnknownTime] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!year || year < 1800 || year > 2200) {
      setErr("Please enter a valid 4-digit birth year (1800–2200).");
      return;
    }

    onSubmit(
      normalizeBirthData({
        name: name.trim() || "Native Chart",
        year,
        month,
        day,
        hour: unknownTime ? 12 : hour,
        minute: unknownTime ? 0 : minute,
        second: unknownTime ? 0 : second,
        tz_offset: tzOffset,
        latitude,
        longitude,
        altitude,
        place,
        ayanamsha,
        node_type: nodeType,
      }),
      saveToLib
    );
  };

  const handleImportJhd = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErr(null);
    try {
      const text = await file.text();
      const parsed = await importJhdFile(text, file.name.replace(/\.jhd$/i, ""));
      onSubmit(parsed, true);
    } catch (ex) {
      setErr(String(ex));
    }
  };

  return (
    <div className="intake-page">
      {/* Top Heritage Header */}
      <header className="intake-header">
        <div className="brand-lockup">
          <img src="/brand/lotus.png" alt="Upkar Astrology lotus" className="brand-lotus" />
          <div>
            <div className="brand-title">UPKAR ASTROLOGY</div>
            <div className="brand-sub">Vedic Jyotish · Since 1990 · By Tarun Sengupta</div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button className="btn btn-sm" onClick={onQuickPrashna} title="Cast Prashna chart for this exact moment">
            <Target size={13} /> Prashna Now
          </button>
          <label className="btn btn-sm" style={{ cursor: "pointer" }} title="Open a Jagannatha Hora .jhd chart file">
            <Upload size={13} /> Import .jhd
            <input type="file" accept=".jhd,.txt" onChange={handleImportJhd} style={{ display: "none" }} />
          </label>
          <button className="btn btn-sm" onClick={onToggleTheme} title="Toggle Light / Dark theme">
            {theme === "light" ? <Moon size={13} /> : <Sun size={13} />}
          </button>
        </div>
      </header>

      {/* Main Split Hero */}
      <main className="intake-main">
        {/* Left: Person Birth Details Intake Card */}
        <section className="intake-card">
          <div className="eyebrow">Janma Kundli &amp; 100-Year Predictions</div>
          <h1 className="intake-headline">
            Clarity for the <span className="serif-italic">turning points</span> of your life.
          </h1>
          <p className="intake-lede">
            Enter birth details below — search 30,000+ global locations or enter exact Latitude,
            Longitude &amp; Altitude manually for arcsecond-accurate predictions.
          </p>

          {err && (
            <div
              style={{
                background: "var(--danger-soft)",
                color: "var(--danger)",
                padding: "8px 12px",
                borderRadius: 6,
                marginBottom: 12,
                fontSize: 12.5,
              }}
            >
              {err}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-field" style={{ marginBottom: 12 }}>
              <label>Person&apos;s Full Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Aarav Sengupta"
                autoFocus
                style={{ fontSize: 14.5, padding: "8px 12px", fontWeight: 500 }}
              />
            </div>

            <DateTimeFields
              year={year}
              month={month}
              day={day}
              hour={hour}
              minute={minute}
              second={second}
              unknownTime={unknownTime}
              onToggleUnknownTime={setUnknownTime}
              showSeconds={showAdvanced}
              onChange={(dt) => {
                setYear(dt.year);
                setMonth(dt.month);
                setDay(dt.day);
                setHour(dt.hour);
                setMinute(dt.minute);
                setSecond(dt.second);
              }}
            />

            {/* Advanced 30,000+ Global Atlas + Manual Lat / Lon / Altitude / TZ */}
            <div style={{ marginBottom: 12 }}>
              <LocationPicker
                place={place}
                latitude={latitude}
                longitude={longitude}
                altitude={altitude}
                tzOffset={tzOffset}
                year={year || 2000}
                month={month || 1}
                day={day || 1}
                onChange={(loc) => {
                  setPlace(loc.place);
                  setLatitude(loc.latitude);
                  setLongitude(loc.longitude);
                  setAltitude(loc.altitude);
                  setTzOffset(loc.tzOffset);
                }}
              />
            </div>

            <div style={{ marginBottom: 10 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowAdvanced((v) => !v)}
                style={{ fontSize: 11.5 }}
              >
                {showAdvanced ? "Hide" : "Show"} Advanced Settings ({ayanamsha} · {nodeType} Nodes)
              </button>
            </div>

            {showAdvanced && (
              <div className="intake-form-grid" style={{ marginBottom: 12 }}>
                <div className="form-field">
                  <label>Ayanamsha</label>
                  <select
                    value={ayanamsha}
                    onChange={(e) => setAyanamsha(e.target.value as AyanamshaType)}
                  >
                    <option value="Lahiri">Lahiri (Chitrapaksha)</option>
                    <option value="PushyaPaksha">Pushya Paksha (JHora / PVRN)</option>
                    <option value="TrueChitra">True Chitra</option>
                    <option value="KP">Krishnamurti (KP)</option>
                    <option value="Raman">B.V. Raman</option>
                    <option value="Yukteswar">Sri Yukteswar</option>
                    <option value="FaganBradley">Fagan / Bradley</option>
                    <option value="Aryabhata">Aryabhata (Aryabhatiya)</option>
                    <option value="SuryaSiddhanta">Surya Siddhanta</option>
                    <option value="Sayan">Sayan / Tropical (Western 0°)</option>
                  </select>
                </div>

                <div className="form-field">
                  <label>Rahu / Ketu Nodes</label>
                  <select
                    value={nodeType}
                    onChange={(e) => setNodeType(e.target.value as "Mean" | "True")}
                  >
                    <option value="Mean">Mean Nodes (Classical)</option>
                    <option value="True">True (Osculating) Nodes</option>
                  </select>
                </div>
              </div>
            )}

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                marginBottom: 12,
                fontSize: 12.5,
                color: "var(--text-secondary)",
              }}
            >
              <label style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={saveToLib}
                  onChange={(e) => setSaveToLib(e.target.checked)}
                />
                Save person to local chart library
              </label>

              {onChangeUiView && (
                <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 11.5, fontWeight: 600 }}>Interface:</span>
                  <div className="style-switcher" title="Choose Upkar Modern or Aryabhatt Classic Patrika interface">
                    <button
                      type="button"
                      className={uiView === "upkar" ? "active" : ""}
                      onClick={() => onChangeUiView("upkar")}
                    >
                      Upkar Modern
                    </button>
                    <button
                      type="button"
                      className={uiView === "aryabhatt" ? "active" : ""}
                      onClick={() => onChangeUiView("aryabhatt")}
                    >
                      Aryabhatt Classic
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button type="submit" className="intake-cta">
              <Sparkles size={16} /> Generate Kundli &amp; Predictions <ArrowRight size={16} />
            </button>
          </form>

          {/* Saved Charts Quick Open */}
          {savedCharts.length > 0 && (
            <div style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: "var(--text-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                  marginBottom: 8,
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                }}
              >
                <BookOpen size={12} /> Quick Open Saved Charts
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                {savedCharts.slice(0, 8).map((c, i) => (
                  <button
                    key={`${c.name}-${i}`}
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onSubmit(c, false)}
                  >
                    <strong>{c.name}</strong>
                    <span className="mono" style={{ color: "var(--text-muted)", marginLeft: 4 }}>
                      {c.year}-{String(c.month).padStart(2, "0")}-{String(c.day).padStart(2, "0")}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right: Upkar Astrology Brand Heritage Showcase */}
        <aside className="intake-hero-right">
          <div className="portrait-stage">
            <img src="/brand/zodiac-wheel.svg" alt="" className="zodiac-wheel-bg" />
            <div className="portrait-arch">
              <img src="/brand/tarun-portrait.webp" alt="Portrait of Tarun Sengupta" />
            </div>
            <div className="medal-pill">
              <Award size={14} color="#f2a33a" /> Gold Medalist · Jyotish Ratna
            </div>
          </div>

          <blockquote className="heritage-quote">
            “A kundali is not a verdict. It is a map — and a good map tells you where the road bends.”
          </blockquote>
          <div style={{ fontSize: 12.5, color: "var(--text-secondary)", fontWeight: 600 }}>
            — Tarun Sengupta · Upkar Astrology, Asansol
          </div>

          <img src="/brand/ornament.svg" alt="" className="ornament-divider" />

          <div className="stats-strip">
            <div className="stat-box">
              <div className="stat-num">35+</div>
              <div className="stat-lbl">Years Practice</div>
            </div>
            <div className="stat-box">
              <div className="stat-num">20,000+</div>
              <div className="stat-lbl">Kundali Readings</div>
            </div>
            <div className="stat-box">
              <div className="stat-num">30K+</div>
              <div className="stat-lbl">Global Atlas</div>
            </div>
          </div>
        </aside>
      </main>

      <footer className="intake-footer">
        <strong>Upkar Astrology</strong> · Ground floor, Sulekha Apartment, Vidyasagar Sarani, Ashok Nagar, Asansol, West Bengal 713304 · Consultations: +91 70019 14791 · Swiss Ephemeris Offline Engine
      </footer>
    </div>
  );
};
