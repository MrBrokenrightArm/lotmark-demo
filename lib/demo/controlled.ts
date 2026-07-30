/* ============================================================================
   Demo controlled substances (PHI-free). Perpetual inventory for a DEA
   registrant, a count variance mid-investigation (Form 106 clock), and a
   pending witnessed waste (Form 41). In production this is the perpetual CS
   ledger behind the BFF (Plan §12; BUILD_SPEC DEA workflows); shape identical.
   ============================================================================ */
import type { ControlledSubstancesResponse } from "@/lib/api/types";

export function getControlledSubstances(): ControlledSubstancesResponse {
  return {
    register: [
      { id: "cs1", itemName: "Midazolam 5 mg/mL", schedule: "CIV", balance: 11, lastCountVariance: -1, status: "variance" },
      { id: "cs2", itemName: "Lorazepam 2 mg/mL", schedule: "CIV", balance: 24, lastCountVariance: 0, status: "balanced" },
      { id: "cs3", itemName: "Diazepam 5 mg", schedule: "CIV", balance: 60, lastCountVariance: 0, status: "balanced" },
      { id: "cs4", itemName: "Codeine / APAP", schedule: "CIII", balance: 45, lastCountVariance: 0, status: "balanced" },
    ],
    ledgerItem: "Midazolam 5 mg/mL",
    ledger: [
      { time: "07-18 07:00", event: "Count", qtyIn: null, qtyOut: null, balance: 11, witness: "AV · KP" },
      { time: "07-17 21:14", event: "Administer", qtyIn: null, qtyOut: 1, balance: 12, witness: "AV" },
      { time: "07-17 16:02", event: "Waste · partial", qtyIn: null, qtyOut: 0.5, balance: 13, witness: "AV · RM" },
      { time: "07-16 08:30", event: "Receipt · 222", qtyIn: 10, qtyOut: null, balance: 13.5, witness: "KP" },
    ],
    discrepancy: {
      itemName: "Midazolam 5 mg/mL",
      schedule: "CIV",
      variance: -1,
      form106TimerLabel: "22h 41m",
    },
    pendingWaste: {
      drug: "Midazolam 5 mg/mL",
      lot: "MZ7742",
      drawn: "1.0 mL",
      given: "0.6 mL",
      wasted: "0.4 mL",
      reason: "Partial dose; remainder wasted at point of care",
    },
  };
}
