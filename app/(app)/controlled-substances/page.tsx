"use client";

import { useEffect, useState } from "react";
import { Lock, TriangleAlert } from "lucide-react";
import { api, ApiError } from "@/lib/api/client";
import { useRevalidate } from "@/lib/demo/bus";
import type { ControlledSubstancesResponse } from "@/lib/api/types";
import { Button } from "@/components/ui/Button";
import { Card, PageHeader, StatusPill } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";

export default function ControlledSubstancesPage() {
  const [data, setData] = useState<ControlledSubstancesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const rev = useRevalidate();
  const { toast } = useToast();

  useEffect(() => {
    let cancelled = false;
    api
      .getControlledSubstances()
      .then((r) => !cancelled && setData(r))
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.problem.detail || e.problem.title : "Failed to load controlled substances."));
    return () => {
      cancelled = true;
    };
  }, [rev]);

  const d = data;
  const w = d?.pendingWaste;

  return (
    <div>
      <PageHeader
        title="Controlled substances"
        subtitle="Perpetual inventory · DEA registrant · Schedule II–V · every unit in and out is witnessed"
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => toast({ tone: "info", title: "Count started", message: "Perpetual inventory count opened for the CS safe — two-person verification." })}
            >
              Start count
            </Button>
            <Button
              variant="primary"
              onClick={() => toast({ tone: "good", title: "Waste entry opened", message: "Complete the witnessed waste form below to post to the ledger + Form 41." })}
            >
              Record waste
            </Button>
          </>
        }
      />

      {error && <Card className="p-6 text-critical text-[13px] mb-4">{error}</Card>}

      {/* discrepancy banner */}
      {d?.discrepancy && (
        <div className="flex items-start gap-3 border border-warning bg-warning-fill rounded-md px-4 py-3.5 mb-4">
          <TriangleAlert size={20} strokeWidth={1.9} className="text-warning shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <h3 className="text-[14px] font-bold text-warning">
              Count variance · {d.discrepancy.itemName} — {d.discrepancy.variance} unit
            </h3>
            <p className="text-[13px] text-ink-muted mt-1">
              Shift count is short. Investigate before resolving; a significant loss requires a DEA Form 106 within 1 business day.{" "}
              <span className="font-mono">Timer {d.discrepancy.form106TimerLabel}</span>
            </p>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-[1fr_1fr] gap-4 items-start">
        {/* register */}
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-border">
            <h3 className="text-[15px] font-semibold">Register</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr>
                  {["Item", "Sch", "Balance", "Last count", "Status"].map((h, i) => (
                    <th
                      key={h}
                      className={
                        "bg-surface-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-muted px-3 py-2.5 border-b border-border whitespace-nowrap " +
                        (i === 2 || i === 3 ? "text-right" : "text-left")
                      }
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d ? (
                  d.register.map((r) => (
                    <tr key={r.id} className="hover:bg-surface-2">
                      <td className="px-3 py-2.5 border-b border-border" style={{ boxShadow: "inset 2px 0 0 var(--ink)" }}>
                        <span className="font-semibold flex items-center gap-1.5">
                          <Lock size={12} strokeWidth={2} className="text-ink shrink-0" />
                          {r.itemName}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 border-b border-border font-mono text-[12px]">{r.schedule}</td>
                      <td className="px-3 py-2.5 border-b border-border text-right tabular">{r.balance}</td>
                      <td
                        className="px-3 py-2.5 border-b border-border text-right tabular"
                        style={r.lastCountVariance !== 0 ? { color: "var(--warning)", fontWeight: 600 } : undefined}
                      >
                        {r.lastCountVariance > 0 ? `+${r.lastCountVariance}` : r.lastCountVariance}
                      </td>
                      <td className="px-3 py-2.5 border-b border-border">
                        {r.status === "variance" ? <StatusPill tone="warning">Variance</StatusPill> : <StatusPill tone="good" subtle>Balanced</StatusPill>}
                      </td>
                    </tr>
                  ))
                ) : (
                  Array.from({ length: 4 }).map((_, i) => (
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

        {/* perpetual ledger */}
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-border">
            <h3 className="text-[15px] font-semibold">Perpetual ledger · {d?.ledgerItem ?? "—"}</h3>
            <StatusPill tone="neutral" dot={false}>
              <Lock size={12} strokeWidth={1.9} />
              CIV
            </StatusPill>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr>
                  {["Time", "Event", "In", "Out", "Bal", "Witness"].map((h, i) => (
                    <th
                      key={h}
                      className={
                        "bg-surface-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-muted px-3 py-2.5 border-b border-border whitespace-nowrap " +
                        (i >= 2 && i <= 4 ? "text-right" : "text-left")
                      }
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(d?.ledger ?? []).map((e, i) => (
                  <tr key={i} className="hover:bg-surface-2">
                    <td className="px-3 py-2.5 border-b border-border font-mono text-[12px] whitespace-nowrap">{e.time}</td>
                    <td className="px-3 py-2.5 border-b border-border">{e.event}</td>
                    <td className="px-3 py-2.5 border-b border-border text-right tabular">{e.qtyIn ?? "—"}</td>
                    <td className="px-3 py-2.5 border-b border-border text-right tabular">{e.qtyOut ?? "—"}</td>
                    <td className="px-3 py-2.5 border-b border-border text-right tabular">{e.balance}</td>
                    <td className="px-3 py-2.5 border-b border-border text-ink-subtle text-[12px]">{e.witness}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* witnessed waste */}
      {w && (
        <Card className="p-4 mt-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[15px] font-semibold">Witnessed waste</h3>
            <StatusPill tone="neutral" dot={false}>DEA Form 41</StatusPill>
          </div>
          <div className="grid md:grid-cols-2 gap-5">
            <dl className="grid grid-cols-[130px_1fr] gap-x-3 gap-y-1.5 text-[13px]">
              <dt className="text-ink-subtle">Drug / lot</dt>
              <dd>
                {w.drug} · <span className="font-mono">{w.lot}</span>
              </dd>
              <dt className="text-ink-subtle">Drawn / given</dt>
              <dd>
                <span className="font-mono">{w.drawn}</span> drawn · <span className="font-mono">{w.given}</span> given
              </dd>
              <dt className="text-ink-subtle">Wasted</dt>
              <dd>
                <span className="font-mono">{w.wasted}</span> — reconciled to dose
              </dd>
              <dt className="text-ink-subtle">Reason</dt>
              <dd>{w.reason}</dd>
            </dl>
            <div>
              <div className="text-[11px] font-semibold tracking-[0.04em] uppercase text-ink-subtle mb-2">
                Two-signature confirmation required
              </div>
              <div className="flex gap-2.5 mb-3">
                <div className="flex-1 border border-border-strong rounded-sm h-[52px] flex items-end px-2 py-1 text-[11px] text-ink-subtle">
                  Administered by ✎
                </div>
                <div className="flex-1 border border-border-strong rounded-sm h-[52px] flex items-end px-2 py-1 text-[11px] text-ink-subtle">
                  Witness ✎
                </div>
              </div>
              <Button
                variant="primary"
                className="w-full"
                style={{ background: "var(--critical)", color: "var(--on-crit)" }}
                onClick={() => toast({ tone: "good", title: "Waste recorded", message: `${w?.wasted ?? ""}${w ? " of " + w.drug : ""} wasted to non-retrievable · posted to the ledger + Form 41.` })}
              >
                Record waste to non-retrievable
              </Button>
              <p className="text-[12px] text-ink-subtle mt-2">
                Wasting to non-retrievable is irreversible; it posts to the perpetual ledger and Form 41.
              </p>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
