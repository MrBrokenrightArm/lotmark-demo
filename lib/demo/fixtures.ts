/* ============================================================================
   SYNTHETIC — no real PHI, no real product records. NDC/CVX/GTIN FORMATS are
   real; VALUES are illustrative (Plan §18.2 / §18.8.7).

   Demo fixtures (PHI-free). Deterministic seed the demo-mode /api/v1 routes use.
   In production these responses come from ERPNext hc_inventory + interop behind
   the BFF; the shapes are identical (Plan Part 0 §0.3 D-8).
   ============================================================================ */
import type { ScanResult } from "@/lib/api/types";
import { getSim, nowMs } from "./simstate";

/** The demo patient/context prefilled into the point-of-care form. */
export const DEMO_CONTEXT = {
  patientRef: "Patient/þ4821",
  patientDisplay: "Maria D.",
  patientDob: "2016-03-11",
  patientMrnMasked: "••••4821",
  encounterRef: "Encounter/E-2291",
  encounterDisplay: "E-2291",
  site: "Left deltoid",
  route: "IM",
  performer: "R. Alvarez, RN",
  vfcEligibility: "Medicaid",
};

type Seed = Omit<ScanResult, "valid" | "warnings" | "blockers">;

// SYNTHETIC labelers (§18.8.7): NDCs use the unassigned 99xxx labeler block and
// brands are invented, so no full NDC/GTIN maps to a real product. GTIN-14s are
// derived from the synthetic NDC-11 ("03" + NDC-11 + a recomputed mod-10 check
// digit); the flu GTIN is echoed in DEMO_BARCODE below. Lot→NDC matches
// inventory.ts / forecast.ts / procurement.ts exactly.
const SEED_LOTS: Seed[] = [
  {
    itemId: "ITEM-FLU-QIV",
    itemName: "Fluvana QIV 2024–25",
    category: "vaccine",
    ndc: "99521-3019-75",
    gtin: "03995213019758",
    cvx: "150",
    mvx: "SKB",
    lot: "U2472AA",
    expiry: "2026-08-10",
    lotStatus: "available",
    bin: "Fridge 1",
    funding: "VFC_PUBLIC",
    doseUom: "mL",
    defaultDoseMl: 0.5,
  },
  {
    itemId: "ITEM-MMR",
    itemName: "MMR vaccine, live",
    category: "vaccine",
    ndc: "99607-4681-00",
    gtin: "03996074681009",
    cvx: "03",
    mvx: "MSD",
    lot: "T036410",
    expiry: "2026-11-30",
    // Available at rest; flips to recalled only when the presenter injects the
    // MMR recall (see decorate()) — this is what makes the Step-8 scan-block live.
    lotStatus: "available",
    bin: "Fridge 2",
    funding: "VFC_PUBLIC",
    doseUom: "mL",
    defaultDoseMl: 0.5,
  },
  {
    // Device lot: no NDC — identified by a UDI-DI (GS1 GTIN-14). CVX/MVX are
    // vaccine-only, so null here. Flips to recalled on the "device" recall.
    itemId: "ITEM-IV-SET",
    itemName: "IV infusion set, 10-drop",
    category: "device",
    ndc: null,
    gtin: "08177700100124",
    cvx: null,
    mvx: null,
    lot: "IVS-70421",
    expiry: "2027-06-30",
    lotStatus: "available",
    bin: "Supply room",
    funding: "PRIVATE",
    doseUom: "ea",
    defaultDoseMl: 0,
  },
];

/** Minimal GS1 element-string parser (AI 01 GTIN, 10 lot, 17 expiry YYMMDD). */
export function parseGs1(raw: string): { gtin?: string; lot?: string; expiry?: string } {
  const s = raw.replace(/[()\s]/g, "");
  const out: { gtin?: string; lot?: string; expiry?: string } = {};
  const gtin = s.match(/01(\d{14})/);
  if (gtin) out.gtin = gtin[1];
  const exp = s.match(/17(\d{6})/);
  if (exp) {
    const [, yy, mm, dd] = exp[0].match(/17(\d{2})(\d{2})(\d{2})/)!;
    out.expiry = `20${yy}-${mm}-${dd}`;
  }
  // Lot (AI 10) is variable length; in this demo it runs to the next AI or end.
  const lot = s.match(/10([A-Za-z0-9]+?)(?=17\d{6}|21|$)/);
  if (lot) out.lot = lot[1];
  return out;
}

const DAY = 86_400_000;

function decorate(seed: Seed, expiryOverride?: string): ScanResult {
  const sim = getSim();
  const expiry = expiryOverride ?? seed.expiry;
  const warnings: string[] = [];
  const blockers: string[] = [];

  // Apply the presenter recall overlay so a scanned recalled lot is hard-blocked
  // (Plan §5.2 guard / Step 8): MMR T036410 on the MMR recall, epinephrine on drug.
  let lotStatus = seed.lotStatus;
  let bin = seed.bin;
  if (sim.recallInjected && sim.recallVariant === "mmr" && seed.lot === "T036410") {
    lotStatus = "recalled";
    bin = "Fridge 2 · Hold";
  }
  if (sim.recallInjected && sim.recallVariant === "drug" && seed.lot === "EP4410") {
    lotStatus = "recalled";
    bin = "Crash cart · Hold";
  }
  if (sim.recallInjected && sim.recallVariant === "device" && seed.lot === "IVS-70421") {
    lotStatus = "recalled";
    bin = "Supply room · Hold";
  }

  const daysToExpiry = Math.round((new Date(expiry).getTime() - nowMs()) / DAY);
  if (lotStatus === "recalled") blockers.push("Lot is under an FDA recall — dispensing blocked.");
  if (lotStatus === "quarantined") blockers.push("Lot is quarantined (cold-chain / suspect) — blocked.");
  if (daysToExpiry < 0) blockers.push("Lot is expired.");
  else if (daysToExpiry <= 30) warnings.push(`Near expiry (${daysToExpiry} days) — confirm before administering (FEFO).`);

  const valid = blockers.length === 0;
  return { ...seed, expiry, lotStatus, bin, valid, warnings, blockers };
}

/** Resolve a scanned code to a lot. Never fails silently — returns an
 *  unresolved result the UI turns into "map manually". */
export function resolveScan(barcode: string): ScanResult {
  const parsed = parseGs1(barcode);
  const needle = (parsed.lot ?? "").toUpperCase();
  const raw = barcode.toUpperCase();

  const seed =
    SEED_LOTS.find((l) => l.lot.toUpperCase() === needle) ??
    SEED_LOTS.find((l) => raw.includes(l.lot.toUpperCase()) || (parsed.gtin && l.gtin === parsed.gtin)) ??
    (raw.trim() === "" ? undefined : SEED_LOTS[0]); // demo convenience: bare "scan" resolves the flu lot

  if (!seed) {
    return {
      itemId: "", itemName: "Unrecognized code", category: "supply",
      ndc: null, gtin: parsed.gtin ?? null, cvx: null, mvx: null,
      lot: parsed.lot ?? "", expiry: parsed.expiry ?? "", lotStatus: "available",
      bin: "", funding: "PRIVATE", doseUom: "ea", defaultDoseMl: 0,
      valid: false, warnings: [], blockers: ["Unrecognized code — map manually."],
    };
  }
  return decorate(seed, parsed.expiry);
}

/** The exact GS1 string the demo "scan" button emits. (01)=GTIN 03995213019758,
 *  (10)=lot U2472AA, (17)=expiry 260810 — resolves the flu lot. */
export const DEMO_BARCODE = "010399521301975810U2472AA17260810";
