/* ============================================================================
   Lotmark BFF contract types (/api/v1). BOTH the demo mock (app/api/v1/*) and
   the production BFF implement these shapes, so the front-end never changes when
   the backend is swapped (Plan Part 0 §0.3 D-1/D-2, Part 2 §2).
   ============================================================================ */

export type FundingSource = "VFC_PUBLIC" | "PRIVATE" | "GPO" | "WAC";
export type LotStatus = "available" | "quarantined" | "expired" | "recalled" | "consumed";

/** RFC 9457 problem+json — the uniform error envelope. */
export interface ProblemDetail {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
}

/* ---- POST /api/v1/scans ---- */
export interface ScanRequest {
  /** Raw scanner payload: GS1 element string, HIBC, ISBT-128, or a bare code. */
  barcode: string;
}

export interface ScanResult {
  itemId: string;
  itemName: string;
  category: "vaccine" | "medication" | "device" | "supply";
  ndc: string | null;
  gtin: string | null;
  cvx: string | null;
  mvx: string | null;
  lot: string;
  /** ISO date (YYYY-MM-DD). Display as MMM YYYY for lots. */
  expiry: string;
  lotStatus: LotStatus;
  bin: string;
  funding: FundingSource;
  doseUom: string;
  defaultDoseMl: number;
  /** true only when the lot is safe to administer right now. */
  valid: boolean;
  /** non-blocking advisories (e.g. near-expiry, LASA, hazardous). */
  warnings: string[];
  /** blocking reasons when valid === false (expired / quarantined / recalled). */
  blockers: string[];
}

/* ---- POST /api/v1/administrations ---- */
export interface AdministrationRequest {
  itemId: string;
  lot: string;
  bin: string;
  patientRef: string;
  encounterRef: string;
  site: string;
  route: string;
  doseMl: number;
  performer: string;
  vfcEligibility: string | null;
  funding: FundingSource;
}

export type WriteBackState = "ready" | "pending" | "ack" | "nack";

export interface WriteBackTarget {
  target: "inventory" | "ehr" | "iis";
  label: string;
  detail: string;
  state: WriteBackState;
  message?: string;
  /** true in demo mode — surfaced as a SIM badge, never overclaimed. */
  simulated: boolean;
}

export interface AdministrationResult {
  id: string;
  createdAt: string;
  itemName: string;
  lot: string;
  doseMl: number;
  writeBacks: WriteBackTarget[];
  /** true once every write-back has resolved (ack or nack). */
  settled: boolean;
}

/* ---- GET /api/v1/items ---- */
export type InventoryView = "active" | "vaccines" | "expiring" | "quarantined" | "controlled";

export interface InventoryLot {
  id: string;
  itemName: string;
  category: "vaccine" | "medication" | "device" | "supply";
  ndc: string | null;
  lot: string;
  expiry: string;
  onHand: number;
  uom: string;
  location: string;
  funding: FundingSource;
  lotStatus: LotStatus;
  /** DEA schedule (e.g. "CIV") for controlled substances, else null. */
  controlledSchedule: string | null;
  /** negative = expired; computed server-side against the current date. */
  daysToExpiry: number;
}

export interface InventoryListParams {
  view?: InventoryView;
  q?: string;
  cursor?: string;
  limit?: number;
}

export interface InventoryListResponse {
  items: InventoryLot[];
  nextCursor: string | null;
  total: number;
}

/* ---- GET /api/v1/recalls ---- */
export type RecallClass = "Class I" | "Class II" | "Class III";
export type MatchConfidence = "exact" | "review" | "triage";

export interface RecallLotMatch {
  itemName: string;
  lot: string;
  ndc: string | null;
  qty: number;
  location: string;
}

export interface ExposedPatient {
  patientDisplay: string;
  mrnMasked: string;
  givenDate: string;
  encounterRef: string;
}

export interface Recall {
  id: string;
  recallNumber: string;
  classification: RecallClass;
  status: "open" | "closed";
  productDescription: string;
  reason: string;
  recallingFirm: string;
  initiatedDate: string;
  /** provenance of the match, e.g. "openFDA drug enforcement". */
  source: string;
  matchConfidence: MatchConfidence;
  onHandQuarantined: number;
  quarantinedLots: RecallLotMatch[];
  exposedPatients: ExposedPatient[];
}

