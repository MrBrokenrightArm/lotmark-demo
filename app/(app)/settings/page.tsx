"use client";
/* ============================================================================
   Settings — facility profile, the integration rail (EHR / IIS / EDI / openFDA /
   cold-chain loggers), notification rules, and users. The integration statuses
   mirror the demo connector rail; toggles + actions are wired to the toast bus.
   In production these bind to the BFF config service; the layout is identical.
   ============================================================================ */
import { useState } from "react";
import type { ReactNode } from "react";
import {
  Building2, Plug, Bell, Users, FileText, Activity, Truck, Thermometer, ScanLine,
  Check, Pencil, UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, PageHeader, StatusPill } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";

/* ---- section shell ---- */
function Section({ icon, title, desc, children, right }: { icon: ReactNode; title: string; desc?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <Card className="overflow-hidden p-0">
      <div className="flex items-center gap-3 px-4 py-3.5 border-b border-border">
        <span className="w-8 h-8 rounded-md grid place-items-center bg-brand-50 text-brand-700 shrink-0">{icon}</span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[14px] font-semibold leading-tight">{title}</h3>
          {desc && <p className="text-[12px] text-ink-subtle leading-snug mt-0.5">{desc}</p>}
        </div>
        {right}
      </div>
      {children}
    </Card>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-4 py-2.5 border-b border-border last:border-0">
      <span className="text-[12.5px] text-ink-subtle shrink-0">{label}</span>
      <span className={"text-[13px] text-ink font-medium text-right " + (mono ? "font-mono" : "")}>{value}</span>
    </div>
  );
}

/* ---- toggle ---- */
function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      style={{ background: on ? "var(--brand-600)" : "var(--surface-2)", borderColor: on ? "var(--brand-600)" : "var(--border-strong)" }}
      className="relative w-10 h-[22px] rounded-pill border transition-colors shrink-0"
    >
      <span
        className="absolute top-[2px] w-[16px] h-[16px] rounded-full bg-surface transition-[left] shadow-1"
        style={{ left: on ? "20px" : "2px" }}
      />
    </button>
  );
}

/* ---- data ---- */
interface Integration {
  key: string;
  icon: ReactNode;
  name: string;
  detail: string;
  status: { label: string; tone: "good" | "warning" | "info" | "neutral"; subtle?: boolean };
  action: string;
}
const INTEGRATIONS: Integration[] = [
  { key: "ehr", icon: <FileText size={16} strokeWidth={1.75} />, name: "EHR — Oracle Health", detail: "FHIR R4 Immunization create · Epic (HL7 v2 VXU) available", status: { label: "Connected · Sandbox", tone: "good", subtle: true }, action: "Test connection" },
  { key: "iis", icon: <Activity size={16} strokeWidth={1.75} />, name: "State registry (IIS)", detail: "NCIR · North Carolina · VXU^V04 RXA lot/dose/NDC", status: { label: "Connected · Sandbox", tone: "good", subtle: true }, action: "Test connection" },
  { key: "edi", icon: <Truck size={16} strokeWidth={1.75} />, name: "Supplier EDI — McKesson", detail: "via GHX · 850 / 855 / 856 / 810", status: { label: "Connected · Sandbox", tone: "good", subtle: true }, action: "Test connection" },
  { key: "fda", icon: <Activity size={16} strokeWidth={1.75} />, name: "Recall watch — openFDA", detail: "drug + device enforcement · daily sweep", status: { label: "Active · last 2h ago", tone: "info", subtle: true }, action: "Run sweep" },
  { key: "ddl", icon: <Thermometer size={16} strokeWidth={1.75} />, name: "Cold-chain loggers (DDL)", detail: "7 units · continuous temperature logging", status: { label: "7 / 7 online", tone: "good", subtle: true }, action: "Configure" },
  { key: "scan", icon: <ScanLine size={16} strokeWidth={1.75} />, name: "Barcode symbologies", detail: "GS1 element string · HIBC · ISBT-128", status: { label: "Enabled", tone: "neutral", subtle: true }, action: "Configure" },
];

const NOTIFS = [
  { key: "recall", label: "Recall matches", desc: "openFDA drug/device match against on-hand or administered lots", def: true },
  { key: "expiry", label: "Expiry ≤ 90 days", desc: "Short-dated lots entering the FEFO window", def: true },
  { key: "coldchain", label: "Cold-chain excursions", desc: "Any DDL unit out of its target range", def: true },
  { key: "lowstock", label: "Low stock / below par", desc: "Days-of-supply below the reorder point", def: true },
  { key: "csvar", label: "Controlled-substance variance", desc: "Perpetual count variance on a Schedule II–V item", def: true },
  { key: "digest", label: "Daily summary email", desc: "Morning digest of overnight activity", def: false },
];

const USERS = [
  { name: "R. Alvarez, RN", role: "Nurse · administering", active: "active now", tone: "good" as const },
  { name: "M. Okoro, PharmD", role: "Pharmacist · CS custodian", active: "2h ago", tone: "neutral" as const },
  { name: "J. Rivera", role: "Front desk · read-only", active: "yesterday", tone: "neutral" as const },
  { name: "System", role: "Service account · integrations", active: "—", tone: "neutral" as const },
];

