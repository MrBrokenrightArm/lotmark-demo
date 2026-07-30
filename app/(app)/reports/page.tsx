"use client";
/* ============================================================================
   Reports — compliance & operations report catalog. Each card summarizes a
   report the clinic actually files (VFC, IIS, DEA 106/41, cold-chain, valuation,
   wastage) with representative figures and export/submit actions wired to the
   toast bus. In production these render from the BFF reporting endpoints; the
   layout + design system are identical.
   ============================================================================ */
import { useState, type ReactNode } from "react";
import {
  FileText, Syringe, Lock, Thermometer, Boxes, CalendarClock, Download, Send,
} from "lucide-react";
import { api } from "@/lib/api/client";
import type { CsRegisterRow, InventoryLot, RecentAdministration, VfcReconRow } from "@/lib/api/types";
import { Button } from "@/components/ui/Button";
import { Card, PageHeader, StatusPill } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";
import { downloadCsv, fileStamp, type CsvColumn } from "@/lib/export/csv";
import { downloadTablePdf, type PdfColumn } from "@/lib/export/pdf";

const GEN = () => `Generated ${new Date().toLocaleString("en-US")}`;
const DEMO_FOOT = "Lotmark — synthetic demo data. Not for clinical or regulatory use.";

/* ---- real exporters: fetch the live BFF data, build a real CSV/PDF file ---- */

async function exportVfcPdf(): Promise<string> {
  const d = await api.getVfc();
  const cols: PdfColumn<VfcReconRow>[] = [
    { key: "vaccine", label: "Vaccine", width: 3 },
    { key: "opening", label: "Opening", width: 1.1, align: "right" },
    { key: "received", label: "Received", width: 1.1, align: "right" },
    { key: "administered", label: "Administered", width: 1.4, align: "right" },
    { key: "wasted", label: "Wasted", width: 1, align: "right" },
    { key: "endingSystem", label: "Ending (sys)", width: 1.3, align: "right" },
    { key: "physical", label: "Physical", width: 1.1, align: "right" },
    { key: "status", label: "Status", width: 1.2, fmt: (r) => (r.status === "variance" ? "Variance" : "Balanced") },
  ];
  const name = `VFC_reconciliation_${fileStamp()}.pdf`;
  downloadTablePdf({
    filename: name,
    title: "VFC Reconciliation",
    subtitle: "Riverside Pediatric Associates · Publicly-funded vaccine accountability",
    meta: [`Reporting period: ${d.periodLabel}`, `Public doses: ${d.administeredPublic} · Wasted/expired: ${d.wastedExpired} · Variance: ${d.variance}`, GEN()],
    columns: cols,
    rows: d.rows,
    footerNote: DEMO_FOOT,
  });
  return `${name} downloaded.`;
}

async function exportIisCsv(): Promise<string> {
  const d = await api.getDashboard();
  const cols: CsvColumn<RecentAdministration>[] = [
    { key: "time", label: "Time" },
    { key: "vaccine", label: "Vaccine" },
    { key: "doseMl", label: "Dose (mL)" },
    { key: "writeBack", label: "Registry write-back", fmt: (r) => (r.writeBack === "synced" ? "Acknowledged" : "Pending") },
  ];
  const name = `IIS_administered_${fileStamp()}.csv`;
  downloadCsv(name, cols, d.recentAdministrations);
  return `${name} downloaded (${d.recentAdministrations.length} rows).`;
}

async function exportCsRegisterPdf(): Promise<string> {
  const d = await api.getControlledSubstances();
  const cols: PdfColumn<CsRegisterRow>[] = [
    { key: "itemName", label: "Controlled substance", width: 3 },
    { key: "schedule", label: "Schedule", width: 1.1 },
    { key: "balance", label: "Perpetual balance", width: 1.6, align: "right" },
    { key: "lastCountVariance", label: "Last count variance", width: 1.6, align: "right" },
    { key: "status", label: "Status", width: 1.3, fmt: (r) => (r.status === "variance" ? "Variance" : "Balanced") },
  ];
  const name = `CS_register_${fileStamp()}.pdf`;
  downloadTablePdf({
    filename: name,
    title: "Controlled-Substance Perpetual Register",
    subtitle: "Riverside Pediatric Associates · Schedule II–V ledger balances",
    meta: [`Register: ${d.ledgerItem}`, GEN()],
    columns: cols,
    rows: d.register,
    footerNote: DEMO_FOOT,
  });
  return `${name} downloaded.`;
}

