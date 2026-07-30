"use client";
/* ============================================================================
   MessageDrawer — a presenter slide-over that shows the ACTUAL interop payloads
   Lotmark exchanges (FHIR / HL7 v2 / X12 / openFDA JSON). Opened from a
   write-back lane, an EDI transaction, or a recall so the audience can see the
   real message structure behind a "SIM" beat. Read-only, copy-to-clipboard,
   Esc / backdrop to close, light syntax colouring. All content is synthetic.
   ============================================================================ */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, Copy, FileCode2, X } from "lucide-react";
import type { MessageDoc, MsgLang } from "@/lib/demo/messages";

export interface MessageDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** transport summary, e.g. "HTTPS · FHIR R4" or "AS2 · X12 004010". */
  transport?: string;
  direction?: "outbound" | "inbound";
  docs: MessageDoc[];
  /** honesty note under the payload. */
  footnote?: string;
}

/* ---- tiny, XSS-safe token highlighters (return React nodes, never HTML) --- */

let keyc = 0;
function highlightJson(src: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const re = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m.index > last) nodes.push(src.slice(last, m.index));
    if (m[1] !== undefined && m[2]) {
      nodes.push(<span key={keyc++} style={{ color: "var(--info)" }}>{m[1]}</span>, <span key={keyc++} style={{ color: "var(--ink-subtle)" }}>{m[2]}</span>);
    } else if (m[1] !== undefined) {
      nodes.push(<span key={keyc++} style={{ color: "var(--good)" }}>{m[1]}</span>);
    } else if (m[3] !== undefined) {
      nodes.push(<span key={keyc++} style={{ color: "var(--warning)" }}>{m[3]}</span>);
    } else if (m[4] !== undefined) {
      nodes.push(<span key={keyc++} style={{ color: "var(--brand-700)" }}>{m[4]}</span>);
    }
    last = re.lastIndex;
  }
  if (last < src.length) nodes.push(src.slice(last));
  return nodes;
}

function highlightDelimited(src: string, delim: string): ReactNode[] {
  // normalise HL7 CR / CRLF segment terminators to LF for on-screen line breaks
  return src.split(/\r\n|\r|\n/).flatMap((line, li) => {
    const idx = line.indexOf(delim);
    const seg = idx > 0 ? line.slice(0, idx) : line;
    const rest = idx > 0 ? line.slice(idx) : "";
    const restNodes = rest.split(delim).flatMap((part, i) =>
      i === 0
        ? [part]
        : [<span key={`d${li}-${i}`} style={{ color: "var(--brand-300)" }}>{delim}</span>, part],
    );
    return [
      <span key={`l${li}`}>
        <span style={{ color: "var(--brand-700)", fontWeight: 600 }}>{seg}</span>
        {restNodes}
      </span>,
      "\n",
    ];
  });
}

function Highlighted({ lang, body }: { lang: MsgLang; body: string }) {
  const nodes = useMemo(() => {
    if (lang === "json") return highlightJson(body);
    return highlightDelimited(body, lang === "x12" ? "*" : "|");
  }, [lang, body]);
  return <>{nodes}</>;
}

/* ---- drawer -------------------------------------------------------------- */