export default function SettingsPage() {
  const { toast } = useToast();
  const [notifs, setNotifs] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(NOTIFS.map((n) => [n.key, n.def])),
  );

  function toggleNotif(n: (typeof NOTIFS)[number]) {
    setNotifs((prev) => {
      const next = { ...prev, [n.key]: !prev[n.key] };
      toast({ tone: next[n.key] ? "good" : "neutral", title: next[n.key] ? "Alert enabled" : "Alert muted", message: `${n.label} — ${next[n.key] ? "on" : "off"}.` });
      return next;
    });
  }

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="Facility · integrations · notifications · users"
        actions={
          <span className="lm-sim self-center font-mono text-[10px] font-semibold tracking-wide text-info bg-info-fill px-2 py-1 rounded-[3px]">
            SIM
          </span>
        }
      />

      <div className="grid xl:grid-cols-2 gap-4 items-start">
        {/* facility */}
        <Section
          icon={<Building2 size={16} strokeWidth={1.75} />}
          title="Facility"
          desc="Identifiers used on every order, submission, and report."
          right={
            <Button variant="secondary" size="sm" onClick={() => toast({ tone: "info", title: "Edit facility", message: "Open the facility profile to update identifiers." })}>
              <Pencil size={13} /> Edit
            </Button>
          }
        >
          <Field label="Facility name" value="Northgate Community Clinic" />
          <Field label="Address" value="1420 Grove St, Durham, NC 27701" />
          <Field label="NPI" value="10••••••01 · on file" mono />
          <Field label="DEA registration" value="B••••••• · on file" mono />
          <Field label="VFC PIN" value="NC-VFC-••••" mono />
          <Field label="Time zone" value="America/New_York (ET)" />
        </Section>

        {/* notifications */}
        <Section icon={<Bell size={16} strokeWidth={1.75} />} title="Notifications" desc="Who gets pinged, and for what.">
          <div>
            {NOTIFS.map((n) => (
              <div key={n.key} className="flex items-center gap-3 px-4 py-2.5 border-b border-border last:border-0">
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium text-ink">{n.label}</div>
                  <div className="text-[12px] text-ink-subtle leading-snug">{n.desc}</div>
                </div>
                <Toggle on={notifs[n.key]} onChange={() => toggleNotif(n)} />
              </div>
            ))}
          </div>
        </Section>
      </div>

      {/* integrations — full width */}
      <div className="mt-4">
        <Section
          icon={<Plug size={16} strokeWidth={1.75} />}
          title="Integrations"
          desc="The interop rail. In the live product each flips fake → sandbox → prod behind the BFF, one at a time."
        >
          <div className="divide-y divide-border">
            {INTEGRATIONS.map((it) => (
              <div key={it.key} className="flex items-center gap-3 px-4 py-3">
                <span className="w-8 h-8 rounded-md grid place-items-center bg-surface-2 text-ink-muted shrink-0">{it.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-semibold text-ink">{it.name}</div>
                  <div className="text-[12px] text-ink-subtle truncate">{it.detail}</div>
                </div>
                <StatusPill tone={it.status.tone} subtle={it.status.subtle}>{it.status.label}</StatusPill>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => toast({ tone: "good", title: `${it.name}`, message: `${it.action} — ${it.action === "Run sweep" ? "openFDA swept, no new matches" : "handshake OK"}.` })}
                >
                  {it.action}
                </Button>
              </div>
            ))}
          </div>
        </Section>
      </div>

      {/* users — full width */}
      <div className="mt-4">
        <Section
          icon={<Users size={16} strokeWidth={1.75} />}
          title="Users & roles"
          desc="Access is role-scoped; controlled-substance actions require a custodian."
          right={
            <Button variant="primary" size="sm" onClick={() => toast({ tone: "good", title: "Invitation sent", message: "An invite email was sent to join Northgate Community Clinic." })}>
              <UserPlus size={13} /> Invite
            </Button>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr>
                  {["User", "Role", "Last active", ""].map((h) => (
                    <th key={h} className="bg-surface-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-muted px-4 py-2.5 border-b border-border text-left whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {USERS.map((u) => (
                  <tr key={u.name} className="hover:bg-surface-2">
                    <td className="px-4 py-2.5 border-b border-border font-semibold whitespace-nowrap">{u.name}</td>
                    <td className="px-4 py-2.5 border-b border-border text-ink-muted">{u.role}</td>
                    <td className="px-4 py-2.5 border-b border-border">
                      <StatusPill tone={u.tone} subtle>{u.active}</StatusPill>
                    </td>
                    <td className="px-4 py-2.5 border-b border-border text-right">
                      <Button variant="ghost" size="sm" onClick={() => toast({ tone: "info", title: "Manage access", message: `Open ${u.name}'s role and permissions.` })}>
                        Manage
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      </div>

      <p className="flex items-center gap-1.5 text-[12px] text-ink-subtle mt-4">
        <Check size={13} className="text-good" /> Changes here are simulated for the demo — no configuration is persisted.
      </p>
    </div>
  );
}
