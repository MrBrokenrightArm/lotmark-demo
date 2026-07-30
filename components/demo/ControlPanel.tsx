"use client";
/* ============================================================================
   Presenter demo control panel — the "director's booth" (Plan Part 5 §18.4).
   Hidden by default; summoned with a secret gesture (Ctrl+Shift+.  OR a
   triple-click on the sidebar logo). Slide-in right rail, deliberately dark and
   amber-framed so it is obviously NOT the clinical UI. Every control POSTs one
   idempotent, reversible action to /api/v1/demo/control, then emits the demo
   revalidation event so every screen re-fetches. A live state readout keeps the
   presenter oriented. In live mode this component is never mounted.
   ============================================================================ */
import { useCallback, useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import {
  Activity, AlertTriangle, Eye, EyeOff, FlaskConical, PackageCheck, Plug, RotateCcw,
  SkipForward, Undo2, X, Zap, Snowflake, Radio, ShieldQuestion, Compass,
} from "lucide-react";
import { api, ApiError } from "@/lib/api/client";
import type {
  ConnectorRail, DemoControlAction, DemoReadout, DemoScene, EhrMode,
} from "@/lib/api/types";

const SCENES: { key: DemoScene; label: string }[] = [
  { key: "opening", label: "Opening" },
  { key: "recall", label: "Recall live" },
  { key: "stockout", label: "Stockout" },
  { key: "replenished", label: "Replenished" },
];
import { emitDemoChanged } from "@/lib/demo/bus";

/* booth palette — fixed, theme-independent, distinct from the clinical tokens */
const C = {
  bg: "#0A1220", surface: "#111C2E", surface2: "#16233A", border: "#25344F",
  text: "#E6EDF6", muted: "#93A3BC", subtle: "#61728E",
  amber: "#F5A524", amberDim: "#3A2C0E", teal: "#2DD4BF",
  red: "#F87171", redDim: "#3A1614", good: "#4ADE80",
};

function errMsg(e: unknown) {
  return e instanceof ApiError ? e.problem.detail || e.problem.title : "Control failed.";
}

/* ---- tiny building blocks ------------------------------------------------- */
function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div style={{ borderTop: `1px solid ${C.border}` }} className="px-4 py-3.5">
      <div className="flex items-center gap-2 mb-2.5">
        <span style={{ color: C.amber }}>{icon}</span>
        <h3 className="text-[11px] font-semibold tracking-[0.08em] uppercase" style={{ color: C.muted }}>{title}</h3>
      </div>
      <div className="flex flex-col gap-2">{children}</div>
    </div>
  );
}

function Btn({
  onClick, disabled, busy, children, tone = "default", title,
}: {
  onClick: () => void; disabled?: boolean; busy?: boolean; children: ReactNode;
  tone?: "default" | "primary" | "danger"; title?: string;
}) {
  const base: CSSProperties = {
    background: tone === "primary" ? C.amber : tone === "danger" ? C.redDim : C.surface2,
    color: tone === "primary" ? "#1A1206" : tone === "danger" ? C.red : C.text,
    border: `1px solid ${tone === "danger" ? "#5A2521" : C.border}`,
    opacity: disabled ? 0.45 : 1,
  };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      title={title}
      style={base}
      className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-[6px] text-[12.5px] font-semibold leading-none whitespace-nowrap transition-[filter] hover:brightness-110 disabled:cursor-not-allowed"
    >
      {busy ? <span className="lm-spin" style={{ borderColor: "currentColor", borderRightColor: "transparent" }} /> : children}
    </button>
  );
}

