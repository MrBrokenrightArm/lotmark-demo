/* ============================================================================
   SYNTHETIC — no real PHI, no real product records. NDC/CVX/GTIN FORMATS are
   real; VALUES are illustrative (Plan §18.2 / §18.8.7).

   Demo inventory (PHI-free). Deterministic seed for GET /api/v1/items.
   Values are derived from the presenter sim-state (lib/demo/simstate): the
   simulated clock drives daysToExpiry AND flu consumption (FEFO-depleted so the
   lot-sum matches the forecast's on-hand); "inject recall" flips the MMR lot to
   recalled + Hold; "receive shipment" adds the ASN-captured flu lot. The
   InventoryLot SHAPE never changes, so the screen never breaks.
   In production these rows come from ERPNext hc_inventory (Batch ledger) behind
   the BFF; the shape (InventoryLot) is identical.
   ============================================================================ */
import type { InventoryListParams, InventoryListResponse, InventoryLot } from "@/lib/api/types";
import { getSim, nowMs } from "./simstate";
import { FLU_BASE_AVG_DAILY } from "./forecast";

type Row = Omit<InventoryLot, "daysToExpiry">;

// SYNTHETIC labelers (§18.8.7): every NDC below uses an UNASSIGNED 5-digit
// labeler code (99xxx block — not issued by the FDA) so no full NDC maps to a
// real product, and brand names are invented. Real mfr labelers were remapped
// 1:1 → synthetic (0036→99521, 0006→99607, 0069→99684, 0409→99412, 0944→99730),
// so each lot keeps ONE NDC everywhere (inventory/fixtures/forecast/procurement).
//
// Expiries are relative to T0 (2026-07-18): a mix of fresh, expiring tiers,
// quarantined, expired, and controlled substances. The MMR lot is AVAILABLE at
// rest and only becomes recalled when the presenter injects the recall.
const SEED: Row[] = [
  { id: "L-001", itemName: "Fluvana QIV 2024–25", category: "vaccine", ndc: "99521-3019-75", lot: "U2472AA", expiry: "2026-08-10", onHand: 18, uom: "dose", location: "Fridge 1", funding: "VFC_PUBLIC", lotStatus: "available", controlledSchedule: null },
  { id: "L-002", itemName: "Fluvana QIV 2024–25", category: "vaccine", ndc: "99521-3019-75", lot: "U2510BB", expiry: "2027-02-28", onHand: 60, uom: "dose", location: "Fridge 1", funding: "PRIVATE", lotStatus: "available", controlledSchedule: null },
  { id: "L-003", itemName: "Papilvax 9", category: "vaccine", ndc: "99607-4121-02", lot: "W014520", expiry: "2026-08-25", onHand: 22, uom: "dose", location: "Fridge 2", funding: "PRIVATE", lotStatus: "available", controlledSchedule: null },
  { id: "L-004", itemName: "MMR vaccine, live", category: "vaccine", ndc: "99607-4681-00", lot: "T036410", expiry: "2026-11-30", onHand: 9, uom: "dose", location: "Fridge 2", funding: "VFC_PUBLIC", lotStatus: "available", controlledSchedule: null },
  { id: "L-005", itemName: "Spectravax (COVID-19)", category: "vaccine", ndc: "99684-2025-10", lot: "C7781", expiry: "2026-08-30", onHand: 30, uom: "dose", location: "Freezer 1", funding: "VFC_PUBLIC", lotStatus: "available", controlledSchedule: null },
  { id: "L-006", itemName: "Tridapex (Tdap)", category: "vaccine", ndc: "99607-4045-00", lot: "A9F2K1", expiry: "2026-09-20", onHand: 40, uom: "dose", location: "Fridge 1", funding: "VFC_PUBLIC", lotStatus: "available", controlledSchedule: null },
  { id: "L-007", itemName: "Sodium chloride 0.9%", category: "medication", ndc: "99412-4888-10", lot: "NC8841", expiry: "2026-09-30", onHand: 0, uom: "bag", location: "Quarantine", funding: "PRIVATE", lotStatus: "quarantined", controlledSchedule: null },
  { id: "L-008", itemName: "Tetanus immune globulin", category: "medication", ndc: "99730-2620-01", lot: "R2201", expiry: "2026-05-31", onHand: 0, uom: "vial", location: "—", funding: "PRIVATE", lotStatus: "expired", controlledSchedule: null },
  { id: "L-009", itemName: "Midazolam 5 mg/mL", category: "medication", ndc: "99412-2306-01", lot: "MZ7742", expiry: "2027-01-31", onHand: 12, uom: "vial", location: "CS safe", funding: "PRIVATE", lotStatus: "available", controlledSchedule: "CIV" },
  { id: "L-010", itemName: "Lorazepam 2 mg/mL", category: "medication", ndc: "99412-6800-01", lot: "LZ2205", expiry: "2027-03-31", onHand: 24, uom: "vial", location: "CS safe", funding: "PRIVATE", lotStatus: "available", controlledSchedule: "CIV" },
  { id: "L-011", itemName: "Epinephrine 1 mg/mL", category: "medication", ndc: "99412-4900-01", lot: "EP4410", expiry: "2026-12-31", onHand: 15, uom: "amp", location: "Crash cart", funding: "PRIVATE", lotStatus: "available", controlledSchedule: null },
  { id: "L-012", itemName: "Nitrile gloves, M", category: "supply", ndc: null, lot: "GLV-3391", expiry: "2028-01-01", onHand: 3, uom: "box", location: "Store", funding: "PRIVATE", lotStatus: "available", controlledSchedule: null },
  // --- Additional formulary depth (all synthetic 99xxx labelers; generic
  //     non-proprietary descriptions; none participate in the flu on-hand model
  //     or the recall/scan lots, so determinism is unchanged). ---------------
  { id: "L-015", itemName: "Hepatitis B vaccine, adult", category: "vaccine", ndc: "99518-0810-05", lot: "HB2291", expiry: "2027-05-31", onHand: 34, uom: "dose", location: "Fridge 1", funding: "PRIVATE", lotStatus: "available", controlledSchedule: null },
  { id: "L-016", itemName: "Pneumococcal conjugate (PCV15)", category: "vaccine", ndc: "99542-0710-01", lot: "PC7185", expiry: "2026-10-15", onHand: 16, uom: "dose", location: "Fridge 2", funding: "VFC_PUBLIC", lotStatus: "available", controlledSchedule: null },
  { id: "L-017", itemName: "Varicella vaccine, live", category: "vaccine", ndc: "99607-0827-10", lot: "VZ4410", expiry: "2026-09-05", onHand: 12, uom: "dose", location: "Freezer 1", funding: "VFC_PUBLIC", lotStatus: "available", controlledSchedule: null },
  { id: "L-018", itemName: "Rotavirus vaccine, oral", category: "vaccine", ndc: "99607-0678-05", lot: "RV8830", expiry: "2027-01-20", onHand: 20, uom: "dose", location: "Fridge 2", funding: "VFC_PUBLIC", lotStatus: "available", controlledSchedule: null },
  { id: "L-019", itemName: "Meningococcal ACWY", category: "vaccine", ndc: "99493-0589-01", lot: "MN5521", expiry: "2026-08-12", onHand: 8, uom: "dose", location: "Fridge 1", funding: "PRIVATE", lotStatus: "available", controlledSchedule: null },
  { id: "L-020", itemName: "Diphenhydramine 50 mg/mL", category: "medication", ndc: "99412-1290-10", lot: "DP3310", expiry: "2027-04-30", onHand: 22, uom: "vial", location: "Med room", funding: "PRIVATE", lotStatus: "available", controlledSchedule: null },
  { id: "L-021", itemName: "Ondansetron 2 mg/mL", category: "medication", ndc: "99412-3305-25", lot: "ON6642", expiry: "2026-11-30", onHand: 30, uom: "vial", location: "Med room", funding: "PRIVATE", lotStatus: "available", controlledSchedule: null },
  { id: "L-022", itemName: "Ketorolac 30 mg/mL", category: "medication", ndc: "99412-1090-01", lot: "KT2205", expiry: "2026-06-30", onHand: 0, uom: "vial", location: "—", funding: "PRIVATE", lotStatus: "expired", controlledSchedule: null },
  { id: "L-023", itemName: "Diazepam 5 mg/mL", category: "medication", ndc: "99412-7788-01", lot: "DZ9911", expiry: "2027-02-28", onHand: 10, uom: "vial", location: "CS safe", funding: "PRIVATE", lotStatus: "available", controlledSchedule: "CIV" },
  { id: "L-024", itemName: "Dextrose 50%", category: "medication", ndc: "99412-4902-10", lot: "DX1200", expiry: "2027-09-30", onHand: 14, uom: "syringe", location: "Med room", funding: "PRIVATE", lotStatus: "available", controlledSchedule: null },
  { id: "L-025", itemName: "Alcohol prep pads", category: "supply", ndc: null, lot: "AP-8890", expiry: "2028-06-01", onHand: 6, uom: "box", location: "Store", funding: "PRIVATE", lotStatus: "available", controlledSchedule: null },
  { id: "L-026", itemName: "Safety syringe, 3 mL", category: "supply", ndc: null, lot: "SS-4471", expiry: "2029-01-01", onHand: 40, uom: "box", location: "Store", funding: "PRIVATE", lotStatus: "available", controlledSchedule: null },
  // Device lot (no NDC — identified by a UDI-DI GS1 GTIN, held on the scan
  // fixture). AVAILABLE at rest; quarantines only on the "device" recall.
  { id: "L-014", itemName: "IV infusion set, 10-drop", category: "device", ndc: null, lot: "IVS-70421", expiry: "2027-06-30", onHand: 25, uom: "set", location: "Supply room", funding: "PRIVATE", lotStatus: "available", controlledSchedule: null },
];

