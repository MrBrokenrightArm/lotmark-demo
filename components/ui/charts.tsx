"use client";

/* ============================================================================
   Lotmark chart system (Recharts v2, themed to CSS-variable tokens).
   Single-series → no legend (the card title names the series); status colors
   are context (safe band / reference lines), never a series color; scale lives
   on the axes + a hover tooltip — never labels dumped on the plotted data.
   ============================================================================ */
import {
  Area, AreaChart, CartesianGrid, Line, LineChart, ReferenceArea, ReferenceDot,
  ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import type { ColdChainExcursion, ReorderSuggestion } from "@/lib/api/types";

const AXIS_TICK = { fill: "var(--ink-subtle)", fontSize: 11 };
const GRID = "var(--border)";

type TooltipPayload = { value: number | string; dataKey?: string | number };
function ChartTooltip({
  active, payload, label, unit = "", xFormat,
}: {
  active?: boolean;
  payload?: TooltipPayload[];
  label?: string | number;
  unit?: string;
  xFormat?: (v: string | number) => string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 8,
        boxShadow: "var(--shadow-2)",
        padding: "8px 10px",
        color: "var(--ink)",
        fontSize: 12,
        lineHeight: 1.4,
      }}
    >
      <div style={{ color: "var(--ink-muted)", marginBottom: 2 }}>
        {xFormat && label !== undefined ? xFormat(label) : label}
      </div>
      <div style={{ fontVariantNumeric: "tabular-nums", fontFamily: "var(--font-mono)", fontWeight: 600 }}>
        {payload[0]?.value}
        {unit}
      </div>
    </div>
  );
}

const fmtHour = (h: string | number) => `${String(Math.round(Number(h))).padStart(2, "0")}:00`;

/* ---- Cold-chain temperature ---- */
export function TemperatureChart({ series }: { series: ColdChainExcursion["series"] }) {
  const peak = series.reduce((m, p) => (p.temp > m.temp ? p : m), series[0]);
  return (
    <div>
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={series} margin={{ top: 28, right: 24, bottom: 8, left: 8 }}>
          {/* safe band FIRST → painted behind grid + line (inside the fixed domain, so no ifOverflow needed) */}
          <ReferenceArea y1={2} y2={8} fill="var(--good-fill)" fillOpacity={1} stroke="none" />
          <CartesianGrid stroke={GRID} vertical={false} />
          {/* interior ticks only → no edge tick bleeding over the Y axis / right margin */}
          <XAxis
            dataKey="h"
            type="number"
            domain={[0, 24]}
            ticks={[4, 8, 12, 16, 20]}
            tickFormatter={fmtHour}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={{ stroke: GRID }}
            tickMargin={8}
          />
          {/* even ticks → evenly-spaced gridlines; the band itself marks the 2/8 edges */}
          <YAxis domain={[0, 16]} ticks={[0, 4, 8, 12, 16]} unit="°" tick={AXIS_TICK} tickLine={false} axisLine={false} tickMargin={6} width={40} />
          <Tooltip
            cursor={{ stroke: "var(--ink-subtle)", strokeDasharray: "3 3", strokeWidth: 1 }}
            content={<ChartTooltip unit=" °C" xFormat={fmtHour} />}
          />
          <Line
            type="monotone"
            dataKey="temp"
            stroke="var(--brand-600)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
            activeDot={{ r: 6, fill: "var(--brand-600)", stroke: "var(--surface)", strokeWidth: 2 }}
          />
          <ReferenceDot
            x={peak.h}
            y={peak.temp}
            r={4}
            fill="var(--critical)"
            stroke="var(--surface)"
            strokeWidth={2}
            label={{ value: `${peak.temp} °C`, position: "top", offset: 12, fill: "var(--ink)", fontSize: 11, fontWeight: 600 }}
          />
        </LineChart>
      </ResponsiveContainer>
      <div className="flex items-center gap-1.5 mt-2 text-ink-muted text-[12px]">
        <span className="inline-block w-3.5 h-2.5 rounded-sm border border-border" style={{ background: "var(--good-fill)" }} />
        2–8 °C safe band
      </div>
    </div>
  );
}

/* ---- Forecast days-of-supply projection ---- */
function shortDate(iso: string) {
  return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric" });
}

export function DaysOfSupplyChart({ suggestion }: { suggestion: ReorderSuggestion }) {
  const s = suggestion;
  const stockoutX = s.projection[s.stockoutDay]?.date ?? s.projection[s.projection.length - 1].date;
  const yMax = Math.max(s.reorderPoint + 14, ...s.projection.map((p) => p.onHand));
  return (
    <div>
      <ResponsiveContainer width="100%" height={250}>
        <AreaChart data={s.projection} margin={{ top: 24, right: 24, bottom: 8, left: 8 }}>
          <defs>
            <linearGradient id="lm-onhand" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--brand-600)" stopOpacity={0.14} />
              <stop offset="100%" stopColor="var(--brand-600)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="date" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: GRID }} tickMargin={8} interval="preserveStartEnd" minTickGap={20} />
          <YAxis domain={[0, yMax]} tick={AXIS_TICK} tickLine={false} axisLine={false} tickMargin={6} width={40} />
          <Tooltip cursor={{ stroke: "var(--ink-subtle)", strokeDasharray: "3 3" }} content={<ChartTooltip unit=" doses" />} />
          <Area type="monotone" dataKey="onHand" stroke="var(--brand-600)" strokeWidth={2} fill="url(#lm-onhand)" isAnimationActive={false} activeDot={{ r: 5 }} />
          {/* threshold lines are unlabeled here; identity is in the caption chips below (no right-margin collision) */}
          <ReferenceLine y={s.reorderPoint} stroke="var(--warning)" strokeDasharray="4 4" />
          <ReferenceLine y={s.safetyStock} stroke="var(--critical)" strokeDasharray="4 4" />
          <ReferenceDot
            x={stockoutX}
            y={0}
            r={5}
            fill="var(--critical)"
            stroke="var(--surface)"
            strokeWidth={2}
            label={{ value: `Stockout ${shortDate(s.stockoutDate)}`, position: "top", offset: 14, fill: "var(--critical)", fontSize: 11, fontWeight: 600 }}
          />
        </AreaChart>
      </ResponsiveContainer>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-[12px] text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-4 border-t-2 border-dashed" style={{ borderColor: "var(--warning)" }} />
          Reorder point · {s.reorderPoint}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-4 border-t-2 border-dashed" style={{ borderColor: "var(--critical)" }} />
          Safety stock · {s.safetyStock}
        </span>
      </div>
    </div>
  );
}
