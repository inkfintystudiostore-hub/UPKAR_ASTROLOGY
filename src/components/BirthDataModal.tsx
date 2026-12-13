import React, { useMemo, useState } from "react";
import { getAutoTzOffset, OFFLINE_CITIES } from "../data/cities";
import { importJhdFile } from "../services/api";
import type { AyanamshaType, BirthData } from "../types/jyotish";

interface Props {
  initial: BirthData;
  savedCharts: BirthData[];
  onClose: () => void;
  onApply: (data: BirthData, saveToLibrary: boolean) => void;
  onDeleteSaved: (index: number) => void;
}

export const BirthDataModal: React.FC<Props> = ({
  initial,
  savedCharts,
  onClose,
  onApply,
  onDeleteSaved,
}) => {
  const [form, setForm] = useState<BirthData>(initial);
  const [cityQuery, setCityQuery] = useState("");
  const [jhdError, setJhdError] = useState<string | null>(null);

  const cityMatches = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    if (!q) return OFFLINE_CITIES.slice(0, 12);
    return OFFLINE_CITIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q)
    ).slice(0, 25);
  }, [cityQuery]);

  const handleJhdUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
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

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="card-header">
          <span>Birth Data &amp; Chart Preferences</span>
          <label className="btn btn-sm" style={{ cursor: "pointer" }}>
            Import .jhd (JHora)
            <input type="file" accept=".jhd,.txt" onChange={handleJhdUpload} style={{ display: "none" }} />
          </label>
        </div>

        <div className="modal-body">
          {jhdError && (
            <div style={{ color: "var(--danger)", marginBottom: 10, fontSize: 12 }}>
              .jhd Import Error: {jhdError}
            </div>
          )}

          {/* Saved Charts Quick Picker */}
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
                placeholder="e.g. India Independence"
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
              </select>
            </div>
          </div>

          <div className="form-grid" style={{ marginBottom: 12 }}>
            <div className="form-field">
              <label>Year</label>
              <input
                type="number"
                value={form.year}
                onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
              />
            </div>
            <div className="form-field">
              <label>Month (1–12)</label>
              <input
                type="number"
                min={1}
                max={12}
                value={form.month}
                onChange={(e) => setForm({ ...form, month: Number(e.target.value) })}
              />
            </div>
            <div className="form-field">
              <label>Day (1–31)</label>
              <input
                type="number"
                min={1}
                max={31}
                value={form.day}
                onChange={(e) => setForm({ ...form, day: Number(e.target.value) })}
              />
            </div>
            <div className="form-field">
              <label>Hour (0–23)</label>
              <input
                type="number"
                min={0}
                max={23}
                value={form.hour}
                onChange={(e) => setForm({ ...form, hour: Number(e.target.value) })}
              />
            </div>
            <div className="form-field">
              <label>Minute (0–59)</label>
              <input
                type="number"
                min={0}
                max={59}
                value={form.minute}
                onChange={(e) => setForm({ ...form, minute: Number(e.target.value) })}
              />
            </div>
            <div className="form-field">
              <label>Second (0–59)</label>
              <input
                type="number"
                min={0}
                max={59}
                value={form.second}
                onChange={(e) => setForm({ ...form, second: Number(e.target.value) })}
              />
            </div>
          </div>

          {/* Offline City Atlas */}
          <div style={{ marginBottom: 12 }}>
            <div className="form-field">
              <label>Offline City Atlas Search ({OFFLINE_CITIES.length} cities)</label>
              <input
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder="Type city, state, or country (e.g. Varanasi, Mumbai, Kolkata, London)..."
              />
            </div>
            <div className="city-dropdown">
              {cityMatches.map((c) => (
                <div
                  key={`${c.name}-${c.state}`}
                  className="city-option"
                  onClick={() =>
                    setForm({
                      ...form,
                      place: `${c.name}, ${c.country}`,
                      latitude: c.lat,
                      longitude: c.lon,
                      tz_offset: getAutoTzOffset(c.iana, c.tz, form.year, form.month, form.day),
                    })
                  }
                >
                  <span>
                    <strong>{c.name}</strong>, {c.state}, {c.country}
                  </span>
                  <span className="mono" style={{ color: "var(--text-muted)" }}>
                    {c.lat.toFixed(2)}°, {c.lon.toFixed(2)}° (UTC{c.tz >= 0 ? "+" : ""}
                    {c.tz})
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label>Place Label</label>
              <input
                value={form.place}
                onChange={(e) => setForm({ ...form, place: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label>Latitude (+N / -S)</label>
              <input
                type="number"
                step="0.0001"
                value={form.latitude}
                onChange={(e) => setForm({ ...form, latitude: Number(e.target.value) })}
              />
            </div>
            <div className="form-field">
              <label>Longitude (+E / -W)</label>
              <input
                type="number"
                step="0.0001"
                value={form.longitude}
                onChange={(e) => setForm({ ...form, longitude: Number(e.target.value) })}
              />
            </div>
            <div className="form-field">
              <label>Timezone (UTC hrs)</label>
              <input
                type="number"
                step="0.25"
                value={form.tz_offset}
                onChange={(e) => setForm({ ...form, tz_offset: Number(e.target.value) })}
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
        </div>

        <div className="modal-footer">
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn" onClick={() => onApply(form, true)}>
            Save &amp; Calculate
          </button>
          <button className="btn btn-primary" onClick={() => onApply(form, false)}>
            Calculate Chart
          </button>
        </div>
      </div>
    </div>
  );
};
