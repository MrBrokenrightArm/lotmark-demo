/* ============================================================================
   DEMO-MODE simulated backend state (Plan Part 5 §18.1.2 / §18.4).
   The presenter "director's booth" mutates THIS object; every /api/v1 demo
   fixture derives its response from it, so a single control action is reflected
   across every screen. Server-authoritative (the demo backend here is the
   Next.js route handlers, not MSW), pinned to globalThis so Next dev HMR does
   not wipe it mid-pitch.

   Design invariants:
   - DETERMINISTIC (D2): the clock is a fixed T0 + an integer day offset — never
     Date.now(). Same offset → same daysToExpiry → same forecast → same tiers.
   - SHAPE-STABLE: controls only change VALUES inside the existing BFF types;
     they never change response shapes, so no screen can break.
   - REVERSIBLE (§18.4): every mutation snapshots the prior state onto an undo
     stack; "reset" is the nuclear option. All controls are idempotent.
   In production none of this exists — the live BFF is the source of truth.
   ============================================================================ */
import type {
  ConnectorRail,
  DemoControlAction,
  DemoEventLogItem,
  DemoReadout,
  DemoScene,
  EhrMode,
  RecallVariant,
} from "@/lib/api/types";

const DAY = 86_400_000;
/** Fixed simulated "today" (T0). Chosen so daysToExpiry matches the seed's
 *  designed expiry tiers at offset 0, and so the demo is drift-free. */
export const T0_MS = Date.UTC(2026, 6, 18, 16, 0, 0); // 2026-07-18, noon ET
export const SEED = 42;

export interface SimState {
  clockOffsetDays: number;
  recallInjected: boolean;
  recallVariant: RecallVariant;
  excursionActive: boolean;
  shipmentReceived: boolean;
  /** extra flu daily demand injected by "spike demand" (additive). */
  spikeUnits: number;
  ehrMode: EhrMode;
  connectorRail: ConnectorRail;
  seq: number;
  events: DemoEventLogItem[];
}

function initialState(): SimState {
  return {
    clockOffsetDays: 0,
    recallInjected: false,
    recallVariant: "mmr",
    excursionActive: false,
    shipmentReceived: false,
    spikeUnits: 0,
    ehrMode: "healthy",
    connectorRail: "oracle",
    seq: 0,
    events: [],
  };
}

/** Pre-canned narrative checkpoints (§18.4 "jump to step"). Each is a full flag
 *  set applied over a clean base, so a jump is deterministic and reversible. */
type SceneFlags = Partial<Pick<SimState, "clockOffsetDays" | "recallInjected" | "recallVariant" | "excursionActive" | "shipmentReceived" | "spikeUnits">>;
const SCENES: Record<DemoScene, { label: string; flags: SceneFlags }> = {
  opening: { label: "Opening (T0)", flags: {} },
  recall: { label: "Recall live", flags: { recallInjected: true, recallVariant: "mmr" } },
  stockout: { label: "Stockout risk", flags: { clockOffsetDays: 90, spikeUnits: 9 } },
  replenished: { label: "Replenished", flags: { clockOffsetDays: 90, spikeUnits: 9, shipmentReceived: true } },
};

// Pin the live state + undo stack across HMR (same trick as store.ts).
const g = globalThis as unknown as {
  __lotmarkSim?: SimState;
  __lotmarkSimUndo?: SimState[];
};
const state: SimState = g.__lotmarkSim ?? (g.__lotmarkSim = initialState());
const undoStack: SimState[] = g.__lotmarkSimUndo ?? (g.__lotmarkSimUndo = []);