async function exportColdChainCsv(): Promise<string> {
  const d = await api.getColdChain();
  const cols: CsvColumn<(typeof d.units)[number]>[] = [
    { key: "name", label: "Unit" },
    { key: "kind", label: "Type", fmt: (u) => (u.kind === "frozen" ? "Frozen" : "Refrigerated") },
    { key: "currentTemp", label: "Current C" },
    { key: "min24h", label: "24h min C" },
    { key: "max24h", label: "24h max C" },
    { key: "targetLow", label: "Target low C" },
    { key: "targetHigh", label: "Target high C" },
    { key: "status", label: "Status", fmt: (u) => (u.status === "excursion" ? "Excursion" : "Nominal") },
    { key: "ddlRef", label: "DDL ref" },
  ];
  const name = `cold_chain_log_${fileStamp()}.csv`;
  downloadCsv(name, cols, d.units);
  return `${name} downloaded (${d.units.length} units).`;
}

const INV_CSV_COLS: CsvColumn<InventoryLot>[] = [
  { key: "itemName", label: "Item" },
  { key: "category", label: "Category" },
  { key: "ndc", label: "NDC", fmt: (r) => r.ndc ?? "" },
  { key: "lot", label: "Lot" },
  { key: "expiry", label: "Expiry" },
  { key: "daysToExpiry", label: "Days to expiry" },
  { key: "onHand", label: "On hand" },
  { key: "uom", label: "UOM" },
  { key: "location", label: "Location" },
  { key: "funding", label: "Funding" },
  { key: "lotStatus", label: "Status" },
];

async function exportValuationCsv(): Promise<string> {
  const d = await api.listInventory({ view: "active", limit: 200 });
  const name = `inventory_valuation_${fileStamp()}.csv`;
  downloadCsv(name, INV_CSV_COLS, d.items);
  return `${name} downloaded (${d.items.length} lots).`;
}

async function exportWastagePdf(): Promise<string> {
  const d = await api.listInventory({ view: "expiring", limit: 200 });
  const cols: PdfColumn<InventoryLot>[] = [
    { key: "itemName", label: "Item", width: 3 },
    { key: "lot", label: "Lot", width: 1.4 },
    { key: "expiry", label: "Expiry", width: 1.4 },
    { key: "daysToExpiry", label: "Days left", width: 1.1, align: "right" },
    { key: "onHand", label: "On hand", width: 1.1, align: "right" },
    { key: "location", label: "Location", width: 1.6 },
    { key: "funding", label: "Funding", width: 1.3 },
  ];
  const name = `expiry_wastage_${fileStamp()}.pdf`;
  downloadTablePdf({
    filename: name,
    title: "Expiry & Wastage — Short-Dated Lots",
    subtitle: "Lots within 90 days of expiry · FEFO review",
    meta: [GEN()],
    columns: cols,
    rows: d.items,
    footerNote: DEMO_FOOT,
  });
  return `${name} downloaded (${d.items.length} lots).`;
}

type ReportAction = {
  label: string;
  kind: "primary" | "secondary";
  icon: ReactNode;
  /** non-file actions (submit/generate) just toast */
  toast?: { title: string; message: string; tone?: "good" | "info" | "neutral" };
  /** file actions fetch live data + download a real CSV/PDF; returns a success line */
  exporter?: () => Promise<string>;
};
interface ReportDef {
  id: string;
  icon: ReactNode;
  title: string;
  desc: string;
  period: string;
  stats: { label: string; value: string; tone?: "good" | "warning" | "critical" }[];
  status: { label: string; tone: "good" | "warning" | "critical" | "info" | "neutral"; subtle?: boolean };
  actions: ReportAction[];
}

