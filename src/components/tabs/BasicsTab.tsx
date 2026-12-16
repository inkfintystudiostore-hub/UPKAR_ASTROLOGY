import React, { useState } from "react";
import { Compass, Grid, MessageCircle, Sparkles } from "lucide-react";
import type { ChartCalculationResponse, ChartStyle, ReaderMode } from "../../types/jyotish";
import type { AppLang } from "../../utils/i18n";
import { CuriosityGate } from "../CuriosityGate";
import { ChartView } from "../charts/ChartView";
import { HousePlanetInspector } from "../charts/HousePlanetInspector";
import { SudarshanaChakra } from "../charts/SudarshanaChakra";
import { AskQaTab } from "./AskQaTab";
import { ReportsTab } from "./ReportsTab";

interface Props {
  data: ChartCalculationResponse;
  chartStyle: ChartStyle;
  readerMode: ReaderMode;
  lang?: AppLang;
  readerLocked?: boolean;
  onNavigate?: (tab: "today" | "predictions" | "dashas" | "matching" | "kp" | "lalkitab" | "strengths" | "character" | "basics") => void;
  onOpenPaywall?: (feature: string) => void;
}

function dignityBadgeClass(d: string): string {
  if (d === "Exalted" || d === "Moolatrikona") return "badge badge-exalted";
  if (d === "Own Sign") return "badge badge-own";
  if (d === "Debilitated") return "badge badge-debilitated";
  if (d === "Enemy") return "badge badge-warn";
  return "badge badge-neutral";
}

