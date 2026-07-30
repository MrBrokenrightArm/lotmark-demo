"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import { api } from "@/lib/api/client";
import { useRevalidate } from "@/lib/demo/bus";
import {
  LayoutGrid, Boxes, ScanLine, Syringe, Thermometer,
  TrendingUp, Truck, TriangleAlert, Lock, FileText, Settings, ChevronsUpDown,
  UserRound, Command, LogOut,
  type LucideIcon,
} from "lucide-react";
import { LotmarkMark, LotmarkWordmark } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";
import { Dropdown, MenuItem } from "@/components/ui/Menu";

type Item = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** a live nav badge whose count comes from real demo state */
  badge?: { tone: "critical" | "warning"; live: "recalls" | "coldchain" };
};
type Group = { label: string | null; items: Item[] };

const NAV: Group[] = [
  { label: null, items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutGrid }] },
  {
    label: "Inventory",
    items: [
      { href: "/inventory", label: "Items & Lots", icon: Boxes },
      { href: "/point-of-care", label: "Point of Care", icon: ScanLine },
      { href: "/vaccines-vfc", label: "Vaccines & VFC", icon: Syringe },
      { href: "/cold-chain", label: "Cold Chain", icon: Thermometer, badge: { tone: "warning", live: "coldchain" } },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/forecasting", label: "Forecasting", icon: TrendingUp },
      { href: "/procurement", label: "Procurement", icon: Truck },
      { href: "/recalls", label: "Recalls & Alerts", icon: TriangleAlert, badge: { tone: "critical", live: "recalls" } },
      { href: "/controlled-substances", label: "Controlled Subs", icon: Lock },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/reports", label: "Reports", icon: FileText },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();

  // Live nav badges — open recalls + open cold-chain excursions off real state,
  // refreshed on the demo bus so injecting/clearing either updates the rail
  // immediately. One /dashboard fetch carries both counts.
  const rev = useRevalidate();
  const [live, setLive] = useState<{ recalls: number; coldchain: number }>({ recalls: 0, coldchain: 0 });
  useEffect(() => {
    let cancelled = false;
    api
      .getDashboard()
      .then((d) => { if (!cancelled) setLive({ recalls: d.kpis.openRecalls, coldchain: d.kpis.coldChainExcursions }); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [rev]);
  // Secret gesture: triple-click the logo to summon the presenter control panel.
  const clicks = useRef<{ n: number; t: number }>({ n: 0, t: 0 });
  function onLogoClick() {
    const now = Date.now();
    clicks.current = now - clicks.current.t < 600 ? { n: clicks.current.n + 1, t: now } : { n: 1, t: now };
    if (clicks.current.n >= 3) {
      clicks.current = { n: 0, t: 0 };
      window.dispatchEvent(new CustomEvent("lotmark:toggle-director"));
    }
  }

  return (
    <aside className="bg-surface-2 border-r border-border flex flex-col min-h-0">
      {/* brand lockup */}
      <div
        onClick={onLogoClick}
        title="Lotmark"
        className="flex items-center gap-2.5 h-14 px-3 lg:px-4 border-b border-border justify-center lg:justify-start cursor-default select-none shrink-0"
      >
        <span className="w-8 h-8 grid place-items-center rounded-md bg-surface border border-border shrink-0">
          <LotmarkMark size={20} />
        </span>
        <span className="hidden lg:flex flex-col leading-none">
          <LotmarkWordmark />
          <span className="text-[10px] font-medium tracking-[0.14em] uppercase text-ink-subtle mt-1">Inventory</span>
        </span>
      </div>

      {/* nav */}
      <nav className="p-2 overflow-y-auto flex-1 min-h-0">
        {NAV.map((group, gi) => (
          <div key={gi} className={gi > 0 ? "mt-1" : ""}>
            {group.label && (
              <div className="hidden lg:block text-[10.5px] font-semibold tracking-[0.09em] uppercase text-ink-subtle px-2.5 pt-3.5 pb-1">
                {group.label}
              </div>
            )}
            {group.items.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              // live nav badges (recalls / cold-chain excursions)
              const badgeCount = item.badge ? live[item.badge.live] : 0;
              const showBadge = !!item.badge && badgeCount > 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={clsx(
                    "relative flex items-center gap-2.5 h-9 px-2.5 rounded-sm text-[13.5px] mb-0.5 border transition-colors justify-center lg:justify-start",
                    active
                      ? "bg-surface text-brand-800 font-semibold border-border"
                      : "text-ink-muted border-transparent hover:bg-surface hover:text-ink",
                  )}
                >
                  {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-brand-600 rounded-r-sm" />}
                  <Icon size={17} strokeWidth={1.85} className={clsx("shrink-0", active && "text-brand-600")} />
                  <span className="hidden lg:inline">{item.label}</span>
                  {showBadge && (
                    <span
                      className={clsx(
                        "ml-auto hidden lg:inline-flex items-center justify-center min-w-[17px] h-[17px] px-1 rounded-[3px] text-[10px] font-bold tabular text-on-solid",
                        item.badge!.tone === "critical" ? "bg-critical" : "bg-warning",
                      )}
                    >
                      {badgeCount}
                    </span>
                  )}
                  {/* collapsed rail: a bare dot so the alert still reads at 56px */}
                  {showBadge && (
                    <span
                      className={clsx(
                        "lg:hidden absolute top-1 right-1 w-2 h-2 rounded-full border-[1.5px] border-surface-2",
                        item.badge!.tone === "critical" ? "bg-critical" : "bg-warning",
                      )}
                    />
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* footer — system status + account */}
      <div className="shrink-0 border-t border-border p-2">
        <div className="hidden lg:flex items-center gap-2 px-2.5 py-1.5 text-[11px] text-ink-subtle">
          <span className="w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0" />
          All systems operational
        </div>
        <Dropdown
          side="top"
          align="start"
          width={232}
          trigger={({ toggle, open }) => (
            <button
              type="button"
              onClick={toggle}
              className={clsx(
                "w-full flex items-center gap-2.5 px-2 py-1.5 rounded-sm border transition-colors justify-center lg:justify-start",
                open ? "bg-surface border-border" : "border-transparent hover:bg-surface hover:border-border",
              )}
            >
              <span className="w-7 h-7 rounded-full bg-brand-600 text-on-brand grid place-items-center text-[11px] font-semibold shrink-0">RA</span>
              <span className="hidden lg:block min-w-0 text-left flex-1">
                <span className="block text-[12.5px] font-semibold text-ink truncate leading-tight">R. Alvarez, RN</span>
                <span className="block text-[11px] text-ink-subtle truncate leading-tight">Administering nurse</span>
              </span>
              <ChevronsUpDown size={14} strokeWidth={1.75} className="hidden lg:block text-ink-subtle shrink-0" />
            </button>
          )}
        >
          {(close) => (
            <div>
              <div className="flex items-center gap-2.5 px-3 py-2.5 border-b border-border">
                <span className="w-8 h-8 rounded-full bg-brand-600 text-on-brand grid place-items-center text-[12px] font-semibold shrink-0">RA</span>
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold truncate">R. Alvarez, RN</div>
                  <div className="text-[11px] text-ink-subtle truncate">ralvarez@northgate.example</div>
                </div>
              </div>
              <div className="py-1">
                <MenuItem icon={<UserRound size={15} strokeWidth={1.85} />} onClick={() => { close(); router.push("/settings"); }}>Profile</MenuItem>
                <MenuItem icon={<Settings size={15} strokeWidth={1.85} />} onClick={() => { close(); router.push("/settings"); }}>Preferences</MenuItem>
                <MenuItem
                  icon={<Command size={15} strokeWidth={1.85} />}
                  hint="⌘K"
                  onClick={() => { close(); window.dispatchEvent(new Event("lotmark:command-palette")); }}
                >
                  Command palette
                </MenuItem>
              </div>
              <div className="border-t border-border py-1">
                <MenuItem
                  icon={<LogOut size={15} strokeWidth={1.85} />}
                  tone="critical"
                  onClick={() => { close(); toast({ tone: "neutral", title: "Signed out", message: "You’ve been signed out of the demo." }); }}
                >
                  Sign out
                </MenuItem>
              </div>
            </div>
          )}
        </Dropdown>
      </div>
    </aside>
  );
}
