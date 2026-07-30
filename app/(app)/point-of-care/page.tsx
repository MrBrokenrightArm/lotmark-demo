"use client";

import { useEffect, useRef, useState } from "react";
import { Activity, Boxes, Check, FileCode2, FileText, ScanLine, TriangleAlert } from "lucide-react";
import { api, ApiError } from "@/lib/api/client";
import { useRevalidate } from "@/lib/demo/bus";
import { DEMO_BARCODE, DEMO_CONTEXT } from "@/lib/demo/fixtures";
import type { AdministrationResult, ScanResult, WriteBackTarget } from "@/lib/api/types";
import { Button } from "@/components/ui/Button";
import {
  Card, CardHeader, FundingChip, PageHeader, StatusPill, Stepper, type Step,
} from "@/components/ui/primitives";
import { MessageDrawer, type MessageDrawerProps } from "@/components/demo/MessageDrawer";
import { buildFhirImmunization, buildHl7Vxu, type AdminMsgArgs } from "@/lib/demo/messages";

type DrawerState = Omit<MessageDrawerProps, "open" | "onClose">;

function monthYear(iso: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-US", { month: "short", year: "numeric" });
}
function errMsg(e: unknown) {
  return e instanceof ApiError ? e.problem.detail || e.problem.title : "Something went wrong. Try again.";
}

const WB_ICON = { inventory: Boxes, ehr: FileText, iis: Activity } as const;

// Short vaccine family off the CVX so the scan card agrees with the CVX rendered
// in the interop message (was hardcoded "Influenza", wrong for e.g. the MMR lot).
const VAX_FAMILY: Record<string, string> = {
  "150": "Influenza", "140": "Influenza", "03": "MMR", "115": "Tdap", "165": "HPV", "208": "COVID-19",
};

function WriteBackRow({ wb, onView }: { wb: WriteBackTarget; onView?: () => void }) {
  const Icon = WB_ICON[wb.target];
  return (
    <div className="flex items-center gap-3 px-3.5 py-3 border border-border rounded-md bg-surface">
      <div className="w-[30px] h-[30px] rounded-sm grid place-items-center bg-surface-2 shrink-0 text-ink-muted">
        <Icon size={16} strokeWidth={1.75} />
      </div>
      <div className="min-w-0">
        <div className="font-semibold text-[13px]">{wb.label}</div>
        <div className="text-[12px] text-ink-subtle truncate">{wb.detail}</div>
      </div>
      <div className="ml-auto flex items-center gap-3 shrink-0">
        {wb.state === "ack" && <StatusPill tone="good">{wb.message ?? "Accepted"}</StatusPill>}
        {wb.state === "nack" && <StatusPill tone="critical">{wb.message ?? "Rejected"}</StatusPill>}
        {wb.state === "pending" && (
          <span className="inline-flex items-center gap-1.5 text-info text-[11px] font-semibold">
            <span className="lm-spin" />
            {wb.message ?? "Sending…"}
          </span>
        )}
        {wb.state === "ready" && (
          <StatusPill tone="neutral" dot={false}>
            Ready
          </StatusPill>
        )}
        {onView && (
          <button
            type="button"
            onClick={onView}
            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-brand-700 hover:text-brand-800 whitespace-nowrap"
          >
            <FileCode2 size={13} strokeWidth={2} />
            Message
          </button>
        )}
      </div>
    </div>
  );
}

