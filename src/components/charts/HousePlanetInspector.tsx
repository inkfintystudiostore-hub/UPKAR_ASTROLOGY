import React from "react";
import type { ChartCalculationResponse, ReaderMode } from "../../types/jyotish";
import { getSavThresholds } from "../../utils/lifeInsights";
import { getDrishtiRashis } from "./drishti";

interface Props {
  data: ChartCalculationResponse;
  selectedHouse: number;
  selectedPlanetId: string | null;
  readerMode: ReaderMode;
  onSelectHouse: (h: number) => void;
  onSelectPlanet: (id: string | null) => void;
}

const HOUSE_INFO: Record<
  number,
  { sanskrit: string; title: string; meaning: string; plain: string }
> = {
  1: {
    sanskrit: "Tanu Bhava",
    title: "Self, Body & Life Direction",
    meaning: "Personality, vitality, appearance, temperament & overall life trajectory.",
    plain: "Your core identity, health foundation, and how you naturally approach life.",
  },
  2: {
    sanskrit: "Dhana Bhava",
    title: "Wealth, Family & Speech",
    meaning: "Accumulated savings, lineage, speech, values & nourishment.",
    plain: "How you save money, speak with others, and experience family support.",
  },
  3: {
    sanskrit: "Sahaja Bhava",
    title: "Courage, Skills & Siblings",
    meaning: "Initiative, self-effort, communication, writing, short trips & siblings.",
    plain: "Your grit, everyday skills, hobbies, and willingness to take initiative.",
  },
  4: {
    sanskrit: "Sukha Bhava",
    title: "Home, Mother & Inner Peace",
    meaning: "Property, vehicles, emotional security, education & mother.",
    plain: "Your emotional comfort, home life, real estate, and sense of belonging.",
  },
  5: {
    sanskrit: "Putra Bhava",
    title: "Intelligence, Creativity & Children",
    meaning: "Purva Punya, romance, creative brilliance, speculation & progeny.",
    plain: "Your creative spark, learning capacity, romance, and joy with children.",
  },
  6: {
    sanskrit: "Ripu Bhava",
    title: "Work Routine, Health & Obstacles",
    meaning: "Daily service, competition, debts, recovery & overcoming rivals.",
    plain: "How you handle daily work, stress, competition, and health routines.",
  },
  7: {
    sanskrit: "Yuvati Bhava",
    title: "Marriage & Partnerships",
    meaning: "Spouse, long-term commitment, business partners & public dealings.",
    plain: "Your approach to marriage, close partnerships, and mutual trust.",
  },
  8: {
    sanskrit: "Randhra Bhava",
    title: "Transformation & Deep Research",
    meaning: "Longevity, sudden changes, inheritance, hidden knowledge & resilience.",
    plain: "How you navigate major life turning points, shared finances, and inner depth.",
  },
  9: {
    sanskrit: "Dharma Bhava",
    title: "Fortune, Wisdom & Long Travel",
    meaning: "Higher learning, mentors, ethics, luck, father & distant journeys.",
    plain: "Your luck factor, life philosophy, higher education, and long-distance travel.",
  },
  10: {
    sanskrit: "Karma Bhava",
    title: "Career, Status & Public Impact",
    meaning: "Profession, authority, reputation, achievements & life's public work.",
    plain: "Your career path, public recognition, leadership, and professional legacy.",
  },
  11: {
    sanskrit: "Labha Bhava",
    title: "Gains, Income & Social Network",
    meaning: "Financial inflows, fulfilled desires, elder siblings & influential allies.",
    plain: "Your income growth, supportive network, and long-term aspirations.",
  },
  12: {
    sanskrit: "Vyaya Bhava",
    title: "Foreign Lands, Rest & Moksha",
    meaning: "Expenses, sleep, solitude, overseas settlement & spiritual liberation.",
    plain: "Foreign connections, behind-the-scenes work, rest, and spiritual detachment.",
  },
};

