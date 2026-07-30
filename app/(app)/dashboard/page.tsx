"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { Plus, ScanLine } from "lucide-react";
import { api, ApiError } from "@/lib/api/client";
import { useRevalidate } from "@/lib/demo/bus";
import type { AttentionRow, DashboardSummary } from "@/lib/api/types";
import { Button } from "@/components/ui/Button";
import { Card, FundingChip, PageHeader, StatusPill } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";

function Sparkline({ points, color }: { points: string; color: string }) {
  return (
    <svg viewBox="0 0 64 26" className="w-16 h-[26px] shrink-0" aria-hidden>
      <polyline points={points} fill="none" stroke={color} strokeWidth="1.75" />
    </svg>
  );
}

function Kpi({
  label, value, unit, accent, foot, spark,
}: { label: string; value: string; unit?: string; accent?: string; foot: ReactNode; spark?: ReactNode }) {
  return (
    <Card className="p-4">
      <div className="text-[11px] font-semibold tracking-[0.05em] uppercase text-ink-subtle">{label}</div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <div className="flex items-end gap-1.5 min-w-0">
          <span className="font-display text-[30px] font-bold leading-none tabular" style={accent ? { color: accent } : undefined}>
            {value}
          </span>
          {unit && <span className="text-[12px] text-ink-muted font-medium mb-0.5 truncate">{unit}</span>}
        </div>
        {spark}
      </div>
      <div className="mt-2.5 text-[12px] text-ink-muted">{foot}</div>
    </Card>
  );
}

function AttentionPill({ row }: { row: AttentionRow }) {
  if (row.lotStatus === "recalled") return <StatusPill tone="critical" solid dot={false}>Recalled</StatusPill>;
  if (row.lotStatus === "quarantined") return <StatusPill tone="critical" outline>Quarantined</StatusPill>;
  if (row.lotStatus === "expired" || row.daysToExpiry < 0) return <StatusPill tone="critical" outline dot={false}>Expired</StatusPill>;
  if (row.reason === "Below par") return <StatusPill tone="warning">Below par</StatusPill>;
  const d = row.daysToExpiry;
  const tone = d <= 30 ? "critical" : d <= 60 ? "warning" : "info";
  return <StatusPill tone={tone}>{d} days left</StatusPill>;
}

