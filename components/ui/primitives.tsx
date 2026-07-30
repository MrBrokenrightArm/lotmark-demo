/* Presentational primitives (no hooks/handlers → render on server or client). */
import clsx from "clsx";
import { Check } from "lucide-react";
import type { ReactNode } from "react";

/* ---- Logo ---- */
export function LotmarkMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" role="img" aria-label="Lotmark">
      <path d="M9 3 H4 A1 1 0 0 0 3 4 V9" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="square" />
      <path d="M3 19 V24 A1 1 0 0 0 4 25 H9" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="square" />
      <path d="M19 25 H24 A1 1 0 0 0 25 24 V19" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="square" />
      <path d="M25 9 V6" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="square" />
      <line x1="8" y1="14" x2="20" y2="14" stroke="var(--brand-600)" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="14" cy="14" r="1.7" fill="var(--brand-600)" />
    </svg>
  );
}
export function LotmarkWordmark() {
  return <span className="font-display font-bold tracking-[-0.01em] text-[17px] text-ink leading-none">Lotmark</span>;
}

/* ---- Card ---- */
export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={clsx("bg-surface border border-border rounded-md", className)}>{children}</div>;
}
export function CardHeader({ title, right }: { title: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-2.5">
      <h3 className="text-[15px] font-semibold">{title}</h3>
      {right}
    </div>
  );
}

/* ---- Status tag (status = state; §0.3 D-4) --------------------------------
   "Solid utility tag" language: squared 3px corners, a solid muted fill for the
   loud states (recalled / near-expiry), an outline for secondary blocked states
   (quarantined / expired), and a quiet subtle fill for steady OK states — so a
   dense table reads as clinical software, not a wall of rounded pastel badges.
   Legacy props (dot / solid / outline) still resolve so call sites are stable. */
type Tone = "good" | "warning" | "critical" | "info" | "neutral" | "brand";
type PillVariant = "solid" | "outline" | "subtle";

const SOLID: Record<Tone, string> = {
  good: "bg-good text-on-solid",
  warning: "bg-warning text-on-solid",
  critical: "bg-critical text-on-solid",
  info: "bg-info text-on-solid",
  brand: "bg-brand-600 text-on-solid",
  neutral: "bg-surface-2 text-ink-muted border border-border",
};
const OUTLINE: Record<Tone, string> = {
  good: "bg-transparent text-good border border-good",
  warning: "bg-transparent text-warning border border-warning",
  critical: "bg-transparent text-critical border border-critical",
  info: "bg-transparent text-info border border-info",
  brand: "bg-transparent text-brand-700 border border-brand-600",
  neutral: "bg-transparent text-ink-muted border border-border-strong",
};
const SUBTLE: Record<Tone, string> = {
  good: "bg-good-fill text-good",
  warning: "bg-warning-fill text-warning",
  critical: "bg-critical-fill text-critical",
  info: "bg-info-fill text-info",
  brand: "bg-brand-50 text-brand-700",
  neutral: "bg-surface-2 text-ink-muted",
};

export function StatusPill({
  tone = "neutral", variant, outline = false, subtle = false, className, children,
  // legacy no-ops kept so existing call sites type-check unchanged
  dot: _dot, solid: _solid,
}: {
  tone?: Tone; variant?: PillVariant; outline?: boolean; subtle?: boolean;
  dot?: boolean; solid?: boolean; className?: string; children: ReactNode;
}) {
  const v: PillVariant = variant ?? (outline ? "outline" : subtle ? "subtle" : "solid");
  const map = v === "outline" ? OUTLINE : v === "subtle" ? SUBTLE : SOLID;
  return (
    <span
      className={clsx(
        "inline-flex items-center min-h-[20px] px-2 rounded-[3px] text-[11px] font-semibold leading-none whitespace-nowrap shrink-0 tabular",
        map[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ---- Category chip (category = brand-tint / neutral, never good/bad) ---- */
export function FundingChip({ funding }: { funding: string }) {
  const isPublic = funding === "VFC_PUBLIC";
  return (
    <span
      className={clsx(
        "inline-flex items-center min-h-[20px] px-2 rounded-[3px] text-[11px] font-semibold leading-none whitespace-nowrap shrink-0",
        isPublic ? "bg-brand-100 text-brand-800" : "bg-surface-2 text-ink-muted border border-border",
      )}
    >
      {isPublic ? "VFC · Public" : "Private"}
    </span>
  );
}

/* ---- Stepper ---- */
export type Step = { label: string; state: "done" | "current" | "upcoming" };
export function Stepper({ steps, className }: { steps: Step[]; className?: string }) {
  return (
    <ol className={clsx("flex items-start list-none p-0 m-0", className)}>
      {steps.map((s, i) => {
        const isLast = i === steps.length - 1;
        return (
          <li key={i} className="relative flex-1 flex flex-col items-center min-w-0">
            {/* connector to the next node (spans center→center because columns are equal width) */}
            {!isLast && (
              <span
                aria-hidden
                className={clsx(
                  "absolute top-[13px] left-1/2 h-[2px] w-full",
                  s.state === "done" ? "bg-brand-600" : "bg-border",
                )}
              />
            )}
            {/* node */}
            <span
              className={clsx(
                "relative z-10 grid place-items-center w-[26px] h-[26px] rounded-full text-[12px] font-semibold shrink-0 tabular",
                s.state === "done" && "bg-brand-600 text-on-brand",
                s.state === "current" && "bg-brand-600 text-on-brand",
                s.state === "upcoming" && "bg-surface border border-border-strong text-ink-subtle",
              )}
              style={
                s.state === "current"
                  ? { boxShadow: "0 0 0 3px color-mix(in oklab, var(--brand-600) 24%, transparent)" }
                  : undefined
              }
            >
              {s.state === "done" ? <Check size={14} strokeWidth={2.75} /> : i + 1}
            </span>
            {/* label */}
            <span
              className={clsx(
                "mt-2 text-[11px] font-semibold text-center leading-tight px-1",
                s.state === "done" && "text-ink-muted",
                s.state === "current" && "text-brand-700",
                s.state === "upcoming" && "text-ink-subtle",
              )}
            >
              {s.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ---- Page header (left-aligned, never a centered hero) ---- */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-5">
      <div>
        <h1 className="text-h1 font-semibold">{title}</h1>
        {subtitle && <p className="text-ink-muted text-[13px] mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}

/* ---- Placeholder for not-yet-built screens ---- */
export function Placeholder({ title }: { title: string }) {
  return (
    <div>
      <PageHeader title={title} subtitle="Scaffolded — build order per BUILD_AND_DEMO_PLAN.md Part 6 §H." />
      <Card className="p-8 text-ink-muted text-[13px]">
        This screen is specified in the plan and not yet built. The <span className="font-semibold text-ink">Point of Care</span> screen
        is the reference implementation of the design system and the BFF contract.
      </Card>
    </div>
  );
}
