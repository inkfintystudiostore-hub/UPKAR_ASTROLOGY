/**
 * Upkar Astrology — Two-Tier Pricing & Razorpay Payment Link Config
 *
 * HOW TO GO LIVE WITH RAZORPAY:
 * 1. Create two Razorpay Payment Links in your Razorpay Dashboard:
 *    - Link 1: ₹49  — "Upkar Full Reader Mode Unlock"
 *      Set Redirect URL to: https://upkar-jyotish-suite.vercel.app/?unlock=reader49
 *    - Link 2: ₹800 — "30-Min Personal Consultation with Tarun Sengupta"
 *      Set Redirect URL to: https://upkar-jyotish-suite.vercel.app/?unlock=consult800
 * 2. Paste both `https://rzp.io/...` URLs below and redeploy.
 *    Until pasted, the UI uses safe placeholder checkout + WhatsApp booking fallback.
 */
export const PRICING_CONFIG = {
  readerPriceInr: 49,
  consultPriceInr: 800,
  consultDurationMin: 30,

  /** Paste your live Razorpay Payment Link for ₹49 Full Reader Mode here */
  razorpayReader49Url: "",

  /** Paste your live Razorpay Payment Link for ₹800 30-Min Consultation here */
  razorpayConsult800Url: "",

  /** Optional Astrologer / Manual Unlock Code (for UPI/WhatsApp paid clients & Tarun ji) */
  manualUnlockCode: "UPKAR1990",
} as const;