function railStyle(row: AttentionRow) {
  if (row.lotStatus === "recalled" || row.lotStatus === "quarantined" || row.lotStatus === "expired")
    return { boxShadow: "inset 3px 0 0 var(--critical)" };
  return undefined;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rev = useRevalidate();
  const { toast } = useToast();

  useEffect(() => {
    let cancelled = false;
    api
      .getDashboard()
      .then((r) => !cancelled && setData(r))
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.problem.detail || e.problem.title : "Failed to load dashboard."));
    return () => {
      cancelled = true;
    };
  }, [rev]);

  const k = data?.kpis;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle={`${data?.facility ?? "Northgate Community Clinic"} · Tue 18 Jul 2026 · last sync 2 min ago`}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => toast({ tone: "info", title: "Receive shipment", message: "Scan an inbound 856 ASN or pick an open PO to receive against." })}
            >
              <Plus size={15} strokeWidth={1.75} />
              Receive shipment
            </Button>
            <Link
              href="/point-of-care"
              className="inline-flex items-center justify-center gap-2 h-9 px-3.5 rounded-sm text-[13px] font-semibold bg-brand-600 text-on-brand hover:bg-brand-700"
            >
              <ScanLine size={15} strokeWidth={1.75} />
              Point of care
            </Link>
          </>
        }
      />

      {error && <Card className="p-6 text-critical text-[13px] mb-4">{error}</Card>}

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
        <Kpi
          label="Lowest days of supply"
          value={k ? String(k.lowestDaysOfSupply?.days ?? "—") : "—"}
          unit={k?.lowestDaysOfSupply ? `days · ${k.lowestDaysOfSupply.itemName.split(" ")[0]}` : undefined}
          accent="var(--critical)"
          foot={<StatusPill tone="critical">Below reorder point</StatusPill>}
          spark={<Sparkline points="0,6 12,9 24,8 36,14 48,19 64,23" color="var(--critical)" />}
        />
        <Kpi
          label={`Lots expiring ≤ ${k?.expiringWindowDays ?? 90} days`}
          value={k ? String(k.expiringSoon) : "—"}
          unit="lots"
          accent="var(--warning)"
          foot="vaccines + supplies"
          spark={<Sparkline points="0,18 16,16 32,12 48,10 64,7" color="var(--warning)" />}
        />
        <Kpi
          label="Open recalls"
          value={k ? String(k.openRecalls) : "—"}
          unit="Class I"
          accent="var(--critical)"
          foot={k && k.patientsExposed > 0 ? <StatusPill tone="critical">{k.patientsExposed} patient exposed</StatusPill> : "none matched"}
        />
        <Kpi
          label="Cold chain (24h)"
          value={k ? `${k.coldChainOk}/${k.coldChainTotal}` : "—"}
          unit="units nominal"
          accent={k && k.coldChainExcursions > 0 ? undefined : "var(--good)"}
          foot={
            k && k.coldChainExcursions > 0 ? (
              <StatusPill tone="critical">{k.coldChainExcursions} excursion</StatusPill>
            ) : (
              <StatusPill tone="good">all nominal</StatusPill>
            )
          }
          spark={<Sparkline points="0,15 12,14 24,16 36,13 48,15 64,14" color="var(--good)" />}
        />
      </div>

      {/* two columns */}
      <div className="grid lg:grid-cols-[1.55fr_1fr] gap-4 items-start">
        {/* needs attention */}
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-border">
            <h3 className="text-[15px] font-semibold">Needs attention</h3>
            <Link href="/inventory" className="text-[13px] text-brand-700 hover:underline">
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr>
                  {["Item", "Lot", "On hand", "Location", "Status"].map((h, i) => (
                    <th
                      key={h}
                      className={
                        "bg-surface-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-muted px-3 py-2.5 border-b border-border whitespace-nowrap " +
                        (i === 2 ? "text-right" : "text-left")
                      }
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data ? (
                  data.needsAttention.map((row) => (
                    <tr key={row.id} className="hover:bg-surface-2">
                      <td className="px-3 py-2.5 border-b border-border" style={railStyle(row)}>
                        <div className="font-semibold text-ink">{row.itemName}</div>
                        <div className="text-ink-subtle text-[12px]">{row.reason}</div>
                      </td>
                      <td className="px-3 py-2.5 border-b border-border font-mono text-[12px]">{row.lot}</td>
                      <td className="px-3 py-2.5 border-b border-border text-right tabular">{row.onHand}</td>
                      <td className="px-3 py-2.5 border-b border-border whitespace-nowrap">
                        <span className="text-ink-muted">{row.location}</span> <FundingChip funding={row.funding} />
                      </td>
                      <td className="px-3 py-2.5 border-b border-border">
                        <AttentionPill row={row} />
                      </td>
                    </tr>
                  ))
                ) : (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={5} className="px-3 py-2 border-b border-border">
                        <div className="h-4 bg-surface-2 rounded-sm animate-pulse" />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* recent administrations */}
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-border">
            <h3 className="text-[15px] font-semibold">Recent administrations</h3>
            <span className="lm-sim font-mono text-[10px] font-semibold tracking-wide text-info bg-info-fill px-1.5 py-0.5 rounded-[3px]">SIM</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr>
                  {["Time", "Vaccine", "Write-back"].map((h) => (
                    <th key={h} className="bg-surface-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-muted px-3 py-2.5 border-b border-border text-left whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(data?.recentAdministrations ?? []).map((a, i) => (
                  <tr key={i} className="hover:bg-surface-2">
                    <td className="px-3 py-2.5 border-b border-border font-mono text-[12px]">{a.time}</td>
                    <td className="px-3 py-2.5 border-b border-border">
                      {a.vaccine} <span className="text-ink-subtle">· {a.doseMl} mL</span>
                    </td>
                    <td className="px-3 py-2.5 border-b border-border">
                      {a.writeBack === "synced" ? (
                        <StatusPill tone="good" subtle>EHR + IIS</StatusPill>
                      ) : (
                        <StatusPill tone="info" subtle>IIS pending</StatusPill>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between px-4 py-3 border-t border-border text-[13px]">
            <span className="text-ink-subtle">Doses administered today</span>
            <span className="font-mono font-semibold tabular">{data?.dosesToday ?? "—"}</span>
          </div>
        </Card>
      </div>
    </div>
  );
}
