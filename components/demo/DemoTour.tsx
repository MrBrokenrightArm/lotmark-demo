"use client";
/* ============================================================================
   Guided demo tour (Plan Part 5 §18.4 companion) — advanced build. A presenter
   overlay that NARRATES and DRIVES the pitch: each step navigates to the right
   screen and fires the demo-control beats. Now with autoplay (per-step timed
   auto-advance + progress bar), full keyboard control (←/→ step, space
   play/pause, esc exit), clickable step dots to jump anywhere, minimize-to-pill,
   and replay. Every step's actions start from a known baseline so jumping in any
   direction lands on a deterministic state. Launch: the top-bar "Guided tour"
   button, the control panel, the ⌘K palette, or `lotmark:start-tour`.
   ============================================================================ */
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft, ChevronRight, Compass, X, Play, Pause, Minus, RotateCcw, ArrowUpRight,
} from "lucide-react";
import { api } from "@/lib/api/client";
import { emitDemoChanged } from "@/lib/demo/bus";
import type { DemoControlAction } from "@/lib/api/types";

interface TourStep {
  title: string;
  screen: string;
  body: string;
  run: DemoControlAction[];
  cue: string;
  /** autoplay dwell for this step (ms). */
  dur?: number;
}

const STEPS: TourStep[] = [
  {
    title: "A calm clinic",
    screen: "/dashboard",
    body: "The morning state: zero open recalls, cold chain 7 of 7 in range, forecasting quietly watching days-of-supply. Everything you're about to see is real product logic on simulated integrations.",
    run: [{ action: "reset" }],
    cue: "Dashboard KPIs — all green.",
    dur: 8000,
  },
  {
    title: "Point of care — one scan does it all",
    screen: "/point-of-care",
    body: "A clinician scans the vaccine barcode. Lotmark resolves the lot, checks it's safe, decrements the correct VFC bin, and writes the administration back to the EHR and the state registry — one action.",
    run: [],
    cue: "Press Scan, then Administer — watch the write-back lanes ack.",
    dur: 11000,
  },
  {
    title: "openFDA recall — auto-quarantine",
    screen: "/recalls",
    body: "A Class I recall lands from the openFDA drug feed. Lotmark matches it to on-hand stock by NDC + lot, quarantines the lot automatically, and surfaces the one patient who already received a dose.",
    run: [{ action: "reset" }, { action: "inject-recall", variant: "mmr" }],
    cue: "Recall banner + quarantined lot + patient exposure. Note the nav badge.",
  },
  {
    title: "The recalled lot can't be given",
    screen: "/point-of-care",
    body: "Back at the point of care, scanning that recalled lot is now hard-blocked — dispensing is refused at the moment of care, not caught later in an audit.",
    run: [],
    cue: "Scan the MMR lot — the safety guard blocks it (409).",
  },
  {
    title: "Devices too — matched on UDI-DI",
    screen: "/recalls",
    body: "It isn't just drugs. A Class II device correction from the openFDA device feed matches an IV set by its UDI-DI and quarantines it the same way.",
    run: [{ action: "reset" }, { action: "inject-recall", variant: "device" }],
    cue: "Device recall · UDI-DI + lot match.",
  },
  {
    title: "Forecast sees the stockout coming",
    screen: "/forecasting",
    body: "Flu season demand spikes. Days-of-supply drops below the reorder point and the projection shows the stockout date — before the shelf is ever empty.",
    run: [{ action: "jump-to-scene", scene: "stockout" }],
    cue: "Days-of-supply chart crosses the reorder point.",
  },
  {
    title: "One PO over EDI — replenished",
    screen: "/procurement",
    body: "Approve the suggested order and it goes to McKesson over GHX as an EDI 850. The 856 ASN drafts a receipt from the real lots + expiry, and the 810 invoice three-way-matches on receipt.",
    run: [{ action: "jump-to-scene", scene: "replenished" }],
    cue: "EDI lifecycle 850 → 855 → 856 → 810, all matched.",
  },
  {
    title: "Cold chain — excursion auto-quarantine",
    screen: "/cold-chain",
    body: "A fridge drifts to 12.4 °C. The excursion opens from the continuous logger, the affected lots quarantine automatically, and a witnessed disposition is queued.",
    run: [{ action: "reset" }, { action: "trigger-excursion" }],
    cue: "Fridge 3 excursion + affected-lot quarantine.",
  },
  {
    title: "Resilience — the EHR goes down",
    screen: "/point-of-care",
    body: "If the EHR or registry is unreachable, the administration still records and the write-backs hold in an outbox — retrying until the endpoint returns, never double-writing.",
    run: [{ action: "reset" }, { action: "set-ehr-mode", mode: "down" }],
    cue: "Administer with EHR Down — lanes hold pending, not lost.",
    dur: 11000,
  },
  {
    title: "That's the story",
    screen: "/dashboard",
    body: "Reset to the calm clinic. Everything you saw is the exact logic that ships — the EHR, registry, McKesson, and FDA feed are simulated with the same messages we send in production. Go-live is onboarding, not rebuilding.",
    run: [{ action: "reset" }],
    cue: "Back to a clean dashboard.",
    dur: 8000,
  },
];