/* ---- clock ---------------------------------------------------------------- */
export function nowMs(): number {
  return T0_MS + state.clockOffsetDays * DAY;
}
export function simDateISO(): string {
  return new Date(nowMs()).toISOString().slice(0, 10);
}
function simDateLabel(): string {
  return new Date(nowMs()).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/* ---- read-only accessor for the fixtures ---------------------------------- */
export interface SimView {
  offsetDays: number;
  recallInjected: boolean;
  recallVariant: RecallVariant;
  excursionActive: boolean;
  shipmentReceived: boolean;
  spikeUnits: number;
  ehrMode: EhrMode;
  connectorRail: ConnectorRail;
}
export function getSim(): SimView {
  return {
    offsetDays: state.clockOffsetDays,
    recallInjected: state.recallInjected,
    recallVariant: state.recallVariant,
    excursionActive: state.excursionActive,
    shipmentReceived: state.shipmentReceived,
    spikeUnits: state.spikeUnits,
    ehrMode: state.ehrMode,
    connectorRail: state.connectorRail,
  };
}

/* ---- mutation plumbing ---------------------------------------------------- */
function snapshot(): SimState {
  return { ...state, events: [...state.events] };
}
function restore(s: SimState) {
  Object.assign(state, s, { events: [...s.events] });
}
function pushUndo() {
  undoStack.push(snapshot());
  if (undoStack.length > 40) undoStack.shift();
}
function log(action: string, summary: string) {
  state.seq += 1;
  state.events.unshift({ seq: state.seq, simDate: simDateISO(), action, summary });
  if (state.events.length > 12) state.events.pop();
}

/* ---- readout for the presenter panel -------------------------------------- */
export function getReadout(): DemoReadout {
  return {
    seed: SEED,
    simDate: simDateISO(),
    simDateLabel: simDateLabel(),
    clockOffsetDays: state.clockOffsetDays,
    connectorRail: state.connectorRail,
    ehrMode: state.ehrMode,
    recallInjected: state.recallInjected,
    recallVariant: state.recallInjected ? state.recallVariant : null,
    excursionActive: state.excursionActive,
    shipmentReceived: state.shipmentReceived,
    demandSpiked: state.spikeUnits > 0,
    spikeUnits: state.spikeUnits,
    openRecalls: state.recallInjected ? 1 : 0,
    canUndo: undoStack.length > 0,
    events: state.events.slice(0, 8),
  };
}

export function resetState() {
  restore(initialState());
  undoStack.length = 0;
}

/* ---- the one control entrypoint ------------------------------------------- */
/** Apply a presenter control. Returns a short confirmation message.
 *  Throws on an unknown action (surfaced as a 422 by the route). */
export function applyControl(cmd: DemoControlAction): string {
  switch (cmd.action) {
    case "reset": {
      resetState();
      return "Demo reset to opening state.";
    }
    case "undo": {
      const prev = undoStack.pop();
      if (!prev) return "Nothing to undo.";
      restore(prev);
      return "Reverted last action.";
    }
    case "inject-recall": {
      const variant: RecallVariant = cmd.variant ?? "mmr";
      if (state.recallInjected && state.recallVariant === variant)
        return "Recall already active.";
      pushUndo();
      state.recallInjected = true;
      state.recallVariant = variant;
      const msg =
        variant === "mmr"
          ? "Recall injected — MMR lot T036410 auto-quarantined; 1 patient exposure surfaced."
          : variant === "drug"
            ? "Recall injected — Epinephrine lot EP4410 quarantined; DSCSA Form 3911 drafted."
            : "Recall injected — IV set lot IVS-70421 quarantined; device correction/removal logged.";
      log("inject-recall", msg);
      return msg;
    }
    case "clear-recall": {
      if (!state.recallInjected) return "No recall active.";
      pushUndo();
      state.recallInjected = false;
      log("clear-recall", "Recall cleared.");
      return "Recall cleared.";
    }
    case "advance-clock": {
      const days = Math.round(cmd.days);
      if (!days) return "Clock unchanged.";
      pushUndo();
      state.clockOffsetDays = Math.max(0, state.clockOffsetDays + days);
      const msg = `Advanced clock to ${simDateLabel()} (T0 +${state.clockOffsetDays}d).`;
      log("advance-clock", msg);
      return msg;
    }
    case "receive-shipment": {
      if (state.shipmentReceived) return "Shipment already received.";
      pushUndo();
      state.shipmentReceived = true;
      const msg =
        "Shipment received — McKesson 856 ASN captured lot U2611CC (+120); flu replenished.";
      log("receive-shipment", msg);
      return msg;
    }
    case "spike-demand": {
      pushUndo();
      state.spikeUnits += 9;
      const msg = `Demand spiked — flu +${state.spikeUnits}/day; stockout pulled forward.`;
      log("spike-demand", msg);
      return msg;
    }
    case "trigger-excursion": {
      if (state.excursionActive) return "Excursion already open.";
      pushUndo();
      state.excursionActive = true;
      const msg = "Cold-chain excursion — Fridge 3 to 12.4 °C; affected lots quarantined.";
      log("trigger-excursion", msg);
      return msg;
    }
    case "clear-excursion": {
      if (!state.excursionActive) return "No open excursion.";
      pushUndo();
      state.excursionActive = false;
      log("clear-excursion", "Excursion resolved.");
      return "Excursion resolved.";
    }
    case "set-ehr-mode": {
      if (state.ehrMode === cmd.mode) return `EHR/IIS already ${cmd.mode}.`;
      pushUndo();
      state.ehrMode = cmd.mode;
      const msg = `EHR/IIS endpoint set to ${cmd.mode.toUpperCase()}.`;
      log("set-ehr-mode", msg);
      return msg;
    }
    case "set-connector-rail": {
      if (state.connectorRail === cmd.rail) return `Rail already ${cmd.rail}.`;
      pushUndo();
      state.connectorRail = cmd.rail;
      const msg =
        cmd.rail === "oracle"
          ? "Connector rail → Oracle Health (FHIR Immunization create)."
          : "Connector rail → Epic (HL7 v2 VXU^V04).";
      log("set-connector-rail", msg);
      return msg;
    }
    case "jump-to-scene": {
      const scene = SCENES[cmd.scene];
      if (!scene) throw new Error(`Unknown scene: ${cmd.scene}`);
      pushUndo();
      // apply the scene's flags over a clean base, preserving log + counter
      Object.assign(state, initialState(), scene.flags, { seq: state.seq, events: state.events });
      const msg = `Jumped to scene: ${scene.label}.`;
      log("jump-to-scene", msg);
      return msg;
    }
    default: {
      // exhaustiveness guard
      const _never: never = cmd;
      throw new Error(`Unknown control action: ${JSON.stringify(_never)}`);
    }
  }
}