function Seg<T extends string>({
  value, options, onPick, busyKey,
}: {
  value: T; options: { v: T; label: string }[]; onPick: (v: T) => void; busyKey?: string | null;
}) {
  return (
    <div className="flex rounded-[6px] p-0.5 gap-0.5" style={{ background: C.bg, border: `1px solid ${C.border}` }}>
      {options.map((o) => {
        const active = o.v === value;
        return (
          <button
            key={o.v}
            type="button"
            onClick={() => onPick(o.v)}
            disabled={busyKey === o.v}
            style={{
              background: active ? C.amber : "transparent",
              color: active ? "#1A1206" : C.muted,
            }}
            className="flex-1 h-7 rounded-[4px] text-[11.5px] font-semibold leading-none transition-colors hover:brightness-110"
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function ReadoutChip({ label, value, tone }: { label: string; value: string; tone?: "amber" | "red" | "good" }) {
  const color = tone === "amber" ? C.amber : tone === "red" ? C.red : tone === "good" ? C.good : C.text;
  return (
    <div className="min-w-0">
      <div className="text-[9.5px] font-semibold tracking-[0.06em] uppercase truncate" style={{ color: C.subtle }}>{label}</div>
      <div className="text-[12px] font-semibold tabular mt-0.5 truncate" style={{ color }}>{value}</div>
    </div>
  );
}

/* ---- the panel ------------------------------------------------------------ */
export function ControlPanel() {
  const [open, setOpen] = useState(false);
  const [readout, setReadout] = useState<DemoReadout | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [showGuard, setShowGuard] = useState(false);
  const [simHidden, setSimHidden] = useState(false);

  // §18.11 "clean screenshot" master switch — client-only cosmetic toggle that
  // suppresses every clinical SIM badge via a <html> attribute + CSS.
  const toggleSim = useCallback(() => {
    setSimHidden((h) => {
      const next = !h;
      if (typeof document !== "undefined") document.documentElement.setAttribute("data-hide-sim", next ? "1" : "0");
      return next;
    });
  }, []);

  const refresh = useCallback(async () => {
    try {
      setReadout(await api.demoState());
    } catch {
      /* demo-state route absent in live mode — panel simply has no readout */
    }
  }, []);

  // secret gestures: Ctrl+Shift+.  and the sidebar-logo triple-click event
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey && e.shiftKey && (e.key === "." || e.code === "Period")) {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape") setOpen(false);
    }
    function onToggle() { setOpen((o) => !o); }
    window.addEventListener("keydown", onKey);
    window.addEventListener("lotmark:toggle-director", onToggle as EventListener);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("lotmark:toggle-director", onToggle as EventListener);
    };
  }, []);

  useEffect(() => {
    if (open) refresh();
  }, [open, refresh]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 4200);
    return () => clearTimeout(t);
  }, [flash]);

  const run = useCallback(
    async (action: DemoControlAction, key: string) => {
      setBusy(key);
      try {
        const res = await api.demoControl(action);
        setReadout(res.readout);
        setFlash(res.message);
        emitDemoChanged();
      } catch (e) {
        setFlash(errMsg(e));
      } finally {
        setBusy(null);
      }
    },
    [],
  );

  const r = readout;
  const modeLabel: Record<EhrMode, string> = { healthy: "Healthy", slow: "Slow", down: "Down" };
  const railLabel: Record<ConnectorRail, string> = { oracle: "Oracle · FHIR", epic: "Epic · VXU" };
  // A true JUMP to flu season (T0+90d): the delta can be 0 (no-op, idempotent)
  // or negative (jump back), and simstate clamps offset to >= 0.
  const fluSeasonDays = r ? 90 - r.clockOffsetDays : 90;

  return (
    <>
      {/* rail */}
      <aside
        role="dialog"
        aria-label="Presenter control panel"
        aria-hidden={!open}
        // When closed, `inert` removes the off-screen booth (incl. destructive
        // Reset/Inject controls) from the tab order AND the a11y tree, so it can
        // never leak onto the projected clinical UI (invariant #5 / axe).
        inert={!open}
        style={{
          background: C.bg,
          color: C.text,
          borderLeft: `1px solid ${C.border}`,
          boxShadow: open ? "-16px 0 40px rgba(0,0,0,0.45)" : "none",
          transform: open ? "translateX(0)" : "translateX(100%)",
          fontFamily: "var(--font-sans)",
        }}
        className="fixed right-0 top-0 z-[70] h-screen w-[350px] max-w-[92vw] overflow-y-auto transition-transform duration-200 ease-out"
      >
        {/* header */}
        <div className="sticky top-0 z-10 px-4 py-3 flex items-center gap-2" style={{ background: C.surface, borderBottom: `1px solid ${C.border}` }}>
          <Radio size={16} style={{ color: C.amber }} strokeWidth={2} />
          <div className="min-w-0">
            <div className="text-[13px] font-bold leading-none">Director&apos;s booth</div>
            <div className="text-[10.5px] leading-none mt-1" style={{ color: C.subtle }}>presenter only · not for the clinic screen</div>
          </div>
          <span
            className="ml-auto font-mono text-[9.5px] font-bold tracking-wide px-1.5 py-0.5 rounded-[3px]"
            style={{ background: C.amberDim, color: C.amber }}
          >
            SIM
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close control panel"
            style={{ color: C.muted }}
            className="ml-1 w-7 h-7 grid place-items-center rounded-[5px] hover:brightness-125"
          >
            <X size={16} />
          </button>
        </div>

        {/* state readout */}
        <div className="px-4 py-3" style={{ background: C.surface }}>
          <div className="grid grid-cols-3 gap-x-3 gap-y-2.5">
            <ReadoutChip label="Sim date" value={r?.simDateLabel ?? "—"} tone={r && r.clockOffsetDays > 0 ? "amber" : undefined} />
            <ReadoutChip label="Rail" value={r ? railLabel[r.connectorRail] : "—"} />
            <ReadoutChip label="EHR / IIS" value={r ? modeLabel[r.ehrMode] : "—"} tone={r && r.ehrMode !== "healthy" ? "red" : "good"} />
            <ReadoutChip label="Open recalls" value={r ? String(r.openRecalls) : "—"} tone={r && r.openRecalls > 0 ? "red" : undefined} />
            <ReadoutChip label="Cold chain" value={r ? (r.excursionActive ? "Excursion" : "OK") : "—"} tone={r && r.excursionActive ? "red" : "good"} />
            <ReadoutChip label="Seed" value={r ? String(r.seed) : "—"} />
          </div>
        </div>

        {/* flash message */}
        {flash && (
          <div className="px-4 py-2 text-[11.5px] leading-snug" style={{ background: C.amberDim, color: C.amber, borderTop: `1px solid ${C.border}` }}>
            {flash}
          </div>
        )}

        {/* GUIDED TOUR launcher — starts the narrated walkthrough and steps out
            of the way (closes the booth so the tour card is unobstructed). */}
        <div className="px-4 py-3.5" style={{ borderTop: `1px solid ${C.border}` }}>
          <button
            type="button"
            onClick={() => { window.dispatchEvent(new Event("lotmark:start-tour")); setOpen(false); }}
            style={{ background: C.amber, color: "#1A1206" }}
            className="w-full inline-flex items-center justify-center gap-2 h-9 px-3 rounded-[6px] text-[12.5px] font-bold leading-none whitespace-nowrap transition-[filter] hover:brightness-110"
          >
            <Compass size={14} strokeWidth={2.2} /> Start guided tour
          </button>
          <p className="text-[10.5px] mt-1.5 leading-snug" style={{ color: C.subtle }}>
            Narrates + drives the whole pitch. Or drive the beats manually below.
          </p>
        </div>

        {/* WOW MOMENTS */}
        <Section icon={<Zap size={13} strokeWidth={2.2} />} title="Wow moments">
          {/* recall */}
          {r?.recallInjected ? (
            <Btn onClick={() => run({ action: "clear-recall" }, "clear-recall")} busy={busy === "clear-recall"} tone="default">
              <AlertTriangle size={14} /> Clear recall ({r.recallVariant})
            </Btn>
          ) : (
            <div>
              <div className="text-[10.5px] mb-1.5 flex items-center gap-1.5" style={{ color: C.subtle }}>
                <AlertTriangle size={11} style={{ color: C.amber }} /> Inject FDA recall
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <Btn onClick={() => run({ action: "inject-recall", variant: "mmr" }, "recall-mmr")} busy={busy === "recall-mmr"} tone="primary" title="openFDA drug enforcement — MMR vaccine">
                  MMR
                </Btn>
                <Btn onClick={() => run({ action: "inject-recall", variant: "drug" }, "recall-drug")} busy={busy === "recall-drug"} title="openFDA drug enforcement — epinephrine">
                  Drug
                </Btn>
                <Btn onClick={() => run({ action: "inject-recall", variant: "device" }, "recall-device")} busy={busy === "recall-device"} title="openFDA device enforcement — IV set (UDI-DI)">
                  Device
                </Btn>
              </div>
            </div>
          )}
          {/* advance clock */}
          <div className="grid grid-cols-4 gap-1.5">
            <Btn onClick={() => run({ action: "advance-clock", days: 1 }, "clk1")} busy={busy === "clk1"}>+1d</Btn>
            <Btn onClick={() => run({ action: "advance-clock", days: 7 }, "clk7")} busy={busy === "clk7"}>+1w</Btn>
            <Btn onClick={() => run({ action: "advance-clock", days: 30 }, "clk30")} busy={busy === "clk30"}>+30d</Btn>
            <Btn onClick={() => run({ action: "advance-clock", days: fluSeasonDays }, "clkflu")} busy={busy === "clkflu"} title="Jump to flu season (T0+90d)">Flu</Btn>
          </div>
          {/* shipment + spike */}
          <div className="flex gap-2">
            <Btn onClick={() => run({ action: "receive-shipment" }, "ship")} busy={busy === "ship"} disabled={r?.shipmentReceived} tone="primary">
              <PackageCheck size={14} /> Receive shipment
            </Btn>
            <Btn onClick={() => run({ action: "spike-demand" }, "spike")} busy={busy === "spike"} title="Inject extra flu demand">
              <Zap size={14} /> Spike
            </Btn>
          </div>
        </Section>

        {/* SAFETY / COLD CHAIN */}
        <Section icon={<Snowflake size={13} strokeWidth={2.2} />} title="Cold chain">
          {r?.excursionActive ? (
            <Btn onClick={() => run({ action: "clear-excursion" }, "exc-clear")} busy={busy === "exc-clear"}>
              Resolve excursion
            </Btn>
          ) : (
            <Btn onClick={() => run({ action: "trigger-excursion" }, "exc")} busy={busy === "exc"} tone="primary">
              <AlertTriangle size={14} /> Trigger excursion · Fridge 3
            </Btn>
          )}
        </Section>

        {/* INTEGRATIONS */}
        <Section icon={<Plug size={13} strokeWidth={2.2} />} title="Integrations">
          <div>
            <div className="text-[10.5px] mb-1.5" style={{ color: C.subtle }}>EHR / IIS endpoint (resilience beat)</div>
            <Seg<EhrMode>
              value={r?.ehrMode ?? "healthy"}
              busyKey={busy?.startsWith("mode-") ? (busy.slice(5) as EhrMode) : null}
              options={[{ v: "healthy", label: "Healthy" }, { v: "slow", label: "Slow" }, { v: "down", label: "Down" }]}
              onPick={(v) => run({ action: "set-ehr-mode", mode: v }, `mode-${v}`)}
            />
          </div>
          <div>
            <div className="text-[10.5px] mb-1.5" style={{ color: C.subtle }}>Connector rail (pluggability)</div>
            <Seg<ConnectorRail>
              value={r?.connectorRail ?? "oracle"}
              busyKey={busy?.startsWith("rail-") ? (busy.slice(5) as ConnectorRail) : null}
              options={[{ v: "oracle", label: "Oracle · FHIR" }, { v: "epic", label: "Epic · VXU" }]}
              onPick={(v) => run({ action: "set-connector-rail", rail: v }, `rail-${v}`)}
            />
          </div>
        </Section>

        {/* RECOVERY */}
        <Section icon={<RotateCcw size={13} strokeWidth={2.2} />} title="Recovery">
          <div className="text-[10.5px]" style={{ color: C.subtle }}>Jump to scene (recover / skip)</div>
          <div className="grid grid-cols-2 gap-1.5">
            {SCENES.map((s) => (
              <Btn key={s.key} onClick={() => run({ action: "jump-to-scene", scene: s.key }, `scene-${s.key}`)} busy={busy === `scene-${s.key}`}>
                <SkipForward size={13} /> {s.label}
              </Btn>
            ))}
          </div>
          <div className="flex gap-2 mt-0.5">
            <Btn onClick={() => run({ action: "undo" }, "undo")} busy={busy === "undo"} disabled={!r?.canUndo}>
              <Undo2 size={14} /> Undo
            </Btn>
            <Btn onClick={() => run({ action: "reset" }, "reset")} busy={busy === "reset"} tone="danger">
              <RotateCcw size={14} /> Reset demo
            </Btn>
          </div>
          <button
            type="button"
            onClick={toggleSim}
            style={{ color: C.muted }}
            className="text-left text-[11px] font-semibold mt-0.5 inline-flex items-center gap-1.5 hover:brightness-125"
          >
            {simHidden ? <Eye size={13} /> : <EyeOff size={13} />}
            {simHidden ? "Show SIM badges" : "Hide SIM badges (clean screenshot)"}
          </button>
        </Section>

        {/* ACTIVITY LOG */}
        {r && r.events.length > 0 && (
          <Section icon={<Activity size={13} strokeWidth={2.2} />} title="Activity">
            <ol className="flex flex-col gap-1.5 m-0 p-0 list-none">
              {r.events.map((ev) => (
                <li key={ev.seq} className="flex gap-2 text-[11px] leading-snug">
                  <span className="font-mono shrink-0 tabular" style={{ color: C.subtle }}>{ev.simDate.slice(5)}</span>
                  <span style={{ color: C.muted }}>{ev.summary}</span>
                </li>
              ))}
            </ol>
          </Section>
        )}

        {/* HONESTY GUARDRAIL */}
        <Section icon={<ShieldQuestion size={13} strokeWidth={2.2} />} title='"Is this real?" card'>
          <button
            type="button"
            onClick={() => setShowGuard((s) => !s)}
            style={{ color: C.amber }}
            className="text-left text-[11.5px] font-semibold"
          >
            {showGuard ? "Hide" : "Show"} the honesty answer
          </button>
          {showGuard && (
            <p className="text-[11px] leading-relaxed" style={{ color: C.muted }}>
              Everything you saw is the real product logic. The EHR, state registry, McKesson, and FDA feed are
              <strong style={{ color: C.text }}> simulated with the exact messages we send in production</strong>. Go-live
              requires onboarding your EHR, your state IIS, and a McKesson trading relationship — each with a lead time
              (weeks–months) we manage.
            </p>
          )}
        </Section>

        <div className="px-4 py-3 text-[10px]" style={{ color: C.subtle, borderTop: `1px solid ${C.border}` }}>
          <FlaskConical size={11} className="inline mr-1 -mt-0.5" style={{ color: C.subtle }} />
          Deterministic · offline · resettable. Close with Esc · reopen with Ctrl+Shift+.
        </div>
      </aside>
    </>
  );
}
