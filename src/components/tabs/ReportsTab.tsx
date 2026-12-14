import React, { useMemo, useState } from "react";
import { Gem, MessageCircle, ShieldCheck, Sparkles, User } from "lucide-react";
import type { ChartCalculationResponse } from "../../types/jyotish";
import { buildLifeReports, computeRemedies, scanDoshas } from "../../utils/lifeInsights";
import { buildConsultationWhatsAppUrl } from "../../utils/whatsapp";
import { CharacterTab } from "./CharacterTab";

interface Props {
  data: ChartCalculationResponse;
}

function doshaBadge(status: "Clear" | "Cancelled" | "Mild" | "Active"): string {
  if (status === "Clear") return "badge badge-exalted";
  if (status === "Cancelled") return "badge badge-own";
  if (status === "Mild") return "badge badge-warn";
  return "badge badge-debilitated";
}

function scoreColor(score: number): string {
  if (score >= 76) return "var(--success)";
  if (score >= 58) return "var(--accent-2)";
  return "var(--warning)";
}

export const ReportsTab: React.FC<Props> = ({ data }) => {
  const [sub, setSub] = useState<"blueprints" | "doshas" | "remedies" | "character">("blueprints");

  const blueprints = useMemo(() => buildLifeReports(data), [data]);
  const doshas = useMemo(() => scanDoshas(data), [data]);
  const remedies = useMemo(() => computeRemedies(data), [data]);

  const activeDoshaCount = doshas.filter((d) => d.status === "Active").length;

  return (
    <div>
      <div className="subtabs">
        <button className={`btn btn-sm ${sub === "blueprints" ? "btn-active" : ""}`} onClick={() => setSub("blueprints")}>
          <Sparkles size={13} /> Career · Marriage · Wealth
        </button>
        <button className={`btn btn-sm ${sub === "doshas" ? "btn-active" : ""}`} onClick={() => setSub("doshas")}>
          <ShieldCheck size={13} /> Dosha Scanner {activeDoshaCount > 0 ? `(${activeDoshaCount})` : "(Clear)"}
        </button>
        <button className={`btn btn-sm ${sub === "remedies" ? "btn-active" : ""}`} onClick={() => setSub("remedies")}>
          <Gem size={13} /> Gemstones &amp; Remedies
        </button>
        <button className={`btn btn-sm ${sub === "character" ? "btn-active" : ""}`} onClick={() => setSub("character")}>
          <User size={13} /> Personality Profile
        </button>
      </div>

      {/* 1. LIFE BLUEPRINTS */}
      {sub === "blueprints" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {data.bhava_bala && data.bhava_bala.length > 0 && (
            <div className="card" style={{ borderLeft: "4px solid var(--accent-2)" }}>
              <div className="card-header">
                <span>Strongest Life Areas (Bhava Bala Top Houses)</span>
                <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
                  Ranked by Classical Bhava Bala (Rupas)
                </span>
              </div>
              <div className="card-body" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {[...data.bhava_bala]
                  .sort((a, b) => a.rank - b.rank)
                  .slice(0, 4)
                  .map((b) => (
                    <span key={b.house} className="badge badge-exalted" style={{ fontSize: 11.5 }}>
                      #{b.rank} House {b.house} ({b.rashi_name.split(" ")[0]} · {b.total_rupas.toFixed(2)} R)
                    </span>
                  ))}
                {[...data.bhava_bala]
                  .sort((a, b) => b.rank - a.rank)
                  .slice(0, 2)
                  .map((b) => (
                    <span key={b.house} className="badge badge-warn" style={{ fontSize: 11.5 }}>
                      Needs Care: House {b.house} (#{b.rank} · {b.total_rupas.toFixed(2)} R)
                    </span>
                  ))}
              </div>
            </div>
          )}
          {blueprints.map((bp) => (
            <div key={bp.id} className="card" style={{ borderLeft: `4px solid ${scoreColor(bp.score)}` }}>
              <div className="card-header" style={{ flexWrap: "wrap", gap: 8 }}>
                <span>{bp.title} — {data.birth_data.name}</span>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span className="badge badge-own">Promise Score: {bp.score}/100</span>
                  <a
                    href={buildConsultationWhatsAppUrl(data.birth_data, data, bp.title)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm"
                    style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    <MessageCircle size={12} /> Ask Tarun ji
                  </a>
                </div>
              </div>
              <div className="card-body">
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>{bp.headline}</div>
                <ul style={{ margin: "0 0 10px 18px", padding: 0, fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.65 }}>
                  {bp.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    gap: 8,
                    padding: "8px 10px",
                    borderRadius: 6,
                    background: "var(--bg-surface-2)",
                    border: "1px solid var(--border)",
                    fontSize: 12,
                  }}
                >
                  <span>
                    <strong>Guidance:</strong> {bp.guidance}
                  </span>
                  <span className="badge badge-accent">Key Window: {bp.timing}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 2. DOSHA SCANNER */}
      {sub === "doshas" && (
        <div className="card">
          <div className="card-header" style={{ flexWrap: "wrap", gap: 8 }}>
            <span>Classical Dosha Scanner &amp; Parihara (Cancellation) Check — {data.birth_data.name}</span>
            <span className={`badge ${activeDoshaCount === 0 ? "badge-exalted" : "badge-warn"}`}>
              {activeDoshaCount === 0 ? "No Major Active Doshas" : `${activeDoshaCount} Active Dosha(s)`}
            </span>
          </div>
          <div className="card-body" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 12 }}>
            {doshas.map((d) => (
              <div
                key={d.name}
                style={{
                  padding: "11px 13px",
                  borderRadius: 8,
                  background: "var(--bg-surface-2)",
                  border: "1px solid var(--border)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, marginBottom: 6 }}>
                  <strong style={{ fontSize: 13 }}>{d.name}</strong>
                  <span className={doshaBadge(d.status)}>{d.status}</span>
                </div>
                <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: "0 0 6px 0", lineHeight: 1.5 }}>
                  {d.summary}
                </p>
                {d.status !== "Clear" && (
                  <div style={{ fontSize: 11.5, color: "var(--accent)", borderTop: "1px dashed var(--border)", paddingTop: 6 }}>
                    <strong>Upaya:</strong> {d.remedy}
                  </div>
                )}
              </div>
            ))}
          </div>
          {data.lal_kitab && data.lal_kitab.rinas.some((r) => r.present) && (
            <div style={{ borderTop: "1px solid var(--border)", padding: "12px 14px" }}>
              <div style={{ fontWeight: 700, fontSize: 12.5, marginBottom: 8, color: "var(--accent)" }}>
                Lal Kitab Karmic Debts (Rinas) Detected
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 10 }}>
                {data.lal_kitab.rinas
                  .filter((r) => r.present)
                  .map((r) => (
                    <div
                      key={r.name}
                      style={{
                        padding: "9px 11px",
                        borderRadius: 7,
                        background: "var(--bg-surface-2)",
                        border: "1px solid var(--border)",
                        fontSize: 11.5,
                      }}
                    >
                      <div style={{ fontWeight: 700, marginBottom: 3 }}>{r.name}</div>
                      <div style={{ color: "var(--text-secondary)", marginBottom: 4 }}>{r.effect}</div>
                      <div style={{ color: "var(--accent)" }}>
                        <strong>Upaya:</strong> {r.remedy}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. GEMSTONES & REMEDIES */}
      {sub === "remedies" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="card" style={{ borderLeft: "4px solid var(--accent)" }}>
            <div className="card-header">
              <span>Ishta Devata (Guiding Deity from Jaimini Karakamsa)</span>
              <span className="badge badge-accent">{remedies.ishta_devata}</span>
            </div>
            <div className="card-body" style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
              Basis: <strong>{remedies.ishta_basis}</strong>. Connecting with {remedies.ishta_devata} through daily prayer or mantra strengthens spiritual peace and inner resilience.
            </div>
          </div>

          <div className="card">
            <div className="card-header" style={{ flexWrap: "wrap", gap: 8 }}>
              <span>Classical Ratna (Gemstone) Recommendations — {data.lagna.rashi_name} Lagna</span>
              <a
                href={buildConsultationWhatsAppUrl(data.birth_data, data, "Gemstone & Remedy Verification")}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm btn-primary"
                style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}
              >
                <MessageCircle size={12} /> Verify Weight &amp; Trial with Tarun ji
              </a>
            </div>
            <div className="card-body">
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12, marginBottom: 12 }}>
                {remedies.gemstones.map((g) => (
                  <div
                    key={g.role}
                    style={{
                      padding: "12px 14px",
                      borderRadius: 8,
                      background: "var(--bg-surface-2)",
                      border: "1px solid var(--border)",
                    }}
                  >
                    <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: "uppercase", color: "var(--accent)", marginBottom: 2 }}>
                      {g.role}
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>
                      {g.gem} <span style={{ fontWeight: 400, fontSize: 12, color: "var(--text-muted)" }}>({g.sanskrit} · {g.planet})</span>
                    </div>
                    <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: "0 0 8px 0" }}>{g.reason}</p>
                    <div style={{ fontSize: 11.5, display: "flex", flexDirection: "column", gap: 3 }}>
                      <span><strong>Metal:</strong> {g.metal}</span>
                      <span><strong>Finger:</strong> {g.finger}</span>
                      <span><strong>Wearing Time:</strong> {g.day}</span>
                      <span><strong>Mantra:</strong> <em>{g.mantra}</em></span>
                    </div>
                  </div>
                ))}
              </div>

              {remedies.avoid_gems.length > 0 && (
                <div
                  style={{
                    padding: "9px 12px",
                    borderRadius: 6,
                    background: "var(--danger-soft)",
                    border: "1px solid var(--danger)",
                    fontSize: 12,
                  }}
                >
                  <strong style={{ color: "var(--danger)" }}>Stones to Avoid (Dusthana Lords):</strong>{" "}
                  {remedies.avoid_gems.join(" · ")}. Always test Saturn/Rahu/Ketu stones for 3 days before permanent wear.
                </div>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <span>Traditional Non-Commercial Upayas (Mantras &amp; Dana)</span>
            </div>
            <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {remedies.mantras_and_upayas.map((u) => (
                <div
                  key={u.title}
                  style={{
                    padding: "8px 11px",
                    borderRadius: 6,
                    background: "var(--bg-surface-2)",
                    border: "1px solid var(--border)",
                    fontSize: 12.5,
                  }}
                >
                  <strong>{u.title}:</strong>{" "}
                  <span style={{ color: "var(--text-secondary)" }}>{u.detail}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. PERSONALITY PROFILE */}
      {sub === "character" && <CharacterTab data={data} />}
    </div>
  );
};
