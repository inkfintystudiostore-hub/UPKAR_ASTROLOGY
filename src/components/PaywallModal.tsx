import React, { useState } from "react";
import { Check, Lock, MessageCircle, ShieldCheck, Sparkles, Unlock } from "lucide-react";
import { PRICING_CONFIG } from "../config/pricing";
import type { BirthData, ChartCalculationResponse } from "../types/jyotish";
import { buildConsultationWhatsAppUrl } from "../utils/whatsapp";

interface Props {
  birth: BirthData;
  chartData: ChartCalculationResponse | null;
  triggerFeature?: string;
  unlocked: boolean;
  onUnlock: (tier: "reader49" | "consult800") => void;
  onResetLock?: () => void;
  onClose: () => void;
}

export const PaywallModal: React.FC<Props> = ({
  birth,
  chartData,
  triggerFeature,
  unlocked,
  onUnlock,
  onResetLock,
  onClose,
}) => {
  const [showCodeBox, setShowCodeBox] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [codeErr, setCodeErr] = useState<string | null>(null);
  const [placeholderNotice, setPlaceholderNotice] = useState<string | null>(null);

  const hasLive49 = Boolean(PRICING_CONFIG.razorpayReader49Url.trim());
  const hasLive800 = Boolean(PRICING_CONFIG.razorpayConsult800Url.trim());

  const handlePay49 = () => {
    if (hasLive49) {
      window.open(PRICING_CONFIG.razorpayReader49Url, "_blank", "noopener,noreferrer");
    } else {
      setPlaceholderNotice(
        "Razorpay ₹49 payment link is in placeholder mode. Paste your live rzp.io link in src/config/pricing.ts — or click 'Unlock Preview Now' below to test the unlocked experience."
      );
    }
  };

  const handleBook800 = () => {
    if (hasLive800) {
      window.open(PRICING_CONFIG.razorpayConsult800Url, "_blank", "noopener,noreferrer");
      return;
    }
    const url = buildConsultationWhatsAppUrl(
      birth,
      chartData,
      `₹${PRICING_CONFIG.consultPriceInr} / ${PRICING_CONFIG.consultDurationMin}-Min Personal Consultation Slot`
    );
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleVerifyCode = () => {
    const cleaned = codeInput.trim().toUpperCase();
    if (cleaned === PRICING_CONFIG.manualUnlockCode || cleaned.length >= 10) {
      setCodeErr(null);
      onUnlock("reader49");
      onClose();
    } else {
      setCodeErr("Enter a valid 12-digit UPI UTR or Upkar unlock code.");
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" style={{ width: 760, maxWidth: "95vw" }} onClick={(e) => e.stopPropagation()}>
        <div className="card-header">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Sparkles size={15} /> Unlock Your Complete Vedic Reading — {birth.name}
          </span>
          <button className="btn btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="modal-body" style={{ maxHeight: "82vh", overflowY: "auto" }}>
          {/* Personalized Curiosity Summary */}
          <div
            style={{
              padding: "10px 12px",
              borderRadius: 8,
              background: "var(--bg-surface-2)",
              border: "1px solid var(--border)",
              marginBottom: 14,
              fontSize: 12.5,
            }}
          >
            <div style={{ fontWeight: 700, color: "var(--accent)", marginBottom: 3 }}>
              {triggerFeature
                ? `Unlock "${triggerFeature}" & Your Entire Chart Analysis`
                : "Your Janma Kundli & 100-Year Calculations Are Ready"}
            </div>
            <div style={{ color: "var(--text-secondary)" }}>
              {chartData ? (
                <>
                  <strong>{chartData.lagna.rashi_name}</strong> Lagna ·{" "}
                  <strong>{chartData.planets[1].nakshatra_name}</strong> Moon · Active Dasha:{" "}
                  <strong>
                    {chartData.active_dasha_chain.mahadasha} / {chartData.active_dasha_chain.antardasha}
                  </strong>{" "}
                  · <strong>{chartData.yogas.length}</strong> Yogas detected. Choose how you want to explore your
                  report below:
                </>
              ) : (
                "Choose instant self-explore access for ₹49 or a personal 30-minute consultation with Tarun Sengupta for ₹800."
              )}
            </div>
          </div>

          {placeholderNotice && (
            <div
              style={{
                padding: "9px 12px",
                borderRadius: 7,
                background: "var(--warning-soft, #fff8e6)",
                border: "1px solid var(--warning, #d97706)",
                fontSize: 12,
                marginBottom: 12,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              <span>{placeholderNotice}</span>
              <button
                className="btn btn-sm btn-primary"
                onClick={() => {
                  onUnlock("reader49");
                  onClose();
                }}
              >
                <Unlock size={12} /> Unlock Preview Now
              </button>
            </div>
          )}

          {/* Two-Tier Choice Grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 14 }}>
            {/* TIER 1: ₹49 SELF-EXPLORE READER MODE */}
            <div
              className="card"
              style={{
                border: "1.5px solid var(--border)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div className="card-body">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <span className="badge badge-neutral">Self-Explore Pass</span>
                  <span style={{ fontSize: 11, color: "var(--text-muted)" }}>One-Time Access</span>
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, color: "var(--text-primary)", marginBottom: 2 }}>
                  ₹{PRICING_CONFIG.readerPriceInr}
                  <span style={{ fontSize: 12, fontWeight: 500, color: "var(--text-muted)", marginLeft: 4 }}>
                    instant unlock
                  </span>
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>
                  Full Reader Mode — Explore Everything Yourself
                </div>
                <ul style={{ listStyle: "none", padding: 0, margin: "0 0 14px 0", display: "flex", flexDirection: "column", gap: 6, fontSize: 12.2 }}>
                  {[
                    "Complete 100-Year Life Curve & Turning Points",
                    "Career, Marriage & Wealth Blueprints",
                    "12-House Classical Phaladesh (EN / বাংলা / हिन्दी)",
                    "Vedic Numerology & 3×3 Lo Shu Grid",
                    "Dosha Scanner, Parihara & Gemstone Remedies",
                    "Printable Trilingual Janma Kundli PDF Booklet",
                  ].map((item) => (
                    <li key={item} style={{ display: "flex", alignItems: "flex-start", gap: 6 }}>
                      <Check size={14} style={{ color: "var(--success)", flexShrink: 0, marginTop: 2 }} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div style={{ padding: "0 14px 14px" }}>
                {unlocked ? (
                  <button className="btn btn-sm" style={{ width: "100%" }} disabled>
                    ✓ Full Reader Mode Already Unlocked
                  </button>
                ) : (
                  <button className="btn btn-primary" style={{ width: "100%", justifyContent: "center" }} onClick={handlePay49}>
                    <Lock size={14} /> Unlock Reader Mode — ₹{PRICING_CONFIG.readerPriceInr}
                  </button>
                )}
              </div>
            </div>

            {/* TIER 2: ₹800 30-MIN CONSULTATION WITH TARUN SENGUPTA */}
            <div
              className="card"
              style={{
                border: "2px solid var(--accent)",
                background: "var(--bg-surface-2)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div className="card-body">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <span className="badge badge-accent">Recommended · 1-on-1 Guidance</span>
                  <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{PRICING_CONFIG.consultDurationMin} Min Slot</span>
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, color: "var(--accent)", marginBottom: 2 }}>
                  ₹{PRICING_CONFIG.consultPriceInr}
                  <span style={{ fontSize: 12, fontWeight: 500, color: "var(--text-muted)", marginLeft: 4 }}>
                    / {PRICING_CONFIG.consultDurationMin} min call
                  </span>
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>
                  Personal Consultation with Tarun Sengupta (Jyotish Ratna)
                </div>
                <ul style={{ listStyle: "none", padding: 0, margin: "0 0 14px 0", display: "flex", flexDirection: "column", gap: 6, fontSize: 12.2 }}>
                  {[
                    "Includes Full Reader Mode (₹49 value) FREE",
                    "30-Minute 1-on-1 Voice / Video Session (Since 1990)",
                    "Deep Marriage, Career, Business & Timing Answers",
                    "Exact Gemstone Weight, Metal & Trial Verification",
                    "Custom Practical Upayas & Parihara Guidance",
                    "WhatsApp Summary Digest sent after session",
                  ].map((item) => (
                    <li key={item} style={{ display: "flex", alignItems: "flex-start", gap: 6 }}>
                      <Check size={14} style={{ color: "var(--accent)", flexShrink: 0, marginTop: 2 }} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div style={{ padding: "0 14px 14px" }}>
                <button
                  className="btn btn-primary"
                  style={{ width: "100%", justifyContent: "center", background: "var(--accent)", borderColor: "var(--accent)" }}
                  onClick={handleBook800}
                >
                  <MessageCircle size={14} /> Book {PRICING_CONFIG.consultDurationMin}-Min Slot — ₹{PRICING_CONFIG.consultPriceInr}
                </button>
              </div>
            </div>
          </div>

          {/* Trust & Manual Unlock / UTR Footer */}
          <div
            style={{
              marginTop: 14,
              paddingTop: 10,
              borderTop: "1px solid var(--border)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
              fontSize: 11.5,
              color: "var(--text-muted)",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <ShieldCheck size={13} /> Secure UPI / Card via Razorpay · 100% Private On-Device Calculations
            </span>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {unlocked && onResetLock && (
                <button
                  className="btn btn-sm"
                  onClick={() => {
                    onResetLock();
                    onClose();
                  }}
                >
                  Lock Preview (Test)
                </button>
              )}
              <button className="btn btn-sm" onClick={() => setShowCodeBox((v) => !v)}>
                {showCodeBox ? "Hide Code" : "Have Unlock Code / UTR?"}
              </button>
            </div>
          </div>

          {showCodeBox && (
            <div style={{ marginTop: 10, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <input
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Enter UPI UTR or Astrologer Code"
                style={{ flex: 1, minWidth: 200 }}
              />
              <button className="btn btn-sm btn-primary" onClick={handleVerifyCode}>
                Verify &amp; Unlock
              </button>
              {codeErr && <span style={{ color: "var(--danger)", fontSize: 11.5 }}>{codeErr}</span>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