export interface RecallListResponse {
  recalls: Recall[];
  /** matched-but-not-yet-actioned candidates needing human triage. */
  triageCount: number;
}

/* ---- GET /api/v1/dashboard ---- */
export interface DashboardKpis {
  lowestDaysOfSupply: { itemName: string; days: number } | null;
  expiringSoon: number;
  expiringWindowDays: number;
  openRecalls: number;
  patientsExposed: number;
  coldChainOk: number;
  coldChainTotal: number;
  coldChainExcursions: number;
}

export interface AttentionRow {
  id: string;
  itemName: string;
  category: string;
  lot: string;
  onHand: number;
  location: string;
  funding: FundingSource;
  lotStatus: LotStatus;
  daysToExpiry: number;
  /** short reason this row needs attention. */
  reason: string;
}

export interface RecentAdministration {
  time: string;
  vaccine: string;
  doseMl: number;
  writeBack: "synced" | "pending";
}

export interface DashboardSummary {
  facility: string;
  kpis: DashboardKpis;
  needsAttention: AttentionRow[];
  recentAdministrations: RecentAdministration[];
  dosesToday: number;
}

/* ---- GET /api/v1/cold-chain ---- */
export type UnitStatus = "nominal" | "excursion";

export interface ColdChainUnit {
  id: string;
  name: string;
  kind: "refrigerated" | "frozen";
  currentTemp: number;
  min24h: number;
  max24h: number;
  targetLow: number;
  targetHigh: number;
  status: UnitStatus;
  ddlRef: string;
  /** set on units with an open excursion. */
  peakTemp?: number;
  minutesOut?: number;
}

export interface ExcursionLot {
  itemName: string;
  lot: string;
  qty: number;
}

export interface ColdChainExcursion {
  id: string;
  unitName: string;
  ddlRef: string;
  start: string;
  end: string;
  peakTemp: number;
  minutesOut: number;
  disposition: "pending" | "usable" | "discard";
  affectedLots: ExcursionLot[];
  /** last-24h temperature series for the chart: hour offset (0–24) + °C. */
  series: { h: number; temp: number }[];
}

export interface ColdChainResponse {
  units: ColdChainUnit[];
  excursions: ColdChainExcursion[];
}

/* ---- GET /api/v1/forecast ---- */
export type ForecastModel = "moving-avg" | "holt-winters" | "croston";
export type ForecastAlert = "urgent" | "warning" | "ok";

export interface DaysOfSupplyRow {
  id: string;
  itemName: string;
  onHand: number;
  avgDaily: number;
  daysLeft: number;
  stockoutDate: string;
  model: ForecastModel;
  alert: ForecastAlert;
}

export interface ProjectionPoint {
  day: number;
  date: string;
  onHand: number;
}

export interface ReorderSuggestion {
  itemName: string;
  ndc: string;
  supplier: string;
  avgDaily: number;
  leadTimeDays: number;
  safetyStock: number;
  reorderPoint: number;
  onHand: number;
  onOrder: number;
  suggestedQty: number;
  expiryCapQty: number;
  alert: ForecastAlert;
  stockoutDate: string;
  stockoutDay: number;
  projection: ProjectionPoint[];
}

export interface ForecastResponse {
  items: DaysOfSupplyRow[];
  suggestion: ReorderSuggestion;
}

/* ---- GET /api/v1/procurement ---- */
export type PoStage = "draft" | "sent" | "acknowledged" | "asn" | "received" | "invoiced";
export type EdiSet = "850" | "855" | "856" | "810" | "832" | "846";

export interface PoLine {
  itemName: string;
  ndc: string | null;
  ordered: number;
  acknowledged: number;
  asnLot: string | null;
  asnExpiry: string | null;
  unitPrice: number;
  status: "shipped" | "backordered" | "received";
}

export interface EdiTxn {
  set: EdiSet;
  name: string;
  direction: "out" | "in";
  at: string;
  detail: string;
  status: "sent" | "received" | "in-transit" | "pending";
}

export interface PurchaseOrder {
  id: string;
  supplier: string;
  transport: string;
  createdDate: string;
  terms: string;
  stage: PoStage;
  matchStatus: string;
  lines: PoLine[];
  transactions: EdiTxn[];
}

