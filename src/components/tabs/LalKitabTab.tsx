import React, { useMemo, useState } from "react";
import { calculateChart } from "../../services/api";
import type { BirthData, ChartCalculationResponse, ChartStyle, DivisionalChart } from "../../types/jyotish";
import { lookupKpHorarySeed } from "../../utils/kpHorary249";
import { ChartView } from "../charts/ChartView";

interface Props {
  data: ChartCalculationResponse;
  birth: BirthData;
  chartStyle: ChartStyle;
}

// Classical Lal Kitab 12-year repeating Varshphal house-shift table
const LK_VARSHPHAL_TABLE: number[][] = [
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  [4, 9, 10, 5, 7, 1, 11, 3, 12, 8, 6, 2],
  [7, 4, 8, 9, 1, 10, 12, 5, 6, 11, 2, 3],
  [10, 12, 5, 2, 6, 8, 4, 1, 11, 3, 7, 9],
  [9, 5, 12, 11, 8, 4, 2, 10, 7, 1, 3, 6],
  [11, 8, 9, 6, 10, 7, 3, 12, 1, 2, 5, 4],
  [2, 11, 1, 8, 4, 9, 5, 6, 3, 12, 10, 7],
  [6, 3, 2, 10, 11, 5, 8, 9, 4, 7, 12, 1],
  [8, 6, 4, 12, 2, 3, 9, 11, 10, 5, 1, 7],
  [5, 7, 11, 1, 12, 2, 6, 4, 8, 9, 3, 10],
  [12, 10, 6, 3, 9, 11, 1, 7, 2, 4, 8, 5],
  [3, 1, 7, 7, 3, 12, 10, 2, 5, 6, 9, 11],
];

const PRASHNA_TOPICS = [
  { key: "General", label: "General Yes / No (Lagna & 11th)", cusp: 11, goodHouses: [1, 2, 5, 9, 10, 11] },
  { key: "Career", label: "Career / Job / Promotion (10th)", cusp: 10, goodHouses: [2, 6, 10, 11] },
  { key: "Marriage", label: "Marriage / Relationship (7th)", cusp: 7, goodHouses: [2, 7, 11] },
  { key: "Wealth", label: "Wealth / Property / Deal (2nd & 4th)", cusp: 2, goodHouses: [2, 4, 6, 11] },
  { key: "Travel", label: "Foreign Travel / Visa (9th & 12th)", cusp: 12, goodHouses: [3, 9, 12] },
  { key: "Health", label: "Health & Recovery (1st & 11th)", cusp: 1, goodHouses: [1, 5, 9, 11] },
  { key: "Legal", label: "Legal Victory / Competition (6th)", cusp: 6, goodHouses: [1, 6, 10, 11] },
];

