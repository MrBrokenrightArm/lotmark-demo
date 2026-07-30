/* ============================================================================
   In-memory administration store for DEMO MODE only. Models the async reality:
   the inventory decrement is immediate, but the EHR and IIS write-backs resolve
   over a message bus. The GET route computes each target's state from elapsed
   REAL time (so the audience watches pending → ack over ~1–3s) gated by the
   presenter's EHR/IIS mode and connector rail from the sim-state:
     • connector rail → the EHR lane renders Oracle FHIR create vs Epic VXU
     • EHR/IIS mode Down → both lanes hold in the outbox (Pending), never settle,
       until the presenter flips back to Healthy → the next poll Acks (the §18.4
       resilience beat; idempotent — one record, no double write).
   In production this state lives in the outbox/bus + reconciliation, not here.
   ============================================================================ */
import type { AdministrationRequest, AdministrationResult, WriteBackTarget } from "@/lib/api/types";
import { getSim } from "./simstate";

interface Record {
  id: string;
  createdAt: number;
  req: AdministrationRequest;
  itemName: string;
}

// Survive Next.js dev HMR by pinning the Map to globalThis.
const g = globalThis as unknown as { __lotmarkAdmins?: Map<string, Record> };
const store: Map<string, Record> = g.__lotmarkAdmins ?? (g.__lotmarkAdmins = new Map());

// Base simulated bus latencies (ms), scaled up when the mode is "slow".
const EHR_ACK_MS = 1200;
const IIS_ACK_MS = 2600;

export function createAdministration(req: AdministrationRequest, itemName: string): AdministrationResult {
  const id = `adm_${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
  const rec: Record = { id, createdAt: Date.now(), req, itemName };
  store.set(id, rec);
  return toResult(rec);
}

export function getAdministration(id: string): AdministrationResult | null {
  const rec = store.get(id);
  return rec ? toResult(rec) : null;
}

function toResult(rec: Record): AdministrationResult {
  const { connectorRail, ehrMode } = getSim();
  const elapsed = Date.now() - rec.createdAt;
  const fundingLabel = rec.req.funding === "VFC_PUBLIC" ? "VFC Public" : "Private";
  const scale = ehrMode === "slow" ? 2.4 : 1;

  const ehrDetail =
    connectorRail === "oracle"
      ? "Oracle Health → FHIR R4 Immunization create"
      : "Epic → HL7 v2 VXU^V04 via Bridges";

  // Down: the endpoint is unreachable — the outbox holds the message (Pending)
  // and retries; it never Acks until the presenter restores it (Healthy/Slow).
  function laneState(ackAt: number): { state: WriteBackTarget["state"]; message: string } {
    if (ehrMode === "down") return { state: "pending", message: "Outbox — endpoint down, retrying" };
    return elapsed >= ackAt * scale
      ? { state: "ack", message: "Accepted" }
      : { state: "pending", message: "Sending…" };
  }

  const ehr = laneState(EHR_ACK_MS);
  const iis = laneState(IIS_ACK_MS);

  const writeBacks: WriteBackTarget[] = [
    {
      target: "inventory",
      label: "Inventory decrement",
      detail: `${rec.req.bin ?? "Fridge 1"} · ${fundingLabel} · lot ${rec.req.lot}`,
      state: "ack",
      simulated: false,
    },
    {
      target: "ehr",
      label: "EHR · Immunization",
      detail: ehrDetail,
      state: ehr.state,
      message: ehr.state === "ack" ? "Accepted · 201" : ehr.message,
      simulated: true,
    },
    {
      target: "iis",
      label: "State IIS · registry",
      detail: "NCIR → VXU^V04 · RXA lot/dose/NDC",
      state: iis.state,
      message: iis.state === "ack" ? "Ack · AA" : iis.message,
      simulated: true,
    },
  ];

  const settled = writeBacks.every((w) => w.state === "ack" || w.state === "nack");
  return {
    id: rec.id,
    createdAt: new Date(rec.createdAt).toISOString(),
    itemName: rec.itemName,
    lot: rec.req.lot,
    doseMl: rec.req.doseMl,
    writeBacks,
    settled,
  };
}
