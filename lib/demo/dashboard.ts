/* ============================================================================
   Demo dashboard aggregation (PHI-free). Composes the same sim-derived data the
   other screens use into a single summary, mirroring a real BFF /dashboard
   endpoint. Open-recall / patients-exposed / cold-chain / lowest-days-of-supply
   all move with the presenter controls; the DashboardSummary shape is stable.
   ============================================================================ */
import type { AttentionRow, DashboardSummary, RecentAdministration } from "@/lib/api/types";
import { computeLots } from "./inventory";
import { getRecalls } from "./recalls";
import { fluDaysOfSupply } from "./forecast";
import { getSim } from "./simstate";

const EXPIRY_WINDOW = 90;

export function buildDashboard(): DashboardSummary {
  const sim = getSim();
  const lots = computeLots();
  const recalls = getRecalls().recalls.filter((r) => r.status === "open");

  // Recalled lots carry the classification of the recall that matched them, so
  // the dashboard reason agrees with the recalls screen (MMR = Class I, the
  // drug/device variants = Class II) rather than assuming Class I.
  const recallClassByLot = new Map<string, string>();
  for (const rc of recalls) for (const ql of rc.quarantinedLots) recallClassByLot.set(ql.lot, rc.classification);

  // needs-attention: anything blocked, below par, or expiring within the window
  const attention: AttentionRow[] = [];
  for (const l of lots) {
    let reason: string | null = null;
    if (l.lotStatus === "recalled") reason = `Recalled — ${recallClassByLot.get(l.lot) ?? "Class I"}`;
    else if (l.lotStatus === "quarantined") reason = "Quarantined";
    else if (l.lotStatus === "expired" || l.daysToExpiry < 0) reason = "Expired";
    else if (l.onHand <= 3 && l.lotStatus === "available") reason = "Below par";
    else if (l.daysToExpiry <= EXPIRY_WINDOW) reason = `Expires in ${l.daysToExpiry} days`;
    if (!reason) continue;
    attention.push({
      id: l.id, itemName: l.itemName, category: l.category, lot: l.lot, onHand: l.onHand,
      location: l.location, funding: l.funding, lotStatus: l.lotStatus, daysToExpiry: l.daysToExpiry, reason,
    });
  }
  const severity = (r: AttentionRow) =>
    r.lotStatus === "recalled" ? 0 : r.lotStatus === "quarantined" ? 1 : r.lotStatus === "expired" || r.daysToExpiry < 0 ? 2 : 3;
  attention.sort((a, b) => severity(a) - severity(b) || a.daysToExpiry - b.daysToExpiry);

  const expiringSoon = lots.filter((l) => l.lotStatus === "available" && l.daysToExpiry >= 0 && l.daysToExpiry <= EXPIRY_WINDOW).length;

  // lowest days-of-supply: the flu row is dynamic; gloves are a steady 3.
  const flu = fluDaysOfSupply();
  const dosCandidates = [
    { itemName: "Fluvana QIV 2024–25", days: flu.daysLeft },
    { itemName: "Nitrile gloves, M", days: 3 },
  ];
  const lowest = dosCandidates.reduce((a, b) => (b.days < a.days ? b : a));

  const recentAdministrations: RecentAdministration[] = [
    { time: "10:42", vaccine: "Fluvana QIV", doseMl: 0.5, writeBack: "synced" },
    { time: "10:31", vaccine: "Papilvax 9", doseMl: 0.5, writeBack: "synced" },
    { time: "10:15", vaccine: "Tdap (Tridapex)", doseMl: 0.5, writeBack: "pending" },
    { time: "10:03", vaccine: "Hepatitis B, adult", doseMl: 1.0, writeBack: "synced" },
    { time: "09:58", vaccine: "Fluvana QIV", doseMl: 0.5, writeBack: "synced" },
    { time: "09:44", vaccine: "Pneumococcal (PCV15)", doseMl: 0.5, writeBack: "synced" },
    { time: "09:36", vaccine: "Meningococcal ACWY", doseMl: 0.5, writeBack: "pending" },
    { time: "09:21", vaccine: "Fluvana QIV", doseMl: 0.5, writeBack: "synced" },
  ];

  const coldChainTotal = 7;
  const coldChainExcursions = sim.excursionActive ? 1 : 0;

  return {
    facility: "Northgate Community Clinic",
    kpis: {
      lowestDaysOfSupply: { itemName: lowest.itemName, days: lowest.days },
      expiringSoon,
      expiringWindowDays: EXPIRY_WINDOW,
      openRecalls: recalls.length,
      patientsExposed: recalls.reduce((n, r) => n + r.exposedPatients.length, 0),
      coldChainOk: coldChainTotal - coldChainExcursions,
      coldChainTotal,
      coldChainExcursions,
    },
    needsAttention: attention.slice(0, 6),
    recentAdministrations,
    dosesToday: 37,
  };
}