const RASHI_LORD_NAME = [
  "Mars",
  "Venus",
  "Mercury",
  "Moon",
  "Sun",
  "Mercury",
  "Venus",
  "Mars",
  "Jupiter",
  "Saturn",
  "Saturn",
  "Jupiter",
];

const RASHI_NAMES = [
  "Mesha (Aries)",
  "Vrishabha (Taurus)",
  "Mithuna (Gemini)",
  "Karka (Cancer)",
  "Simha (Leo)",
  "Kanya (Virgo)",
  "Tula (Libra)",
  "Vrishchika (Scorpio)",
  "Dhanu (Sagittarius)",
  "Makara (Capricorn)",
  "Kumbha (Aquarius)",
  "Meena (Pisces)",
];

const PLANET_PLAIN: Record<string, string> = {
  Sun: "Vitality, leadership, confidence, authority, and father.",
  Moon: "Emotions, mind, intuition, comfort, and mother.",
  Mars: "Drive, courage, technical energy, land, and decisive action.",
  Mercury: "Intellect, communication, business, analysis, and adaptability.",
  Jupiter: "Wisdom, growth, fortune, mentors, wealth, and ethics.",
  Venus: "Love, harmony, artistry, comforts, luxury, and relationships.",
  Saturn: "Discipline, patience, long-term career mastery, and karmic structure.",
  Rahu: "Unconventional ambition, innovation, foreign links, and rapid breakthroughs.",
  Ketu: "Intuition, spiritual insight, research depth, and detachment.",
};

