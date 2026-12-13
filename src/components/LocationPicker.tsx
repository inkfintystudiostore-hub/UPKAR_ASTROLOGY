import React, { useEffect, useMemo, useState } from "react";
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
  const [onlineResults, setOnlineResults] = useState<AtlasLocation[] | null>(null);
  const [searchingOnline, setSearchingOnline] = useState(false);
  const [onlineErr, setOnlineErr] = useState<string | null>(null);

  useEffect(() => {
    loadFullAtlas().then(setAtlas);
  }, []);

  const offlineMatches = useMemo(
    () => searchAtlasSync(atlas, query, 20),
    [atlas, query]
  );

  const displayedList = onlineResults ?? offlineMatches;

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
    setOnlineResults(null);
    setOnlineErr(null);
  };

  const handleOnlineLookup = async () => {
    const q = (query || place).trim();
    if (!q) return;
    setSearchingOnline(true);
    setOnlineErr(null);
    try {
      const res = await searchVillageOnline(q);
      setOnlineResults(res);
      if (res.length === 0) setOnlineErr("No matching location found online.");
    } catch (e) {
      setOnlineErr(String(e));
    } finally {
      setSearchingOnline(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {/* Place Search Box */}
      <div className="form-field" style={{ position: "relative" }}>
        <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>
            Place of Birth ({atlas.length.toLocaleString()} Offline Global Locations · Auto-DST)
          </span>
          <span className="mono" style={{ fontSize: 10.5, color: "var(--accent)" }}>
            {formatCoordDms(latitude, true)} · {formatCoordDms(longitude, false)}
          </span>
        </label>

        <div style={{ display: "flex", gap: 6 }}>
          <input
            value={open ? query : place}
            onFocus={() => {
              setQuery("");
              setOnlineResults(null);
              setOpen(true);
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setOnlineResults(null);
              onChange({ place: e.target.value, latitude, longitude, altitude, tzOffset });
              setOpen(true);
            }}
            placeholder="Search any city, town, or district worldwide (e.g. Asansol, Siliguri, Kashi, London)..."
            style={{ flex: 1 }}
          />
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setOpen(true);
              handleOnlineLookup();
            }}
            disabled={searchingOnline}
            title="Search small villages or exact addresses online via OpenStreetMap"
          >
            <Globe size={13} /> {searchingOnline ? "..." : "Village Lookup"}
          </button>
        </div>

        {open && (
          <div className="city-dropdown">
            {onlineErr && (
              <div style={{ padding: "6px 10px", fontSize: 11.5, color: "var(--danger)" }}>
                {onlineErr}
              </div>
            )}
            {displayedList.map((c, idx) => (
              <div
                key={`${c.name}-${c.state}-${c.lat}-${idx}`}
                className="city-option"
                onClick={() => pickLocation(c)}
              >
                <span>
                  <MapPin size={11} style={{ marginRight: 4, verticalAlign: "middle" }} />
                  <strong>{c.name}</strong>
                  {c.state ? `, ${c.state}` : ""}
                  {c.country ? `, ${c.country}` : ""}
                </span>
                <span className="mono" style={{ color: "var(--text-muted)", fontSize: 11 }}>
                  {c.lat.toFixed(3)}°, {c.lon.toFixed(3)}° · {c.alt}m
                </span>
              </div>
            ))}
            {displayedList.length === 0 && !onlineErr && (
              <div style={{ padding: "8px 10px", fontSize: 12, color: "var(--text-muted)" }}>
                Not in offline 30,000+ atlas — click <strong>Village Lookup</strong> or enter Latitude &amp; Longitude manually below.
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
                {onlineResults ? "Online OSM results" : `Showing top ${displayedList.length} of ${atlas.length.toLocaleString()} offline places`}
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
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
          gap: 8,
          background: "var(--bg-surface-2)",
          padding: "9px 10px",
          borderRadius: 8,
          border: "1px solid var(--border)",
        }}
      >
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
