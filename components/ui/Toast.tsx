"use client";
/* ============================================================================
   Lightweight toast/notification bus for the demo. Clinical actions (print a
   return label, notify a care team, export a report, receive a shipment…) fire
   a toast so the pitch feels like software that DOES something, without wiring a
   real backend. Bottom-right stack, auto-dismiss, tone-coded, reduced-motion
   friendly. In production these confirmations would come from the BFF.
   ============================================================================ */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Check, Info, TriangleAlert, X, CircleCheck } from "lucide-react";

type ToastTone = "good" | "info" | "warning" | "critical" | "neutral";
export interface ToastInput {
  title: string;
  message?: string;
  tone?: ToastTone;
  /** ms before auto-dismiss; 0 = sticky until closed. Default 3800. */
  duration?: number;
}
interface ToastItem extends Required<Omit<ToastInput, "message">> {
  id: number;
  message?: string;
}

const ToastCtx = createContext<(t: ToastInput) => void>(() => {});

/** Fire a toast from any client component under <ToastProvider>. */
export function useToast() {
  return { toast: useContext(ToastCtx) };
}

const TONE: Record<ToastTone, { accent: string; icon: typeof Info; iconColor: string }> = {
  good: { accent: "var(--good)", icon: CircleCheck, iconColor: "text-good" },
  info: { accent: "var(--info)", icon: Info, iconColor: "text-info" },
  warning: { accent: "var(--warning)", icon: TriangleAlert, iconColor: "text-warning" },
  critical: { accent: "var(--critical)", icon: TriangleAlert, iconColor: "text-critical" },
  neutral: { accent: "var(--border-strong)", icon: Check, iconColor: "text-ink-muted" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);

  const dismiss = useCallback((id: number) => {
    setItems((xs) => xs.filter((x) => x.id !== id));
  }, []);

  const toast = useCallback((t: ToastInput) => {
    seq.current += 1;
    const item: ToastItem = {
      id: seq.current,
      title: t.title,
      message: t.message,
      tone: t.tone ?? "good",
      duration: t.duration ?? 3800,
    };
    setItems((xs) => [...xs.slice(-3), item]); // keep at most 4 on screen
  }, []);

  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-[330px] max-w-[calc(100vw-2rem)] pointer-events-none">
        {items.map((t) => (
          <ToastCard key={t.id} item={t} onDone={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

function ToastCard({ item, onDone }: { item: ToastItem; onDone: () => void }) {
  const [shown, setShown] = useState(false);
  const cfg = TONE[item.tone];
  const Icon = cfg.icon;

  useEffect(() => {
    const raf = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(raf);
  }, []);
  useEffect(() => {
    if (!item.duration) return;
    const t = setTimeout(onDone, item.duration);
    return () => clearTimeout(t);
  }, [item.duration, onDone]);

  return (
    <div
      role="status"
      style={{
        borderLeft: `3px solid ${cfg.accent}`,
        transform: shown ? "translateX(0)" : "translateX(12px)",
        opacity: shown ? 1 : 0,
      }}
      className="pointer-events-auto flex items-start gap-2.5 bg-surface border border-border rounded-md shadow-2 pl-3 pr-2.5 py-2.5 transition-[transform,opacity] duration-200 ease-out"
    >
      <Icon size={16} strokeWidth={2} className={`shrink-0 mt-0.5 ${cfg.iconColor}`} />
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-semibold leading-snug text-ink">{item.title}</div>
        {item.message && <div className="text-[12px] text-ink-muted leading-snug mt-0.5">{item.message}</div>}
      </div>
      <button
        type="button"
        onClick={onDone}
        aria-label="Dismiss"
        className="shrink-0 w-6 h-6 grid place-items-center rounded-sm text-ink-subtle hover:bg-surface-2 hover:text-ink"
      >
        <X size={14} strokeWidth={2} />
      </button>
    </div>
  );
}