export const HousePlanetInspector: React.FC<Props> = ({
  data,
  selectedHouse,
  selectedPlanetId,
  readerMode,
  onSelectHouse,
  onSelectPlanet,
}) => {
  const rashi = (data.lagna.rashi + selectedHouse - 1) % 12;
  const info = HOUSE_INFO[selectedHouse] || HOUSE_INFO[1];
  const lordName = RASHI_LORD_NAME[rashi];
  const lordPlanet = data.planets.find((p) => p.name === lordName);
  const occupants = data.planets.filter((p) => p.house === selectedHouse);
  const savVal = data.ashtakavarga.sav[rashi] ?? 28;
  const savTh = getSavThresholds(data.ashtakavarga.sav_total);
  const savLabel =
    savVal >= savTh.high
      ? `Strong Support (≥${savTh.high})`
      : savVal <= savTh.low
        ? `Needs Effort (≤${savTh.low})`
        : `Balanced (${savTh.low + 1}–${savTh.high - 1})`;

  // Planets casting Graha Drishti onto this house's rashi
  const d1 = data.vargas[0];
  const aspectingPlanets = d1.placements
    .filter((pl) => pl.abbr !== "As" && getDrishtiRashis(pl).includes(rashi))
    .map((pl) => pl.id);

  // Active MD/AD activation check
  const { mahadasha, antardasha } = data.active_dasha_chain;
  const dashaActivated =
    lordName === mahadasha ||
    lordName === antardasha ||
    occupants.some((o) => o.name === mahadasha || o.name === antardasha);

  const selectedPlanet = selectedPlanetId
    ? data.planets.find((p) => p.id === selectedPlanetId) || null
    : null;
  const selectedSb = selectedPlanet
    ? data.shadbala.find((s) => s.planet === selectedPlanet.name)
    : null;
  const selectedVim = selectedPlanet
    ? data.vimsopaka?.find((v) => v.planet === selectedPlanet.name)
    : null;
  const selectedAvastha = selectedPlanet
    ? data.avasthas?.find((a) => a.planet === selectedPlanet.name)
    : null;
  const selectedChalit = selectedPlanet
    ? data.bhava_chalit?.placements.find((c) => c.id === selectedPlanet.id)
    : null;
  const selectedLk = selectedPlanet
    ? data.lal_kitab?.planets.find((l) => l.id === selectedPlanet.id)
    : null;
  const selectedBhavaBala = data.bhava_bala?.find((b) => b.house === selectedHouse);
  const chalitHouseEntry = data.bhava_chalit?.cusps.find((c) => c.house === selectedHouse);

  const relatedYogas = data.yogas.filter((y) =>
    selectedPlanet
      ? y.planets.includes(selectedPlanet.name)
      : y.planets.includes(lordName) || occupants.some((o) => y.planets.includes(o.name))
  );

  return (
    <div className="card" style={{ marginBottom: 12, borderLeft: "4px solid var(--accent-2)" }}>
      <div className="card-header" style={{ flexWrap: "wrap", gap: 6 }}>
        <span>
          {selectedPlanet
            ? `Interactive Reader — ${selectedPlanet.name} in House ${selectedPlanet.house} (${selectedPlanet.rashi_name.split(" ")[0]})`
            : `Interactive Chart Reader — House ${selectedHouse}: ${info.title}`}
        </span>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
            <button
              key={h}
              className={`btn btn-sm ${!selectedPlanet && selectedHouse === h ? "btn-active" : ""}`}
              style={{ padding: "1px 6px", fontSize: 10.5 }}
              onClick={() => {
                onSelectPlanet(null);
                onSelectHouse(h);
              }}
            >
              H{h}
            </button>
          ))}
        </div>
      </div>

      <div className="card-body">
        {selectedPlanet ? (
          <div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
              <span className="badge badge-accent">House {selectedPlanet.house}</span>
              <span className="badge badge-own">{selectedPlanet.rashi_name}</span>
              <span className="badge badge-neutral">Dignity: {selectedPlanet.dignity}</span>
              {selectedSb && (
                <span className="badge badge-exalted">
                  Shadbala: {selectedSb.strength_label} ({selectedSb.ratio.toFixed(2)}x)
                </span>
              )}
              {selectedVim && (
                <span className={`badge ${selectedVim.shodashavarga >= 13 ? "badge-exalted" : "badge-neutral"}`}>
                  Vimsopaka (16): {selectedVim.shodashavarga.toFixed(1)}/20
                </span>
              )}
              {selectedAvastha && (
                <span className="badge badge-neutral">
                  {selectedAvastha.baladi.split(" ")[0]} · {selectedAvastha.deeptadi.split(" ")[0]}
                </span>
              )}
              {selectedChalit?.shifted && (
                <span className="badge badge-warn">
                  Sripati Chalit: H{selectedChalit.rashi_house} → H{selectedChalit.chalit_house}
                </span>
              )}
              {selectedLk && selectedLk.natal_house === selectedLk.pakka_ghar && (
                <span className="badge badge-own">Lal Kitab Pakka Ghar</span>
              )}
              {(selectedPlanet.name === mahadasha || selectedPlanet.name === antardasha) && (
                <span className="badge badge-warn">Active in Current Dasha ({mahadasha}/{antardasha})</span>
              )}
              <button
                className="btn btn-sm"
                style={{ marginLeft: "auto" }}
                onClick={() => onSelectPlanet(null)}
              >
                Read House {selectedPlanet.house} Instead
              </button>
            </div>
            <p style={{ fontSize: 13, marginBottom: 6 }}>
              <strong>{selectedPlanet.name}</strong> governs {PLANET_PLAIN[selectedPlanet.name] || "core planetary themes"}{" "}
              Placed in <strong>House {selectedPlanet.house} ({HOUSE_INFO[selectedPlanet.house]?.title})</strong> in{" "}
              <strong>{selectedPlanet.dignity}</strong> dignity
              {selectedPlanet.vargottama ? " (Vargottama — extra strong & consistent)" : ""}
              {selectedPlanet.retrograde && selectedPlanet.abbr !== "Ra" && selectedPlanet.abbr !== "Ke"
                ? " (Retrograde — internalized, intense focus)"
                : ""}
              {selectedPlanet.combust ? " (Combust — overshadowed by Sun, needs conscious balance)" : ""}.
            </p>
            {readerMode === "astrologer" && (
              <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginBottom: 6 }} className="mono">
                Longitude: {selectedPlanet.dms} · Nakshatra: {selectedPlanet.nakshatra_name} P{selectedPlanet.pada} (Lord:{" "}
                {selectedPlanet.nakshatra_lord}) {selectedPlanet.karaka ? `· Karaka: ${selectedPlanet.karaka}` : ""}
              </div>
            )}
            {relatedYogas.length > 0 && (
              <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                <strong>Yogas / Doshas involving {selectedPlanet.name}:</strong>{" "}
                {relatedYogas.map((y) => y.name).join(" · ")}
              </div>
            )}
          </div>
        ) : (
          <div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
              <span className="badge badge-accent">{RASHI_NAMES[rashi]}</span>
              <span className="badge badge-own">
                Lord: {lordName} {lordPlanet ? `in H${lordPlanet.house} (${lordPlanet.dignity})` : ""}
              </span>
              <span className={`badge ${savVal >= savTh.high ? "badge-exalted" : savVal <= savTh.low ? "badge-debilitated" : "badge-neutral"}`}>
                SAV: {savVal} · {savLabel}
              </span>
              {selectedBhavaBala && (
                <span
                  className={`badge ${
                    selectedBhavaBala.rank <= 3
                      ? "badge-exalted"
                      : selectedBhavaBala.rank >= 10
                        ? "badge-debilitated"
                        : "badge-neutral"
                  }`}
                >
                  Bhava Bala: #{selectedBhavaBala.rank} ({selectedBhavaBala.total_rupas.toFixed(2)} R)
                </span>
              )}
              {chalitHouseEntry && (
                <span className="badge badge-neutral">
                  Chalit: {chalitHouseEntry.planets.length ? chalitHouseEntry.planets.join(", ") : "Empty"}
                </span>
              )}
              {dashaActivated && (
                <span className="badge badge-warn">Activated Now ({mahadasha}/{antardasha})</span>
              )}
            </div>

            <p style={{ fontSize: 13, marginBottom: 8 }}>
              <strong>
                House {selectedHouse} ({readerMode === "reader" ? info.title : `${info.sanskrit} — ${info.title}`}):
              </strong>{" "}
              {readerMode === "reader" ? info.plain : info.meaning}{" "}
              {lordPlanet && (
                <>
                  Its ruler <strong>{lordName}</strong> sits in <strong>House {lordPlanet.house}</strong> (
                  {HOUSE_INFO[lordPlanet.house]?.title.toLowerCase()}) in <strong>{lordPlanet.dignity}</strong> dignity.
                </>
              )}
            </p>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 14, fontSize: 12, color: "var(--text-secondary)" }}>
              <div>
                <strong>Planets Inside:</strong>{" "}
                {occupants.length > 0
                  ? occupants.map((o) => (
                      <button
                        key={o.id}
                        className="btn btn-sm"
                        style={{ marginLeft: 4, padding: "1px 6px", fontSize: 11 }}
                        onClick={() => onSelectPlanet(o.id)}
                      >
                        {o.name} ({o.dignity})
                      </button>
                    ))
                  : "Empty (judged by sign lord & aspects)"}
              </div>
              <div>
                <strong>Aspects (Drishti) Hitting H{selectedHouse}:</strong>{" "}
                {aspectingPlanets.length > 0 ? aspectingPlanets.join(", ") : "None"}
              </div>
            </div>

            {relatedYogas.length > 0 && (
              <div style={{ marginTop: 6, fontSize: 12, color: "var(--text-secondary)" }}>
                <strong>Active Yogas / Doshas on H{selectedHouse}:</strong>{" "}
                {relatedYogas.map((y) => y.name).join(" · ")}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