const DEFAULT_DUR = 9500;
const A = "#0F6E7B"; // brand accent

export function DemoTour() {
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [progress, setProgress] = useState(0);
  const router = useRouter();
  const runningRef = useRef(false);
  const elapsedRef = useRef(0);

  // apply a step: navigate + fire its beats. Resets the autoplay timer.
  const enter = useCallback(
    async (idx: number) => {
      const step = STEPS[idx];
      if (!step) return;
      setI(idx);
      elapsedRef.current = 0;
      setProgress(0);
      router.push(step.screen);
      if (step.run.length === 0 || runningRef.current) return;
      runningRef.current = true;
      setBusy(true);
      try {
        for (const action of step.run) await api.demoControl(action);
        emitDemoChanged();
      } catch {
        /* demo control absent in live mode — narration still advances */
      } finally {
        runningRef.current = false;
        setBusy(false);
      }
    },
    [router],
  );

  const start = useCallback(() => {
    setMinimized(false);
    setPlaying(false);
    setOpen(true);
    enter(0);
  }, [enter]);

  const next = useCallback(() => {
    if (i < STEPS.length - 1) enter(i + 1);
    else setPlaying(false);
  }, [i, enter]);
  const prev = useCallback(() => {
    if (i > 0) enter(i - 1);
  }, [i, enter]);

  // launch + global keyboard control
  useEffect(() => {
    function onStart() { start(); }
    window.addEventListener("lotmark:start-tour", onStart as EventListener);
    return () => window.removeEventListener("lotmark:start-tour", onStart as EventListener);
  }, [start]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      const el = document.activeElement;
      const typing = el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || (el as HTMLElement).isContentEditable);
      if (e.key === "Escape") { setOpen(false); return; }
      if (typing) return;
      if (e.key === "ArrowRight") { e.preventDefault(); next(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
      else if (e.key === " " || e.code === "Space") { e.preventDefault(); setPlaying((p) => !p); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, next, prev]);

  // autoplay ticker — accumulates elapsed while playing, advances at dwell time.
  useEffect(() => {
    if (!(open && playing && !minimized)) return;
    const dur = STEPS[i]?.dur ?? DEFAULT_DUR;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      elapsedRef.current += now - last;
      last = now;
      const p = Math.min(1, elapsedRef.current / dur);
      setProgress(p);
      if (p >= 1) {
        clearInterval(id);
        if (i < STEPS.length - 1) enter(i + 1);
        else setPlaying(false);
      }
    }, 60);
    return () => clearInterval(id);
  }, [open, playing, minimized, i, enter]);

  if (!open) return null;
  const step = STEPS[i];
  const isFirst = i === 0;
  const isLast = i === STEPS.length - 1;

  // minimized pill
  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        className="fixed z-[65] left-1/2 -translate-x-1/2 bottom-4 inline-flex items-center gap-2 h-10 pl-3 pr-3.5 rounded-full bg-surface border border-border-strong shadow-3 text-[12.5px] font-semibold text-ink hover:bg-surface-2"
        style={{ fontFamily: "var(--font-sans)" }}
      >
        <Compass size={15} strokeWidth={2} style={{ color: A }} />
        Guided tour
        <span className="tabular" style={{ color: "var(--brand-700)" }}>{i + 1}/{STEPS.length}</span>
        {playing && <span className="lm-spin" style={{ borderColor: A, borderRightColor: "transparent" }} />}
        <ArrowUpRight size={14} className="text-ink-subtle" />
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-label="Guided demo tour"
      className="fixed z-[65] left-1/2 -translate-x-1/2 bottom-4 w-[580px] max-w-[calc(100vw-2rem)]"
      style={{ fontFamily: "var(--font-sans)" }}
    >
      <div className="bg-surface border border-border-strong rounded-lg shadow-3 overflow-hidden">
        {/* progress bar */}
        <div className="h-[3px] bg-border">
          <div
            className="h-full transition-[width] duration-75 ease-linear"
            style={{ width: `${progress * 100}%`, background: A }}
          />
        </div>

        {/* header */}
        <div className="flex items-center gap-2.5 px-4 py-2.5 border-b border-border" style={{ background: "var(--brand-50)" }}>
          <Compass size={16} strokeWidth={2} style={{ color: A }} />
          <span className="text-[12px] font-bold tracking-wide" style={{ color: "var(--brand-800)" }}>Guided tour</span>
          <span className="text-[11.5px] font-semibold tabular" style={{ color: "var(--brand-700)" }}>{i + 1} / {STEPS.length}</span>
          {busy && <span className="lm-spin" style={{ borderColor: A, borderRightColor: "transparent" }} />}
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => setMinimized(true)}
              aria-label="Minimize tour"
              className="w-6 h-6 grid place-items-center rounded-sm text-ink-subtle hover:bg-surface hover:text-ink"
            >
              <Minus size={14} />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Exit tour"
              className="w-6 h-6 grid place-items-center rounded-sm text-ink-subtle hover:bg-surface hover:text-ink"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* body */}
        <div className="px-4 py-3">
          <h3 className="text-[15px] font-semibold leading-tight">{step.title}</h3>
          <p className="text-[13px] text-ink-muted leading-relaxed mt-1.5">{step.body}</p>
          <div className="flex items-center gap-2 mt-2.5 text-[12px]" style={{ color: "var(--brand-700)" }}>
            <Play size={12} strokeWidth={2.4} className="shrink-0" />
            <span className="font-medium">{step.cue}</span>
          </div>
        </div>

        {/* footer: dots + transport */}
        <div className="flex items-center gap-3 px-4 py-2.5 border-t border-border bg-surface-sunken">
          {/* clickable step dots */}
          <div className="flex items-center gap-1.5">
            {STEPS.map((_, k) => (
              <button
                key={k}
                type="button"
                aria-label={`Go to step ${k + 1}`}
                onClick={() => enter(k)}
                className="p-1 -m-1"
              >
                <span
                  className="block rounded-full transition-all"
                  style={{
                    width: k === i ? 16 : 6,
                    height: 6,
                    background: k === i ? A : k < i ? "var(--brand-300)" : "var(--border-strong)",
                  }}
                />
              </button>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={prev}
              disabled={isFirst || busy}
              aria-label="Previous step"
              className="inline-flex items-center justify-center w-8 h-8 rounded-sm border border-border-strong bg-surface text-ink hover:bg-surface-2 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? "Pause autoplay" : "Play autoplay"}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-sm text-[12px] font-semibold text-on-brand"
              style={{ background: A }}
            >
              {playing ? <Pause size={13} /> : <Play size={13} />}
              {playing ? "Pause" : "Autoplay"}
            </button>
            {isLast ? (
              <>
                <button
                  type="button"
                  onClick={() => { setPlaying(false); enter(0); }}
                  aria-label="Replay tour"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-sm border border-border-strong bg-surface text-ink hover:bg-surface-2"
                >
                  <RotateCcw size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center h-8 px-3 rounded-sm border border-border-strong bg-surface text-[12px] font-semibold text-ink hover:bg-surface-2"
                >
                  Finish
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={next}
                disabled={busy}
                aria-label="Next step"
                className="inline-flex items-center justify-center w-8 h-8 rounded-sm border border-border-strong bg-surface text-ink hover:bg-surface-2 disabled:opacity-60"
              >
                <ChevronRight size={15} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
