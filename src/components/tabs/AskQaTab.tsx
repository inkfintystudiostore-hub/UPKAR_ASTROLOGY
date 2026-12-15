import React, { useEffect, useState } from "react";
import { ArrowRight, MessageCircle, Send, Sparkles, Volume2, VolumeX } from "lucide-react";
import { calculatePredictions } from "../../services/api";
import type { ChartCalculationResponse, PredictionResponse } from "../../types/jyotish";
import type { AppLang } from "../../utils/i18n";
import {
  answerAstrologyQuestion,
  QA_DOMAINS,
  QA_INTENTS,
  type QaAnswer,
  type QaDomain,
} from "../../utils/qaEngine";
import { PRICING_CONFIG } from "../../config/pricing";

interface Props {
  data: ChartCalculationResponse;
  lang?: AppLang;
  onNavigate: (tab: "today" | "predictions" | "dashas" | "matching" | "kp" | "lalkitab" | "strengths" | "character" | "basics") => void;
  onOpenConsult?: (feature: string) => void;
}

interface QaTurn {
  id: number;
  question: string;
  reply: QaAnswer;
}

export const AskQaTab: React.FC<Props> = ({ data, lang = "en", onNavigate, onOpenConsult }) => {
  const L = (en: string, hi: string, bn: string) => (lang === "hi" ? hi : lang === "bn" ? bn : en);
  const [pred, setPred] = useState<PredictionResponse | null>(null);
  const [domain, setDomain] = useState<QaDomain | "all">("all");
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<QaTurn[]>([]);
  const [speakingId, setSpeakingId] = useState<number | null>(null);

  useEffect(() => {
    const now = new Date();
    let cancelled = false;
    calculatePredictions(data.birth_data, now.getFullYear(), now.getMonth() + 1, now.getDate(), 360)
      .then((res) => {
        if (!cancelled) setPred(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [data.birth_data]);

  const ask = (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed) return;
    const reply = answerAstrologyQuestion(trimmed, data, pred, lang);
    setHistory((prev) => [{ id: Date.now(), question: trimmed, reply }, ...prev]);
    setInput("");
  };

  const toggleSpeak = (turn: QaTurn) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    if (speakingId === turn.id) {
      synth.cancel();
      setSpeakingId(null);
      return;
    }
    synth.cancel();
    const utt = new SpeechSynthesisUtterance(`${turn.reply.headline}. ${turn.reply.answer}`);
    utt.lang = lang === "hi" ? "hi-IN" : lang === "bn" ? "bn-IN" : "en-IN";
    utt.rate = 0.95;
    utt.onend = () => setSpeakingId(null);
    utt.onerror = () => setSpeakingId(null);
    setSpeakingId(turn.id);
    synth.speak(utt);
  };

  const visibleIntents =
    domain === "all"
      ? QA_INTENTS.filter((_, i) => i % 4 === 0).slice(0, 12)
      : QA_INTENTS.filter((it) => it.domain === domain);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {/* Header & Input */}
      <div className="card" style={{ borderLeft: "4px solid var(--accent)" }}>
        <div className="card-header" style={{ flexWrap: "wrap", gap: 8 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Sparkles size={15} />
            {L(
              `Ask Jyotish Q&A — Instant Chart Answers for ${data.birth_data.name}`,
              `ज्योतिष प्रश्न-उत्तर — ${data.birth_data.name} की कुंडली से तुरंत उत्तर`,
              `জ্যোতিষ প্রশ্ন-উত্তর — ${data.birth_data.name}-এর কুণ্ডলী থেকে তাৎক্ষণিক উত্তর`
            )}
          </span>
          <span className="badge badge-exalted">50 Topics · EN / HI / BN · ₹0</span>
        </div>
        <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
            style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={L(
                "Ask anything: e.g. When will I switch jobs? Am I Manglik? Foreign travel?",
                "कुछ भी पूछें: जैसे नई नौकरी कब मिलेगी? मांगलिक हूँ? विदेश योग?",
                "যেকোনো প্রশ্ন করুন: যেমন নতুন চাকরি কবে? মাঙ্গলিক? বিদেশ যাত্রা?"
              )}
              style={{ flex: "1 1 260px" }}
            />
            <button type="submit" className="btn btn-primary" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Send size={14} /> {L("Ask", "पूछें", "জিজ্ঞাসা করুন")}
            </button>
          </form>

          {/* Domain Filter Chips */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {QA_DOMAINS.map((d) => (
              <button
                key={d.id}
                type="button"
                className={`btn btn-sm ${domain === d.id ? "btn-active" : ""}`}
                onClick={() => setDomain(d.id)}
              >
                {d.label[lang]}
              </button>
            ))}
          </div>

          {/* Clickable Popular Questions */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {visibleIntents.map((it) => (
              <button
                key={it.id}
                type="button"
                className="btn btn-sm"
                style={{
                  background: "var(--bg-surface-2)",
                  borderStyle: "dashed",
                  fontSize: 11.5,
                  textAlign: "left",
                }}
                onClick={() => ask(it.sample[lang])}
              >
                {it.sample[lang]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Answers Thread */}
      {history.map((turn) => {
        const { reply } = turn;
        const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;
        return (
          <div
            key={turn.id}
            className="card"
            style={{
              borderLeft: `4px solid ${reply.recommendConsult ? "var(--warning)" : "var(--accent-2)"}`,
            }}
          >
            <div className="card-header" style={{ flexWrap: "wrap", gap: 8 }}>
              <span>“{turn.question}”</span>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <span className="badge badge-accent">{reply.headline}</span>
                {canSpeak && (
                  <button type="button" className="btn btn-sm" onClick={() => toggleSpeak(turn)}>
                    {speakingId === turn.id ? <VolumeX size={13} /> : <Volume2 size={13} />}
                  </button>
                )}
              </div>
            </div>
            <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.6 }}>{reply.answer}</p>

              {reply.signals.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {reply.signals.map((sig) => (
                    <span key={sig} className="badge badge-neutral">
                      {sig}
                    </span>
                  ))}
                </div>
              )}

              {reply.keyDates.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                  <strong style={{ fontSize: 12 }}>{L("Key Windows:", "प्रमुख समय:", "মূল সময়:")}</strong>
                  {reply.keyDates.map((kd) => (
                    <span key={kd} className="badge badge-own mono">
                      {kd}
                    </span>
                  ))}
                </div>
              )}

              {reply.remedy && (
                <div style={{ fontSize: 12, color: "var(--text-secondary)", padding: "7px 10px", borderRadius: 6, background: "var(--bg-surface-2)", border: "1px solid var(--border)" }}>
                  <strong>{L("Safe Upaya:", "सरल उपाय:", "সহজ প্রতিকার:")}</strong> {reply.remedy}
                </div>
              )}

              {/* Deep Jump + ₹800 Consult Handoff */}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  paddingTop: 6,
                  borderTop: "1px dashed var(--border)",
                }}
              >
                <div style={{ fontSize: 12, color: reply.recommendConsult ? "var(--warning)" : "var(--text-muted)" }}>
                  {reply.consultReason ||
                    L(
                      "Need a deeper multi-factor reading for your exact situation?",
                      "अपनी विशेष परिस्थिति के लिए गहन व्यक्तिगत परामर्श चाहते हैं?",
                      "আপনার নির্দিষ্ট পরিস্থিতির জন্য গভীর ব্যক্তিগত পরামর্শ চান?"
                    )}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {reply.jumpTab && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onNavigate(reply.jumpTab as any)}
                    >
                      {L("Explore Chart", "विस्तार देखें", "বিস্তারিত দেখুন")} <ArrowRight size={12} />
                    </button>
                  )}
                  <a
                    href={reply.consultUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`btn btn-sm ${reply.recommendConsult ? "btn-primary" : ""}`}
                    style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 5 }}
                    onClick={(e) => {
                      if (onOpenConsult && PRICING_CONFIG.razorpayConsult800Url === "") {
                        // Allow WhatsApp direct OR paywall modal if configured
                        void e;
                      }
                    }}
                  >
                    <MessageCircle size={13} />
                    {L(
                      `Ask Tarun ji (₹${PRICING_CONFIG.consultPriceInr})`,
                      `तरुण जी से पूछें (₹${PRICING_CONFIG.consultPriceInr})`,
                      `তরুণজির সাথে কথা বলুন (₹${PRICING_CONFIG.consultPriceInr})`
                    )}
                  </a>
                </div>
              </div>

              {reply.suggestions && reply.suggestions.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {reply.suggestions.map((sg) => (
                    <button key={sg.label} type="button" className="btn btn-sm" onClick={() => ask(sg.question)}>
                      {sg.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
