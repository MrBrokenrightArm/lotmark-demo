"use client";
/* ============================================================================
   Command palette (⌘K / Ctrl-K). Turns the top-bar search into a real launcher:
   jump to any screen, or fire a demo beat (start the tour, inject a recall,
   receive a shipment, trigger an excursion, reset). Opened by the shortcut or
   the `lotmark:command-palette` event; full keyboard nav. Demo actions run
   through the presenter control plane, so every screen updates at once.
   ============================================================================ */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search, CornerDownLeft, LayoutGrid, Boxes, ScanLine, Syringe, Thermometer,
  TrendingUp, Truck, TriangleAlert, Lock, FileText, Settings, Compass, PackageCheck,
  RotateCcw, Snowflake, type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/api/client";
import { emitDemoChanged } from "@/lib/demo/bus";
import { useToast } from "@/components/ui/Toast";
import type { DemoControlAction } from "@/lib/api/types";

interface Cmd {
  id: string;
  group: "Go to" | "Demo";
  label: string;
  hint?: string;
  icon: LucideIcon;
  keywords: string;
  run: () => void | Promise<void>;
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const router = useRouter();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);

  const close = useCallback(() => setOpen(false), []);

  const demo = useCallback(
    async (action: DemoControlAction, title: string, message: string) => {
      try {
        await api.demoControl(action);
        emitDemoChanged();
        toast({ tone: "good", title, message });
      } catch {
        toast({ tone: "critical", title: "Action failed", message: "Demo control is unavailable." });
      }
    },
    [toast],
  );

  const commands = useMemo<Cmd[]>(() => {
    const nav: [string, string, LucideIcon][] = [
      ["/dashboard", "Dashboard", LayoutGrid],
      ["/inventory", "Items & Lots", Boxes],
      ["/point-of-care", "Point of Care", ScanLine],
      ["/vaccines-vfc", "Vaccines & VFC", Syringe],
      ["/cold-chain", "Cold Chain", Thermometer],
      ["/forecasting", "Forecasting", TrendingUp],
      ["/procurement", "Procurement", Truck],
      ["/recalls", "Recalls & Alerts", TriangleAlert],
      ["/controlled-substances", "Controlled Substances", Lock],
      ["/reports", "Reports", FileText],
      ["/settings", "Settings", Settings],
    ];
    const go: Cmd[] = nav.map(([href, label, icon]) => ({
      id: `go:${href}`,
      group: "Go to",
      label,
      hint: href,
      icon,
      keywords: `${label} ${href}`,
      run: () => router.push(href),
    }));
    const acts: Cmd[] = [
      { id: "tour", group: "Demo", label: "Start guided tour", icon: Compass, keywords: "guided tour walkthrough demo present", run: () => { window.dispatchEvent(new Event("lotmark:start-tour")); } },
      { id: "recall-mmr", group: "Demo", label: "Inject recall — MMR", icon: TriangleAlert, keywords: "recall mmr openfda quarantine", run: () => demo({ action: "inject-recall", variant: "mmr" }, "Recall injected", "MMR lot auto-quarantined; 1 patient exposure surfaced.") },
      { id: "recall-device", group: "Demo", label: "Inject recall — Device", icon: TriangleAlert, keywords: "recall device udi iv set", run: () => demo({ action: "inject-recall", variant: "device" }, "Recall injected", "IV set quarantined on the device (UDI-DI) recall.") },
      { id: "ship", group: "Demo", label: "Receive shipment", icon: PackageCheck, keywords: "receive shipment asn 856 replenish", run: () => demo({ action: "receive-shipment" }, "Shipment received", "856 ASN captured +120 flu; replenished.") },
      { id: "exc", group: "Demo", label: "Trigger cold-chain excursion", icon: Snowflake, keywords: "cold chain excursion fridge temperature", run: () => demo({ action: "trigger-excursion" }, "Excursion opened", "Fridge 3 to 12.4 °C; affected lots quarantined.") },
      { id: "reset", group: "Demo", label: "Reset demo", icon: RotateCcw, keywords: "reset clear opening state", run: () => demo({ action: "reset" }, "Demo reset", "Back to the clean opening state.") },
    ];
    return [...go, ...acts];
  }, [router, demo]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return commands;
    return commands.filter((c) => `${c.label} ${c.keywords}`.toLowerCase().includes(needle));
  }, [q, commands]);

  // clamp selection when the filtered list changes
  useEffect(() => { setSel((s) => Math.min(s, Math.max(0, filtered.length - 1))); }, [filtered.length]);

  // global open shortcut + open event
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    }
    function onOpen() { setOpen(true); }
    window.addEventListener("keydown", onKey);
    window.addEventListener("lotmark:command-palette", onOpen as EventListener);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("lotmark:command-palette", onOpen as EventListener);
    };
  }, []);

  // reset + focus on open
  useEffect(() => {
    if (open) {
      setQ("");
      setSel(0);
      const t = setTimeout(() => inputRef.current?.focus(), 20);
      return () => clearTimeout(t);
    }
  }, [open]);

  const runAt = useCallback(
    (idx: number) => {
      const cmd = filtered[idx];
      if (!cmd) return;
      close();
      Promise.resolve(cmd.run());
    },
    [filtered, close],
  );

  function onListKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => (s + 1) % Math.max(1, filtered.length)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => (s - 1 + filtered.length) % Math.max(1, filtered.length)); }
    else if (e.key === "Enter") { e.preventDefault(); runAt(sel); }
    else if (e.key === "Escape") { e.preventDefault(); close(); }
  }

  if (!open) return null;

  let flat = -1; // running index across groups to line up with `sel`
  const groups: ("Go to" | "Demo")[] = ["Go to", "Demo"];

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center pt-[12vh] px-4" role="dialog" aria-label="Command palette">
      {/* backdrop */}
      <div
        className="absolute inset-0"
        style={{ background: "color-mix(in oklab, var(--ink) 45%, transparent)" }}
        onClick={close}
        aria-hidden
      />
      {/* panel */}
      <div
        className="relative w-[560px] max-w-full bg-surface border border-border-strong rounded-lg shadow-3 overflow-hidden"
        style={{ fontFamily: "var(--font-sans)" }}
      >
        <div className="flex items-center gap-2.5 px-3.5 h-12 border-b border-border">
          <Search size={17} strokeWidth={1.9} className="text-ink-subtle shrink-0" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onListKey}
            placeholder="Search screens or run a demo action…"
            aria-label="Command"
            spellCheck={false}
            className="flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-subtle"
          />
          <kbd className="font-mono text-[11px] text-ink-subtle border border-border-strong rounded-[3px] px-1.5 leading-tight shrink-0">esc</kbd>
        </div>

        <div className="max-h-[52vh] overflow-y-auto py-1.5">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-[13px] text-ink-subtle">No matches for “{q}”.</div>
          ) : (
            groups.map((g) => {
              const items = filtered.filter((c) => c.group === g);
              if (items.length === 0) return null;
              return (
                <div key={g} className="mb-1 last:mb-0">
                  <div className="px-3.5 pt-2 pb-1 text-[10.5px] font-semibold tracking-[0.08em] uppercase text-ink-subtle">{g}</div>
                  {items.map((c) => {
                    flat += 1;
                    const idx = flat;
                    const active = idx === sel;
                    const Icon = c.icon;
                    const isDemo = c.group === "Demo";
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onMouseEnter={() => setSel(idx)}
                        onClick={() => runAt(idx)}
                        className={
                          "w-full flex items-center gap-3 px-3.5 h-10 text-left transition-colors " +
                          (active ? "bg-brand-50" : "hover:bg-surface-2")
                        }
                      >
                        <Icon size={16} strokeWidth={1.85} className={"shrink-0 " + (isDemo ? "text-warning" : active ? "text-brand-700" : "text-ink-muted")} />
                        <span className={"flex-1 min-w-0 text-[13.5px] truncate " + (active ? "font-semibold text-brand-800" : "text-ink")}>{c.label}</span>
                        {c.hint && <span className="hidden sm:block font-mono text-[11px] text-ink-subtle shrink-0">{c.hint}</span>}
                        {active && <CornerDownLeft size={14} className="text-brand-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center gap-3 px-3.5 h-9 border-t border-border bg-surface-sunken text-[11px] text-ink-subtle">
          <span className="inline-flex items-center gap-1"><kbd className="font-mono border border-border-strong rounded-[2px] px-1">↑</kbd><kbd className="font-mono border border-border-strong rounded-[2px] px-1">↓</kbd> navigate</span>
          <span className="inline-flex items-center gap-1"><kbd className="font-mono border border-border-strong rounded-[2px] px-1">↵</kbd> run</span>
          <span className="ml-auto">Lotmark</span>
        </div>
      </div>
    </div>
  );
}
