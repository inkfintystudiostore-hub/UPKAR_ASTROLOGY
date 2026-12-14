import React, { useState } from "react";
import { importJhdFile } from "../services/api";
import type { AyanamshaType, BirthData } from "../types/jyotish";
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

  const sanitizeForm = (f: BirthData): BirthData => {
    const year = Math.max(1800, Math.min(2200, Math.round(Number(f.year) || 2000)));
    const month = Math.max(1, Math.min(12, Math.round(Number(f.month) || 1)));
    const maxDay = new Date(year, month, 0).getDate();
    const day = Math.max(1, Math.min(maxDay, Math.round(Number(f.day) || 1)));
    const hour = Math.max(0, Math.min(23, Math.round(Number(f.hour) || 0)));
    const minute = Math.max(0, Math.min(59, Math.round(Number(f.minute) || 0)));
    const second = Math.max(0, Math.min(59, Math.round(Number(f.second) || 0)));
    const latitude = Math.max(-90, Math.min(90, Number.isFinite(f.latitude) ? f.latitude : 0));
    const longitude = Math.max(-180, Math.min(180, Number.isFinite(f.longitude) ? f.longitude : 0));
    const tz_offset = Math.max(-12, Math.min(14, Number.isFinite(f.tz_offset) ? f.tz_offset : 0));
    const altitude = Number.isFinite(f.altitude) ? f.altitude : 0;
    return {
      ...f,
      name: f.name.trim() || "Native Chart",
      year,
      month,
      day,
      hour,
      minute,
      second,
      latitude,
      longitude,
      tz_offset,
      altitude,
    };
  };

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
              </select>
            </div>
          </div>

          <div className="form-grid" style={{ marginBottom: 12 }}>
            <div className="form-field">
              <label>Year</label>
              <input type="number" value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })} />
            </div>
            <div className="form-field">
              <label>Month (1–12)</label>
              <input type="number" min={1} max={12} value={form.month} onChange={(e) => setForm({ ...form, month: Number(e.target.value) })} />
            </div>
            <div className="form-field">
              <label>Day (1–31)</label>
              <input type="number" min={1} max={31} value={form.day} onChange={(e) => setForm({ ...form, day: Number(e.target.value) })} />
            </div>
            <div className="form-field">
              <label>Hour (0–23)</label>
              <input type="number" min={0} max={23} value={form.hour} onChange={(e) => setForm({ ...form, hour: Number(e.target.value) })} />
            </div>
            <div className="form-field">
              <label>Minute (0–59)</label>
              <input type="number" min={0} max={59} value={form.minute} onChange={(e) => setForm({ ...form, minute: Number(e.target.value) })} />
            </div>
            <div className="form-field">
              <label>Second (0–59)</label>
              <input type="number" min={0} max={59} value={form.second} onChange={(e) => setForm({ ...form, second: Number(e.target.value) })} />
            </div>
          </div>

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
