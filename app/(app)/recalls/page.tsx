"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { TriangleAlert, ShieldAlert, FileCode2 } from "lucide-react";
import { api, ApiError } from "@/lib/api/client";
import { useRevalidate } from "@/lib/demo/bus";
import type { MatchConfidence, Recall, RecallListResponse } from "@/lib/api/types";
import { Button } from "@/components/ui/Button";
import { Card, PageHeader, StatusPill } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";
import { MessageDrawer, type MessageDrawerProps } from "@/components/demo/MessageDrawer";
import { buildOpenFdaEnforcement } from "@/lib/demo/messages";

type DrawerState = Omit<MessageDrawerProps, "open" | "onClose">;

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("en-US", { day: "2-digit", month: "short", year: "numeric" });
}
const CONFIDENCE: Record<MatchConfidence, string> = {
  exact: "Exact",
  review: "Needs review",
  triage: "Manual triage",
};

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <div className="text-[11px] font-semibold tracking-[0.04em] uppercase text-ink-subtle">{label}</div>
      <div className="font-display font-semibold text-[18px] mt-0.5">{value}</div>
    </div>
  );
}

function RecallBlock({ recall, onViewSource }: { recall: Recall; onViewSource: () => void }) {
  const { toast } = useToast();
  const shortName = recall.productDescription.split(" (")[0];
  // Devices are matched on their UDI-DI (a GS1 GTIN), not an NDC.
  const matchBasis = recall.source.toLowerCase().includes("device") ? "UDI-DI + lot" : "NDC + lot";
  const qty = recall.onHandQuarantined;
  return (
    <div className="mb-6">
      {/* banner */}
      <div className="flex items-start gap-3 border border-critical bg-critical-fill rounded-md px-4 py-3.5 mb-4">
        <TriangleAlert size={20} strokeWidth={1.9} className="text-critical shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <h3 className="text-[14px] font-bold text-critical">
            {recall.classification} recall matched · {shortName}
          </h3>
          <p className="text-[13px] text-ink-muted mt-1">
            FDA recall <span className="font-mono">{recall.recallNumber}</span> · initiated {fmtDate(recall.initiatedDate)} ·{" "}
            {recall.reason} Lotmark matched lot <span className="font-mono">{recall.quarantinedLots[0]?.lot}</span> to on-hand
            stock and {recall.exposedPatients.length} administered dose
            {recall.exposedPatients.length === 1 ? "" : "s"}.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-7 gap-y-3 mt-3">
            <Stat label="Classification" value={<span className="text-critical">{recall.classification}</span>} />
            <Stat
              label="On-hand quarantined"
              value={
                <>
                  {recall.onHandQuarantined} <small className="font-sans text-[11px] text-ink-muted font-medium">doses · auto</small>
                </>
              }
            />
            <Stat label="Patients exposed" value={<span className="text-critical">{recall.exposedPatients.length}</span>} />
            <Stat
              label="Match confidence"
              value={
                <>
                  {CONFIDENCE[recall.matchConfidence]}{" "}
                  <small className="font-sans text-[11px] text-ink-muted font-medium">{matchBasis}</small>
                </>
              }
            />
          </div>
        </div>
      </div>

      {/* detail columns */}
      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-4 items-start">
        {/* quarantined lots */}
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-border">
            <h3 className="text-[15px] font-semibold">Quarantined lots</h3>
            <StatusPill tone="critical">Dispensing blocked</StatusPill>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr>
                  {["Item / lot", "NDC", "Qty", "Was in", "Action"].map((h, i) => (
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
                {recall.quarantinedLots.map((l) => (
                  <tr key={l.lot} className="hover:bg-surface-2">
                    <td className="px-3 py-2.5 border-b border-border" style={{ boxShadow: "inset 3px 0 0 var(--critical)" }}>
                      <div className="font-semibold text-ink-muted">{l.itemName}</div>
                      <div className="font-mono text-[12px] text-ink-subtle">{l.lot}</div>
                    </td>
                    <td className="px-3 py-2.5 border-b border-border font-mono text-[12px]">{l.ndc ?? "—"}</td>
                    <td className="px-3 py-2.5 border-b border-border text-right tabular">{l.qty}</td>
                    <td className="px-3 py-2.5 border-b border-border whitespace-nowrap">{l.location}</td>
                    <td className="px-3 py-2.5 border-b border-border">
                      <StatusPill tone="critical">Recall Hold</StatusPill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-2 px-4 py-3 border-t border-border">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => toast({ tone: "good", title: "Return label queued", message: `${qty} units of ${shortName} · sent to the label printer.` })}
            >
              Print return label
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => toast({ tone: "info", title: "Supplier RMA drafted", message: `Return authorization drafted for ${recall.recallingFirm}.` })}
            >
              Draft supplier RMA
            </Button>
            <Button variant="ghost" size="sm" className="ml-auto" onClick={onViewSource}>
              <FileCode2 size={14} strokeWidth={2} />
              View openFDA record
            </Button>
          </div>
        </Card>

        {/* patient exposure */}
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-border">
            <h3 className="text-[15px] font-semibold">Patient exposure</h3>
            <StatusPill tone="critical">
              <ShieldAlert size={12} strokeWidth={1.9} />
              Clinician review
            </StatusPill>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr>
                  {["Patient", "Given", "Encounter", "Follow-up"].map((h) => (
                    <th key={h} className="bg-surface-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-muted px-3 py-2.5 border-b border-border text-left whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recall.exposedPatients.map((p) => (
                  <tr key={p.encounterRef} className="hover:bg-surface-2">
                    <td className="px-3 py-2.5 border-b border-border">
                      <div className="font-semibold">{p.patientDisplay}</div>
                      <div className="text-ink-subtle text-[12px]">MRN {p.mrnMasked}</div>
                    </td>
                    <td className="px-3 py-2.5 border-b border-border font-mono text-[12px]">{fmtDate(p.givenDate)}</td>
                    <td className="px-3 py-2.5 border-b border-border font-mono text-[12px]">{p.encounterRef}</td>
                    <td className="px-3 py-2.5 border-b border-border">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toast({ tone: "good", title: "Care team notified", message: `${p.patientDisplay} flagged to the clinician review queue.` })}
                      >
                        Notify care team
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[12px] text-ink-subtle px-4 py-3 border-t border-border">
            Exposure is surfaced to a clinician queue — Lotmark never auto-acts on the patient record. Matched via the
            administration ledger.
          </p>
        </Card>
      </div>
    </div>
  );
}

export default function RecallsPage() {
  const [data, setData] = useState<RecallListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<DrawerState | null>(null);

  const rev = useRevalidate();

  function viewSource(recall: Recall) {
    const isDevice = recall.source.toLowerCase().includes("device");
    setDrawer({
      title: `openFDA · ${isDevice ? "device" : "drug"} enforcement`,
      subtitle: `${recall.recallNumber} · ${recall.classification} · matched ${recall.source}`,
      transport: "HTTPS · openFDA JSON",
      direction: "inbound",
      docs: [{ id: "openfda", label: `openFDA ${isDevice ? "device" : "drug"} enforcement`, lang: "json", body: buildOpenFdaEnforcement(recall) }],
      footnote: "Representative openFDA enforcement record — the shape Lotmark's recall watcher ingests and matches against on-hand lots. Fabricated recall; synthetic firm and identifiers.",
    });
  }

  useEffect(() => {
    let cancelled = false;
    api
      .listRecalls()
      .then((r) => !cancelled && setData(r))
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.problem.detail || e.problem.title : "Failed to load recalls."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [rev]);

  const open = data?.recalls.filter((r) => r.status === "open") ?? [];

  return (
    <div>
      <PageHeader
        title="Recalls & alerts"
        subtitle="openFDA drug + device enforcement matched against on-hand and administered lots"
        actions={
          <span className="lm-sim self-center font-mono text-[10px] font-semibold tracking-wide text-info bg-info-fill px-2 py-1 rounded-[3px]">
            openFDA · SIM
          </span>
        }
      />

      {loading && !data ? (
        <Card className="p-8 text-ink-muted text-[13px]">Checking openFDA…</Card>
      ) : error ? (
        <Card className="p-6 text-critical text-[13px]">{error}</Card>
      ) : open.length === 0 ? (
        <Card className="p-8 text-[13px]">
          <div className="font-semibold text-ink">No recalls matched.</div>
          <p className="text-ink-muted mt-1">Lotmark checks openFDA drug and device enforcement daily; the last sweep was 2h ago.</p>
        </Card>
      ) : (
        <>
          {data && data.triageCount > 0 && (
            <div className="mb-4">
              <StatusPill tone="warning">{data.triageCount} lower-confidence matches awaiting triage</StatusPill>
            </div>
          )}
          {open.map((r) => (
            <RecallBlock key={r.id} recall={r} onViewSource={() => viewSource(r)} />
          ))}
        </>
      )}

      <MessageDrawer open={!!drawer} onClose={() => setDrawer(null)} {...(drawer ?? { title: "", docs: [] })} />
    </div>
  );
}
