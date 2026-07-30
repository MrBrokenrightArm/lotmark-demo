"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { TrendingUp } from "lucide-react";
import { api, ApiError } from "@/lib/api/client";
import { useRevalidate } from "@/lib/demo/bus";
import type { DaysOfSupplyRow, ForecastResponse } from "@/lib/api/types";
import { Button } from "@/components/ui/Button";
import { Card, PageHeader, StatusPill } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";
import { DaysOfSupplyChart } from "@/components/ui/charts";

const MODEL_LABEL: Record<DaysOfSupplyRow["model"], string> = {
  "moving-avg": "Moving avg",
  "holt-winters": "Holt-Winters",
  croston: "Croston",
};

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("en-US", { day: "2-digit", month: "short" });
}
function daysColor(alert: DaysOfSupplyRow["alert"]) {
  return alert === "urgent" ? "var(--critical)" : alert === "warning" ? "var(--warning)" : undefined;
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <div className="text-[11px] font-semibold tracking-[0.04em] uppercase text-ink-subtle">{label}</div>
      <div className="font-display font-semibold text-[18px] mt-0.5">{value}</div>
    </div>
  );
}

export default function ForecastingPage() {
  const [data, setData] = useState<ForecastResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [atRisk, setAtRisk] = useState(true);

  const rev = useRevalidate();
  const { toast } = useToast();

  useEffect(() => {
    let cancelled = false;
    api
      .getForecast()
      .then((r) => !cancelled && setData(r))
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.problem.detail || e.problem.title : "Failed to load forecast."));
    return () => {
      cancelled = true;
    };
  }, [rev]);

  const s = data?.suggestion;
  const rows = (data?.items ?? []).filter((r) => (atRisk ? r.alert !== "ok" : true));

  return (
    <div>
      <PageHeader
        title="Forecasting & reorder"
        subtitle="Days-of-supply and predictive, expiry-aware reordering — every suggestion shows its inputs"
      />

      {error && <Card className="p-6 text-critical text-[13px] mb-4">{error}</Card>}

      {/* prediction banner */}
      {s && (
        <div className="flex items-start gap-3 border border-warning bg-warning-fill rounded-md px-4 py-3.5 mb-4">
          <TrendingUp size={20} strokeWidth={1.9} className="text-warning shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <h3 className="text-[14px] font-bold text-warning">
              Predicted stockout · {s.itemName.split(" 20")[0]} — {Math.round(s.onHand / s.avgDaily)} days of supply
            </h3>
            <p className="text-[13px] text-ink-muted mt-1">
              Demand is ramping into flu season (Holt-Winters, seasonal). Projected to breach the reorder point within the{" "}
              {s.leadTimeDays}-day lead time. Lotmark drafted a purchase order to {s.supplier}.
            </p>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-[1fr_1fr] gap-4 items-start">
        {/* days of supply */}
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-border">
            <h3 className="text-[15px] font-semibold">Days of supply</h3>
            <div className="inline-flex border border-border-strong rounded-sm overflow-hidden">
              <button
                onClick={() => setAtRisk(true)}
                className={"h-[28px] px-3 text-[12px] font-semibold border-r border-border " + (atRisk ? "bg-brand-100 text-brand-800" : "bg-surface text-ink-muted")}
              >
                At risk
              </button>
              <button
                onClick={() => setAtRisk(false)}
                className={"h-[28px] px-3 text-[12px] font-semibold " + (!atRisk ? "bg-brand-100 text-brand-800" : "bg-surface text-ink-muted")}
              >
                All
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr>
                  {["Item", "On hand", "Avg/day", "Days left", "Stockout", "Model"].map((h, i) => (
                    <th
                      key={h}
                      className={
                        "bg-surface-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-muted px-3 py-2.5 border-b border-border whitespace-nowrap " +
                        (i >= 1 && i <= 3 ? "text-right" : "text-left")
                      }
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data ? (
                  rows.map((r) => (
                    <tr key={r.id} className="hover:bg-surface-2">
                      <td className="px-3 py-2.5 border-b border-border font-semibold">{r.itemName}</td>
                      <td className="px-3 py-2.5 border-b border-border text-right tabular">{r.onHand}</td>
                      <td className="px-3 py-2.5 border-b border-border text-right tabular">{r.avgDaily}</td>
                      <td className="px-3 py-2.5 border-b border-border text-right tabular font-semibold" style={{ color: daysColor(r.alert) }}>
                        {r.daysLeft}
                      </td>
                      <td className="px-3 py-2.5 border-b border-border font-mono text-[12px]">{fmtDate(r.stockoutDate)}</td>
                      <td className="px-3 py-2.5 border-b border-border">
                        <StatusPill tone="neutral" dot={false}>{MODEL_LABEL[r.model]}</StatusPill>
                      </td>
                    </tr>
                  ))
                ) : (
                  Array.from({ length: 4 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={6} className="px-3 py-2 border-b border-border">
                        <div className="h-4 bg-surface-2 rounded-sm animate-pulse" />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* reorder suggestion */}
        {s && (
          <Card className="p-4">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-[15px] font-semibold">Reorder suggestion</h3>
              <StatusPill tone={s.alert === "urgent" ? "critical" : "warning"}>{s.alert === "urgent" ? "Urgent" : "Low"}</StatusPill>
            </div>
            <div className="font-semibold">{s.itemName}</div>
            <div className="text-ink-subtle text-[12px] font-mono mb-3">
              NDC {s.ndc} · {s.supplier}{" "}
              <span className="lm-sim font-sans not-italic ml-1 font-semibold text-info bg-info-fill px-1.5 py-0.5 rounded-[3px] text-[10px] tracking-wide">SIM</span>
            </div>

            <DaysOfSupplyChart suggestion={s} />

            <div className="grid grid-cols-3 gap-x-5 gap-y-3 mt-4">
              <Stat label="Avg daily" value={s.avgDaily} />
              <Stat label="Lead time" value={<>{s.leadTimeDays} <small className="font-sans text-[11px] text-ink-muted font-medium">d</small></>} />
              <Stat label="Safety stock" value={s.safetyStock} />
              <Stat label="Suggested qty" value={<>{s.suggestedQty} <small className="font-sans text-[11px] text-ink-muted font-medium">doses</small></>} />
              <Stat label="Expiry cap" value={<>{s.expiryCapQty} <small className="font-sans text-[11px] text-ink-muted font-medium">ok</small></>} />
              <Stat label="On order" value={s.onOrder} />
            </div>

            <div className="flex gap-2 mt-4">
              <Button
                variant="primary"
                className="flex-1"
                onClick={() => toast({ tone: "good", title: "PO transmitted", message: `${s.suggestedQty} doses of ${s.itemName} → McKesson via GHX (EDI 850).` })}
              >
                Approve &amp; transmit 850
              </Button>
              <Button
                variant="secondary"
                onClick={() => toast({ tone: "info", title: "Adjust order", message: "Open the draft PO to change quantities before transmitting." })}
              >
                Adjust
              </Button>
            </div>
            <p className="text-[12px] text-ink-subtle mt-2.5">
              Transmits an X12 <span className="font-mono">850</span> to McKesson over GHX; capped so doses arrive with usable shelf life.
            </p>
          </Card>
        )}
      </div>
    </div>
  );
}
