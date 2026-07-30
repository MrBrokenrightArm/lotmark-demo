/* ============================================================================
   Lotmark BFF client. The ONLY way the front-end reaches the backend.
   Base URL = NEXT_PUBLIC_API_BASE (empty → same-origin /api/v1, i.e. demo mode).
   Point it at the real BFF in prod; no component changes (the swap seam).
   ============================================================================ */
import type {
  AdministrationRequest,
  AdministrationResult,
  ColdChainResponse,
  DashboardSummary,
  ControlledSubstancesResponse,
  DemoControlAction,
  DemoControlResult,
  DemoReadout,
  ForecastResponse,
  ProcurementResponse,
  VfcResponse,
  InventoryListParams,
  InventoryListResponse,
  ProblemDetail,
  RecallListResponse,
  ScanRequest,
  ScanResult,
} from "./types";

function qs(params?: Record<string, string | number | undefined>): string {
  if (!params) return "";
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

const BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "").replace(/\/$/, "");

export class ApiError extends Error {
  problem: ProblemDetail;
  constructor(problem: ProblemDetail) {
    super(problem.detail || problem.title);
    this.name = "ApiError";
    this.problem = problem;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}/api/v1${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", Accept: "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });

  if (!res.ok) {
    let problem: ProblemDetail;
    try {
      problem = (await res.json()) as ProblemDetail;
    } catch {
      problem = { type: "about:blank", title: res.statusText, status: res.status };
    }
    throw new ApiError(problem);
  }
  // 204 No Content
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  scan: (body: ScanRequest) =>
    request<ScanResult>("/scans", { method: "POST", body: JSON.stringify(body) }),

  administer: (body: AdministrationRequest) =>
    request<AdministrationResult>("/administrations", { method: "POST", body: JSON.stringify(body) }),

  getAdministration: (id: string) =>
    request<AdministrationResult>(`/administrations/${encodeURIComponent(id)}`),

  listInventory: (params?: InventoryListParams) =>
    request<InventoryListResponse>(`/items${qs(params as Record<string, string | number | undefined>)}`),

  listRecalls: () => request<RecallListResponse>("/recalls"),

  getDashboard: () => request<DashboardSummary>("/dashboard"),

  getColdChain: () => request<ColdChainResponse>("/cold-chain"),

  getForecast: () => request<ForecastResponse>("/forecast"),

  getProcurement: () => request<ProcurementResponse>("/procurement"),

  getControlledSubstances: () => request<ControlledSubstancesResponse>("/controlled-substances"),

  getVfc: () => request<VfcResponse>("/vfc"),

  /* ---- demo control plane (presenter-only; absent in live mode) ---- */
  demoState: () => request<DemoReadout>("/demo/state"),

  demoControl: (body: DemoControlAction) =>
    request<DemoControlResult>("/demo/control", { method: "POST", body: JSON.stringify(body) }),
};
