"use client";

import { useEffect, useState } from "react";
import { Thermometer, TriangleAlert } from "lucide-react";
import { api, ApiError } from "@/lib/api/client";
import { useRevalidate, emitDemoChanged } from "@/lib/demo/bus";
import type { ColdChainExcursion, ColdChainResponse, ColdChainUnit } from "@/lib/api/types";
import { Button } from "@/components/ui/Button";
import { Card, PageHeader, StatusPill } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";
import { TemperatureChart } from "@/components/ui/charts";
import { downloadCsv, fileStamp, type CsvColumn } from "@/lib/export/csv";

const COLD_COLS: CsvColumn<ColdChainUnit>[] = [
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

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
}
function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("en-US", { day: "2-digit", month: "short" });
}

function UnitTile({ u }: { u: ColdChainUnit }) {
  const excursion = u.status === "excursion";
  return (
    <Card className={"p-4" + (excursion ? " !border-critical" : "")}>
      <div className="text-[11px] font-semibold tracking-[0.05em] uppercase text-ink-subtle">
        {u.name} · {u.kind}
      </div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <span
          className="font-display text-[24px] font-bold leading-none tabular"
          style={excursion ? { color: "var(--critical)" } : undefined}
        >
          {u.currentTemp}
          <span className="text-[12px] text-ink-muted font-medium"> °C</span>
        </span>
        {excursion ? (
          <StatusPill tone="critical">
            <TriangleAlert size={12} strokeWidth={1.9} />
            Excursion
          </StatusPill>
        ) : (
          <StatusPill tone="good" subtle>Nominal</StatusPill>
        )}
      </div>
      <div className="mt-2 text-[12px] text-ink-subtle font-mono">
        {excursion ? `peak ${u.peakTemp} · ${u.minutesOut} min out` : `min ${u.min24h} · max ${u.max24h}`}
      </div>
    </Card>
  );
}