export function MessageDrawer({ open, onClose, title, subtitle, transport, direction, docs, footnote }: MessageDrawerProps) {
  const [active, setActive] = useState(0);
  const [copied, setCopied] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  // hold the latest onClose without making the focus/keydown effect depend on it
  // (screens pass a fresh inline arrow each render — depending on it would re-run
  // the effect and steal focus back to the panel on every parent re-render).
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => { if (open) { setActive(0); setCopied(false); } }, [open, docs]);

  // lock background scroll while the modal is open (restore prior value on close)
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  // one setup per open: focus the panel, trap Tab inside it, Esc to close, and
  // restore focus to the trigger element on close.
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const trigger = document.activeElement as HTMLElement | null;
    panel?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onCloseRef.current(); return; }
      if (e.key === "Tab" && panel) {
        const focusable = [...panel.querySelectorAll<HTMLElement>(
          'button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])',
        )].filter((el) => !el.hasAttribute("disabled") && el.offsetParent !== null);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const activeEl = document.activeElement;
        if (e.shiftKey && (activeEl === first || activeEl === panel)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && activeEl === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      trigger?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  const doc = docs[Math.min(active, docs.length - 1)];

  async function copy() {
    try {
      await navigator.clipboard.writeText(doc.body);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch { /* clipboard blocked — no-op */ }
  }

  return (
    <div className="fixed inset-0 z-[80]" style={{ fontFamily: "var(--font-sans)" }}>
      {/* backdrop */}
      <button
        type="button"
        aria-label="Close message"
        onClick={onClose}
        className="absolute inset-0 bg-[rgba(9,18,20,0.52)] lm-fade"
      />
      {/* panel */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="absolute top-0 right-0 h-full w-[680px] max-w-[calc(100vw-1.5rem)] bg-surface border-l border-border-strong shadow-3 flex flex-col outline-none lm-slide-in"
      >
        {/* header */}
        <div className="flex items-start gap-3 px-5 py-3.5 border-b border-border">
          <div className="w-8 h-8 rounded-sm grid place-items-center bg-brand-50 text-brand-700 shrink-0" style={{ background: "var(--brand-50)" }}>
            <FileCode2 size={17} strokeWidth={1.9} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-[15px] font-semibold leading-tight">{title}</h2>
              <span className="font-mono text-[10px] font-semibold tracking-wide text-info bg-info-fill px-1.5 py-0.5 rounded-[3px]">SIM</span>
              {direction && (
                <span className="text-[10px] font-semibold uppercase tracking-[0.05em] px-1.5 py-0.5 rounded-[3px] border border-border-strong text-ink-muted">
                  {direction}
                </span>
              )}
            </div>
            {subtitle && <p className="text-[12.5px] text-ink-muted mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-7 h-7 grid place-items-center rounded-sm text-ink-subtle hover:bg-surface-2 hover:text-ink shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* tabs + copy */}
        <div className="flex items-center gap-1 px-3 h-11 border-b border-border bg-surface-sunken shrink-0">
          {docs.length > 1 &&
            docs.map((d, i) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setActive(i)}
                className={
                  "h-7 px-2.5 rounded-sm text-[12px] font-semibold transition-colors " +
                  (i === active ? "bg-surface text-ink border border-border-strong" : "text-ink-muted hover:text-ink hover:bg-surface")
                }
              >
                {d.label}
              </button>
            ))}
          {docs.length === 1 && (
            <span className="text-[12px] font-semibold text-ink-muted px-1.5">{doc.label}</span>
          )}
          <div className="ml-auto flex items-center gap-2">
            {transport && <span className="hidden sm:inline text-[11px] font-mono text-ink-subtle">{transport}</span>}
            <button
              type="button"
              onClick={copy}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-sm border border-border-strong bg-surface text-[12px] font-semibold text-ink hover:bg-surface-2"
            >
              {copied ? <Check size={13} className="text-good" /> : <Copy size={13} />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>

        {/* payload */}
        <div className="flex-1 overflow-auto bg-surface-sunken">
          <pre className="text-[12px] leading-[1.65] px-5 py-4 whitespace-pre-wrap break-words" style={{ fontFamily: "var(--font-mono)", tabSize: 2 }}>
            <Highlighted lang={doc.lang} body={doc.body} />
          </pre>
        </div>

        {/* footnote */}
        <div className="px-5 py-3 border-t border-border text-[11.5px] text-ink-subtle shrink-0">
          {footnote ?? "Representative payload — the exact message structure Lotmark exchanges in production. Synthetic identifiers; contains no PHI."}
        </div>
      </div>
    </div>
  );
}
