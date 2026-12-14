import type {
  BirthData,
  ChartCalculationResponse,
  DashaSublevelResponse,
  MatchResult,
  PredictionResponse,
  TransitAndMuhurtaResponse,
  VarshaphalaResponse,
} from "../types/jyotish";
import { wasmCall } from "./wasmEngine";

declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown;
  }
}

function isTauri(): boolean {
  return typeof window !== "undefined" && Boolean(window.__TAURI_INTERNALS__);
}

async function tauriInvoke<T>(cmd: string, args: Record<string, unknown> = {}): Promise<T> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(cmd, args);
}

async function httpPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

async function httpGet<T>(path: string): Promise<T> {
  const res = await fetch(path);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function calculateChart(birth: BirthData): Promise<ChartCalculationResponse> {
  if (isTauri()) {
    return tauriInvoke<ChartCalculationResponse>("calculate_chart", { birth });
  }
  return wasmCall<ChartCalculationResponse>(1, birth);
}

export interface TransitQuery {
  birth_data: BirthData;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  tz_offset: number;
  latitude: number;
  longitude: number;
}

export async function calculateTransits(req: TransitQuery): Promise<TransitAndMuhurtaResponse> {
  if (isTauri()) {
    return tauriInvoke<TransitAndMuhurtaResponse>("calculate_transits", { req });
  }
  return wasmCall<TransitAndMuhurtaResponse>(2, req);
}

export async function calculateVarshaphala(
  birth_data: BirthData,
  target_year: number
): Promise<VarshaphalaResponse> {
  const req = { birth_data, target_year };
  if (isTauri()) {
    return tauriInvoke<VarshaphalaResponse>("calculate_varshaphala", { req });
  }
  return wasmCall<VarshaphalaResponse>(3, req);
}

export async function calculateMatch(
  person_a: BirthData,
  person_b: BirthData
): Promise<MatchResult> {
  const req = { person_a, person_b };
  if (isTauri()) {
    return tauriInvoke<MatchResult>("calculate_match", { req });
  }
  return wasmCall<MatchResult>(4, req);
}

export async function calculatePredictions(
  birth_data: BirthData,
  target_year: number,
  target_month: number,
  target_day: number,
  dasha_year_days?: number
): Promise<PredictionResponse> {
  const req = {
    birth_data,
    target_year,
    target_month,
    target_day,
    ...(dasha_year_days ? { dasha_year_days } : {}),
  };
  if (isTauri()) {
    return tauriInvoke<PredictionResponse>("calculate_predictions", { req });
  }
  return wasmCall<PredictionResponse>(5, req);
}

export async function calculateDashaSublevels(params: {
  system_name: string;
  pd_lord: string;
  pd_start_jd: number;
  pd_end_jd: number;
  tz_offset: number;
  birth_data?: BirthData;
  md_lord?: string;
  ad_lord?: string;
  pd_raw_start_yr?: number;
  pd_raw_end_yr?: number;
  dasha_year_mode?: string;
}): Promise<DashaSublevelResponse> {
  if (isTauri()) {
    return tauriInvoke<DashaSublevelResponse>("calculate_dasha_sublevels", { req: params });
  }
  return wasmCall<DashaSublevelResponse>(6, params);
}

export async function importJhdFile(content: string, name: string): Promise<BirthData> {
  if (isTauri()) {
    return tauriInvoke<BirthData>("import_jhd", { content, name });
  }
  return wasmCall<BirthData>(7, { content, name });
}

export async function exportJhdFile(birth: BirthData): Promise<string> {
  if (isTauri()) {
    return tauriInvoke<string>("export_jhd", { birth });
  }
  const res = await wasmCall<{ content: string }>(8, birth);
  return res.content;
}

function isLocalDevServer(): boolean {
  if (typeof window === "undefined") return false;
  const h = window.location.hostname;
  return h === "localhost" || h === "127.0.0.1";
}

export async function listDiskCharts(): Promise<BirthData[]> {
  if (isTauri()) {
    return tauriInvoke<BirthData[]>("list_saved_charts");
  }
  if (!isLocalDevServer()) return [];
  try {
    return await httpGet<BirthData[]>("/api/charts/list");
  } catch {
    return [];
  }
}

export async function saveDiskChart(birth: BirthData): Promise<string> {
  if (isTauri()) {
    return tauriInvoke<string>("save_chart_to_disk", { birth });
  }
  if (!isLocalDevServer()) return "localStorage";
  try {
    const res = await httpPost<{ saved: string }>("/api/charts/save", birth);
    return res.saved;
  } catch {
    return "localStorage";
  }
}

export async function deleteDiskChart(name: string): Promise<void> {
  if (isTauri()) {
    await tauriInvoke<void>("delete_chart_from_disk", { name });
    return;
  }
  if (!isLocalDevServer()) return;
  try {
    await httpPost<{ ok: boolean }>("/api/charts/delete", { name });
  } catch {
    // localStorage only on web
  }
}
