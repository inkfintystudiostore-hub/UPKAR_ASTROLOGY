import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  MapPin,
  Moon,
  Sparkles,
  Sun,
  Target,
  Upload,
} from "lucide-react";
import { getAutoTzOffset, OFFLINE_CITIES } from "../data/cities";
import { importJhdFile } from "../services/api";
import type { AyanamshaType, BirthData } from "../types/jyotish";

interface Props {
  initial: BirthData;
  savedCharts: BirthData[];
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onSubmit: (data: BirthData, saveToLibrary: boolean) => void;
  onQuickPrashna: () => void;
}

export const OpeningIntake: React.FC<Props> = ({
  initial,
  savedCharts,
  theme,
  onToggleTheme,
  onSubmit,
  onQuickPrashna,
}) => {
  const [name, setName] = useState(initial.name === "India Independence" ? "" : initial.name);
  const [dateStr, setDateStr] = useState(
    `${initial.year}-${String(initial.month).padStart(2, "0")}-${String(initial.day).padStart(2, "0")}`
  );
  const [timeStr, setTimeStr] = useState(
    `${String(initial.hour).padStart(2, "0")}:${String(initial.minute).padStart(2, "0")}:${String(initial.second).padStart(2, "0")}`
  );
  const [place, setPlace] = useState(initial.place);
  const [latitude, setLatitude] = useState(initial.latitude);
  const [longitude, setLongitude] = useState(initial.longitude);
  const [tzOffset, setTzOffset] = useState(initial.tz_offset);
  const [ayanamsha, setAyanamsha] = useState<AyanamshaType>(initial.ayanamsha);
  const [nodeType, setNodeType] = useState<"Mean" | "True">(initial.node_type);
  const [saveToLib, setSaveToLib] = useState(true);
  const [showCoords, setShowCoords] = useState(false);

  const [cityQuery, setCityQuery] = useState("");
  const [showCityList, setShowCityList] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const cityMatches = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    if (!q) return OFFLINE_CITIES.slice(0, 10);
    return OFFLINE_CITIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q)
    ).slice(0, 15);
  }, [cityQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const [y, m, d] = dateStr.split("-").map(Number);
    const tParts = timeStr.split(":").map(Number);
    const hh = tParts[0] || 0;
    const mm = tParts[1] || 0;
    const ss = tParts[2] || 0;

    if (!y || !m || !d) {
      setErr("Please enter a valid date of birth.");
      return;
    }

    onSubmit(
      {
        name: name.trim() || "Native Chart",
        year: y,
        month: m,
        day: d,
        hour: hh,
        minute: mm,
        second: ss,
        tz_offset: tzOffset,
        latitude,
        longitude,
        altitude: 0,
        place: place.trim() || `${latitude.toFixed(2)}N, ${longitude.toFixed(2)}E`,
        ayanamsha,
        node_type: nodeType,
      },
      saveToLib
    );
  };

  const handleImportJhd = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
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
            Enter birth details below to generate the complete Vedic Kundli, Hourly/Daily/Monthly
            predictions, 100-Year Life Chart, D1–D60 Vargas, Dashas, KP &amp; Ashtakavarga.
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
            <div className="intake-form-grid" style={{ marginBottom: 14 }}>
              <div className="form-field" style={{ gridColumn: "span 2" }}>
                <label>Person&apos;s Full Name</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav Sengupta"
                  autoFocus
                  style={{ fontSize: 14.5, padding: "8px 12px", fontWeight: 500 }}
                />
              </div>

              <div className="form-field">
                <label>Date of Birth</label>
                <input
                  type="date"
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label>Time of Birth (24h · HH:MM:SS)</label>
                <input
                  type="time"
                  step="1"
                  value={timeStr}
                  onChange={(e) => setTimeStr(e.target.value)}
                  required
                />
              </div>

              <div className="form-field" style={{ gridColumn: "span 2", position: "relative" }}>
                <label style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>Place of Birth (Offline City Atlas · Auto-DST)</span>
                  <button
                    type="button"
                    onClick={() => setShowCoords(!showCoords)}
                    style={{
                      border: "none",
                      background: "transparent",
                      color: "var(--accent)",
                      fontSize: 11,
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    {showCoords ? "Hide Lat/Lon" : "Edit Lat/Lon/TZ"}
                  </button>
                </label>
                <div style={{ position: "relative" }}>
                  <input
                    value={showCityList ? cityQuery : place}
                    onFocus={() => {
                      setCityQuery("");
                      setShowCityList(true);
                    }}
                    onChange={(e) => {
                      setCityQuery(e.target.value);
                      setPlace(e.target.value);
                      setShowCityList(true);
                    }}
                    placeholder="Search city (e.g. Asansol, Kolkata, New Delhi, Mumbai, London)..."
                    style={{ width: "100%" }}
                  />
                </div>
                {showCityList && (
                  <div className="city-dropdown">
                    {cityMatches.map((c) => (
                      <div
                        key={`${c.name}-${c.state}`}
                        className="city-option"
                        onClick={() => {
                          const [y, m, d] = dateStr.split("-").map(Number);
                          const autoTz = getAutoTzOffset(c.iana, c.tz, y || 2000, m || 1, d || 1);
                          setPlace(`${c.name}, ${c.country}`);
                          setLatitude(c.lat);
                          setLongitude(c.lon);
                          setTzOffset(autoTz);
                          setShowCityList(false);
                        }}
                      >
                        <span>
                          <MapPin size={11} style={{ marginRight: 4, verticalAlign: "middle" }} />
                          <strong>{c.name}</strong>, {c.state}, {c.country}
                        </span>
                        <span className="mono" style={{ color: "var(--text-muted)" }}>
                          {c.lat.toFixed(2)}°, {c.lon.toFixed(2)}° (UTC{c.tz >= 0 ? "+" : ""}
                          {c.tz})
                        </span>
                      </div>
                    ))}
                    <div
                      style={{
                        padding: "5px 10px",
                        textAlign: "right",
                        fontSize: 11,
                        color: "var(--accent)",
                        cursor: "pointer",
                      }}
                      onClick={() => setShowCityList(false)}
                    >
                      Close list
                    </div>
                  </div>
                )}
              </div>

              {showCoords && (
                <>
                  <div className="form-field">
                    <label>Latitude (+N / -S)</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={latitude}
                      onChange={(e) => setLatitude(Number(e.target.value))}
                    />
                  </div>
                  <div className="form-field">
                    <label>Longitude (+E / -W)</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={longitude}
                      onChange={(e) => setLongitude(Number(e.target.value))}
                    />
                  </div>
                  <div className="form-field">
                    <label>Timezone (UTC hrs)</label>
                    <input
                      type="number"
                      step="0.25"
                      value={tzOffset}
                      onChange={(e) => setTzOffset(Number(e.target.value))}
                    />
                  </div>
                </>
              )}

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

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 14,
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
              <span className="mono" style={{ color: "var(--text-muted)" }}>
                {latitude.toFixed(2)}°N, {longitude.toFixed(2)}°E · UTC{tzOffset >= 0 ? "+" : ""}
                {tzOffset}
              </span>
            </div>

            <button type="submit" className="intake-cta">
              <Sparkles size={16} /> Generate Kundli &amp; Predictions <ArrowRight size={16} />
            </button>
          </form>

          {/* Saved Charts Quick Open */}
          {savedCharts.length > 0 && (
            <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid var(--border)" }}>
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
              <div className="stat-num">100 Yr</div>
              <div className="stat-lbl">Life Forecast</div>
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