const REPORTS: ReportDef[] = [
  {
    id: "vfc",
    icon: <Syringe size={17} strokeWidth={1.75} />,
    title: "VFC reconciliation",
    desc: "Publicly-funded vaccine accountability — required at every state order.",
    period: "01–18 Jul 2026",
    stats: [
      { label: "Public doses", value: "214" },
      { label: "Wasted / expired", value: "7", tone: "warning" },
      { label: "Variance", value: "−1", tone: "warning" },
    ],
    status: { label: "Ready to submit", tone: "info", subtle: true },
    actions: [
      { label: "Submit to state", kind: "primary", icon: <Send size={14} />, toast: { title: "Submitted to state IIS", message: "VFC reconciliation transmitted for 01–18 Jul 2026.", tone: "good" } },
      { label: "Export PDF", kind: "secondary", icon: <Download size={14} />, exporter: exportVfcPdf },
    ],
  },
  {
    id: "iis",
    icon: <FileText size={17} strokeWidth={1.75} />,
    title: "Immunizations administered (IIS)",
    desc: "Every dose written back to the state immunization registry via VXU/FHIR.",
    period: "Last 30 days",
    stats: [
      { label: "Doses", value: "396" },
      { label: "Write-back", value: "100%", tone: "good" },
      { label: "Failed", value: "0", tone: "good" },
    ],
    status: { label: "All acknowledged", tone: "good", subtle: true },
    actions: [
      { label: "Export CSV", kind: "secondary", icon: <Download size={14} />, exporter: exportIisCsv },
    ],
  },
  {
    id: "cs",
    icon: <Lock size={17} strokeWidth={1.75} />,
    title: "Controlled-substance register",
    desc: "Perpetual Schedule II–V ledger, biennial inventory, and DEA Form 106/41.",
    period: "Biennial · due 12 Sep 2026",
    stats: [
      { label: "Schedules", value: "II–V" },
      { label: "Open discrepancies", value: "0", tone: "good" },
      { label: "Witnessed wastes", value: "6" },
    ],
    status: { label: "Balanced", tone: "good", subtle: true },
    actions: [
      { label: "Generate Form 106", kind: "primary", icon: <FileText size={14} />, toast: { title: "Form 106 generated", message: "DEA Form 106 drafted for review and signature.", tone: "good" } },
      { label: "Export PDF", kind: "secondary", icon: <Download size={14} />, exporter: exportCsRegisterPdf },
    ],
  },
  {
    id: "coldchain",
    icon: <Thermometer size={17} strokeWidth={1.75} />,
    title: "Cold-chain compliance",
    desc: "Continuous DDL temperature logging with excursion disposition history.",
    period: "Last 30 days",
    stats: [
      { label: "In-range", value: "99.8%", tone: "good" },
      { label: "Excursions", value: "1", tone: "warning" },
      { label: "Units", value: "7" },
    ],
    status: { label: "1 dispositioned", tone: "warning", subtle: true },
    actions: [
      { label: "Export log", kind: "secondary", icon: <Download size={14} />, exporter: exportColdChainCsv },
    ],
  },
  {
    id: "valuation",
    icon: <Boxes size={17} strokeWidth={1.75} />,
    title: "Inventory valuation",
    desc: "On-hand value by category, funding source, and location for period close.",
    period: "As of 18 Jul 2026",
    stats: [
      { label: "On-hand value", value: "$128,540" },
      { label: "Lots", value: "24" },
      { label: "Below par", value: "3", tone: "warning" },
    ],
    status: { label: "Reconciled", tone: "good", subtle: true },
    actions: [
      { label: "Export CSV", kind: "secondary", icon: <Download size={14} />, exporter: exportValuationCsv },
    ],
  },
  {
    id: "wastage",
    icon: <CalendarClock size={17} strokeWidth={1.75} />,
    title: "Expiry & wastage",
    desc: "Short-dated lots, expired write-offs, and FEFO adherence for the period.",
    period: "Last 30 days",
    stats: [
      { label: "≤ 90 days", value: "5", tone: "warning" },
      { label: "Expired", value: "2", tone: "critical" },
      { label: "Write-off", value: "$1,240", tone: "warning" },
    ],
    status: { label: "Review advised", tone: "warning", subtle: true },
    actions: [
      { label: "Export PDF", kind: "secondary", icon: <Download size={14} />, exporter: exportWastagePdf },
    ],
  },
];

