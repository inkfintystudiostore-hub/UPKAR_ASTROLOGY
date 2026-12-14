import React from "react";
import { Lock, MessageCircle, Sparkles } from "lucide-react";
import { PRICING_CONFIG } from "../config/pricing";

interface Props {
  locked: boolean;
  title: string;
  teaser: string;
  onOpenPaywall: (feature: string) => void;
  children: React.ReactNode;
}

/**
 * Curiosity Gate for Reader Mode:
 * Renders a soft blurred preview of the real personalized content beneath a crisp
 * Two-Tier Unlock Card (₹49 Full Reader Mode vs ₹800 30-Min Consultation).
 * Automatically bypassed when `locked === false` (paid unlock or Jyotish Pro mode).
 */
export const CuriosityGate: React.FC<Props> = ({ locked, title, teaser, onOpenPaywall, children }) => {
  if (!locked) return <>{children}</>;

  return (
    <div style={{ position: "relative", borderRadius: 10, overflow: "hidden", minHeight: 260 }}>
      {/* Soft blurred preview of the actual personalized content */}
      <div
        aria-hidden="true"
        style={{
          filter: "blur(6px)",
          opacity: 0.42,
          pointerEvents: "none",
          userSelect: "none",
          maxHeight: 420,
          overflow: "hidden",
        }}
      >
        {children}
      </div>

      {/* Floating Two-Tier Curiosity Card */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 16,
          background: "rgba(20, 18, 12, 0.22)",
          backdropFilter: "blur(3px)",
        }}
      >
        <div
          className="card"
          style={{
            maxWidth: 520,
            width: "100%",
            border: "2px solid var(--accent)",
            boxShadow: "0 14px 36px rgba(0,0,0,0.14)",
            textAlign: "center",
          }}
        >
          <div className="card-body" style={{ padding: "18px 20px" }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
              <span className="badge badge-accent">
                <Sparkles size={11} /> Personalized Report Ready
              </span>
            </div>
            <h3 style={{ margin: "0 0 6px 0", fontSize: 16, color: "var(--text-primary)" }}>{title}</h3>
            <p style={{ margin: "0 0 14px 0", fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.55 }}>
              {teaser}
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
              <button className="btn btn-primary" onClick={() => onOpenPaywall(title)}>
                <Lock size={13} /> Unlock Full Reader — ₹{PRICING_CONFIG.readerPriceInr}
              </button>
              <button
                className="btn"
                style={{ borderColor: "var(--accent)", color: "var(--accent)", fontWeight: 700 }}
                onClick={() => onOpenPaywall(`${title} + 30-Min Consultation`)}
              >
                <MessageCircle size={13} /> Book {PRICING_CONFIG.consultDurationMin}-Min Call — ₹{PRICING_CONFIG.consultPriceInr}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