export default function PointOfCarePage() {
  const [barcode, setBarcode] = useState(DEMO_BARCODE);
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [dose, setDose] = useState(0.5);
  const [admin, setAdmin] = useState<AdministrationResult | null>(null);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<DrawerState | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const rev = useRevalidate();

  useEffect(() => () => {
    if (pollRef.current) clearInterval(pollRef.current);
  }, []);

  // Re-resolve the currently-shown lot when the presenter changes demo state
  // (e.g. injects a recall) so the safety guard reflects it live.
  useEffect(() => {
    if (rev === 0 || !scan || admin) return;
    let cancelled = false;
    api.scan({ barcode }).then((r) => !cancelled && setScan(r)).catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rev]);

  async function handleScan() {
    setError(null);
    setScanning(true);
    setAdmin(null);
    if (pollRef.current) clearInterval(pollRef.current);
    try {
      const r = await api.scan({ barcode });
      setScan(r);
      if (r.defaultDoseMl) setDose(r.defaultDoseMl);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setScanning(false);
    }
  }

  async function handleAdminister() {
    if (!scan || !scan.valid) return;
    setError(null);
    setBusy(true);
    try {
      const created = await api.administer({
        itemId: scan.itemId,
        lot: scan.lot,
        bin: scan.bin,
        patientRef: DEMO_CONTEXT.patientRef,
        encounterRef: DEMO_CONTEXT.encounterRef,
        site: DEMO_CONTEXT.site,
        route: DEMO_CONTEXT.route,
        doseMl: dose,
        performer: DEMO_CONTEXT.performer,
        vfcEligibility: DEMO_CONTEXT.vfcEligibility,
        funding: scan.funding,
      });
      setAdmin(created);
      pollRef.current = setInterval(async () => {
        try {
          const updated = await api.getAdministration(created.id);
          setAdmin(updated);
          if (updated.settled && pollRef.current) {
            clearInterval(pollRef.current);
            pollRef.current = null;
          }
        } catch {
          /* transient — keep polling */
        }
      }, 500);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const hasScan = !!scan;
  const hasAdmin = !!admin;
  const settled = !!admin?.settled;
  const active = !hasScan ? 0 : !scan!.valid ? 1 : !hasAdmin ? 3 : !settled ? 4 : 5;
  const steps: Step[] = ["Scan", "Verify lot", "Patient & eligibility", "Administer", "Write-back"].map(
    (label, i) => ({ label, state: i < active ? "done" : i === active ? "current" : "upcoming" }),
  );

  const adminLabel = admin
    ? settled
      ? "Recorded"
      : "Recording…"
    : busy
      ? "Recording…"
      : "Administer & record dose";

  // "View message" opens the actual interop payload for a write-back lane — the
  // EHR lane renders FHIR (Oracle) or VXU (Epic) per the connector rail baked
  // into wb.detail; the IIS lane always renders the registry VXU^V04.
  function viewFor(wb: WriteBackTarget): (() => void) | undefined {
    if (!scan || !admin || wb.target === "inventory") return undefined;
    const args: AdminMsgArgs = {
      scan, ctx: DEMO_CONTEXT, doseMl: admin.doseMl, createdAtIso: admin.createdAt, adminId: admin.id,
    };
    if (wb.target === "ehr") {
      const isFhir = wb.detail.includes("FHIR");
      return () =>
        setDrawer(
          isFhir
            ? {
                title: "EHR · Immunization",
                subtitle: "Oracle Health · FHIR R4 · Immunization create",
                transport: "HTTPS · FHIR R4",
                direction: "outbound",
                docs: [{ id: "fhir", label: "FHIR R4 Immunization", lang: "json", body: buildFhirImmunization(args) }],
              }
            : {
                title: "EHR · Immunization",
                subtitle: "Epic Bridges · HL7 v2 · VXU^V04",
                transport: "MLLP · HL7 v2.5.1",
                direction: "outbound",
                docs: [{ id: "vxu-epic", label: "HL7 v2 VXU^V04", lang: "hl7", body: buildHl7Vxu(args, "epic") }],
              },
        );
    }
    // iis
    return () =>
      setDrawer({
        title: "State IIS · registry",
        subtitle: "NCIR · HL7 v2 · VXU^V04 — RXA lot / dose / NDC",
        transport: "SOAP · HL7 v2.5.1",
        direction: "outbound",
        docs: [{ id: "vxu-iis", label: "HL7 v2 VXU^V04", lang: "hl7", body: buildHl7Vxu(args, "ncir") }],
      });
  }

  return (
    <div>
      <PageHeader
        title="Point of care"
        subtitle="Scan a vaccine or medication at administration — Lotmark records the dose, decrements the correct bin, and writes back."
      />

      <Stepper steps={steps} className="mb-4" />

      {error && (
        <div className="flex items-start gap-3 border border-critical bg-critical-fill rounded-md px-4 py-3 mb-4 text-[13px] text-critical">
          <TriangleAlert size={18} strokeWidth={1.9} className="shrink-0 mt-0.5" />
          <div>{error}</div>
        </div>
      )}

      <div className="grid lg:grid-cols-[1.3fr_1fr] gap-[18px] items-start">
        {/* -------- left column -------- */}
        <div className="grid gap-3.5">
          <div className="flex items-center gap-3">
            <div className="flex-1 flex items-center gap-3 bg-surface-sunken border border-dashed border-border-strong rounded-md px-4 py-3.5">
              <ScanLine size={26} strokeWidth={1.75} className="text-brand-600 shrink-0" />
              <input
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleScan()}
                aria-label="Barcode"
                spellCheck={false}
                className="flex-1 bg-transparent font-mono text-[13px] text-ink outline-none placeholder:text-ink-subtle"
                placeholder="Scan or type a GS1 / NDC / lot code…"
              />
            </div>
            <Button variant="secondary" onClick={handleScan} disabled={scanning}>
              {scanning ? "Resolving…" : "Scan"}
            </Button>
          </div>

          {scan && (
            <div
              className={
                "flex items-start gap-3 rounded-md px-3.5 py-3 border " +
                (scan.valid ? "border-good bg-good-fill" : "border-critical bg-critical-fill")
              }
            >
              {scan.valid ? (
                <Check size={20} strokeWidth={2} className="text-good shrink-0 mt-0.5" />
              ) : (
                <TriangleAlert size={20} strokeWidth={1.9} className="text-critical shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0">
                <div className="font-bold flex items-center gap-2 flex-wrap">
                  {scan.itemName}
                  {scan.category === "vaccine" && scan.cvx && VAX_FAMILY[scan.cvx] && (
                    <span className="text-ink-muted font-normal text-[13px]">· {VAX_FAMILY[scan.cvx]}</span>
                  )}
                  {scan.valid ? (
                    <StatusPill tone="good">Valid</StatusPill>
                  ) : (
                    <StatusPill tone="critical">Blocked</StatusPill>
                  )}
                </div>
                <dl className="grid grid-cols-[130px_1fr] gap-x-3 gap-y-1.5 text-[13px] mt-1.5">
                  <dt className="text-ink-subtle">NDC</dt>
                  <dd className="font-mono">{scan.ndc ?? "—"}</dd>
                  <dt className="text-ink-subtle">Lot / expiry</dt>
                  <dd>
                    <span className="font-mono">{scan.lot || "—"}</span> · exp{" "}
                    <span className="font-mono">{monthYear(scan.expiry)}</span>
                  </dd>
                  <dt className="text-ink-subtle">Bin (FEFO)</dt>
                  <dd className="flex items-center gap-2">
                    {scan.bin || "—"} <FundingChip funding={scan.funding} />
                  </dd>
                  <dt className="text-ink-subtle">CVX / MVX</dt>
                  <dd className="font-mono">
                    {scan.cvx ?? "—"} / {scan.mvx ?? "—"}
                  </dd>
                </dl>
              </div>
            </div>
          )}

          {scan && scan.blockers.length > 0 && (
            <div className="flex gap-2.5 items-start px-3.5 py-3 border border-critical bg-critical-fill rounded-md text-[12.5px] text-critical">
              <TriangleAlert size={17} strokeWidth={1.9} className="shrink-0 mt-0.5" />
              <div>
                <strong>Cannot administer.</strong> {scan.blockers.join(" ")}
              </div>
            </div>
          )}
          {scan && scan.valid && scan.warnings.length > 0 && (
            <div className="flex gap-2.5 items-start px-3.5 py-3 border border-warning bg-warning-fill rounded-md text-[12.5px] text-warning">
              <TriangleAlert size={17} strokeWidth={1.9} className="shrink-0 mt-0.5" />
              <div>{scan.warnings.join(" ")}</div>
            </div>
          )}

          {scan && scan.valid && (
            <Card className="p-4">
              <CardHeader title="Patient & eligibility" right={<StatusPill tone="neutral" dot={false}>Encounter {DEMO_CONTEXT.encounterDisplay}</StatusPill>} />
              <dl className="grid grid-cols-[130px_1fr] gap-x-3 gap-y-1.5 text-[13px]">
                <dt className="text-ink-subtle">Patient</dt>
                <dd>
                  {DEMO_CONTEXT.patientDisplay}{" "}
                  <span className="text-ink-subtle">
                    · DOB {DEMO_CONTEXT.patientDob} · MRN {DEMO_CONTEXT.patientMrnMasked}
                  </span>
                </dd>
                <dt className="text-ink-subtle">VFC eligibility</dt>
                <dd>
                  {DEMO_CONTEXT.vfcEligibility} → <FundingChip funding={scan.funding} />
                </dd>
                <dt className="text-ink-subtle">Site / route / dose</dt>
                <dd className="flex items-center gap-2">
                  {DEMO_CONTEXT.site} · {DEMO_CONTEXT.route} ·
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={dose}
                    onChange={(e) => setDose(parseFloat(e.target.value) || 0)}
                    className="w-16 font-mono bg-surface border border-border-strong rounded-sm px-2 h-7 text-[13px] outline-none focus-visible:border-brand-500"
                    aria-label="Dose in mL"
                  />
                  <span className="text-ink-subtle">mL</span>
                </dd>
                <dt className="text-ink-subtle">Administered by</dt>
                <dd>{DEMO_CONTEXT.performer}</dd>
              </dl>
            </Card>
          )}
        </div>

        {/* -------- right column -------- */}
        <div className="grid gap-3.5">
          <Card className="p-4">
            <CardHeader title="Confirm & record" />
            <p className="text-[13px] text-ink-subtle mt-0 mb-2">
              One action decrements the {scan?.funding === "VFC_PUBLIC" ? "Public VFC" : "selected"} bin by 1 dose and writes the
              administration to the EHR and the state registry.
            </p>
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={handleAdminister}
              disabled={!scan || !scan.valid || busy || !!admin}
            >
              {settled && <Check size={16} strokeWidth={2} />}
              {adminLabel}
            </Button>
          </Card>

          <Card className="p-4">
            <CardHeader
              title="Write-back"
              right={
                <span className="lm-sim font-mono text-[10px] font-semibold tracking-wide text-info bg-info-fill px-1.5 py-0.5 rounded-[3px]">
                  SIM
                </span>
              }
            />
            {admin ? (
              <div className="flex flex-col gap-2">
                {admin.writeBacks.map((wb) => (
                  <WriteBackRow key={wb.target} wb={wb} onView={viewFor(wb)} />
                ))}
                <p className="text-[12px] text-ink-subtle mt-2">
                  {settled
                    ? "Dose recorded. Inventory, EHR, and registry are in sync."
                    : `Posting to ${
                        admin.writeBacks.find((w) => w.target === "ehr")?.detail.includes("FHIR")
                          ? "Oracle Health (FHIR R4)"
                          : "Epic (HL7 v2)"
                      } and the state registry…`}
                </p>
              </div>
            ) : (
              <p className="text-[12px] text-ink-subtle">
                Awaiting confirmation. On administer, the write-backs resolve independently over the bus.
              </p>
            )}
          </Card>
        </div>
      </div>

      <MessageDrawer open={!!drawer} onClose={() => setDrawer(null)} {...(drawer ?? { title: "", docs: [] })} />
    </div>
  );
}