export const LalKitabTab: React.FC<Props> = ({ data, birth, chartStyle }) => {
  const [sub, setSub] = useState<"lalkitab" | "prashna">("lalkitab");
  const lk = data.lal_kitab;
  const currentAge = Math.max(1, Math.min(100, new Date().getFullYear() - birth.year + 1));
  const [selectedAge, setSelectedAge] = useState<number>(lk?.age || currentAge);

  // Prashna state
  const [question, setQuestion] = useState<string>("");
  const [topicKey, setTopicKey] = useState<string>("General");
  const [seedNum, setSeedNum] = useState<string>("");
  const [prashnaChart, setPrashnaChart] = useState<ChartCalculationResponse | null>(null);
  const [prashnaLoading, setPrashnaLoading] = useState(false);
  const [prashnaError, setPrashnaError] = useState<string | null>(null);

  const varshphalChart: DivisionalChart | null = useMemo(() => {
    if (!lk) return null;
    const row = LK_VARSHPHAL_TABLE[(selectedAge - 1) % 12];
    return {
      code: `LK-V${selectedAge}`,
      name: `Lal Kitab Varshphal (Age ${selectedAge})`,
      sanskrit_name: `Lal Kitab Annual Chart — Age ${selectedAge}`,
      signification: `Annual Lal Kitab Varshphal house shifts for Age ${selectedAge}`,
      lagna_rashi: 0,
      placements: lk.planets.map((p) => {
        const vh = row[(p.natal_house - 1) % 12];
        const orig = data.planets.find((pl) => pl.id === p.id);
        return {
          id: p.id,
          abbr: p.abbr,
          rashi: (vh - 1) % 12,
          degree_in_rashi: orig?.degree_in_rashi ?? 15,
          retrograde: orig?.retrograde ?? false,
          combust: orig?.combust ?? false,
          dignity: orig?.dignity ?? "Neutral",
          vargottama: false,
        };
      }),
    };
  }, [lk, selectedAge, data.planets]);

  const castPrashna = async () => {
    setPrashnaLoading(true);
    setPrashnaError(null);
    try {
      const now = new Date();
      const tz = -now.getTimezoneOffset() / 60;
      const parsedSeed = Number(seedNum);
      const validSeed = Number.isInteger(parsedSeed) && parsedSeed >= 1 && parsedSeed <= 249 ? parsedSeed : undefined;
      const prashnaBirth: BirthData = {
        name: question.trim() ? `Prashna: ${question.trim().slice(0, 40)}` : "Prashna Horary Chart",
        year: now.getFullYear(),
        month: now.getMonth() + 1,
        day: now.getDate(),
        hour: now.getHours(),
        minute: now.getMinutes(),
        second: now.getSeconds(),
        tz_offset: Number.isFinite(tz) ? tz : birth.tz_offset,
        latitude: birth.latitude,
        longitude: birth.longitude,
        altitude: birth.altitude ?? 0,
        place: birth.place,
        ayanamsha: "KP",
        node_type: birth.node_type,
        horary_seed: validSeed,
      };
      const res = await calculateChart(prashnaBirth);
      setPrashnaChart(res);
    } catch (e) {
      setPrashnaError(String(e));
    } finally {
      setPrashnaLoading(false);
    }
  };

  const prashnaVerdict = useMemo(() => {
    if (!prashnaChart) return null;
    const topic = PRASHNA_TOPICS.find((t) => t.key === topicKey) || PRASHNA_TOPICS[0];
    const seed = Number(seedNum);
    const seedEntry = Number.isInteger(seed) ? lookupKpHorarySeed(seed) : null;
    // Backend rotates all 12 Placidus cusps to exact KP Horary Seed when horary_seed is set
    const cuspEntry = prashnaChart.kp.cusps[topic.cusp - 1];
    const subLordName = cuspEntry?.sub_lord || seedEntry?.subLord || "Jupiter";
    const subPlanet = prashnaChart.kp.planets.find((p) => p.planet === subLordName);
    const sigs = subPlanet?.significators || [];
    const hits = sigs.filter((h) => topic.goodHouses.includes(h));
    const maleficHits = sigs.filter((h) => [6, 8, 12].includes(h) && !topic.goodHouses.includes(h));
    const moon = prashnaChart.planets[1];
    const moonStrong = [1, 2, 4, 5, 7, 9, 10, 11].includes(moon.house);

    let verdict = "Moderate / Needs Effort";
    let badge = "badge-warn";
    if (hits.length >= 2 && maleficHits.length <= 1) {
      verdict = "Strong Yes / Favorable";
      badge = "badge-exalted";
    } else if (hits.length >= 1 && moonStrong) {
      verdict = "Favorable (With Timing)";
      badge = "badge-own";
    } else if (hits.length === 0 && maleficHits.length >= 1) {
      verdict = "Delayed / Caution Advised";
      badge = "badge-debilitated";
    }

    return {
      topic,
      subLordName,
      sigs,
      hits,
      moonHouse: moon.house,
      moonNak: `${moon.nakshatra_name} P${moon.pada}`,
      verdict,
      badge,
      usedSeed: seedEntry,
    };
  }, [prashnaChart, topicKey, seedNum]);

  return (
    <div>
      <div className="subtabs">
        <button className={`btn btn-sm ${sub === "lalkitab" ? "btn-active" : ""}`} onClick={() => setSub("lalkitab")}>
          Lal Kitab (Kundli · Varshphal · Rinas · Upayas)
        </button>
        <button className={`btn btn-sm ${sub === "prashna" ? "btn-active" : ""}`} onClick={() => setSub("prashna")}>
          Prashna (Horary &amp; KP Seed 1–249)
        </button>
      </div>

      {sub === "lalkitab" && lk && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))", gap: 14 }}>
            <ChartView chart={lk.chart} style={chartStyle} title="Lal Kitab Natal Kundli (Aries-Fixed)" size={300} />
            {varshphalChart && (
              <ChartView
                chart={varshphalChart}
                style={chartStyle}
                title={`Lal Kitab Varshphal (Age ${selectedAge})`}
                size={300}
                headerRight={
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11 }}>
                    Age:
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={selectedAge}
                      onChange={(e) => setSelectedAge(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
                      style={{ width: 52, padding: "2px 4px", fontSize: 11 }}
                    />
                  </label>
                }
              />
            )}
          </div>

          {/* Karmic Debts (Rinas) */}
          <div className="card">
            <div className="card-header">
              <span>Lal Kitab Karmic Debts (Rinas) Scanner</span>
              <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
                Active Rinas: {lk.rinas.filter((r) => r.present).length} / {lk.rinas.length}
              </span>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Rina (Debt)</th>
                    <th>Status</th>
                    <th>Trigger Rule</th>
                    <th>Indication &amp; Traditional Remedy</th>
                  </tr>
                </thead>
                <tbody>
                  {lk.rinas.map((r) => (
                    <tr key={r.name}>
                      <td style={{ fontWeight: 700 }}>{r.name}</td>
                      <td>
                        <span className={`badge ${r.present ? "badge-warn" : "badge-exalted"}`}>
                          {r.present ? "Present" : "Clear"}
                        </span>
                      </td>
                      <td style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{r.trigger}</td>
                      <td style={{ fontSize: 12 }}>
                        <div>{r.effect}</div>
                        {r.present && (
                          <div style={{ color: "var(--accent)", marginTop: 2 }}>
                            <strong>Upaya:</strong> {r.remedy}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Planetary Pakka Ghar & Practical Upayas */}
          <div className="card">
            <div className="card-header">
              <span>Pakka Ghar, Annual Varshphal &amp; Practical Upayas</span>
              <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
                Showing Varshphal shifts for Age {selectedAge}
              </span>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Planet</th>
                    <th>Natal H</th>
                    <th>Varshphal H</th>
                    <th>Pakka Ghar</th>
                    <th>Nature</th>
                    <th>Assessment &amp; Practical Upaya</th>
                  </tr>
                </thead>
                <tbody>
                  {lk.planets.map((p) => {
                    const row = LK_VARSHPHAL_TABLE[(selectedAge - 1) % 12];
                    const vh = row[(p.natal_house - 1) % 12];
                    return (
                      <tr key={p.id}>
                        <td style={{ fontWeight: 700 }}>{p.name}</td>
                        <td className="mono">H{p.natal_house}</td>
                        <td className="mono" style={{ fontWeight: 700, color: "var(--accent)" }}>
                          H{vh}
                        </td>
                        <td className="mono">H{p.pakka_ghar}</td>
                        <td>
                          <span
                            className={`badge ${
                              p.nature.includes("Benefic")
                                ? "badge-exalted"
                                : p.nature.includes("Challenged")
                                  ? "badge-debilitated"
                                  : "badge-neutral"
                            }`}
                          >
                            {p.nature}
                          </span>
                        </td>
                        <td style={{ fontSize: 12 }}>
                          <div>{p.note}</div>
                          <div style={{ color: "var(--text-secondary)", marginTop: 2 }}>{p.upaya}</div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {sub === "prashna" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="card">
            <div className="card-header">
              <span>Prashna (Horary) Question &amp; Instant Chart Caster</span>
              <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
                Uses live current time at {birth.place} + KP Ayanamsha
              </span>
            </div>
            <div className="card-body">
              <div className="form-grid" style={{ marginBottom: 12 }}>
                <div className="form-field" style={{ gridColumn: "span 2" }}>
                  <label>Your Question (Optional)</label>
                  <input
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="e.g. Will this job offer or business deal succeed?"
                  />
                </div>
                <div className="form-field">
                  <label>Question Domain (Karya Bhava)</label>
                  <select value={topicKey} onChange={(e) => setTopicKey(e.target.value)}>
                    {PRASHNA_TOPICS.map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>KP Horary Seed (1–249, optional)</label>
                  <input
                    type="number"
                    min={1}
                    max={249}
                    value={seedNum}
                    onChange={(e) => setSeedNum(e.target.value)}
                    placeholder="Leave blank for live moment"
                  />
                </div>
              </div>
              <button className="btn btn-primary" onClick={castPrashna} disabled={prashnaLoading}>
                {prashnaLoading ? "Casting Prashna Chart..." : "Cast Prashna Chart Now"}
              </button>
              {prashnaError && (
                <div style={{ color: "var(--danger)", marginTop: 8, fontSize: 12 }}>{prashnaError}</div>
              )}
            </div>
          </div>

          {prashnaChart && prashnaVerdict && (
            <div className="split-sidebar-right">
              <div className="card">
                <div className="card-header">
                  <span>Prashna Verdict — {prashnaVerdict.topic.label}</span>
                  <span className={`badge ${prashnaVerdict.badge}`}>{prashnaVerdict.verdict}</span>
                </div>
                <div className="card-body">
                  <div className="kv-grid" style={{ marginBottom: 12 }}>
                    <div className="kv-row">
                      <span className="kv-label">Prashna Moment</span>
                      <span className="kv-val mono">
                        {prashnaChart.birth_data.year}-{String(prashnaChart.birth_data.month).padStart(2, "0")}-
                        {String(prashnaChart.birth_data.day).padStart(2, "0")}{" "}
                        {String(prashnaChart.birth_data.hour).padStart(2, "0")}:
                        {String(prashnaChart.birth_data.minute).padStart(2, "0")}
                      </span>
                    </div>
                    <div className="kv-row">
                      <span className="kv-label">Prashna Lagna</span>
                      <span className="kv-val">
                        {prashnaChart.lagna.rashi_name} {prashnaChart.lagna.dms}
                      </span>
                    </div>
                    <div className="kv-row">
                      <span className="kv-label">Prashna Moon</span>
                      <span className="kv-val">
                        House {prashnaVerdict.moonHouse} · {prashnaVerdict.moonNak}
                      </span>
                    </div>
                    <div className="kv-row">
                      <span className="kv-label">
                        {prashnaVerdict.usedSeed
                          ? `KP Seed #${prashnaVerdict.usedSeed.seed} (${prashnaVerdict.usedSeed.rashiName.split(" ")[0]})`
                          : `Cusp ${prashnaVerdict.topic.cusp} Sub-Lord`}
                      </span>
                      <span className="kv-val" style={{ fontWeight: 700, color: "var(--accent)" }}>
                        {prashnaVerdict.usedSeed
                          ? `${prashnaVerdict.usedSeed.signLord} / ${prashnaVerdict.usedSeed.starLord} / ${prashnaVerdict.usedSeed.subLord}`
                          : prashnaVerdict.subLordName}
                      </span>
                    </div>
                    <div className="kv-row">
                      <span className="kv-label">Signified Houses</span>
                      <span className="kv-val mono">
                        {prashnaVerdict.sigs.length ? prashnaVerdict.sigs.map((h) => `H${h}`).join(", ") : "None"}
                      </span>
                    </div>
                    <div className="kv-row">
                      <span className="kv-label">Supporting Hits</span>
                      <span className="kv-val mono">
                        {prashnaVerdict.hits.length ? prashnaVerdict.hits.map((h) => `H${h}`).join(", ") : "None"}
                      </span>
                    </div>
                    <div className="kv-row">
                      <span className="kv-label">KP Ruling Planets</span>
                      <span className="kv-val">{prashnaChart.kp.ruling_planets.join(" · ")}</span>
                    </div>
                  </div>
                </div>
              </div>

              <ChartView
                chart={prashnaChart.vargas[0]}
                style={chartStyle}
                title="Prashna Lagna Kundli (Now)"
                size={300}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
