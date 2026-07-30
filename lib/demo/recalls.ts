/* ============================================================================
   SYNTHETIC — no real PHI, no real product records. Recall firms and product
   names below are INVENTED (generic clinical descriptions + fictional firms) so
   the demo never attributes a fabricated recall to a real manufacturer or a real
   trademarked product (Plan §18.6/§18.8.7 honesty ledger). NDC/CVX/GTIN FORMATS
   are real; VALUES are illustrative.

   Demo recalls (PHI-free). Derived from the presenter sim-state: at rest there
   are NO open recalls (opening state per Plan §18.9). When the presenter injects
   a recall, the matching openFDA-shaped enforcement record appears here, its
   on-hand lot is quarantined (see inventory.ts) and — for the MMR variant — a
   seeded historical administration surfaces as a patient exposure.
   In production these come from the openFDA watcher + the match pipeline behind
   the BFF (Plan §12.9); the RecallListResponse shape is identical.
   ============================================================================ */
import type { Recall, RecallListResponse } from "@/lib/api/types";
import { getSim } from "./simstate";

const MMR_RECALL: Recall = {
  id: "R-D-1487-2026",
  recallNumber: "D-1487-2026",
  classification: "Class I",
  status: "open",
  productDescription: "Measles, mumps & rubella virus vaccine, live (MMR)",
  reason: "Failed sterility assurance — potential for microbial contamination.",
  recallingFirm: "Northmark Biologics LLC",
  initiatedDate: "2026-07-16",
  source: "openFDA drug enforcement",
  matchConfidence: "exact",
  onHandQuarantined: 9,
  quarantinedLots: [
    { itemName: "MMR vaccine, live", lot: "T036410", ndc: "99607-4681-00", qty: 9, location: "Fridge 2 · Hold" },
  ],
  exposedPatients: [
    { patientDisplay: "Jayden P.", mrnMasked: "••••7734", givenDate: "2026-07-02", encounterRef: "E-2188" },
  ],
};

const DRUG_RECALL: Recall = {
  id: "R-D-1502-2026",
  recallNumber: "D-1502-2026",
  classification: "Class II",
  status: "open",
  productDescription: "Epinephrine injection, USP 1 mg/mL (1:1000)",
  reason: "Impurity above specification identified in stability testing.",
  recallingFirm: "Cedar Ridge Pharmaceuticals Inc.",
  initiatedDate: "2026-07-17",
  source: "openFDA drug enforcement",
  matchConfidence: "exact",
  onHandQuarantined: 15,
  quarantinedLots: [
    { itemName: "Epinephrine 1 mg/mL", lot: "EP4410", ndc: "99412-4900-01", qty: 15, location: "Crash cart · Hold" },
  ],
  exposedPatients: [],
};

// Device variant: a Class II device correction/removal from the openFDA DEVICE
// enforcement feed. Devices carry no NDC — the match keys on the UDI-DI (a GS1
// GTIN-14) + lot, so the ndc column shows the device identifier. No patient
// exposure (a device isn't written to the IIS/immunization ledger).
const DEVICE_RECALL: Recall = {
  id: "R-Z-0492-2026",
  recallNumber: "Z-0492-2026",
  classification: "Class II",
  status: "open",
  productDescription: "Intravenous administration set, 10 drops/mL (gravity)",
  reason: "Flow-rate accuracy outside specification — risk of under-infusion.",
  recallingFirm: "Halden Medical Devices LLC",
  initiatedDate: "2026-07-17",
  source: "openFDA device enforcement",
  matchConfidence: "exact",
  onHandQuarantined: 25,
  quarantinedLots: [
    { itemName: "IV infusion set, 10-drop", lot: "IVS-70421", ndc: "08177700100124", qty: 25, location: "Supply room · Hold" },
  ],
  exposedPatients: [],
};

export function getRecalls(): RecallListResponse {
  const sim = getSim();
  if (!sim.recallInjected) {
    return { triageCount: 0, recalls: [] };
  }
  let recall: Recall;
  switch (sim.recallVariant) {
    case "drug":
      recall = DRUG_RECALL;
      break;
    case "device":
      recall = DEVICE_RECALL;
      break;
    default:
      recall = MMR_RECALL;
  }
  return { triageCount: 2, recalls: [recall] };
}