export interface ProcurementResponse {
  openCount: number;
  order: PurchaseOrder;
}

/* ---- GET /api/v1/controlled-substances ---- */
export interface CsRegisterRow {
  id: string;
  itemName: string;
  schedule: string;
  balance: number;
  lastCountVariance: number;
  status: "balanced" | "variance";
}

export interface CsLedgerEntry {
  time: string;
  event: string;
  qtyIn: number | null;
  qtyOut: number | null;
  balance: number;
  witness: string;
}

export interface CsDiscrepancy {
  itemName: string;
  schedule: string;
  variance: number;
  form106TimerLabel: string;
}

export interface CsWaste {
  drug: string;
  lot: string;
  drawn: string;
  given: string;
  wasted: string;
  reason: string;
}

export interface ControlledSubstancesResponse {
  register: CsRegisterRow[];
  ledgerItem: string;
  ledger: CsLedgerEntry[];
  discrepancy: CsDiscrepancy | null;
  pendingWaste: CsWaste;
}

/* ---- GET /api/v1/vfc ---- */
export interface VfcReconRow {
  id: string;
  vaccine: string;
  opening: number;
  received: number;
  administered: number;
  wasted: number;
  endingSystem: number;
  physical: number;
  status: "balanced" | "variance";
}

export interface VfcEligibilityCount {
  category: string;
  count: number;
}

export interface VfcResponse {
  periodLabel: string;
  administeredPublic: number;
  wastedExpired: number;
  endingInventory: number;
  variance: number;
  rows: VfcReconRow[];
  eligibility: VfcEligibilityCount[];
}

/* ---- DEMO CONTROL PLANE (presenter-only; Plan Part 5 §18.4) --------------
   These routes exist ONLY in demo mode — the presenter "director's booth"
   drives the seeded simulation. In live mode /api/v1/demo/* is absent. They
   are namespaced away from the clinical contract so nothing clinical depends
   on them (a live front-end simply never calls them). ----------------------- */
export type EhrMode = "healthy" | "slow" | "down";
export type ConnectorRail = "oracle" | "epic";
export type RecallVariant = "mmr" | "drug" | "device";

/** Every presenter action. Each is idempotent and reversible (undo stack). */
export type DemoControlAction =
  | { action: "inject-recall"; variant?: RecallVariant }
  | { action: "clear-recall" }
  | { action: "advance-clock"; days: number }
  | { action: "receive-shipment" }
  | { action: "spike-demand" }
  | { action: "trigger-excursion" }
  | { action: "clear-excursion" }
  | { action: "set-ehr-mode"; mode: EhrMode }
  | { action: "set-connector-rail"; rail: ConnectorRail }
  | { action: "jump-to-scene"; scene: DemoScene }
  | { action: "undo" }
  | { action: "reset" };

/** Pre-canned narrative checkpoints for §18.4 "jump to step" recover/skip. */
export type DemoScene = "opening" | "recall" | "stockout" | "replenished";

export interface DemoEventLogItem {
  seq: number;
  /** simulated-clock date the action was applied at (YYYY-MM-DD). */
  simDate: string;
  action: string;
  summary: string;
}

/** The presenter panel's live state readout (GET /api/v1/demo/state). */
export interface DemoReadout {
  seed: number;
  simDate: string; // ISO YYYY-MM-DD from the simulated clock
  simDateLabel: string; // "18 Jul 2026"
  clockOffsetDays: number;
  connectorRail: ConnectorRail;
  ehrMode: EhrMode;
  recallInjected: boolean;
  recallVariant: RecallVariant | null;
  excursionActive: boolean;
  shipmentReceived: boolean;
  demandSpiked: boolean;
  spikeUnits: number;
  openRecalls: number;
  canUndo: boolean;
  /** newest-first, last few control actions (backs the audit-trail visual). */
  events: DemoEventLogItem[];
}

/** Response wrapper for a POST to /api/v1/demo/control. */
export interface DemoControlResult {
  ok: boolean;
  /** short human confirmation, e.g. "Recall injected — MMR M042A7 quarantined". */
  message: string;
  readout: DemoReadout;
}
