/* ============================================================================
   Demo VFC reconciliation (PHI-free). Publicly-funded (VFC) vaccine
   accountability for a reporting period, required at every vaccine order.
   In production this aggregates the funding-source ledger behind the BFF
   (Plan §12.4 VFC bins); the shape is identical.
   ============================================================================ */
import type { VfcResponse } from "@/lib/api/types";

export function getVfc(): VfcResponse {
  return {
    periodLabel: "01–18 Jul 2026",
    administeredPublic: 214,
    wastedExpired: 7,
    endingInventory: 386,
    variance: -1,
    rows: [
      { id: "v1", vaccine: "Fluvana QIV (Influenza)", opening: 120, received: 120, administered: 96, wasted: 22, endingSystem: 122, physical: 122, status: "balanced" },
      { id: "v2", vaccine: "MMR vaccine, live (MMR)", opening: 40, received: 0, administered: 22, wasted: 8, endingSystem: 10, physical: 10, status: "balanced" },
      { id: "v3", vaccine: "Tdap (Tridapex)", opening: 60, received: 0, administered: 18, wasted: 0, endingSystem: 42, physical: 41, status: "variance" },
      { id: "v4", vaccine: "HPV (Papilvax 9)", opening: 30, received: 0, administered: 14, wasted: 0, endingSystem: 16, physical: 16, status: "balanced" },
    ],
    eligibility: [
      { category: "Medicaid", count: 148 },
      { category: "Uninsured", count: 41 },
      { category: "AI/AN", count: 12 },
      { category: "Underinsured · FQHC", count: 13 },
    ],
  };
}