// The lot the McKesson 856 ASN captures when the presenter receives the shipment.
const SHIPMENT_LOT: Row = {
  id: "L-013", itemName: "Fluvana QIV 2024–25", category: "vaccine", ndc: "99521-3019-75", lot: "U2611CC",
  expiry: "2027-08-31", onHand: 120, uom: "dose", location: "Fridge 1", funding: "VFC_PUBLIC", lotStatus: "available", controlledSchedule: null,
};

const DAY = 86_400_000;

/** Apply the presenter overlay to the base seed (recall / shipment). */
function overlayRows(): Row[] {
  const sim = getSim();
  const rows = SEED.map((r) => ({ ...r }));

  // Inject-recall (MMR variant): the MMR lot auto-quarantines to the Hold bin.
  if (sim.recallInjected && sim.recallVariant === "mmr") {
    const mmr = rows.find((r) => r.lot === "T036410");
    if (mmr) {
      mmr.lotStatus = "recalled";
      mmr.location = "Fridge 2 · Hold";
    }
  }
  // Inject-recall (drug variant): the epinephrine lot quarantines (DSCSA suspect).
  if (sim.recallInjected && sim.recallVariant === "drug") {
    const epi = rows.find((r) => r.lot === "EP4410");
    if (epi) {
      epi.lotStatus = "recalled";
      epi.location = "Crash cart · Hold";
    }
  }
  // Inject-recall (device variant): the IV set lot quarantines (UDI-DI match).
  if (sim.recallInjected && sim.recallVariant === "device") {
    const dev = rows.find((r) => r.lot === "IVS-70421");
    if (dev) {
      dev.lotStatus = "recalled";
      dev.location = "Supply room · Hold";
    }
  }
  // Advance-clock consumes flu stock (FEFO by expiry) so the two Fluvana lots'
  // sum tracks forecast.fluDaysOfSupply().onHand — no contradictory on-hand for
  // the same item across the Inventory and Forecast screens.
  let consumed = Math.round(FLU_BASE_AVG_DAILY * sim.offsetDays);
  if (consumed > 0) {
    const fluLots = rows
      .filter((r) => r.ndc === "99521-3019-75")
      .sort((a, b) => new Date(a.expiry).getTime() - new Date(b.expiry).getTime());
    for (const l of fluLots) {
      const take = Math.min(l.onHand, consumed);
      l.onHand -= take;
      consumed -= take;
      if (consumed <= 0) break;
    }
  }

  // Receive-shipment: the ASN lot lands in the fridge (not subject to the
  // consumption above — it arrives at the current sim date).
  if (sim.shipmentReceived) rows.push({ ...SHIPMENT_LOT });

  return rows;
}

