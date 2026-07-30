/* ============================================================================
   Minimal dependency-free PDF writer — enough to emit a clean, paginated table
   report (title, meta, header row, striped rows, footer + page numbers) using
   the base-14 Helvetica fonts (no font embedding). Produces a REAL, openable
   .pdf entirely in the browser, so the demo's "Export PDF" buttons download an
   actual document. Not a general PDF engine — just what the report cards need.
   ============================================================================ */
import { saveBlob } from "./csv";

export interface PdfColumn<Row> {
  key: keyof Row & string;
  label: string;
  /** relative weight; columns are scaled to fill the content width */
  width: number;
  align?: "left" | "right";
  fmt?: (row: Row) => string | number | null | undefined;
}
export interface PdfTableOptions<Row> {
  filename: string;
  title: string;
  subtitle?: string;
  meta?: string[];
  columns: PdfColumn<Row>[];
  rows: Row[];
  footerNote?: string;
}

// Letter, points
const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 42;
const CONTENT_W = PAGE_W - MARGIN * 2;
const BRAND: [number, number, number] = [0.059, 0.431, 0.482]; // Cold-Chain Teal
const GRAY: [number, number, number] = [0.42, 0.49, 0.51];
const INK: [number, number, number] = [0.055, 0.102, 0.114];
const ROW_H = 15;
const HEAD_H = 17;

/** Map a unicode string to WinAnsi bytes (as a binary string, one char = one byte). */
function winAnsi(input: string): string {
  const map: Record<string, number> = {
    "–": 0x96, "—": 0x97, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94,
    "•": 0x95, "…": 0x85, "°": 0xb0, "×": 0xd7, "−": 0x2d, "™": 0x99, "€": 0x80,
  };
  let out = "";
  for (const ch of input) {
    const code = ch.charCodeAt(0);
    let byte: number;
    if (code <= 0x7e) byte = code;
    else if (map[ch] !== undefined) byte = map[ch];
    else if (code >= 0xa0 && code <= 0xff) byte = code;
    else byte = 0x3f; // '?'
    out += String.fromCharCode(byte);
  }
  return out;
}

