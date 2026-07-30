/* ============================================================================
   Demo forecasting (PHI-free). The flu (Fluvana QIV) row and its expiry-aware
   reorder suggestion are GENUINELY computed from the sim-state so the presenter
   controls move real numbers deterministically (Plan D2):
     • advance clock  → stock consumed since T0 → days-of-supply drops
     • spike demand   → avg daily up → stockout pulled forward, order cap bites
     • receive shipment → +120 doses → days-of-supply recovers, alert clears
   The other rows are steady secondary signal. Shapes are identical to prod.
   In production these come from the forecasting engine (statsmodels /
   statsforecast) behind the BFF (Plan §5, §12.8).
   ============================================================================ */
import type { DaysOfSupplyRow, ForecastAlert, ForecastResponse, ProjectionPoint } from "@/lib/api/types";
import { getSim, nowMs } from "./simstate";

const DAY = 86_400_000;
export const FLU_BASE_ON_HAND = 78;
export const FLU_BASE_AVG_DAILY = 12.4; // shared with inventory.ts so lot-sum == forecast on-hand
export const SHIPMENT_QTY = 120;

function addDaysLabel(from: number, days: number): string {
  return new Date(from + days * DAY).toLocaleString("en-US", { month: "short", day: "numeric" });
}
function isoDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}
function alertFor(daysLeft: number): ForecastAlert {
  return daysLeft <= 7 ? "urgent" : daysLeft <= 14 ? "warning" : "ok";
}

/** The flu days-of-supply, derived from the sim-state. Shared with the
 *  dashboard so the headline KPI and the forecast screen always agree. */
export function fluDaysOfSupply() {
  const sim = getSim();
  const avgDaily = FLU_BASE_AVG_DAILY + sim.spikeUnits;
  const consumed = Math.round(FLU_BASE_AVG_DAILY * sim.offsetDays);
  const onHand = Math.max(0, FLU_BASE_ON_HAND - consumed + (sim.shipmentReceived ? SHIPMENT_QTY : 0));
  const daysLeft = avgDaily > 0 ? Math.floor(onHand / avgDaily) : 99;
  return { onHand, avgDaily: Math.round(avgDaily * 10) / 10, daysLeft, alert: alertFor(daysLeft) };
}

function projection(start: number, ratePerDay: number, days: number): ProjectionPoint[] {
  const now = nowMs();
  const pts: ProjectionPoint[] = [];
  const span = Math.max(days, 1);
  for (let day = 0; day <= span; day++) {
    pts.push({ day, date: addDaysLabel(now, day), onHand: Math.max(0, Math.round(start - ratePerDay * day)) });
  }
  return pts;
}

export function getForecast(): ForecastResponse {
  const now = nowMs();
  const flu = fluDaysOfSupply();
  const safetyStock = 34;
  const leadTimeDays = 5;
  const onOrder = 0;
  const reorderPoint = Math.round(flu.avgDaily * leadTimeDays) + safetyStock;
  const expiryCapQty = 180; // shelf-life cap at receipt — the "don't over-buy short-dated" story
  const rawQty = Math.max(0, Math.round(flu.avgDaily * 14) + safetyStock - flu.onHand - onOrder);
  const suggestedQty = Math.min(expiryCapQty, rawQty);

  const items: DaysOfSupplyRow[] = [
    { id: "F1", itemName: "Fluvana QIV 2024–25", onHand: flu.onHand, avgDaily: flu.avgDaily, daysLeft: flu.daysLeft, stockoutDate: isoDate(now + flu.daysLeft * DAY), model: "holt-winters", alert: flu.alert },
    { id: "G1", itemName: "Nitrile gloves, M", onHand: 3, avgDaily: 1.1, daysLeft: 3, stockoutDate: isoDate(now + 3 * DAY), model: "moving-avg", alert: "urgent" },
    { id: "H1", itemName: "Papilvax 9", onHand: 22, avgDaily: 1.6, daysLeft: 14, stockoutDate: isoDate(now + 14 * DAY), model: "croston", alert: "warning" },
    { id: "T1", itemName: "Tridapex (Tdap)", onHand: 40, avgDaily: 2.0, daysLeft: 20, stockoutDate: isoDate(now + 20 * DAY), model: "moving-avg", alert: "ok" },
  ];

  return {
    items,
    suggestion: {
      itemName: "Fluvana QIV 2024–25",
      ndc: "99521-3019-75",
      supplier: "McKesson · GHX",
      avgDaily: flu.avgDaily,
      leadTimeDays,
      safetyStock,
      reorderPoint,
      onHand: flu.onHand,
      onOrder,
      suggestedQty,
      expiryCapQty,
      alert: flu.alert,
      stockoutDate: isoDate(now + flu.daysLeft * DAY),
      stockoutDay: flu.daysLeft,
      // reach 0 on the stockout day so the terminus dot sits on the area
      projection: projection(flu.onHand, flu.daysLeft > 0 ? flu.onHand / flu.daysLeft : flu.avgDaily, Math.max(flu.daysLeft, 1)),
    },
  };
}