function ExcursionDetail({
  ex,
  onDisposition,
}: {
  ex: ColdChainExcursion;
  onDisposition: (kind: "release" | "discard", unitName: string) => void;
}) {
  return (
    <div className="grid lg:grid-cols-[1fr_1fr] gap-4 items-start">
      {/* chart */}
      <Card className="p-4">
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-[15px] font-semibold">{ex.unitName} · last 24 hours</h3>
          <StatusPill tone="neutral" dot={false}>
            <span className="font-mono">{ex.ddlRef}</span>
          </StatusPill>
        </div>
        <TemperatureChart series={ex.series} />
        <p className="text-[12px] text-ink-subtle mt-2">
          Loggers report every 5 min; daily min/max reviewed. An excursion pulses once on state change, then rests.
        </p>
      </Card>

      {/* disposition */}
      <Card className="overflow-hidden p-0">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-border">
          <h3 className="text-[15px] font-semibold">Disposition · affected lots</h3>
          <StatusPill tone="warning">Pending</StatusPill>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px] border-collapse">
            <thead>
              <tr>
                {["Item / lot", "Qty", "State"].map((h, i) => (
                  <th
                    key={h}
                    className={
                      "bg-surface-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-muted px-3 py-2.5 border-b border-border whitespace-nowrap " +
                      (i === 1 ? "text-right" : "text-left")
                    }
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ex.affectedLots.map((l) => (
                <tr key={l.lot} className="hover:bg-surface-2">
                  <td className="px-3 py-2.5 border-b border-border" style={{ boxShadow: "inset 3px 0 0 var(--critical)" }}>
                    <div className="font-semibold text-ink-muted">{l.itemName}</div>
                    <div className="font-mono text-[12px] text-ink-subtle">{l.lot}</div>
                  </td>
                  <td className="px-3 py-2.5 border-b border-border text-right tabular">{l.qty}</td>
                  <td className="px-3 py-2.5 border-b border-border">
                    <StatusPill tone="critical">Do not use</StatusPill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 border-t border-border">
          <div className="text-[11px] font-semibold tracking-[0.04em] uppercase text-ink-subtle mb-2">Witnessed disposition</div>
          <div className="flex gap-2.5 mb-3">
            <div className="flex-1 border border-border-strong rounded-sm h-11 flex items-end px-2 py-1 text-[11px] text-ink-subtle">
              R. Alvarez, RN
            </div>
            <div className="flex-1 border border-border-strong rounded-sm h-11 flex items-end px-2 py-1 text-[11px] text-ink-subtle">
              Witness ✎
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="secondary" size="sm" onClick={() => onDisposition("release", ex.unitName)}>Determined usable → release</Button>
            <Button variant="destructive" size="sm" onClick={() => onDisposition("discard", ex.unitName)}>Discard &amp; write off</Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

export default function ColdChainPage() {
  const [data, setData] = useState<ColdChainResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const rev = useRevalidate();
  const { toast } = useToast();

  // Dispositioning the excursion clears it (functional): the DDL unit returns to
  // nominal and the affected-lot quarantine lifts across every screen.
  async function disposition(kind: "release" | "discard", unitName: string) {
    try {
      await api.demoControl({ action: "clear-excursion" });
      emitDemoChanged();
      if (kind === "release")
        toast({ tone: "good", title: "Lots released", message: `${unitName} excursion dispositioned usable; lots returned to available.` });
      else
        toast({ tone: "critical", title: "Lots written off", message: `${unitName} affected lots discarded and written off inventory.` });
    } catch {
      toast({ tone: "critical", title: "Disposition failed", message: "Could not update the excursion." });
    }
  }

  useEffect(() => {
    let cancelled = false;
    api
      .getColdChain()
      .then((r) => !cancelled && setData(r))
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.problem.detail || e.problem.title : "Failed to load cold chain."));
    return () => {
      cancelled = true;
    };
  }, [rev]);

  const excursions = data?.excursions ?? [];

  return (
    <div>
      <PageHeader
        title="Cold chain"
        subtitle={
          data
            ? `${data.units.length} monitored units · continuous DDL logging · refrigerated 2–8 °C · frozen −25 to −15 °C`
            : "Loading…"
        }
        actions={
          <Button
            variant="secondary"
            disabled={!data}
            onClick={() => {
              if (!data) return;
              downloadCsv(`cold_chain_log_${fileStamp()}.csv`, COLD_COLS, data.units);
              toast({ tone: "good", title: "Log exported", message: `${data.units.length} monitored units saved as CSV.` });
            }}
          >
            Export log
          </Button>
        }
      />

      {error && <Card className="p-6 text-critical text-[13px] mb-4">{error}</Card>}

      {/* excursion banners */}
      {excursions.map((ex) => (
        <div key={ex.id} className="flex items-start gap-3 border border-critical bg-critical-fill rounded-md px-4 py-3.5 mb-4">
          <Thermometer size={20} strokeWidth={1.9} className="text-critical shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <h3 className="text-[14px] font-bold text-critical">
              Excursion · {ex.unitName} — {ex.affectedLots.length} lots quarantined
            </h3>
            <p className="text-[13px] text-ink-muted mt-1">
              Rose to <span className="font-mono">{ex.peakTemp} °C</span> for {ex.minutesOut} min ({fmtDate(ex.start)}{" "}
              {fmtTime(ex.start)}–{fmtTime(ex.end)}). Affected lots auto-quarantined and blocked from administration pending a
              viability determination.
            </p>
          </div>
        </div>
      ))}

      {/* unit tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        {(data?.units ?? []).map((u) => (
          <UnitTile key={u.id} u={u} />
        ))}
        {!data &&
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="p-4">
              <div className="h-12 bg-surface-2 rounded-sm animate-pulse" />
            </Card>
          ))}
      </div>

      {/* excursion detail */}
      {excursions.map((ex) => (
        <ExcursionDetail key={ex.id} ex={ex} onDisposition={disposition} />
      ))}
    </div>
  );
}