/** Escape a WinAnsi string for a PDF literal string. */
function pdfStr(s: string): string {
  return winAnsi(s).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

// Helvetica AFM advance widths (per 1000 units) for width estimation / truncation.
// Compact table keyed by char code; unknown chars fall back to 500.
const HELV_W: Record<number, number> = {
  32: 278, 33: 278, 34: 355, 35: 556, 36: 556, 37: 889, 38: 667, 39: 191, 40: 333, 41: 333, 42: 389, 43: 584,
  44: 278, 45: 333, 46: 278, 47: 278, 48: 556, 49: 556, 50: 556, 51: 556, 52: 556, 53: 556, 54: 556, 55: 556,
  56: 556, 57: 556, 58: 278, 59: 278, 60: 584, 61: 584, 62: 584, 63: 556, 64: 1015, 65: 667, 66: 667, 67: 722,
  68: 722, 69: 667, 70: 611, 71: 778, 72: 722, 73: 278, 74: 500, 75: 667, 76: 556, 77: 833, 78: 722, 79: 778,
  80: 667, 81: 778, 82: 722, 83: 667, 84: 611, 85: 722, 86: 667, 87: 944, 88: 667, 89: 667, 90: 611, 91: 278,
  92: 278, 93: 278, 94: 469, 95: 556, 96: 333, 97: 556, 98: 556, 99: 500, 100: 556, 101: 556, 102: 278, 103: 556,
  104: 556, 105: 222, 106: 222, 107: 500, 108: 222, 109: 833, 110: 556, 111: 556, 112: 556, 113: 556, 114: 333,
  115: 500, 116: 278, 117: 556, 118: 500, 119: 722, 120: 500, 121: 500, 122: 500, 123: 334, 124: 260, 125: 334, 126: 584,
};
function textWidth(s: string, size: number): number {
  let w = 0;
  for (const b of winAnsi(s)) w += (HELV_W[b.charCodeAt(0)] ?? 556) * size;
  return w / 1000;
}
/** Truncate to fit a pixel width, appending an ellipsis if clipped. */
function fit(s: string, size: number, maxW: number): string {
  if (textWidth(s, size) <= maxW) return s;
  let t = s;
  while (t.length > 1 && textWidth(t + "…", size) > maxW) t = t.slice(0, -1);
  return t + "…";
}

export function downloadTablePdf<Row>(opts: PdfTableOptions<Row>): void {
  const totalWeight = opts.columns.reduce((s, c) => s + c.width, 0);
  const cols = opts.columns.map((c) => ({ ...c, w: (c.width / totalWeight) * CONTENT_W }));
  const xs: number[] = [];
  let acc = MARGIN;
  for (const c of cols) { xs.push(acc); acc += c.w; }

  // paginate rows: first page has the title block, later pages start higher
  const firstTop = PAGE_H - MARGIN - 40 - (opts.subtitle ? 14 : 0) - (opts.meta?.length ?? 0) * 11 - 12;
  const laterTop = PAGE_H - MARGIN - 8;
  const bottom = MARGIN + 22;
  const pageRows: Row[][] = [];
  let idx = 0;
  while (idx < opts.rows.length) {
    const top = pageRows.length === 0 ? firstTop : laterTop;
    const capacity = Math.max(1, Math.floor((top - HEAD_H - bottom) / ROW_H));
    pageRows.push(opts.rows.slice(idx, idx + capacity));
    idx += capacity;
  }
  if (pageRows.length === 0) pageRows.push([]);

  const rgb = ([r, g, b]: [number, number, number]) => `${r} ${g} ${b}`;
  const totalPages = pageRows.length;

  const streams = pageRows.map((rows, pageIdx) => {
    const ops: string[] = [];
    const text = (x: number, y: number, size: number, font: "F1" | "F2", color: [number, number, number], s: string) =>
      ops.push(`BT /${font} ${size} Tf ${rgb(color)} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${pdfStr(s)}) Tj ET`);
    const rrect = (x: number, y: number, w: number, h: number, color: [number, number, number]) =>
      ops.push(`${rgb(color)} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
    const hline = (x1: number, x2: number, y: number, color: [number, number, number], lw = 0.5) =>
      ops.push(`${rgb(color)} RG ${lw} w ${x1.toFixed(2)} ${y.toFixed(2)} m ${x2.toFixed(2)} ${y.toFixed(2)} l S`);

    let tableTop: number;
    if (pageIdx === 0) {
      let y = PAGE_H - MARGIN - 14;
      text(MARGIN, y, 15, "F2", INK, opts.title);
      y -= 6;
      rrect(MARGIN, y, 46, 2, BRAND);
      y -= 14;
      if (opts.subtitle) { text(MARGIN, y, 9.5, "F1", GRAY, opts.subtitle); y -= 13; }
      for (const m of opts.meta ?? []) { text(MARGIN, y, 8.5, "F1", GRAY, m); y -= 11; }
      tableTop = y - 6;
    } else {
      let y = PAGE_H - MARGIN - 10;
      text(MARGIN, y, 9, "F2", GRAY, `${opts.title} (cont.)`);
      tableTop = y - 14;
    }

    // header row
    rrect(MARGIN, tableTop - HEAD_H + 4, CONTENT_W, HEAD_H, [0.93, 0.95, 0.955]);
    cols.forEach((c, i) => {
      const tx = c.align === "right" ? xs[i] + c.w - 6 - textWidth(c.label, 8) : xs[i] + 6;
      text(tx, tableTop - HEAD_H + 9, 8, "F2", BRAND, c.label);
    });
    hline(MARGIN, MARGIN + CONTENT_W, tableTop - HEAD_H + 3.5, [0.8, 0.85, 0.86], 0.6);

    // data rows
    let y = tableTop - HEAD_H - ROW_H + 5;
    for (const row of rows) {
      cols.forEach((c, i) => {
        const raw = c.fmt ? c.fmt(row) : (row[c.key] as unknown);
        const s = raw === null || raw === undefined ? "" : String(raw);
        const maxW = c.w - 12;
        const shown = fit(s, 8.5, maxW);
        const tx = c.align === "right" ? xs[i] + c.w - 6 - textWidth(shown, 8.5) : xs[i] + 6;
        text(tx, y, 8.5, "F1", INK, shown);
      });
      hline(MARGIN, MARGIN + CONTENT_W, y - 5, [0.9, 0.93, 0.94], 0.4);
      y -= ROW_H;
    }

    // footer
    const foot = opts.footerNote ?? "Lotmark — synthetic demo data. Not for clinical use.";
    text(MARGIN, MARGIN - 4, 7.5, "F1", GRAY, foot);
    const pg = `Page ${pageIdx + 1} of ${totalPages}`;
    text(PAGE_W - MARGIN - textWidth(pg, 7.5), MARGIN - 4, 7.5, "F1", GRAY, pg);

    return ops.join("\n");
  });

  saveBlob(opts.filename, new Blob([assemblePdf(streams)], { type: "application/pdf" }));
}

/** Assemble page content streams into a complete PDF byte array. */
function assemblePdf(streams: string[]): Uint8Array {
  const objs: string[] = [];
  // 1 catalog, 2 pages, fonts 3 & 4, then per page: page obj + content obj
  const pageCount = streams.length;
  const firstPageObj = 5;
  const pageObjIds: number[] = [];
  for (let i = 0; i < pageCount; i++) pageObjIds.push(firstPageObj + i * 2);

  objs[1] = `<< /Type /Catalog /Pages 2 0 R >>`;
  objs[2] = `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageCount} >>`;
  objs[3] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`;
  objs[4] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`;

  streams.forEach((stream, i) => {
    const pageId = pageObjIds[i];
    const contentId = pageId + 1;
    objs[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`;
    objs[contentId] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });

  // serialize with an xref table
  let body = "%PDF-1.4\n%âãÏÓ\n";
  const offsets: number[] = [];
  const maxId = objs.length - 1;
  for (let id = 1; id <= maxId; id++) {
    if (!objs[id]) continue;
    offsets[id] = body.length;
    body += `${id} 0 obj\n${objs[id]}\nendobj\n`;
  }
  const xrefStart = body.length;
  body += `xref\n0 ${maxId + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= maxId; id++) {
    const off = offsets[id] ?? 0;
    body += `${String(off).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${maxId + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  // encode as latin1 bytes so WinAnsi byte values survive intact
  const bytes = new Uint8Array(body.length);
  for (let i = 0; i < body.length; i++) bytes[i] = body.charCodeAt(i) & 0xff;
  return bytes;
}
