import React, { useState } from "react";
import { importJhdFile } from "../services/api";
import type { AyanamshaType, BirthData, DashaYearMode, MasaMode, NodeDignityMode, SunriseMode } from "../types/jyotish";
import { normalizeBirthData } from "../utils/birthSync";
import { DateTimeFields } from "./DateTimeFields";
import { LocationPicker } from "./LocationPicker";

interface Props {
  initial: BirthData;
  savedCharts: BirthData[];
  onClose: () => void;
  onApply: (data: BirthData, saveToLibrary: boolean) => void;
  onDeleteSaved: (index: number) => void;
  onImportLibrary?: (charts: BirthData[]) => void;
}

export const BirthDataModal: React.FC<Props> = ({
  initial,
  savedCharts,
  onClose,
  onApply,
  onDeleteSaved,
  onImportLibrary,
}) => {
  const [form, setForm] = useState<BirthData>(initial);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(
    Boolean(
      (initial.sunrise_mode && initial.sunrise_mode !== "CenterRefraction") ||
      (initial.dasha_year_mode && initial.dasha_year_mode !== "Calendar360") ||
      (initial.masa_mode && initial.masa_mode !== "Purnimanta") ||
      initial.sav_include_lagna ||
      initial.node_dignity_mode === "Classical"
    )
  );
  const [jhdError, setJhdError] = useState<string | null>(null);

  const handleExportLibraryJson = () => {
    const blob = new Blob([JSON.stringify(savedCharts, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `upkar-clients-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportLibraryJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !onImportLibrary) return;
    setJhdError(null);
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed)) throw new Error("Expected JSON array of charts");
      const valid = parsed.filter((c) => c && typeof c.name === "string" && typeof c.year === "number");
      if (valid.length === 0) throw new Error("No valid charts found in JSON");
      onImportLibrary(valid);
    } catch (err) {
      setJhdError(`Backup import failed: ${String(err)}`);
    }
  };

  const handleJhdUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setJhdError(null);
    try {
      const text = await file.text();
      const baseName = file.name.replace(/\.jhd$/i, "");
      const parsed = await importJhdFile(text, baseName);
      setForm(parsed);
    } catch (err) {
      setJhdError(String(err));
    }
  };

  const sanitizeForm = (f: BirthData): BirthData => normalizeBirthData(f);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="card-header">
          <span>Birth Data &amp; Chart Preferences</span>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {savedCharts.length > 0 && (
              <button className="btn btn-sm" onClick={handleExportLibraryJson} title="Backup saved client charts as JSON">
                Backup JSON
              </button>
            )}
            {onImportLibrary && (
              <label className="btn btn-sm" style={{ cursor: "pointer" }} title="Restore client charts from JSON backup">
                Restore JSON
                <input type="file" accept=".json" onChange={handleImportLibraryJson} style={{ display: "none" }} />
              </label>
            )}
            <label className="btn btn-sm" style={{ cursor: "pointer" }}>
              Import .jhd (JHora)
              <input type="file" accept=".jhd,.txt" onChange={handleJhdUpload} style={{ display: "none" }} />
            </label>
          </div>
        </div>

        <div className="modal-body">
          {jhdError && (
            <div style={{ color: "var(--danger)", marginBottom: 10, fontSize: 12 }}>
              .jhd Import Error: {jhdError}
            </div>
          )}

          {savedCharts.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 4, textTransform: "uppercase" }}>
                Saved Charts Library
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {savedCharts.map((c, idx) => (
                  <div
                    key={`${c.name}-${idx}`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      background: "var(--bg-surface-2)",
                      border: "1px solid var(--border)",
                      borderRadius: 5,
                      padding: "3px 8px",
                      fontSize: 12,
                    }}
                  >
                    <span style={{ cursor: "pointer", fontWeight: 600 }} onClick={() => setForm(c)}>
                      {c.name} ({c.year}-{String(c.month).padStart(2, "0")}-{String(c.day).padStart(2, "0")})
                    </span>
                    <button
                      onClick={() => onDeleteSaved(idx)}
                      style={{
                        border: "none",
                        background: "transparent",
                        color: "var(--danger)",
                        cursor: "pointer",
                        fontWeight: 700,
                        paddingLeft: 4,
                      }}
                      title="Remove saved chart"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="form-grid" style={{ marginBottom: 12 }}>
            <div className="form-field" style={{ gridColumn: "span 2" }}>
              <label>Native / Chart Name</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Aarav Sengupta"
              />
            </div>
            <div className="form-field">
              <label>Ayanamsha</label>
              <select
                value={form.ayanamsha}
                onChange={(e) => setForm({ ...form, ayanamsha: e.target.value as AyanamshaType })}
              >
                <option value="Lahiri">Lahiri (Chitrapaksha)</option>
                <option value="TrueChitra">True Chitra (Spica 180°)</option>
                <option value="PushyaPaksha">Pushya Paksha (PVRN / JHora)</option>
                <option value="Raman">B.V. Raman</option>
                <option value="KP">Krishnamurti (KP)</option>
                <option value="Yukteswar">Sri Yukteswar</option>
                <option value="FaganBradley">Fagan / Bradley</option>
                <option value="Aryabhata">Aryabhata (Aryabhatiya)</option>
                <option value="SuryaSiddhanta">Surya Siddhanta</option>
                <option value="Sayan">Sayan / Tropical (Western 0°)</option>
              </select>
            </div>
          </div>

          <DateTimeFields
            year={form.year}
            month={form.month}
            day={form.day}
            hour={form.hour}
            minute={form.minute}
            second={form.second}
            showSeconds={true}
            onChange={(dt) => setForm({ ...form, ...dt })}
          />

          {/* 30,000+ Global Atlas + Manual Latitude / Longitude / Altitude / TZ */}
          <div style={{ marginBottom: 12 }}>
            <LocationPicker
              place={form.place}
              latitude={form.latitude}
              longitude={form.longitude}
              altitude={form.altitude ?? 0}
              tzOffset={form.tz_offset}
              year={form.year}
              month={form.month}
              day={form.day}
              onChange={(loc) =>
                setForm({
                  ...form,
                  place: loc.place,
                  latitude: loc.latitude,
                  longitude: loc.longitude,
                  altitude: loc.altitude,
                  tz_offset: loc.tzOffset,
                })
              }
            />
          </div>

          <div className="form-field">
            <label>Rahu / Ketu Nodes</label>
            <select
              value={form.node_type}
              onChange={(e) => setForm({ ...form, node_type: e.target.value as "Mean" | "True" })}
            >
              <option value="Mean">Mean Nodes (Parashara / JHora default)</option>
              <option value="True">True (Osculating) Nodes</option>
            </select>
          </div>

          <div style={{ marginTop: 10 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowAdvanced((v) => !v)}
              style={{ width: "100%", justifyContent: "space-between", display: "flex" }}
            >
              <span>Advanced Calculation Options (Panchang &amp; Classical Toggles)</span>
              <span>{showAdvanced ? "▲" : "▼"}</span>
            </button>

            {showAdvanced && (
              <div
                style={{
                  marginTop: 8,
                  padding: 10,
                  borderRadius: 6,
                  border: "1px solid var(--border)",
                  background: "var(--bg-surface-2)",
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                  gap: 10,
                }}
              >
                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Sunrise / Sunset Limb</label>
                  <select
                    value={form.sunrise_mode ?? "CenterRefraction"}
                    onChange={(e) => setForm({ ...form, sunrise_mode: e.target.value as SunriseMode })}
                  >
                    <option value="CenterRefraction">Disc Centre + Refraction (Default)</option>
                    <option value="UpperLimbRefraction">Upper Limb + Refraction (Civil)</option>
                    <option value="CenterNoRefraction">Disc Centre, No Refraction (Traditional)</option>
                  </select>
                </div>

                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Dasha Year Length</label>
                  <select
                    value={form.dasha_year_mode ?? "Calendar360"}
                    onChange={(e) => {
                      const mode = e.target.value as DashaYearMode;
                      setForm({
                        ...form,
                        dasha_year_mode: mode,
                        dasha_year_days: mode === "Solar365" ? 365.2425 : 360,
                      });
                    }}
                  >
                    <option value="Calendar360">360-Day Calendar (Aryabhatt / Panchang Default)</option>
                    <option value="Solar365">365.2425 Days (Astronomical Solar / JHora)</option>
                    <option value="Savana360">360.0 Days (Literal Savana JD)</option>
                  </select>
                </div>

                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Lunar Month (Masa)</label>
                  <select
                    value={form.masa_mode ?? "Purnimanta"}
                    onChange={(e) => setForm({ ...form, masa_mode: e.target.value as MasaMode })}
                  >
                    <option value="Purnimanta">Purnimanta (North Indian / Aryabhatt)</option>
                    <option value="Amanta">Amanta (South Indian)</option>
                  </select>
                </div>

                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Sarvashtakavarga (SAV) Total</label>
                  <select
                    value={form.sav_include_lagna ? "386" : "337"}
                    onChange={(e) => setForm({ ...form, sav_include_lagna: e.target.value === "386" })}
                  >
                    <option value="337">7 Planets Only (337 Bindus)</option>
                    <option value="386">Include Lagna BAV (386 Bindus)</option>
                  </select>
                </div>

                <div className="form-field" style={{ marginBottom: 0 }}>
                  <label>Rahu / Ketu Dignity</label>
                  <select
                    value={form.node_dignity_mode ?? "Neutral"}
                    onChange={(e) => setForm({ ...form, node_dignity_mode: e.target.value as NodeDignityMode })}
                  >
                    <option value="Neutral">Neutral (Modern Standard)</option>
                    <option value="Classical">Classical Exaltation / Friendship</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn" onClick={() => onApply(sanitizeForm(form), true)}>
            Save &amp; Calculate
          </button>
          <button className="btn btn-primary" onClick={() => onApply(sanitizeForm(form), false)}>
            Calculate Chart
          </button>
        </div>
      </div>
    </div>
  );
};