const RECENT = [
  { date: "18 Jul 2026 · 10:22", report: "VFC reconciliation", format: "PDF", by: "R. Alvarez, RN", status: "Ready", tone: "info" as const },
  { date: "18 Jul 2026 · 08:05", report: "Immunizations administered (IIS)", format: "CSV", by: "System · nightly", status: "Submitted", tone: "good" as const },
  { date: "15 Jul 2026 · 16:41", report: "Cold-chain compliance", format: "CSV", by: "M. Okoro, PharmD", status: "Submitted", tone: "good" as const },
  { date: "12 Jul 2026 · 09:12", report: "Controlled-substance register", format: "PDF", by: "M. Okoro, PharmD", status: "Signed", tone: "good" as const },
  { date: "01 Jul 2026 · 07:30", report: "Inventory valuation", format: "CSV", by: "System · monthly", status: "Archived", tone: "neutral" as const },
];

function ReportCard({ def }: { def: ReportDef }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  async function run(a: ReportAction) {
    if (a.exporter) {
      setBusy(a.label);
      try {
        const msg = await a.exporter();
        toast({ tone: "good", title: "Report exported", message: msg });
      } catch {
        toast({ tone: "critical", title: "Export failed", message: "Could not generate the file. Try again." });
      } finally {
        setBusy(null);
      }
    } else if (a.toast) {
      toast(a.toast);
    }
  }

  return (
    <Card className="p-4 flex flex-col">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-md grid place-items-center bg-brand-50 text-brand-700 shrink-0">{def.icon}</div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-[14px] font-semibold leading-tight">{def.title}</h3>
            <StatusPill tone={def.status.tone} subtle={def.status.subtle}>{def.status.label}</StatusPill>
          </div>
          <p className="text-[12.5px] text-ink-muted leading-snug mt-1">{def.desc}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 mt-3.5 py-3 border-y border-border">
        {def.stats.map((s) => (
          <div key={s.label} className="min-w-0">
            <div className="text-[10.5px] font-semibold tracking-[0.04em] uppercase text-ink-subtle truncate">{s.label}</div>
            <div
              className="font-display text-[18px] font-semibold tabular mt-0.5 leading-none"
              style={s.tone ? { color: `var(--${s.tone})` } : undefined}
            >
              {s.value}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 mt-3">
        <span className="text-[11.5px] text-ink-subtle inline-flex items-center gap-1.5">
          <CalendarClock size={13} strokeWidth={1.75} /> {def.period}
        </span>
        <div className="flex gap-2">
          {def.actions.map((a) => (
            <Button key={a.label} variant={a.kind} size="sm" onClick={() => run(a)} disabled={busy === a.label}>
              {a.icon}
              {busy === a.label ? "Working…" : a.label}
            </Button>
          ))}
        </div>
      </div>
    </Card>
  );
}

export default function ReportsPage() {
  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Compliance & operations reporting · export, submit, or archive"
        actions={
          <span className="lm-sim self-center font-mono text-[10px] font-semibold tracking-wide text-info bg-info-fill px-2 py-1 rounded-[3px]">
            SIM
          </span>
        }
      />

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {REPORTS.map((r) => (
          <ReportCard key={r.id} def={r} />
        ))}
      </div>

      <Card className="overflow-hidden p-0 mt-5">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-border">
          <h3 className="text-[15px] font-semibold">Recent exports</h3>
          <span className="text-[12px] text-ink-subtle">retained 7 years · audit trail</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px] border-collapse">
            <thead>
              <tr>
                {["Generated", "Report", "Format", "By", "Status"].map((h) => (
                  <th key={h} className="bg-surface-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-muted px-3 py-2.5 border-b border-border text-left whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {RECENT.map((r, i) => (
                <tr key={i} className="hover:bg-surface-2">
                  <td className="px-3 py-2.5 border-b border-border font-mono text-[12px] whitespace-nowrap">{r.date}</td>
                  <td className="px-3 py-2.5 border-b border-border font-semibold">{r.report}</td>
                  <td className="px-3 py-2.5 border-b border-border font-mono text-[12px]">{r.format}</td>
                  <td className="px-3 py-2.5 border-b border-border text-ink-muted whitespace-nowrap">{r.by}</td>
                  <td className="px-3 py-2.5 border-b border-border">
                    <StatusPill tone={r.tone} subtle>{r.status}</StatusPill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