/** All lots with a live daysToExpiry off the simulated clock — reused by the
 *  dashboard aggregation. */
export function computeLots(): InventoryLot[] {
  const now = nowMs();
  return overlayRows().map((r) => ({
    ...r,
    daysToExpiry: Math.round((new Date(r.expiry).getTime() - now) / DAY),
  }));
}

export function queryInventory(params: InventoryListParams): InventoryListResponse {
  const view = params.view ?? "active";
  const q = (params.q ?? "").trim().toLowerCase();
  const limit = Math.min(Math.max(params.limit ?? 50, 1), 200);
  const cursor = params.cursor ? parseInt(params.cursor, 10) || 0 : 0;

  let rows: InventoryLot[] = computeLots();

  rows = rows.filter((r) => {
    switch (view) {
      case "vaccines":
        return r.category === "vaccine";
      case "expiring":
        return r.lotStatus === "available" && r.daysToExpiry >= 0 && r.daysToExpiry <= 90;
      case "quarantined":
        return r.lotStatus === "quarantined" || r.lotStatus === "recalled" || r.lotStatus === "expired";
      case "controlled":
        return r.controlledSchedule !== null;
      case "active":
      default:
        return r.lotStatus !== "consumed";
    }
  });

  if (q) {
    rows = rows.filter(
      (r) =>
        r.itemName.toLowerCase().includes(q) ||
        r.lot.toLowerCase().includes(q) ||
        (r.ndc ?? "").toLowerCase().includes(q),
    );
  }

  // FEFO-ish ordering: earliest expiry first so risk floats to the top.
  rows.sort((a, b) => a.daysToExpiry - b.daysToExpiry);

  const total = rows.length;
  const page = rows.slice(cursor, cursor + limit);
  const end = cursor + page.length;
  return { items: page, nextCursor: end < total ? String(end) : null, total };
}
