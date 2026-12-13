import React, { useEffect, useMemo, useRef, useState } from "react";
import { Globe, MapPin, Navigation } from "lucide-react";
import {
  AtlasLocation,
  formatCoordDms,
  loadFullAtlas,
  resolveTzForLocation,
  searchAtlasSync,
  searchVillageOnline,
} from "../services/atlas";

interface Props {
  place: string;
  latitude: number;
  longitude: number;
  altitude: number;
  tzOffset: number;
  year: number;
  month: number;
  day: number;
  onChange: (next: {
    place: string;
    latitude: number;
    longitude: number;
    altitude: number;
    tzOffset: number;
  }) => void;
}

export const LocationPicker: React.FC<Props> = ({
  place,
  latitude,
  longitude,
  altitude,
  tzOffset,
  year,
  month,
  day,
  onChange,
}) => {
  const [atlas, setAtlas] = useState<AtlasLocation[]>([]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [liveResults, setLiveResults] = useState<AtlasLocation[]>([]);
  const [searchingOnline, setSearchingOnline] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    loadFullAtlas().then(setAtlas);
  }, []);

  const offlineMatches = useMemo(
    () => searchAtlasSync(atlas, query, 12),
    [atlas, query]
  );

  // Automatic debounced live search for small cities, villages & PIN codes (zero extra clicks!)
  useEffect(() => {
    const q = query.trim();
    if (!open || q.length < 3) {
      setLiveResults([]);
      setSearchingOnline(false);
      return;
    }

    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setSearchingOnline(true);
      try {
        const res = await searchVillageOnline(q, ctrl.signal);
        if (!ctrl.signal.aborted) {
          setLiveResults(res);
        }
      } catch {
        // offline or aborted — offline atlas still works
      } finally {
        if (!ctrl.signal.aborted) setSearchingOnline(false);
      }
    }, 320);

    return () => {
      clearTimeout(timer);
    };
  }, [query, open]);

  // Merge offline + live village results (deduplicated)
  const displayedList = useMemo(() => {
    const merged: AtlasLocation[] = [...offlineMatches];
    const seen = new Set(
      offlineMatches.map((m) => `${m.name.toLowerCase()}|${m.lat.toFixed(1)}|${m.lon.toFixed(1)}`)
    );
    for (const lr of liveResults) {
      const k = `${lr.name.toLowerCase()}|${lr.lat.toFixed(1)}|${lr.lon.toFixed(1)}`;
      if (!seen.has(k)) {
        seen.add(k);
        merged.push(lr);
      }
    }
    return merged.slice(0, 20);
  }, [offlineMatches, liveResults]);

  const pickLocation = (loc: AtlasLocation) => {
    const tz = resolveTzForLocation(loc, year || 2000, month || 1, day || 1);
    const label = [loc.name, loc.state, loc.country].filter(Boolean).join(", ");
    onChange({
      place: label,
      latitude: loc.lat,
      longitude: loc.lon,
      altitude: loc.alt,
      tzOffset: tz,
    });
    setOpen(false);
    setLiveResults([]);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {/* Place Search Box */}
      <div className="form-field" style={{ position: "relative" }}>
        <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 4 }}>
          <span>
            Place of Birth ({atlas.length.toLocaleString()} Offline + Live Global Village Atlas)
          </span>
          <span className="mono" style={{ fontSize: 10.5, color: "var(--accent)" }}>
            {formatCoordDms(latitude, true)} · {formatCoordDms(longitude, false)}
          </span>
        </label>

        <input
          value={open ? query : place}
          onFocus={() => {
            setQuery("");
            setLiveResults([]);
            setOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            onChange({ place: e.target.value, latitude, longitude, altitude, tzOffset });
            setOpen(true);
          }}
          placeholder="Type any city, small town, village, or Indian PIN code (e.g. Raniganj, 713304, Bolpur)..."
          style={{ width: "100%" }}
        />

        {open && (
          <div className="city-dropdown">
            {displayedList.map((c, idx) => (
              <div
                key={`${c.name}-${c.state}-${c.lat}-${idx}`}
                className="city-option"
                onClick={() => pickLocation(c)}
              >
                <span>
                  {c.source === "live" ? (
                    <Globe size={11} style={{ marginRight: 4, verticalAlign: "middle", color: "var(--accent-2)" }} />
                  ) : (
                    <MapPin size={11} style={{ marginRight: 4, verticalAlign: "middle" }} />
                  )}
                  <strong>{c.name}</strong>
                  {c.state ? `, ${c.state}` : ""}
                  {c.country ? `, ${c.country}` : ""}
                </span>
                <span className="mono" style={{ color: "var(--text-muted)", fontSize: 11 }}>
                  {c.lat.toFixed(3)}°, {c.lon.toFixed(3)}°{c.alt ? ` · ${c.alt}m` : ""}
                </span>
              </div>
            ))}

            {displayedList.length === 0 && !searchingOnline && (
              <div style={{ padding: "8px 10px", fontSize: 12, color: "var(--text-muted)" }}>
                Type at least 3 letters to search millions of villages worldwide, or enter Latitude &amp; Longitude manually below.
              </div>
            )}

            <div
              style={{
                padding: "5px 10px",
                display: "flex",
                justifyContent: "space-between",
                fontSize: 11,
                background: "var(--bg-surface-2)",
              }}
            >
              <span style={{ color: "var(--text-muted)" }}>
                {searchingOnline
                  ? "Searching live villages & small towns..."
                  : `${offlineMatches.length} offline + ${liveResults.length} live village matches`}
              </span>
              <span
                style={{ color: "var(--accent)", cursor: "pointer", fontWeight: 600 }}
                onClick={() => setOpen(false)}
              >
                Close
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Always-Visible Manual Precision Coordinates (Latitude, Longitude, Altitude, Timezone) */}
      <div className="coords-grid">
        <div className="form-field">
          <label style={{ display: "flex", alignItems: "center", gap: 3 }}>
            <Navigation size={10} /> Latitude (+N/-S)
          </label>
          <input
            type="number"
            step="0.0001"
            min={-90}
            max={90}
            value={latitude}
            onChange={(e) =>
              onChange({ place, latitude: Number(e.target.value), longitude, altitude, tzOffset })
            }
            className="mono"
          />
        </div>

        <div className="form-field">
          <label>Longitude (+E/-W)</label>
          <input
            type="number"
            step="0.0001"
            min={-180}
            max={180}
            value={longitude}
            onChange={(e) =>
              onChange({ place, latitude, longitude: Number(e.target.value), altitude, tzOffset })
            }
            className="mono"
          />
        </div>

        <div className="form-field">
          <label>Altitude (m)</label>
          <input
            type="number"
            step="1"
            min={-500}
            max={9000}
            value={altitude}
            onChange={(e) =>
              onChange({ place, latitude, longitude, altitude: Number(e.target.value), tzOffset })
            }
            className="mono"
          />
        </div>

        <div className="form-field">
          <label>Timezone (UTC)</label>
          <input
            type="number"
            step="0.25"
            min={-12}
            max={14}
            value={tzOffset}
            onChange={(e) =>
              onChange({ place, latitude, longitude, altitude, tzOffset: Number(e.target.value) })
            }
            className="mono"
          />
        </div>
      </div>
    </div>
  );
};
