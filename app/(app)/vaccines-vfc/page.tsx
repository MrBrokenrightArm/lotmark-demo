"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { api, ApiError } from "@/lib/api/client";
import { useRevalidate } from "@/lib/demo/bus";
import type { VfcReconRow, VfcResponse } from "@/lib/api/types";
import { Button } from "@/components/ui/Button";
import { Card, PageHeader, StatusPill } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";
import { downloadTablePdf, type PdfColumn } from "@/lib/export/pdf";
import { fileStamp } from "@/lib/export/csv";

const VFC_PDF_COLS: PdfColumn<VfcReconRow>[] = [
  { key: "vaccine", label: "Vaccine", width: 3 },
  { key: "opening", label: "Opening", width: 1.1, align: "right" },
  { key: "received", label: "Received", width: 1.1, align: "right" },
  { key: "administered", label: "Administered", width: 1.4, align: "right" },
  { key: "wasted", label: "Wasted", width: 1, align: "right" },
  { key: "endingSystem", label: "Ending (sys)", width: 1.3, align: "right" },
  { key: "physical", label: "Physical", width: 1.1, align: "right" },
  { key: "status", label: "Status", width: 1.2, fmt: (r) => (r.status === "variance" ? "Variance" : "Balanced") },
];

function Kpi({ label, value, unit, accent, foot }: { label: string; value: ReactNode; unit?: string; accent?: string; foot: ReactNode }) {
  return (
    <Card className="p-4">
      <div className="text-[11px] font-semibold tracking-[0.05em] uppercase text-ink-subtle">{label}</div>
      <div className="mt-2 flex items-end gap-1.5">
        <span className="font-display text-[30px] font-bold leading-none tabular" style={accent ? { color: accent } : undefined}>
          {value}
        </span>
        {unit && <span className="text-[12px] text-ink-muted font-medium mb-0.5">{unit}</span>}
      </div>
      <div className="mt-2.5 text-[12px] text-ink-muted">{foot}</div>
    </Card>
  );
}

export default function VaccinesVfcPage() {
  const [data, setData] = useState<VfcResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const rev = useRevalidate();
  const { toast } = useToast();

  useEffect(() => {
    let cancelled = false;
    api
      .getVfc()
      .then((r) => !cancelled && setData(r))
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.problem.detail || e.problem.title : "Failed to load VFC reconciliation."));
    return () => {
      cancelled = true;
    };
  }, [rev]);

  const d = data;

  return (
    <div>
      <PageHeader
        title="VFC reconciliation"
        subtitle={`Publicly-funded stock · required at every vaccine order · period ${d?.periodLabel ?? "…"}`}
        actions={
          <>
            <Button
              variant="secondary"
              disabled={!d}
              onClick={() => {
                if (!d) return;
                downloadTablePdf({
                  filename: `VFC_reconciliation_${fileStamp()}.pdf`,
                  title: "VFC Reconciliation",
                  subtitle: "Riverside Pediatric Associates · Publicly-funded vaccine accountability",
                  meta: [
                    `Reporting period: ${d.periodLabel}`,
                    `Public doses administered: ${d.administeredPublic} · Wasted/expired: ${d.wastedExpired} · Ending inventory: ${d.endingInventory} · Variance: ${d.variance}`,
                    `Generated ${new Date().toLocaleString("en-US")}`,
                  ],
                  columns: VFC_PDF_COLS,
                  rows: d.rows,
                  footerNote: "Lotmark — synthetic demo data. Not for clinical or regulatory use.",
                });
                toast({ tone: "good", title: "VFC report exported", message: `VFC_reconciliation_${fileStamp()}.pdf downloaded.` });
              }}
            >
              Export PDF
            </Button>
            <Button
              variant="primary"
              onClick={() => toast({ tone: "good", title: "Submitted to state IIS", message: `VFC reconciliation transmitted · ${d?.administeredPublic ?? 0} public doses accounted.` })}
            >
              Submit to state
            </Button>
          </>
        }
      />

      {error && <Card className="p-6 text-critical text-[13px] mb-4">{error}</Card>}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
        <Kpi label="Administered · public" value={d ? d.administeredPublic : "—"} foot="across 6 vaccines" />
        <Kpi label="Wasted / expired" value={d ? d.wastedExpired : "—"} accent="var(--warning)" foot="2 excursion · 5 expired" />
        <Kpi label="Ending public inventory" value={d ? d.endingInventory : "—"} unit="doses" foot="on hand" />
        <Kpi
          label="Count variance"
          value={d ? (d.variance > 0 ? `+${d.variance}` : d.variance) : "—"}
          accent={d && d.variance !== 0 ? "var(--warning)" : "var(--good)"}
          foot={d && d.variance !== 0 ? <StatusPill tone="warning">1 item off</StatusPill> : <StatusPill tone="good">Balanced</StatusPill>}
        />
      </div>

      {/* reconciliation table */}
      <Card className="overflow-hidden p-0">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-border">
          <h3 className="text-[15px] font-semibold">By vaccine · public (VFC) stock</h3>
          <span className="inline-flex items-center h-5 px-2 rounded-sm text-[11px] font-semibold bg-brand-100 text-brand-800 whitespace-nowrap">
            Public only
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px] border-collapse">
            <thead>
              <tr>
                {["Vaccine", "Opening", "Received", "Admin.", "Wasted", "Ending (sys)", "Physical", "Status"].map((h, i) => (
                  <th
                    key={h}
                    className={
                      "bg-surface-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-muted px-3 py-2.5 border-b border-border whitespace-nowrap " +
                      (i >= 1 && i <= 6 ? "text-right" : "text-left")
                    }
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {d ? (
                d.rows.map((r) => (
                  <tr key={r.id} className="hover:bg-surface-2">
                    <td className="px-3 py-2.5 border-b border-border font-semibold">{r.vaccine}</td>
                    <td className="px-3 py-2.5 border-b border-border text-right tabular">{r.opening}</td>
                    <td className="px-3 py-2.5 border-b border-border text-right tabular">{r.received}</td>
                    <td className="px-3 py-2.5 border-b border-border text-right tabular">{r.administered}</td>
                    <td className="px-3 py-2.5 border-b border-border text-right tabular">{r.wasted}</td>
                    <td className="px-3 py-2.5 border-b border-border text-right tabular">{r.endingSystem}</td>
                    <td
                      className="px-3 py-2.5 border-b border-border text-right tabular"
                      style={r.physical !== r.endingSystem ? { color: "var(--warning)", fontWeight: 600 } : undefined}
                    >
                      {r.physical}
                    </td>
                    <td className="px-3 py-2.5 border-b border-border">
                      {r.status === "variance" ? (
                        <StatusPill tone="warning">{r.physical - r.endingSystem} variance</StatusPill>
                      ) : (
                        <StatusPill tone="good" subtle>Balanced</StatusPill>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={8} className="px-3 py-2 border-b border-border">
                      <div className="h-4 bg-surface-2 rounded-sm animate-pulse" />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {d && (
          <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-t border-border text-[13px] text-ink-muted">
            <span>Eligibility mix</span>
            {d.eligibility.map((e) => (
              <span key={e.category} className="inline-flex items-center h-5 px-2 rounded-sm text-[11px] font-semibold bg-brand-100 text-brand-800 whitespace-nowrap">
                {e.category} {e.count}
              </span>
            ))}
          </div>
        )}
      </Card>

      <p className="text-[12px] text-ink-subtle mt-2.5">
        Reconciliation compares doses administered vs. decremented per funding source and must balance before the next public
        order. Private stock is reconciled separately.
      </p>
    </div>
  );
}
