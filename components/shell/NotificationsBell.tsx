"use client";
/* ============================================================================
   Live notifications bell. Alerts are DERIVED from real demo state (recalls,
   cold-chain, expiry, days-of-supply, in-flight PO) and re-derived on the demo
   revalidation bus — so injecting a recall or triggering an excursion bumps the
   unread count in real time, and receiving a shipment clears the PO alert.
   Read state is tracked per stable alert id; "Mark all read" clears the badge.
   ============================================================================ */
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell, TriangleAlert, Thermometer, CalendarClock, Boxes, Truck, CheckCheck,
  type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/api/client";
import { useRevalidate } from "@/lib/demo/bus";
import { Dropdown } from "@/components/ui/Menu";

interface LiveAlert {
  id: string;
  icon: LucideIcon;
  tone: "critical" | "warning" | "info";
  title: string;
  detail: string;
  time: string;
  href: string;
}
const TONE_COLOR: Record<LiveAlert["tone"], string> = {
  critical: "var(--critical)",
  warning: "var(--warning)",
  info: "var(--info)",
};

export function NotificationsBell() {
  const router = useRouter();
  const rev = useRevalidate();
  const [alerts, setAlerts] = useState<LiveAlert[]>([]);
  const [read, setRead] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.getDashboard(), api.listRecalls(), api.getProcurement()])
      .then(([dash, rec, proc]) => {
        if (cancelled) return;
        const out: LiveAlert[] = [];

        for (const r of rec.recalls.filter((x) => x.status === "open")) {
          out.push({
            id: `recall:${r.recallNumber}`,
            icon: TriangleAlert,
            tone: "critical",
            title: `Recall matched — ${r.productDescription.split(" (")[0]}`,
            detail: `${r.classification} · ${r.onHandQuarantined} quarantined${r.exposedPatients.length ? `, ${r.exposedPatients.length} exposed` : ""}`,
            time: "now",
            href: "/recalls",
          });
        }
        if (dash.kpis.coldChainExcursions > 0) {
          out.push({
            id: "coldchain:excursion",
            icon: Thermometer,
            tone: "warning",
            title: "Cold-chain excursion open",
            detail: `${dash.kpis.coldChainExcursions} unit out of range · affected lots quarantined`,
            time: "now",
            href: "/cold-chain",
          });
        }
        if (dash.kpis.expiringSoon > 0) {
          out.push({
            id: "expiry:window",
            icon: CalendarClock,
            tone: "warning",
            title: `${dash.kpis.expiringSoon} lots expiring ≤ ${dash.kpis.expiringWindowDays} days`,
            detail: "FEFO review advised",
            time: "1h",
            href: "/inventory",
          });
        }
        const dos = dash.kpis.lowestDaysOfSupply;
        if (dos && dos.days <= 10) {
          out.push({
            id: `lowstock:${dos.itemName}`,
            icon: Boxes,
            tone: "warning",
            title: `${dos.itemName} — ${dos.days} days of supply`,
            detail: "Below reorder point · reorder suggested",
            time: "3h",
            href: "/forecasting",
          });
        }
        if (proc.order.stage !== "received") {
          out.push({
            id: `po:${proc.order.id}`,
            icon: Truck,
            tone: "info",
            title: `${proc.order.id} — 856 ASN in transit`,
            detail: `${proc.order.supplier} via ${proc.order.transport} · receipt draftable`,
            time: "5h",
            href: "/procurement",
          });
        }
        setAlerts(out);
      })
      .catch(() => {
        /* endpoints unavailable — bell simply shows nothing */
      });
    return () => {
      cancelled = true;
    };
  }, [rev]);

  const unread = useMemo(() => alerts.filter((a) => !read.has(a.id)).length, [alerts, read]);

  return (
    <Dropdown
      align="end"
      width={356}
      trigger={({ toggle, open }) => (
        <button
          type="button"
          aria-label={unread ? `Alerts, ${unread} unread` : "Alerts"}
          onClick={toggle}
          className={
            "relative w-9 h-9 grid place-items-center rounded-sm transition-colors " +
            (open ? "bg-surface-2 text-ink" : "text-ink-muted hover:bg-surface-2 hover:text-ink")
          }
        >
          <Bell size={17} strokeWidth={1.75} />
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 grid place-items-center rounded-full bg-critical text-on-solid text-[10px] font-bold tabular leading-none border-[1.5px] border-surface">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      )}
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between px-3 py-2.5 border-b border-border">
            <span className="text-[13px] font-semibold">
              Notifications{unread ? <span className="text-ink-subtle font-medium"> · {unread} new</span> : null}
            </span>
            {alerts.length > 0 && unread > 0 && (
              <button
                type="button"
                onClick={() => setRead(new Set(alerts.map((a) => a.id)))}
                className="text-[11.5px] font-semibold text-brand-700 hover:text-brand-800"
              >
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-[336px] overflow-y-auto">
            {alerts.length === 0 ? (
              <div className="px-3 py-9 text-center">
                <CheckCheck size={20} strokeWidth={1.9} className="mx-auto text-good mb-1.5" />
                <div className="text-[13px] font-semibold text-ink">You’re all caught up</div>
                <div className="text-[12px] text-ink-subtle mt-0.5">No open alerts right now.</div>
              </div>
            ) : (
              alerts.map((a) => {
                const Icon = a.icon;
                const isUnread = !read.has(a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => { setRead((s) => new Set(s).add(a.id)); close(); router.push(a.href); }}
                    className="w-full flex items-start gap-2.5 px-3 py-2.5 text-left border-b border-border last:border-0 hover:bg-surface-2 transition-colors"
                  >
                    <span
                      className="w-7 h-7 rounded-sm grid place-items-center shrink-0 mt-0.5"
                      style={{ background: "var(--surface-2)", color: TONE_COLOR[a.tone] }}
                    >
                      <Icon size={15} strokeWidth={1.9} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={"block text-[12.5px] leading-snug " + (isUnread ? "font-semibold text-ink" : "font-medium text-ink-muted")}>
                        {a.title}
                      </span>
                      <span className="block text-[11.5px] text-ink-muted leading-snug mt-0.5">{a.detail}</span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0 mt-0.5">
                      {isUnread && <span className="w-1.5 h-1.5 rounded-full bg-brand-500" />}
                      <span className="text-[11px] text-ink-subtle tabular">{a.time}</span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
          <button
            type="button"
            onClick={() => { close(); router.push("/recalls"); }}
            className="w-full text-center px-3 py-2.5 text-[12px] font-semibold text-brand-700 border-t border-border bg-surface-sunken hover:text-brand-800"
          >
            View all alerts
          </button>
        </div>
      )}
    </Dropdown>
  );
}
