import React, { useEffect, useState } from "react";
import { calculateMatch, calculateTransits, calculateVarshaphala } from "../../services/api";
import type {
  BirthData,
  ChartCalculationResponse,
  DivisionalChart,
  MatchResult,
  TransitAndMuhurtaResponse,
  VarshaphalaResponse,
} from "../../types/jyotish";
import type { AppLang } from "../../utils/i18n";
import type { ClassicalPhaladeshSynthesis } from "../../utils/phaladesh";
import { formatAryaPlanet, formatAryaRashi, getPlanetColor } from "./aryabhattTheme";

const SAMPLE_PARTNER: BirthData = {
  name: "Partner B",
  year: 1995,
  month: 5,
  day: 14,
  hour: 10,
  minute: 30,
  second: 0,
  tz_offset: 5.5,
  latitude: 19.076,
  longitude: 72.8777,
  altitude: 14,
  place: "Mumbai, India",
  ayanamsha: "Lahiri",
  node_type: "Mean",
};

type RenderKundliFn = (chart: DivisionalChart, title: string, sav?: number[], size?: number) => React.ReactNode;

export const Page13TransitsAndSadeSati: React.FC<{
  data: ChartCalculationResponse;
  birth: BirthData;
  lang: AppLang;
}> = ({ data, birth, lang }) => {
  const [transit, setTransit] = useState<TransitAndMuhurtaResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const now = new Date();
    setLoading(true);
    calculateTransits({
      birth_data: birth,
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
      hour: now.getHours(),
      minute: now.getMinutes(),
      tz_offset: birth.tz_offset,
      latitude: birth.latitude,
      longitude: birth.longitude,
    })
      .then((res) => {
        if (!cancelled) setTransit(res);
      })
      .catch(() => {
        if (!cancelled) setTransit(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [birth]);

  const moonRashi = data.planets.find((p) => p.id === "Moon")?.rashi ?? data.lagna.rashi;

  return (
    <div>
      <div className="arya-section-title">
        {lang === "hi"
          ? "गोचर एवं साढ़ेसाती विवरण (Transits & Sade Sati)"
          : lang === "bn"
            ? "গোচর ও সাড়েসাতি বিবরণ (Transits & Sade Sati)"
            : "Current Transits (Gochar) & Sade Sati"}
      </div>

      {loading && <div style={{ fontSize: 12, padding: 8 }}>Computing current Gochar…</div>}

      {transit && (
        <>
          <div className="arya-grid-2" style={{ marginBottom: 12 }}>
            <table className="arya-table">
              <tbody>
                <tr>
                  <td className="arya-kv-k">Transit Time</td>
                  <td className="arya-kv-v">{transit.transit_datetime}</td>
                </tr>
                <tr>
                  <td className="arya-kv-k">Sade Sati Status</td>
                  <td className="arya-kv-v" style={{ color: "#C62828", fontWeight: 700 }}>
                    {transit.sade_sati_status}
                  </td>
                </tr>
                <tr>
                  <td className="arya-kv-k">Janma Rashi</td>
                  <td className="arya-kv-v">{formatAryaRashi(moonRashi, lang)}</td>
                </tr>
              </tbody>
            </table>
            <table className="arya-table">
              <tbody>
                <tr>
                  <td className="arya-kv-k">Tara Bala</td>
                  <td className="arya-kv-v">
                    {transit.tara_bala_name} ({transit.tara_bala_favorable ? "Favorable" : "Caution"})
                  </td>
                </tr>
                <tr>
                  <td className="arya-kv-k">Chandra Bala</td>
                  <td className="arya-kv-v">
                    House {transit.chandra_bala_house} ({transit.chandra_bala_favorable ? "Favorable" : "Caution"})
                  </td>
                </tr>
                <tr>
                  <td className="arya-kv-k">Muhurta Score</td>
                  <td className="arya-kv-v">{transit.muhurta_score} / 100</td>
                </tr>
              </tbody>
            </table>
          </div>

          <table className="arya-table">
            <thead>
              <tr>
                <th>Graha</th>
                <th>Rashi</th>
                <th>Degree</th>
                <th>Nakshatra</th>
                <th>From Lagna</th>
                <th>From Moon</th>
                <th>BAV / SAV</th>
                <th>Vedha / Status</th>
              </tr>
            </thead>
            <tbody>
              {transit.transit_planets.map((tp) => (
                <tr key={tp.id}>
                  <td style={{ color: getPlanetColor(tp.abbr || tp.id), fontWeight: 700 }}>
                    {formatAryaPlanet(tp.abbr || tp.id, lang)}
                    {tp.retrograde ? " (R)" : ""}
                  </td>
                  <td>{formatAryaRashi(tp.rashi, lang)}</td>
                  <td>{tp.dms}</td>
                  <td>{tp.nakshatra_name}</td>
                  <td>H{tp.house_from_lagna}</td>
                  <td>H{tp.house_from_moon}</td>
                  <td>
                    {tp.bav_bindus} / {tp.sav_bindus}
                  </td>
                  <td>
                    {tp.vedha_blocked
                      ? `Vedha by ${tp.vedha_by || "Planet"}`
                      : tp.favorable
                        ? "Favorable"
                        : "Neutral / Caution"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
};

export const Page14MatchingPatrika: React.FC<{
  birth: BirthData;
  savedCharts: BirthData[];
  lang: AppLang;
}> = ({ birth, savedCharts, lang }) => {
  const [partner, setPartner] = useState<BirthData>(() => {
    const other = savedCharts.find((c) => c.name !== birth.name);
    return other || SAMPLE_PARTNER;
  });
  const [match, setMatch] = useState<MatchResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    calculateMatch(birth, {
      ...partner,
      ayanamsha: birth.ayanamsha,
      node_type: birth.node_type,
    })
      .then((res) => {
        if (!cancelled) setMatch(res);
      })
      .catch(() => {
        if (!cancelled) setMatch(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [birth, partner]);

  return (
    <div>
      <div className="arya-section-title">
        {lang === "hi"
          ? "कुण्डली मिलान — अष्टकूट गुण मिलान"
          : lang === "bn"
            ? "কুণ্ডলী মিলন — অষ্টকূট গুণ বিচার"
            : "Kundli Matching (Ashta Koota Milan)"}
      </div>

      <div
        className="no-print"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          alignItems: "center",
          marginBottom: 10,
          padding: "6px 10px",
          border: "1px solid #ccc",
          background: "#FFFEFA",
          fontSize: 12,
        }}
      >
        <strong>Partner:</strong>
        {savedCharts.length > 0 && (
          <select
            value={partner.name}
            onChange={(e) => {
              const found = savedCharts.find((c) => c.name === e.target.value);
              if (found) setPartner(found);
            }}
            style={{ fontSize: 12, padding: "2px 6px" }}
          >
            {savedCharts.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name} ({c.place})
              </option>
            ))}
            {!savedCharts.some((c) => c.name === partner.name) && (
              <option value={partner.name}>{partner.name}</option>
            )}
          </select>
        )}
        <input
          type="text"
          value={partner.name}
          onChange={(e) => setPartner({ ...partner, name: e.target.value })}
          placeholder="Partner Name"
          style={{ width: 120, fontSize: 12, padding: "2px 6px" }}
        />
        <input
          type="number"
          value={partner.year}
          onChange={(e) => setPartner({ ...partner, year: Number(e.target.value) || 1995 })}
          style={{ width: 62, fontSize: 12, padding: "2px 4px" }}
          aria-label="Partner Year"
        />
        <input
          type="number"
          min={1}
          max={12}
          value={partner.month}
          onChange={(e) => setPartner({ ...partner, month: Number(e.target.value) || 1 })}
          style={{ width: 44, fontSize: 12, padding: "2px 4px" }}
          aria-label="Partner Month"
        />
        <input
          type="number"
          min={1}
          max={31}
          value={partner.day}
          onChange={(e) => setPartner({ ...partner, day: Number(e.target.value) || 1 })}
          style={{ width: 44, fontSize: 12, padding: "2px 4px" }}
          aria-label="Partner Day"
        />
      </div>

      {loading && <div style={{ fontSize: 12, padding: 8 }}>Computing Ashta Koota…</div>}

      {match && (
        <>
          <div className="arya-grid-2" style={{ marginBottom: 10 }}>
            <table className="arya-table">
              <tbody>
                <tr>
                  <td className="arya-kv-k">Bride / Person A</td>
                  <td className="arya-kv-v">{birth.name}</td>
                </tr>
                <tr>
                  <td className="arya-kv-k">Groom / Person B</td>
                  <td className="arya-kv-v">{partner.name}</td>
                </tr>
                <tr>
                  <td className="arya-kv-k">Total Guna Score</td>
                  <td className="arya-kv-v" style={{ color: "#1B7F3A", fontWeight: 800 }}>
                    {match.total_score} / {match.max_score} ({match.verdict})
                  </td>
                </tr>
              </tbody>
            </table>
            <table className="arya-table">
              <tbody>
                <tr>
                  <td className="arya-kv-k">{birth.name} Manglik</td>
                  <td className="arya-kv-v">{match.manglik_a ? "Yes" : "No"}</td>
                </tr>
                <tr>
                  <td className="arya-kv-k">{partner.name} Manglik</td>
                  <td className="arya-kv-v">{match.manglik_b ? "Yes" : "No"}</td>
                </tr>
                <tr>
                  <td className="arya-kv-k">Manglik Note</td>
                  <td className="arya-kv-v">{match.manglik_note}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <table className="arya-table">
            <thead>
              <tr>
                <th>Koota</th>
                <th>Obtained</th>
                <th>Max</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {match.kootas.map((k) => (
                <tr key={k.name}>
                  <td style={{ fontWeight: 700 }}>{k.name}</td>
                  <td style={{ fontWeight: 700 }}>{k.obtained}</td>
                  <td>{k.max}</td>
                  <td>{k.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
};

export const Page15VarshaphalaAndRemedies: React.FC<{
  data: ChartCalculationResponse;
  birth: BirthData;
  lang: AppLang;
  synthesis: ClassicalPhaladeshSynthesis;
  renderKundli: RenderKundliFn;
}> = ({ birth, lang, synthesis, renderKundli }) => {
  const currentYear = new Date().getFullYear();
  const [targetYear, setTargetYear] = useState(currentYear);
  const [varsha, setVarsha] = useState<VarshaphalaResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    calculateVarshaphala(birth, targetYear)
      .then((res) => {
        if (!cancelled) setVarsha(res);
      })
      .catch(() => {
        if (!cancelled) setVarsha(null);
      });
    return () => {
      cancelled = true;
    };
  }, [birth, targetYear]);

  return (
    <div>
      <div className="arya-section-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span>
          {lang === "hi"
            ? "वर्षफल एवं शास्त्रीय उपाय"
            : lang === "bn"
              ? "বর্ষফল ও শাস্ত্রীয় প্রতিকার"
              : "Varshaphala (Annual Tajika) & Classical Remedies"}
        </span>
        <span className="no-print" style={{ fontSize: 12, fontWeight: 400 }}>
          Year:{" "}
          <input
            type="number"
            value={targetYear}
            onChange={(e) => setTargetYear(Number(e.target.value) || currentYear)}
            style={{ width: 68, fontSize: 12, padding: "1px 5px" }}
          />
        </span>
      </div>

      {varsha && (
        <div className="arya-grid-2" style={{ marginBottom: 12, alignItems: "start" }}>
          <div>{renderKundli(varsha.varga_d1, `Varsha Kundli (${varsha.target_year})`, undefined, 250)}</div>
          <div>
            <table className="arya-table" style={{ marginBottom: 8 }}>
              <tbody>
                <tr>
                  <td className="arya-kv-k">Varsha Pravesh</td>
                  <td className="arya-kv-v">{varsha.solar_return_datetime}</td>
                </tr>
                <tr>
                  <td className="arya-kv-k">Muntha</td>
                  <td className="arya-kv-v">
                    {varsha.muntha_rashi_name} (H{varsha.muntha_house}) · Lord {formatAryaPlanet(varsha.muntha_lord, lang)}
                  </td>
                </tr>
                <tr>
                  <td className="arya-kv-k">Varsheshwara</td>
                  <td className="arya-kv-v" style={{ fontWeight: 700, color: getPlanetColor(varsha.varsheshwara) }}>
                    {formatAryaPlanet(varsha.varsheshwara, lang)}
                  </td>
                </tr>
              </tbody>
            </table>

            <table className="arya-table">
              <thead>
                <tr>
                  <th>Mudda Dasha</th>
                  <th>Start</th>
                  <th>End</th>
                </tr>
              </thead>
              <tbody>
                {varsha.mudda_dasha.slice(0, 6).map((m, idx) => (
                  <tr key={`${m.lord}-${idx}`}>
                    <td style={{ color: getPlanetColor(m.lord), fontWeight: 700 }}>
                      {formatAryaPlanet(m.lord, lang)}
                    </td>
                    <td>{m.start_date}</td>
                    <td>{m.end_date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="arya-section-title" style={{ marginTop: 10 }}>
        Classical Remedies &amp; Gemstone Guardrails
      </div>
      <table className="arya-table">
        <thead>
          <tr>
            <th>Category</th>
            <th>Planet / Focus</th>
            <th>Gemstone</th>
            <th>Classical Note</th>
          </tr>
        </thead>
        <tbody>
          {synthesis.recommendedGems.map((g, i) => (
            <tr key={`rec-${i}`}>
              <td style={{ color: "#1B7F3A", fontWeight: 700 }}>Recommended</td>
              <td style={{ fontWeight: 700 }}>{g.planet}</td>
              <td>{g.gem} ({g.metal}, {g.finger}, {g.day})</td>
              <td>{g.reason}</td>
            </tr>
          ))}
          {synthesis.avoidedGems.map((g, i) => (
            <tr key={`av-${i}`}>
              <td style={{ color: "#C62828", fontWeight: 700 }}>Avoid</td>
              <td style={{ fontWeight: 700 }}>{g.planet}</td>
              <td>{g.gem}</td>
              <td>{g.reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
