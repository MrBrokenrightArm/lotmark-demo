/* ============================================================================
   Client-side file export — CSV + raw blobs. No dependencies; runs entirely in
   the browser so the demo produces REAL downloadable files (Excel-openable CSV,
   raw EDI, etc.) instead of a toast. In production the same buttons can point at
   a server-rendered report endpoint; the call sites don't change.
   ============================================================================ */

export type CsvValue = string | number | null | undefined;
export interface CsvColumn<Row> {
  key: keyof Row & string;
  label: string;
  /** optional formatter for the cell value */
  fmt?: (row: Row) => CsvValue;
}

/** Trigger a browser download for a Blob. */
export function saveBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  // revoke on the next tick so the download has a chance to start
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Download arbitrary text as a file (EDI, JSON, HL7, …). */
export function saveText(filename: string, mime: string, text: string): void {
  // BOM only for CSV; callers pass raw text otherwise
  saveBlob(filename, new Blob([text], { type: `${mime};charset=utf-8` }));
}

function escapeCsvField(v: CsvValue): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Build an RFC-4180 CSV string (UTF-8 BOM prepended for Excel). */
export function toCsv<Row>(columns: CsvColumn<Row>[], rows: Row[]): string {
  const header = columns.map((c) => escapeCsvField(c.label)).join(",");
  const body = rows.map((row) =>
    columns.map((c) => escapeCsvField(c.fmt ? c.fmt(row) : (row[c.key] as CsvValue))).join(","),
  );
  return "﻿" + [header, ...body].join("\r\n") + "\r\n";
}

/** Build and download a CSV in one call. */
export function downloadCsv<Row>(filename: string, columns: CsvColumn<Row>[], rows: Row[]): void {
  saveBlob(filename, new Blob([toCsv(columns, rows)], { type: "text/csv;charset=utf-8" }));
}

/** yyyy-mm-dd stamp for filenames (local date; filenames aren't sim-state). */
export function fileStamp(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
