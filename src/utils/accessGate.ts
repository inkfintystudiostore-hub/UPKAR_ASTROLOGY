const UNLOCK_STORAGE_KEY = "upkar_reader_unlocked_v1";

export type UnlockTier = "free" | "reader49" | "consult800";

export function getUnlockTier(): UnlockTier {
  try {
    const v = localStorage.getItem(UNLOCK_STORAGE_KEY);
    if (v === "reader49" || v === "consult800") return v;
  } catch {
    // ignore
  }
  return "free";
}

export function isReaderUnlocked(): boolean {
  return getUnlockTier() !== "free";
}

export function grantUnlock(tier: "reader49" | "consult800"): void {
  try {
    localStorage.setItem(UNLOCK_STORAGE_KEY, tier);
  } catch {
    // ignore
  }
}

export function clearUnlock(): void {
  try {
    localStorage.removeItem(UNLOCK_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Checks URL query param `?unlock=reader49` or `?unlock=consult800`
 * (used as the Razorpay post-payment Redirect URL) and persists unlock cleanly.
 */
export function processUrlAutoUnlock(): UnlockTier | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const val = params.get("unlock");
    if (val === "reader49" || val === "consult800") {
      grantUnlock(val);
      params.delete("unlock");
      const next = params.toString();
      const cleanUrl = `${window.location.pathname}${next ? `?${next}` : ""}${window.location.hash}`;
      window.history.replaceState({}, "", cleanUrl);
      return val;
    }
  } catch {
    // ignore
  }
  return null;
}
