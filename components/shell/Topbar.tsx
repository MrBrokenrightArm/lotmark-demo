"use client";
import { useRouter } from "next/navigation";
import { Search, ChevronDown, Building2, Settings, Plus, Check, Compass } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";
import { NotificationsBell } from "./NotificationsBell";
import { Dropdown, MenuItem } from "@/components/ui/Menu";
import { useToast } from "@/components/ui/Toast";

export function Topbar() {
  const { toast } = useToast();
  const router = useRouter();
  const openPalette = () => window.dispatchEvent(new Event("lotmark:command-palette"));

  return (
    <header className="h-14 bg-surface border-b border-border flex items-center gap-2 sm:gap-3 px-3 sm:px-4 shrink-0 min-w-0">
      {/* facility switcher */}
      <Dropdown
        align="start"
        width={270}
        trigger={({ toggle }) => (
          <button
            type="button"
            onClick={toggle}
            className="flex items-center gap-2 h-10 px-2 -ml-1 rounded-sm hover:bg-surface-2 min-w-0 shrink text-left transition-colors"
          >
            <span className="w-6 h-6 rounded-sm bg-brand-50 text-brand-700 grid place-items-center shrink-0">
              <Building2 size={14} strokeWidth={1.9} />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold truncate leading-tight">Northgate Community Clinic</span>
              <span className="hidden sm:block text-[11px] text-ink-subtle leading-tight">Durham, NC · single site</span>
            </span>
            <ChevronDown size={15} strokeWidth={1.9} className="text-ink-subtle shrink-0" />
          </button>
        )}
      >
        {(close) => (
          <div>
            <div className="px-3 pt-2.5 pb-1 text-[10.5px] font-semibold tracking-[0.08em] uppercase text-ink-subtle">Facility</div>
            <div className="mx-1.5 mb-1.5 flex items-center gap-2.5 px-2 py-2 rounded-sm bg-brand-50">
              <span className="w-7 h-7 rounded-sm bg-surface text-brand-700 grid place-items-center shrink-0 border border-brand-100">
                <Building2 size={15} strokeWidth={1.9} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold truncate">Northgate Community Clinic</div>
                <div className="text-[11px] text-ink-subtle truncate">Durham, NC · single site</div>
              </div>
              <Check size={16} strokeWidth={2} className="text-brand-600 shrink-0" />
            </div>
            <div className="border-t border-border py-1">
              <MenuItem icon={<Settings size={15} strokeWidth={1.85} />} onClick={() => { close(); router.push("/settings"); }}>
                Facility settings
              </MenuItem>
              <MenuItem
                icon={<Plus size={15} strokeWidth={1.85} />}
                onClick={() => { close(); toast({ tone: "info", title: "Add facility", message: "Contact your account manager to add a site to this org." }); }}
              >
                Add facility…
              </MenuItem>
            </div>
          </div>
        )}
      </Dropdown>

      {/* search → command palette */}
      <button
        type="button"
        onClick={openPalette}
        aria-label="Search or run a command"
        className="hidden md:flex flex-1 max-w-[420px] min-w-0 items-center gap-2 h-9 px-2.5 bg-surface-sunken border border-border rounded-sm text-ink-subtle text-[13px] hover:border-border-strong hover:text-ink-muted transition-colors"
      >
        <Search size={15} strokeWidth={1.9} className="shrink-0" />
        <span className="truncate">Search or run a command…</span>
        <span className="ml-auto font-mono text-[11px] border border-border-strong rounded-[3px] px-1.5 leading-tight shrink-0">⌘K</span>
      </button>

      <div className="flex-1 md:hidden" />

      {/* right cluster */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 ml-auto">
        {/* visible launcher for the presenter walkthrough */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("lotmark:start-tour"))}
          title="Start the guided product tour"
          className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-sm border border-brand-200 bg-brand-50 text-brand-800 text-[12.5px] font-semibold hover:bg-brand-100 transition-colors"
        >
          <Compass size={14} strokeWidth={2} />
          <span className="hidden sm:inline">Guided tour</span>
        </button>
        <span className="hidden lg:inline-flex items-center gap-1.5 text-[11.5px] text-ink-muted font-medium whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0" /> Synced 2m ago
        </span>
        <span className="hidden lg:block w-px h-5 bg-border" />
        <span className="text-[10px] font-bold tracking-[0.05em] uppercase text-warning bg-warning-fill px-2 py-[3px] rounded-[3px] shrink-0">
          Demo
        </span>
        <NotificationsBell />
        <ThemeToggle />
      </div>
    </header>
  );
}
