"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { Plus, Lock, Search, Download } from "lucide-react";
import { api, ApiError } from "@/lib/api/client";
import { useRevalidate } from "@/lib/demo/bus";
import type { InventoryListResponse, InventoryLot, InventoryView } from "@/lib/api/types";
import { Button } from "@/components/ui/Button";
import { FundingChip, PageHeader, StatusPill } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";
import { downloadCsv, fileStamp, type CsvColumn } from "@/lib/export/csv";

const VIEWS: { key: InventoryView; label: string }[] = [
  { key: "active", label: "All active lots" },
  { key: "vaccines", label: "Vaccines" },
  { key: "expiring", label: "Expiring ≤ 90d" },
  { key: "quarantined", label: "Quarantined" },
  { key: "controlled", label: "Controlled" },
];

const CATEGORY: Record<InventoryLot["category"], string> = {
  vaccine: "Vaccine",
  medication: "Medication",
  device: "Device",
  supply: "Supply",
};

const INVENTORY_COLS: CsvColumn<InventoryLot>[] = [
  { key: "itemName", label: "Item" },
  { key: "category", label: "Category", fmt: (r) => CATEGORY[r.category] },
  { key: "ndc", label: "NDC", fmt: (r) => r.ndc ?? "" },
  { key: "lot", label: "Lot" },
  { key: "expiry", label: "Expiry" },
  { key: "daysToExpiry", label: "Days to expiry" },
  { key: "onHand", label: "On hand" },
  { key: "uom", label: "UOM" },
  { key: "location", label: "Location" },
  { key: "funding", label: "Funding" },
  { key: "lotStatus", label: "Status" },
  { key: "controlledSchedule", label: "DEA schedule", fmt: (r) => r.controlledSchedule ?? "" },
];

function monthYear(iso: string) {
  if (!iso || iso === "—") return "—";
  return new Date(iso).toLocaleString("en-US", { month: "short", year: "numeric" });
}

function StatusCell({ row }: { row: InventoryLot }) {
  if (row.lotStatus === "recalled") return <StatusPill tone="critical" solid dot={false}>Recalled</StatusPill>;
  if (row.lotStatus === "quarantined") return <StatusPill tone="critical" outline>Quarantined</StatusPill>;
  if (row.lotStatus === "expired" || row.daysToExpiry < 0) return <StatusPill tone="critical" outline dot={false}>Expired</StatusPill>;
  const d = row.daysToExpiry;
  if (d <= 30) return <StatusPill tone="critical">{d} days</StatusPill>;
  if (d <= 60) return <StatusPill tone="warning">{d} days</StatusPill>;
  if (d <= 90) return <StatusPill tone="info">{d} days</StatusPill>;
  return <StatusPill tone="good" subtle>Available</StatusPill>;
}

function railStyle(row: InventoryLot): CSSProperties | undefined {
  if (row.lotStatus === "recalled" || row.lotStatus === "quarantined" || row.lotStatus === "expired")
    return { boxShadow: "inset 3px 0 0 var(--critical)" };
  if (row.controlledSchedule) return { boxShadow: "inset 2px 0 0 var(--ink)" };
  return undefined;
}

