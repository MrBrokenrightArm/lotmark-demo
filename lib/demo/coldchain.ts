/* ============================================================================
   Demo cold-chain monitoring (PHI-free). 7 DDL-monitored units. At rest every
   unit is nominal (opening state). When the presenter triggers an excursion,
   Fridge 3 spikes to 12.4 °C, opens an excursion, and its lots auto-quarantine.
   In production this comes from the DDL integration + quarantine engine behind
   the BFF (Plan §12.3, §12.9); the ColdChainResponse shape is identical.
   ============================================================================ */
import type { ColdChainResponse, ColdChainUnit } from "@/lib/api/types";
import { getSim, simDateISO } from "./simstate";

export function getColdChain(): ColdChainResponse {
  const { excursionActive } = getSim();
  const day = simDateISO();

  const f3: ColdChainUnit = excursionActive
    ? { id: "F3", name: "Fridge 3", kind: "refrigerated", currentTemp: 5.3, min24h: 4.4, max24h: 12.4, targetLow: 2, targetHigh: 8, status: "excursion", ddlRef: "DDL-3391", peakTemp: 12.4, minutesOut: 47 }
    : { id: "F3", name: "Fridge 3", kind: "refrigerated", currentTemp: 5.0, min24h: 4.3, max24h: 5.7, targetLow: 2, targetHigh: 8, status: "nominal", ddlRef: "DDL-3391" };

  const units: ColdChainUnit[] = [
    { id: "F1", name: "Fridge 1", kind: "refrigerated", currentTemp: 5.1, min24h: 4.2, max24h: 6.0, targetLow: 2, targetHigh: 8, status: "nominal", ddlRef: "DDL-3388" },
    { id: "F2", name: "Fridge 2", kind: "refrigerated", currentTemp: 4.6, min24h: 3.9, max24h: 5.4, targetLow: 2, targetHigh: 8, status: "nominal", ddlRef: "DDL-3390" },
    f3,
    { id: "F4", name: "Fridge 4", kind: "refrigerated", currentTemp: 4.9, min24h: 4.1, max24h: 5.8, targetLow: 2, targetHigh: 8, status: "nominal", ddlRef: "DDL-3393" },
    { id: "F5", name: "Satellite fridge", kind: "refrigerated", currentTemp: 5.6, min24h: 4.8, max24h: 6.7, targetLow: 2, targetHigh: 8, status: "nominal", ddlRef: "DDL-3401" },
    { id: "Z1", name: "Freezer 1", kind: "frozen", currentTemp: -20, min24h: -22, max24h: -18, targetLow: -25, targetHigh: -15, status: "nominal", ddlRef: "DDL-3410" },
    { id: "Z2", name: "Freezer 2", kind: "frozen", currentTemp: -22, min24h: -24, max24h: -19, targetLow: -25, targetHigh: -15, status: "nominal", ddlRef: "DDL-3411" },
  ];

  if (!excursionActive) return { units, excursions: [] };

  return {
    units,
    excursions: [
      {
        id: "EX-3391",
        unitName: "Fridge 3",
        ddlRef: "DDL-3391",
        start: `${day}T03:11:00`,
        end: `${day}T03:58:00`,
        peakTemp: 12.4,
        minutesOut: 47,
        disposition: "pending",
        // Self-contained fictional lot ids — deliberately NOT the inventory
        // seed's lot numbers, so nothing on this screen contradicts /inventory.
        affectedLots: [
          { itemName: "Varicella vaccine, live", lot: "V8820A", qty: 10 },
          { itemName: "MMR vaccine, live", lot: "T041188", qty: 8 },
          { itemName: "Fluvana QIV 2024–25", lot: "U25FZ07", qty: 22 },
        ],
        series: [
          { h: 0, temp: 5.0 }, { h: 2, temp: 4.8 }, { h: 2.8, temp: 5.1 },
          { h: 3.0, temp: 9.6 }, { h: 3.3, temp: 12.4 }, { h: 3.6, temp: 11.7 },
          { h: 4.0, temp: 7.4 }, { h: 5, temp: 5.2 }, { h: 8, temp: 4.9 },
          { h: 12, temp: 5.0 }, { h: 16, temp: 5.3 }, { h: 20, temp: 5.1 }, { h: 24, temp: 5.2 },
        ],
      },
    ],
  };
}