export const BasicsTab: React.FC<Props> = ({
  data,
  chartStyle,
  readerMode,
  lang = "en",
  readerLocked = false,
  onNavigate,
  onOpenPaywall,
}) => {
  const [kundaliSub, setKundaliSub] = useState<"charts" | "phaladesh" | "numerology" | "qa">("charts");
  const [secondVarga, setSecondVarga] = useState("D9");
  const [showSav, setShowSav] = useState(false);
  const [selectedHouse, setSelectedHouse] = useState<number>(1);
  const [selectedPlanetId, setSelectedPlanetId] = useState<string | null>(null);

  const L = (en: string, hi: string, bn: string) => (lang === "hi" ? hi : lang === "bn" ? bn : en);
  const d1 = data.vargas[0];
  const d2Chart = data.vargas.find((v) => v.code === secondVarga) || data.vargas[8] || d1;
  const p = data.panchanga;
  const allRows = [data.lagna, ...data.planets];

  return (
    <div>
      <div className="subtabs">
        <button className={`btn btn-sm ${kundaliSub === "charts" ? "btn-active" : ""}`} onClick={() => setKundaliSub("charts")}>
          <Compass size={13} /> {L("Kundali & Planets", "कुंडली व ग्रह", "কুষ্ঠি ও গ্রহ")}
        </button>
        <button className={`btn btn-sm ${kundaliSub === "phaladesh" ? "btn-active" : ""}`} onClick={() => setKundaliSub("phaladesh")}>
          <Grid size={13} /> {L("12-House Phaladesh", "12-भाव फलादेश", "১২-ভাব ফলাদেশ")}
        </button>
        <button className={`btn btn-sm ${kundaliSub === "numerology" ? "btn-active" : ""}`} onClick={() => setKundaliSub("numerology")}>
          <Sparkles size={13} /> {L("Numerology & Lo Shu", "अंकज्योतिष व लो शू", "সংখ্যাতত্ত্ব ও লো শু")}
        </button>
        <button className={`btn btn-sm ${kundaliSub === "qa" ? "btn-active" : ""}`} onClick={() => setKundaliSub("qa")}>
          <MessageCircle size={13} /> {L("Ask Q&A", "प्रश्न-उत्तर", "প্রশ্ন-উত্তর")}
        </button>
      </div>

      {kundaliSub === "phaladesh" && (
        <CuriosityGate
          locked={readerLocked}
          title="12-House Classical Phaladesh"
          teaser={`Your personalized 12-House Phaladesh (EN/বাংলা/हिन्दी) for ${data.birth_data.name} is ready.`}
          onOpenPaywall={(feat) => onOpenPaywall?.(feat)}
        >
          <ReportsTab data={data} lang={lang} initialSub="phaladesh" singleSection onNavigate={onNavigate} />
        </CuriosityGate>
      )}

      {kundaliSub === "numerology" && (
        <CuriosityGate
          locked={readerLocked}
          title="Vedic Numerology & Lo Shu Grid"
          teaser={`Your Mulank, Bhagyank, Chaldean Name Number & Lo Shu Grid for ${data.birth_data.name} are ready.`}
          onOpenPaywall={(feat) => onOpenPaywall?.(feat)}
        >
          <ReportsTab data={data} lang={lang} initialSub="numerology" singleSection onNavigate={onNavigate} />
        </CuriosityGate>
      )}

      {kundaliSub === "qa" && (
        <AskQaTab
          data={data}
          lang={lang}
          onNavigate={(tKey) => onNavigate?.(tKey)}
          onOpenConsult={(feat) => onOpenPaywall?.(feat)}
        />
      )}

      {kundaliSub === "charts" && (
      <>
      {/* Interactive House & Planet Reader (Click any House or Planet in D-1 below) */}
      <HousePlanetInspector
        data={data}
        selectedHouse={selectedHouse}
        selectedPlanetId={selectedPlanetId}
        readerMode={readerMode}
        onSelectHouse={(h) => setSelectedHouse(h)}
        onSelectPlanet={(id) => setSelectedPlanetId(id)}
      />

      {/* Top Row: D1 Chart + Selectable Varga Chart + Panchanga */}
      <div className="grid-basics">
        <ChartView
          chart={d1}
          style={chartStyle}
          sav={showSav ? data.ashtakavarga.sav : undefined}
          title="Rashi (D-1) · Click any House or Planet"
          selectedHouse={selectedPlanetId ? null : selectedHouse}
          onSelectHouse={(h) => {
            setSelectedPlanetId(null);
            setSelectedHouse(h);
          }}
          onSelectPlanet={(id) => {
            setSelectedPlanetId(id);
            const found = data.planets.find((pl) => pl.id === id);
            if (found) setSelectedHouse(found.house);
          }}
          headerRight={
            <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 500, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={showSav}
                onChange={(e) => setShowSav(e.target.checked)}
              />
              SAV
            </label>
          }
        />

        {secondVarga === "SUDARSHANA" ? (
          <SudarshanaChakra
            data={data}
            size={310}
            title="Sudarshana Chakra (3-Ring)"
            headerRight={
              <select
                value={secondVarga}
                onChange={(e) => setSecondVarga(e.target.value)}
                style={{ padding: "2px 6px", fontSize: 11 }}
              >
                <option value="CHALIT">
                  {data.birth_data.ayanamsha === "Sayan" ? "House Cusps (Placidus)" : "Bhava Chalit (Sripati)"}
                </option>
                <option value="SUDARSHANA">Sudarshana Chakra (3-Ring)</option>
                {data.vargas.map((v) => (
                  <option key={v.code} value={v.code}>
                    {v.code} — {v.name}
                  </option>
                ))}
              </select>
            }
          />
        ) : (
          <ChartView
            chart={secondVarga === "CHALIT" && data.bhava_chalit ? data.bhava_chalit.chart : d2Chart}
            style={chartStyle}
            title={
              secondVarga === "CHALIT" && data.bhava_chalit
                ? data.bhava_chalit.chart.sanskrit_name
                : d2Chart.sanskrit_name
            }
            headerRight={
              <select
                value={secondVarga}
                onChange={(e) => setSecondVarga(e.target.value)}
                style={{ padding: "2px 6px", fontSize: 11 }}
              >
                <option value="CHALIT">
                  {data.birth_data.ayanamsha === "Sayan" ? "House Cusps (Placidus)" : "Bhava Chalit (Sripati)"}
                </option>
                <option value="SUDARSHANA">Sudarshana Chakra (3-Ring)</option>
                {data.vargas.map((v) => (
                  <option key={v.code} value={v.code}>
                    {v.code} — {v.name}
                  </option>
                ))}
              </select>
            }
          />
        )}

        <div className="card">
          <div className="card-header">
            <span>Panchanga &amp; Astronomical Data</span>
            <span className="badge badge-accent">{data.birth_data.ayanamsha}</span>
          </div>
          <div className="card-body">
            <div className="kv-grid">
              <div className="kv-row">
                <span className="kv-label">Vara (Day)</span>
                <span className="kv-val">{p.vara}</span>
              </div>
              <div className="kv-row">
                <span className="kv-label">Tithi</span>
                <span className="kv-val">
                  {p.paksha.split(" ")[0]} {p.tithi_name} ({p.tithi_percent_left}% left)
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-label">Nakshatra</span>
                <span className="kv-val">
                  {p.nakshatra_name} P{p.nakshatra_pada} ({p.nakshatra_lord})
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-label">Yoga</span>
                <span className="kv-val">{p.yoga_name}</span>
              </div>
              <div className="kv-row">
                <span className="kv-label">Karana</span>
                <span className="kv-val">{p.karana_name}</span>
              </div>
              <div className="kv-row">
                <span className="kv-label">Hora Lord</span>
                <span className="kv-val">{p.hora_lord}</span>
              </div>
              <div className="kv-row">
                <span className="kv-label">Sunrise / Sunset</span>
                <span className="kv-val mono">
                  {p.sunrise.slice(0, 5)} / {p.sunset.slice(0, 5)}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-label">Day Duration</span>
                <span className="kv-val mono">{p.day_duration}</span>
              </div>
              <div className="kv-row">
                <span className="kv-label">Rahu Kaal</span>
                <span className="kv-val mono">{p.rahu_kaal}</span>
              </div>
              <div className="kv-row">
                <span className="kv-label">Yamaganda</span>
                <span className="kv-val mono">{p.yamaganda}</span>
              </div>
              <div className="kv-row">
                <span className="kv-label">Gulika Kaal</span>
                <span className="kv-val mono">{p.gulika_kaal}</span>
              </div>
              <div className="kv-row">
                <span className="kv-label">Abhijit Muhurta</span>
                <span className="kv-val mono">{p.abhijit_muhurta}</span>
              </div>
              <div className="kv-row">
                <span className="kv-label">Masa / Samvatsara</span>
                <span className="kv-val">
                  {p.masa} · {p.samvatsara}
                </span>
              </div>
              <div className="kv-row">
                <span className="kv-label">Ayanamsha</span>
                <span className="kv-val mono">{p.ayanamsha_dms}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Optional Sripati Bhava Chalit Cusp & Shift Table when Chalit is selected */}
      {secondVarga === "CHALIT" && data.bhava_chalit && (
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="card-header">
            <span>Nirayana Bhava Chalit — {data.bhava_chalit.system} Cusps &amp; House Shifts</span>
            <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
              Shifted from D-1:{" "}
              {data.bhava_chalit.placements
                .filter((p) => p.shifted)
                .map((p) => `${p.abbr} (H${p.rashi_house}→H${p.chalit_house})`)
                .join(", ") || "None (all planets match D-1 houses)"}
            </span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Bhava</th>
                  <th>Sandhi Start</th>
                  <th>Bhava Madhya (Cusp)</th>
                  <th>Sandhi End</th>
                  <th>Planets in Bhava</th>
                </tr>
              </thead>
              <tbody>
                {data.bhava_chalit.cusps.map((c) => (
                  <tr key={c.house}>
                    <td style={{ fontWeight: 700 }}>House {c.house}</td>
                    <td className="mono">{c.sandhi_start_dms}</td>
                    <td className="mono" style={{ fontWeight: 600 }}>
                      {c.madhya_rashi_name.split(" ")[0]} {c.madhya_dms}
                    </td>
                    <td className="mono">{c.sandhi_end_dms}</td>
                    <td style={{ fontWeight: 700, color: "var(--accent)" }}>
                      {c.planets.join(", ") || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Bottom Row: Planetary Longitudes Table + Special Lagnas */}
      <div className="split-sidebar-right">
        <div className="card">
          <div className="card-header">
            <span>Graha Sthiti (Planetary Positions)</span>
            <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
              Nodes: {data.birth_data.node_type} · JD {p.julian_day.toFixed(4)}
            </span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Body</th>
                  <th>Rashi</th>
                  <th>Longitude</th>
                  <th>Nakshatra (Pada)</th>
                  <th>Nak Lord</th>
                  <th>House</th>
                  <th>Dignity</th>
                  <th>Karaka</th>
                  <th>Flags</th>
                </tr>
              </thead>
              <tbody>
                {allRows.map((pl) => {
                  const chalit = data.bhava_chalit?.placements.find((c) => c.id === pl.id);
                  const avastha = data.avasthas?.find((a) => a.planet === pl.name);
                  return (
                    <tr key={pl.id}>
                      <td style={{ fontWeight: 700 }}>
                        {pl.name} <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>({pl.abbr})</span>
                      </td>
                      <td>{pl.rashi_name}</td>
                      <td className="mono">{pl.dms}</td>
                      <td>
                        {pl.nakshatra_name} <span style={{ color: "var(--text-muted)" }}>P{pl.pada}</span>
                      </td>
                      <td>{pl.nakshatra_lord}</td>
                      <td style={{ textAlign: "center", fontWeight: 600 }}>
                        {pl.house}
                        {chalit?.shifted && (
                          <span
                            title={`Shifts to House ${chalit.chalit_house} in Sripati Bhava Chalit`}
                            style={{ marginLeft: 4, fontSize: 10.5, color: "var(--accent)", fontWeight: 700 }}
                          >
                            →{chalit.chalit_house}
                          </span>
                        )}
                      </td>
                      <td>
                        <span className={dignityBadgeClass(pl.dignity)}>{pl.dignity}</span>
                      </td>
                      <td>
                        {pl.karaka && <span className="badge badge-accent">{pl.karaka}</span>}
                      </td>
                      <td style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                        {pl.retrograde && pl.abbr !== "Ra" && pl.abbr !== "Ke" && (
                          <span className="badge badge-warn">Retro</span>
                        )}
                        {pl.combust && <span className="badge badge-debilitated">Combust</span>}
                        {pl.vargottama && <span className="badge badge-exalted">Vargottama</span>}
                        {avastha && (
                          <span className="badge badge-neutral" title={`Baladi: ${avastha.baladi} · Deeptadi: ${avastha.deeptadi}`}>
                            {avastha.baladi.split(" ")[0]}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <span>Special Lagnas &amp; Arudhas</span>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Lagna</th>
                <th>Rashi</th>
                <th>Deg</th>
              </tr>
            </thead>
            <tbody>
              {data.special_lagnas.map((sl) => (
                <tr key={sl.abbr}>
                  <td style={{ fontWeight: 600 }}>
                    {sl.name} <span style={{ color: "var(--text-muted)" }}>({sl.abbr})</span>
                  </td>
                  <td>{sl.rashi_name.split(" ")[0]}</td>
                  <td className="mono">{sl.dms}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Classical Chakras: Avakahada, Ghatak & 9-Tara */}
      {data.classical_chakras && (
        <div className="grid-2" style={{ marginTop: 14 }}>
          <div className="card">
            <div className="card-header">
              <span>Avakahada &amp; Ghatak Chakra</span>
              <span className="badge badge-accent">Namakshar: {data.classical_chakras.avakahada.namakshar}</span>
            </div>
            <div className="card-body" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="kv-grid">
                <div className="kv-row">
                  <span className="kv-label">Lagna / Rashi Lord</span>
                  <span className="kv-val">
                    {data.classical_chakras.avakahada.lagna_lord} · {data.classical_chakras.avakahada.rashi_lord}
                  </span>
                </div>
                <div className="kv-row">
                  <span className="kv-label">Nakshatra / Lord</span>
                  <span className="kv-val">
                    {data.classical_chakras.avakahada.nakshatra_pada} ({data.classical_chakras.avakahada.nakshatra_lord})
                  </span>
                </div>
                <div className="kv-row">
                  <span className="kv-label">Gana / Yoni / Nadi</span>
                  <span className="kv-val">
                    {data.classical_chakras.avakahada.gana} · {data.classical_chakras.avakahada.yoni} · {data.classical_chakras.avakahada.nadi}
                  </span>
                </div>
                <div className="kv-row">
                  <span className="kv-label">Varna / Vashya / Tatva</span>
                  <span className="kv-val">
                    {data.classical_chakras.avakahada.varna} · {data.classical_chakras.avakahada.vashya} · {data.classical_chakras.avakahada.tatva}
                  </span>
                </div>
                <div className="kv-row">
                  <span className="kv-label">Paya (Rashi / Nakshatra)</span>
                  <span className="kv-val">
                    {data.classical_chakras.avakahada.paya_rashi} / {data.classical_chakras.avakahada.paya_nakshatra}
                  </span>
                </div>
                <div className="kv-row">
                  <span className="kv-label">Bhayat / Bhabhog</span>
                  <span className="kv-val mono">
                    {data.classical_chakras.avakahada.bhayat} / {data.classical_chakras.avakahada.bhabhog}
                  </span>
                </div>
              </div>

              <div className="kv-grid">
                <div className="kv-row">
                  <span className="kv-label">Ghatak Masa / Tithi</span>
                  <span className="kv-val">
                    {data.classical_chakras.ghatak.masa} · {data.classical_chakras.ghatak.tithi}
                  </span>
                </div>
                <div className="kv-row">
                  <span className="kv-label">Ghatak Vara / Nakshatra</span>
                  <span className="kv-val">
                    {data.classical_chakras.ghatak.vara} · {data.classical_chakras.ghatak.nakshatra}
                  </span>
                </div>
                <div className="kv-row">
                  <span className="kv-label">Ghatak Yoga / Karana</span>
                  <span className="kv-val">
                    {data.classical_chakras.ghatak.yoga} · {data.classical_chakras.ghatak.karana}
                  </span>
                </div>
                <div className="kv-row">
                  <span className="kv-label">Ghatak Prahara / Lagna</span>
                  <span className="kv-val">
                    Prahara {data.classical_chakras.ghatak.prahara} · {data.classical_chakras.ghatak.lagna}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <span>9-Tara Chakra (from Janma Nakshatra)</span>
              <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
                Transit &amp; Muhurta favorability
              </span>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tara</th>
                    <th>Status</th>
                    <th>Nakshatras (3 Cycles)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.classical_chakras.tara.map((tr) => (
                    <tr key={tr.tara_number}>
                      <td style={{ fontWeight: 700 }}>
                        {tr.tara_number}. {tr.tara_name}
                      </td>
                      <td>
                        <span className={`badge ${tr.favorable ? "badge-exalted" : "badge-warn"}`}>
                          {tr.favorable ? "Favorable" : "Caution"}
                        </span>
                      </td>
                      <td style={{ fontSize: 11.5 }}>{tr.nakshatras.join(" · ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
};
