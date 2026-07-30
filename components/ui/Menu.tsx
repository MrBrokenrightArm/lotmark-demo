"use client";
/* ============================================================================
   Small dropdown/menu primitive used by the app chrome (facility switcher,
   notifications, account). Click the trigger to toggle; click-outside or Esc
   closes. Render-prop trigger + panel so callers keep full control of markup.
   ============================================================================ */
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

export function Dropdown({
  trigger,
  children,
  align = "start",
  side = "bottom",
  width = 260,
  panelClassName,
}: {
  trigger: (p: { open: boolean; toggle: () => void }) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: "start" | "end";
  side?: "bottom" | "top";
  width?: number;
  panelClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pos =
    (side === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5") + " " + (align === "end" ? "right-0" : "left-0");

  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div
          role="menu"
          style={{ width }}
          className={`absolute z-[75] ${pos} rounded-md border border-border-strong bg-surface shadow-3 overflow-hidden ${panelClassName ?? ""}`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuItem({
  icon,
  children,
  onClick,
  tone = "default",
  hint,
}: {
  icon?: ReactNode;
  children: ReactNode;
  onClick?: () => void;
  tone?: "default" | "critical";
  hint?: string;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={
        "w-full flex items-center gap-2.5 px-3 h-9 text-[13px] text-left transition-colors hover:bg-surface-2 " +
        (tone === "critical" ? "text-critical" : "text-ink")
      }
    >
      {icon && <span className={"shrink-0 " + (tone === "critical" ? "text-critical" : "text-ink-subtle")}>{icon}</span>}
      <span className="flex-1 min-w-0 truncate">{children}</span>
      {hint && <span className="shrink-0 font-mono text-[11px] text-ink-subtle">{hint}</span>}
    </button>
  );
}
