"use client";

import { useEffect, useState } from "react";
import { ArrowRight, ArrowLeft, Truck, FileText, FileCode2 } from "lucide-react";
import { api, ApiError } from "@/lib/api/client";
import { useRevalidate, emitDemoChanged } from "@/lib/demo/bus";
import type { EdiTxn, PoLine, ProcurementResponse, PurchaseOrder } from "@/lib/api/types";
import { Button } from "@/components/ui/Button";
import { Card, PageHeader, StatusPill, Stepper, type Step } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";
import { MessageDrawer, type MessageDrawerProps } from "@/components/demo/MessageDrawer";
import { buildEdi } from "@/lib/demo/messages";
import { saveText } from "@/lib/export/csv";

type DrawerState = Omit<MessageDrawerProps, "open" | "onClose">;
const EDI_SETS = ["850", "855", "856", "810"] as const;
const isEdiSet = (s: string): s is (typeof EDI_SETS)[number] => (EDI_SETS as readonly string[]).includes(s);

function ediDrawer(t: EdiTxn, order: PurchaseOrder): DrawerState | null {
  if (!isEdiSet(t.set)) return null;
  return {
    title: `EDI ${t.set} · ${t.name}`,
    subtitle: `${order.supplier} · via ${order.transport} · ${t.direction === "out" ? "outbound to supplier" : "inbound from supplier"}`,
    transport: "AS2 · X12 004010",
    direction: t.direction === "out" ? "outbound" : "inbound",
    docs: [{ id: t.set, label: `X12 ${t.set}`, lang: "x12", body: buildEdi(t.set, order) }],
    footnote: "Representative X12 envelope — the transaction set Lotmark exchanges with the distributor over GHX. Synthetic identifiers; no real pricing.",
  };
}

const STAGES = ["sent", "acknowledged", "asn", "received", "invoiced"] as const;
const STEP_LABELS = ["850 sent", "855 acknowledged", "856 ASN", "Received", "810 invoice"];

function monthYear(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-US", { month: "short", year: "numeric" });
}
function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("en-US", { day: "2-digit", month: "short", year: "numeric" });
}

function LineStatus({ line }: { line: PoLine }) {
  if (line.status === "received") return <StatusPill tone="good">Received</StatusPill>;
  if (line.status === "backordered")
    return <StatusPill tone="warning">{line.ordered - line.acknowledged} backordered</StatusPill>;
  return <StatusPill tone="info">Shipped</StatusPill>;
}

const TXN_ICON = { "850": ArrowRight, "855": ArrowLeft, "856": Truck, "810": FileText, "832": FileText, "846": FileText } as const;

function TxnStatus({ t }: { t: EdiTxn }) {
  if (t.status === "sent") return <StatusPill tone="good">Sent</StatusPill>;
  if (t.status === "received") return <StatusPill tone="good">Received</StatusPill>;
  if (t.status === "in-transit")
    return (
      <span className="inline-flex items-center gap-1.5 text-info text-[11px] font-semibold">
        <span className="lm-spin" />
        In transit
      </span>
    );
  return (
    <StatusPill tone="neutral" dot={false}>
      Pending
    </StatusPill>
  );
}