export default function InventoryPage() {
  const [view, setView] = useState<InventoryView>("active");
  const [q, setQ] = useState("");
  const [committedQ, setCommittedQ] = useState("");
  const [dense, setDense] = useState(true);
  const [data, setData] = useState<InventoryListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const rev = useRevalidate();
  const { toast } = useToast();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .listInventory({ view, q: committedQ || undefined })
      .then((r) => !cancelled && setData(r))
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.problem.detail || e.problem.title : "Failed to load lots."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [view, committedQ, rev]);

  const cellY = dense ? "py-2" : "py-3";

  return (
    <div>
      <PageHeader
        title="Items & lots"
        subtitle={data ? `${data.total} lots · every row keyed to lot + expiry` : "Loading…"}
        actions={
          <>
            <Button
              variant="secondary"
              disabled={!data || data.items.length === 0}
              onClick={() => {
                if (!data || data.items.length === 0) return;
                const label = VIEWS.find((v) => v.key === view)?.label ?? view;
                downloadCsv(`inventory_${view}_${fileStamp()}.csv`, INVENTORY_COLS, data.items);
                toast({ tone: "good", title: "Inventory exported", message: `${data.items.length} lots (${label}) saved as CSV.` });
              }}
            >
              <Download size={15} strokeWidth={1.75} />
              Export CSV
            </Button>
            <Button
              variant="secondary"
              onClick={() => toast({ tone: "info", title: "Receive stock", message: "Open a receiving line against a PO or 856 ASN to add lots." })}
            >
              <Plus size={15} strokeWidth={1.75} />
              Add / receive
            </Button>
          </>
        }
      />

      {/* filter bar */}
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        {VIEWS.map((v) => (
          <button
            key={v.key}
            onClick={() => setView(v.key)}
            className={
              "h-[30px] px-2.5 rounded-sm border text-[12px] font-semibold " +
              (view === v.key
                ? "border-brand-400 text-brand-800 bg-brand-50"
                : "border-border text-ink-muted bg-surface hover:bg-surface-2")
            }
          >
            {v.label}
          </button>
        ))}
        <div className="flex items-center gap-2 h-[30px] px-2.5 bg-surface border border-border rounded-sm text-ink-subtle ml-1">
          <Search size={14} strokeWidth={1.75} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && setCommittedQ(q)}
            placeholder="Search item, NDC, lot…"
            aria-label="Search inventory"
            className="bg-transparent text-[12px] text-ink outline-none w-[160px] placeholder:text-ink-subtle"
          />
        </div>
        <div className="flex-1" />
        <div className="inline-flex border border-border-strong rounded-sm overflow-hidden">
          <button
            onClick={() => setDense(false)}
            className={"h-[30px] px-3 text-[12px] font-semibold border-r border-border " + (!dense ? "bg-brand-100 text-brand-800" : "bg-surface text-ink-muted")}
          >
            Comfortable
          </button>
          <button
            onClick={() => setDense(true)}
            className={"h-[30px] px-3 text-[12px] font-semibold " + (dense ? "bg-brand-100 text-brand-800" : "bg-surface text-ink-muted")}
          >
            Dense
          </button>
        </div>
      </div>

      {/* table */}
      <div className="bg-surface border border-border rounded-md overflow-hidden">
        {error ? (
          <div className="p-6 text-[13px] text-critical">{error}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr>
                  {["Item", "NDC", "Lot", "Expiry", "On hand", "Location", "Funding", "Status"].map((h, i) => (
                    <th
                      key={h}
                      className={
                        "bg-surface-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-muted px-3 py-2.5 border-b border-border whitespace-nowrap " +
                        (i === 4 ? "text-right" : "text-left")
                      }
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading && !data ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={8} className="px-3 py-2 border-b border-border">
                        <div className="h-4 bg-surface-2 rounded-sm animate-pulse" />
                      </td>
                    </tr>
                  ))
                ) : data && data.items.length > 0 ? (
                  data.items.map((row) => {
                    const muted = row.lotStatus === "recalled" || row.lotStatus === "quarantined" || row.lotStatus === "expired";
                    return (
                      <tr key={row.id} className="hover:bg-surface-2">
                        <td className={`px-3 ${cellY} border-b border-border`} style={railStyle(row)}>
                          <div className={"font-semibold flex items-center gap-1.5 " + (muted ? "text-ink-muted" : "text-ink")}>
                            {row.controlledSchedule && <Lock size={12} strokeWidth={2} className="text-ink shrink-0" />}
                            {row.itemName}
                          </div>
                          <div className="text-ink-subtle text-[12px]">
                            {CATEGORY[row.category]}
                            {row.controlledSchedule ? ` · Schedule ${row.controlledSchedule.replace("C", "")}` : ""}
                          </div>
                        </td>
                        <td className={`px-3 ${cellY} border-b border-border font-mono text-[12px] ${muted ? "text-ink-subtle" : ""}`}>{row.ndc ?? "—"}</td>
                        <td className={`px-3 ${cellY} border-b border-border font-mono text-[12px]`}>
                          <span className={row.lotStatus === "expired" || row.daysToExpiry < 0 ? "line-through decoration-critical" : ""}>{row.lot}</span>
                        </td>
                        <td className={`px-3 ${cellY} border-b border-border font-mono text-[12px]`}>{monthYear(row.expiry)}</td>
                        <td className={`px-3 ${cellY} border-b border-border text-right tabular ${row.onHand === 0 ? "text-ink-subtle" : ""}`}>{row.onHand}</td>
                        <td className={`px-3 ${cellY} border-b border-border whitespace-nowrap`}>{row.location}</td>
                        <td className={`px-3 ${cellY} border-b border-border`}>
                          <FundingChip funding={row.funding} />
                        </td>
                        <td className={`px-3 ${cellY} border-b border-border`}>
                          <StatusCell row={row} />
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="px-3 py-8 text-center text-ink-muted text-[13px]">
                      No lots match this view.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-[12px] text-ink-subtle mt-2.5">
        Row rails: <span className="text-critical">red</span> = quarantined / recalled / expired (blocked from dispensing) ·{" "}
        <span className="text-ink">slate</span> = controlled substance. Funding is a category (brand tint / neutral), never colored good/bad.
      </p>
    </div>
  );
}