export default function ProcurementPage() {
  const [data, setData] = useState<ProcurementResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [receiving, setReceiving] = useState(false);
  const [drawer, setDrawer] = useState<DrawerState | null>(null);

  const rev = useRevalidate();
  const { toast } = useToast();

  // "Receive against ASN" is genuinely functional in the demo: it drives the
  // shipment-received state, so the EDI stepper advances to Received/Invoiced,
  // the 810 3-way-matches, and the +120 flu lot lands in inventory — the same
  // beat the presenter panel's "Receive shipment" fires, from the clinical UI.
  async function receiveAgainstAsn() {
    if (data?.order.stage === "received") {
      toast({ tone: "neutral", title: "Already received", message: "This PO's 856 ASN has already been received." });
      return;
    }
    setReceiving(true);
    try {
      await api.demoControl({ action: "receive-shipment" });
      emitDemoChanged();
      toast({ tone: "good", title: "Receipt drafted from ASN", message: "Purchase Receipt created from the 856 lots + expiry; 810 3-way matched." });
    } catch {
      toast({ tone: "critical", title: "Receive failed", message: "Could not receive against the ASN." });
    } finally {
      setReceiving(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    api
      .getProcurement()
      .then((r) => !cancelled && setData(r))
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.problem.detail || e.problem.title : "Failed to load procurement."));
    return () => {
      cancelled = true;
    };
  }, [rev]);

  const o = data?.order;
  const stageIdx = o ? STAGES.indexOf(o.stage as (typeof STAGES)[number]) : -1;
  const steps: Step[] = STEP_LABELS.map((label, i) => ({
    label,
    state: i < stageIdx ? "done" : i === stageIdx ? "current" : "upcoming",
  }));

  return (
    <div>
      <PageHeader
        title={o ? `Purchase order · ${o.id}` : "Procurement"}
        subtitle={
          o
            ? `${o.supplier} · via ${o.transport} · created ${fmtDate(o.createdDate)} · ${o.terms} · 1 of ${data?.openCount} open`
            : "Loading…"
        }
        actions={
          <>
            <Button
              variant="secondary"
              disabled={!o}
              onClick={() => {
                if (!o) return;
                const name = `${o.id}_850.edi`;
                saveText(name, "text/plain", buildEdi("850", o));
                toast({ tone: "good", title: "850 downloaded", message: `EDI 850 X12 envelope saved as ${name}.` });
              }}
            >
              Download 850
            </Button>
            <Button
              variant="primary"
              onClick={receiveAgainstAsn}
              disabled={receiving || o?.stage === "received"}
            >
              {o?.stage === "received" ? "Received" : receiving ? "Receiving…" : "Receive against ASN"}
            </Button>
          </>
        }
      />

      {error && <Card className="p-6 text-critical text-[13px] mb-4">{error}</Card>}

      {o && (
        <>
          <div className="max-w-[680px] mb-5">
            <div className="flex items-center gap-2 mb-1">
              <span className="lm-sim font-mono text-[10px] font-semibold tracking-wide text-info bg-info-fill px-1.5 py-0.5 rounded-[3px]">SIM</span>
              <span className="text-[12px] text-ink-subtle">EDI lifecycle</span>
            </div>
            <Card className="p-4">
              <Stepper steps={steps} />
            </Card>
          </div>

          <div className="grid lg:grid-cols-[1.5fr_1fr] gap-4 items-start">
            {/* line items */}
            <Card className="overflow-hidden p-0">
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-border">
                <h3 className="text-[15px] font-semibold">Line items</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[13px] border-collapse">
                  <thead>
                    <tr>
                      {["Item", "NDC", "Ordered", "Ack", "ASN lot / exp", "Unit", "Status"].map((h, i) => (
                        <th
                          key={h}
                          className={
                            "bg-surface-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-muted px-3 py-2.5 border-b border-border whitespace-nowrap " +
                            (i === 2 || i === 3 || i === 5 ? "text-right" : "text-left")
                          }
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {o.lines.map((l) => (
                      <tr key={l.itemName} className="hover:bg-surface-2">
                        <td className="px-3 py-2.5 border-b border-border font-semibold">{l.itemName}</td>
                        <td className="px-3 py-2.5 border-b border-border font-mono text-[12px]">{l.ndc ?? "—"}</td>
                        <td className="px-3 py-2.5 border-b border-border text-right tabular">{l.ordered}</td>
                        <td
                          className="px-3 py-2.5 border-b border-border text-right tabular"
                          style={l.acknowledged < l.ordered ? { color: "var(--warning)", fontWeight: 600 } : undefined}
                        >
                          {l.acknowledged}
                        </td>
                        <td className="px-3 py-2.5 border-b border-border font-mono text-[12px] whitespace-nowrap">
                          {l.asnLot ? `${l.asnLot}${l.asnExpiry ? ` · ${monthYear(l.asnExpiry)}` : ""}` : "—"}
                        </td>
                        <td className="px-3 py-2.5 border-b border-border text-right tabular">${l.unitPrice.toFixed(2)}</td>
                        <td className="px-3 py-2.5 border-b border-border">
                          <LineStatus line={l} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between px-4 py-3 border-t border-border text-[13px]">
                <span className="text-ink-subtle">3-way match · PO · ASN · invoice</span>
                <StatusPill tone="info">{o.matchStatus}</StatusPill>
              </div>
            </Card>

            {/* EDI transactions */}
            <Card className="overflow-hidden p-0">
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-border">
                <h3 className="text-[15px] font-semibold">EDI transactions</h3>
                <span className="lm-sim font-mono text-[10px] font-semibold tracking-wide text-info bg-info-fill px-1.5 py-0.5 rounded-[3px]">SIM</span>
              </div>
              <div className="flex flex-col gap-2 p-3.5">
                {o.transactions.map((t) => {
                  const Icon = TXN_ICON[t.set];
                  return (
                    <div key={t.set} className="flex items-center gap-3 px-3.5 py-3 border border-border rounded-md bg-surface">
                      <div className="w-[30px] h-[30px] rounded-sm grid place-items-center bg-surface-2 shrink-0 text-ink-muted">
                        <Icon size={16} strokeWidth={1.75} />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-[13px] font-mono">
                          {t.set} · {t.name}
                        </div>
                        <div className="text-[12px] text-ink-subtle truncate">
                          {t.detail}
                          {t.at !== "—" ? ` · ${t.at}` : ""}
                        </div>
                      </div>
                      <div className="ml-auto shrink-0 flex items-center gap-3">
                        <TxnStatus t={t} />
                        {isEdiSet(t.set) && (
                          <button
                            type="button"
                            onClick={() => setDrawer(ediDrawer(t, o))}
                            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-brand-700 hover:text-brand-800 whitespace-nowrap"
                          >
                            <FileCode2 size={13} strokeWidth={2} />
                            View EDI
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </>
      )}

      <MessageDrawer open={!!drawer} onClose={() => setDrawer(null)} {...(drawer ?? { title: "", docs: [] })} />
    </div>
  );
}
