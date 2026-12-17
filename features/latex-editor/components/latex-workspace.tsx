"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Download,
  FileCode,
  FileText,
  Lock,
  Play,
  Upload,
  X,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import ui from "@/styles/shared/toolkit.module.css";
import {
  latexRuntimePath,
  maxLatexBytes,
  type LatexRequest,
  type LatexResponse,
} from "../lib/protocol";
import { labReportTemplates } from "../lib/templates";
import { LatexPreview } from "./latex-preview";
import styles from "./latex-workspace.module.css";

type Status =
  | "starting"
  | "compiling"
  | "ready"
  | "cancelled"
  | "compileError"
  | "runtimeError"
  | "timeout"
  | "size"
  | "badFile";
type Compiled = { id: number; source: string; name: string; pdf: ArrayBuffer };
const compileTimeout = 120_000;

const LATEX_SNIPPETS = [
  { label: "\\section", code: "\\section{Title}\n" },
  { label: "equation", code: "\\begin{equation}\n  E = mc^2\n\\end{equation}\n" },
  { label: "\\frac", code: "\\frac{a}{b}" },
  {
    label: "tabular",
    code: "\\begin{tabular}{l r}\n\\hline\nItem & Value \\\\\n\\hline\nA & 1.0 \\\\\n\\hline\n\\end{tabular}\n",
  },
  {
    label: "itemize",
    code: "\\begin{itemize}\n  \\item First point\n  \\item Second point\n\\end{itemize}\n",
  },
] as const;

export function LatexWorkspace() {
  const { locale, t } = useI18n();
  const labels = t.latexEditor;
  const template = labReportTemplates[locale];
  const [source, setSource] = useState(template);
  const [name, setName] = useState("lab-report");
  const [status, setStatus] = useState<Status>();
  const [reading, setReading] = useState(false);
  const [log, setLog] = useState("");
  const [output, setOutput] = useState<Compiled>();
  const [showRuntime, setShowRuntime] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const ready = useRef(false);
  const pending = useRef<{ id: number; source: string; name: string } | null>(null);
  const sequence = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const busy = status === "starting" || status === "compiling";
  const stale = Boolean(output && (output.source !== source || output.name !== name));

  const lineCount = useMemo(() => Math.max(1, source.split("\n").length), [source]);
  const byteCount = useMemo(() => new TextEncoder().encode(source).byteLength, [source]);
  const sizeKb = (byteCount / 1024).toFixed(1);
  const maxKb = Math.round(maxLatexBytes / 1024);

  useEffect(() => {
    function receive(event: MessageEvent<LatexResponse>) {
      if (
        event.origin !== window.location.origin ||
        event.source !== frame.current?.contentWindow ||
        !pending.current
      )
        return;
      switch (event.data?.type) {
        case "latex:ready": {
          ready.current = true;
          const request: LatexRequest = {
            type: "latex:compile",
            source: pending.current.source,
          };
          frame.current?.contentWindow?.postMessage(request, window.location.origin);
          break;
        }
        case "latex:compiling":
          setStatus("compiling");
          break;
        case "latex:success":
          clearTimeout(timer.current);
          setOutput({ ...pending.current, pdf: event.data.pdf });
          pending.current = null;
          setStatus("ready");
          trackToolUsed("latex-editor");
          break;
        case "latex:error":
          clearTimeout(timer.current);
          pending.current = null;
          setLog(event.data.details ?? "");
          setStatus(
            event.data.reason === "compile"
              ? "compileError"
              : event.data.reason === "size"
                ? "size"
                : "runtimeError"
          );
          break;
      }
    }

    window.addEventListener("message", receive);
    return () => {
      window.removeEventListener("message", receive);
      clearTimeout(timer.current);
    };
  }, []);

  function stop(reason: "cancelled" | "timeout") {
    clearTimeout(timer.current);
    pending.current = null;
    ready.current = false;
    setShowRuntime(false);
    setStatus(reason);
  }

  function compile() {
    if (!source.trim() || pending.current || reading) return;
    if (byteCount > maxLatexBytes) {
      setStatus("size");
      return;
    }
    pending.current = { source, name, id: ++sequence.current };
    setStatus("starting");
    setLog("");
    const target = frame.current?.contentWindow;
    if (ready.current && target) {
      const request: LatexRequest = { type: "latex:compile", source };
      target.postMessage(request, window.location.origin);
    } else {
      setShowRuntime(true);
    }
    timer.current = setTimeout(() => stop("timeout"), compileTimeout);
  }

  function insertSnippet(snippet: string) {
    const el = editorRef.current;
    if (!el) {
      setSource((prev) => `${prev}\n${snippet}`);
      return;
    }
    const start = el.selectionStart ?? source.length;
    const end = el.selectionEnd ?? source.length;
    const next = `${source.slice(0, start)}${snippet}${source.slice(end)}`;
    setSource(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  }

  async function openFile(file: File) {
    setReading(true);
    try {
      if (!/\.tex$/i.test(file.name) || file.size > maxLatexBytes) throw new Error();
      const text = new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer()
      );
      setSource(text);
      setName(file.name.replace(/\.tex$/i, "") || "report");
      setStatus(undefined);
      setLog("");
    } catch {
      setStatus("badFile");
    } finally {
      setReading(false);
    }
  }

  const error =
    status === "size" ||
    status === "compileError" ||
    status === "runtimeError" ||
    status === "timeout" ||
    status === "badFile";

  useToolFile("latex-editor", (file) => void openFile(file));

  return (
    <section className={`workspace-page page-width ${ui.toolkit} ${styles.page}`}>
      <ToolHeader title={labels.title} icon={<FileCode size={24} />} />

      <div className={styles.workspaceGrid}>
        {/* Left: Code Editor Pane */}
        <div className={styles.pane}>
          <div className={styles.paneHeader}>
            <div className={styles.paneIdentity}>
              <span className={styles.filePill}>
                <FileCode size={13} aria-hidden="true" />
                <span>{name}.tex</span>
              </span>
              <span className={styles.metaText}>
                {lineCount} {locale === "id" ? "baris" : "lines"} · {sizeKb}/{maxKb} KB
              </span>
            </div>

            <div className={styles.paneTools}>
              <button
                type="button"
                className={styles.toolBtn}
                disabled={busy || reading}
                onClick={() => upload.current?.click()}
              >
                <Upload size={14} aria-hidden="true" />
                <span>{labels.open}</span>
              </button>
              <button
                type="button"
                className={styles.toolBtn}
                disabled={!source.trim()}
                onClick={() =>
                  downloadBlob(
                    new Blob([source], { type: "text/plain;charset=utf-8" }),
                    `${name}.tex`
                  )
                }
              >
                <Download size={14} aria-hidden="true" />
                <span>{labels.save}</span>
              </button>
              <button
                type="button"
                className={styles.toolBtn}
                disabled={busy || reading}
                onClick={() => {
                  if (
                    source !== template &&
                    (!source.trim() || window.confirm(labels.replace))
                  ) {
                    setSource(template);
                    setName("lab-report");
                    setLog("");
                    setStatus(undefined);
                  }
                }}
              >
                <BookOpen size={14} aria-hidden="true" />
                <span>{labels.template}</span>
              </button>
            </div>
          </div>

          <div
            className={styles.snippetBar}
            aria-label={locale === "id" ? "Cuplikan LaTeX" : "LaTeX snippets"}
          >
            <span className={styles.snippetLabel}>
              {locale === "id" ? "Sisipkan:" : "Insert:"}
            </span>
            {LATEX_SNIPPETS.map((item) => (
              <button
                key={item.label}
                type="button"
                className={styles.snippetBtn}
                disabled={busy}
                onClick={() => insertSnippet(item.code)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className={styles.editorShell}>
            <div ref={gutterRef} className={styles.lineGutter} aria-hidden="true">
              {Array.from({ length: lineCount }, (_, idx) => (
                <span key={idx + 1}>{idx + 1}</span>
              ))}
            </div>
            <textarea
              ref={editorRef}
              aria-label={labels.source}
              data-field-variant="code"
              className={styles.codeArea}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              value={source}
              onScroll={(event) => {
                if (gutterRef.current) {
                  gutterRef.current.scrollTop = event.currentTarget.scrollTop;
                }
              }}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                  event.preventDefault();
                  compile();
                } else if (event.key === "Tab") {
                  event.preventDefault();
                  insertSnippet("  ");
                }
              }}
              onChange={(event) => setSource(event.target.value)}
            />
          </div>

          <input
            ref={upload}
            type="file"
            accept=".tex,text/x-tex"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void openFile(file);
            }}
          />

          <div className={styles.paneFooter}>
            <div className={styles.footerInfo}>
              <p className={styles.privacyNote}>
                <Lock size={12} aria-hidden="true" />
                <span>{labels.privacy}</span>
              </p>
              {status && (
                <p
                  role="status"
                  className={error ? styles.statusError : styles.statusInfo}
                >
                  {labels[status]}
                </p>
              )}
            </div>

            <div className={styles.compileActions}>
              {busy && (
                <ActionButton onClick={() => stop("cancelled")}>
                  <X size={15} aria-hidden="true" /> {labels.cancel}
                </ActionButton>
              )}
              <ActionButton
                variant="primary"
                loading={busy}
                disabled={!source.trim() || reading}
                onClick={compile}
              >
                <Play size={15} aria-hidden="true" /> {labels.compile}
              </ActionButton>
            </div>
          </div>

          {log && (
            <details open className={styles.log}>
              <summary>{labels.log}</summary>
              <pre>{log}</pre>
            </details>
          )}
        </div>

        {/* Right: PDF Preview Pane */}
        <div className={styles.pane}>
          <div className={styles.paneHeader}>
            <div className={styles.paneIdentity}>
              <h2 className={styles.paneTitle}>{labels.output}</h2>
              {busy ? (
                <span className={`${styles.stateBadge} ${styles.stateBusy}`}>
                  {labels.compiling}
                </span>
              ) : stale ? (
                <span className={`${styles.stateBadge} ${styles.stateStale}`}>
                  {locale === "id" ? "Perlu kompilasi ulang" : "Outdated"}
                </span>
              ) : output ? (
                <span className={`${styles.stateBadge} ${styles.stateReady}`}>
                  {labels.ready}
                </span>
              ) : null}
            </div>

            <ActionButton
              disabled={!output || stale || busy}
              onClick={() => {
                if (output && !stale)
                  downloadBlob(
                    new Blob([output.pdf], { type: "application/pdf" }),
                    `${output.name}.pdf`
                  );
              }}
            >
              <Download size={15} aria-hidden="true" /> {labels.download}
            </ActionButton>
          </div>

          {stale && <div className={styles.staleBanner}>{labels.edited}</div>}

          <div className={styles.previewStage}>
            {output ? (
              <LatexPreview key={output.id} pdf={output.pdf} copy={labels} />
            ) : (
              <div className={styles.emptyStage}>
                <div className={styles.paperMock} aria-hidden="true">
                  <span className={styles.paperMockBadge}>PDF</span>
                  <span className={styles.paperMockTitle} />
                  <span className={styles.paperMockLine} />
                  <span className={styles.paperMockLineShort} />
                  <div className={styles.paperMockEq} />
                  <span className={styles.paperMockLine} />
                </div>
                <div className={styles.emptyCopy}>
                  <p className={styles.emptyTitle}>
                    <FileText size={15} aria-hidden="true" />
                    {labels.output}
                  </p>
                  <p className={styles.emptyDesc}>{labels.empty}</p>
                </div>
                <ActionButton
                  variant="primary"
                  loading={busy}
                  disabled={!source.trim() || reading}
                  onClick={compile}
                >
                  <Play size={15} aria-hidden="true" /> {labels.compile}
                </ActionButton>
              </div>
            )}
          </div>
        </div>
      </div>

      {showRuntime && (
        <iframe
          title={locale === "id" ? "Kompilator LaTeX" : "LaTeX compiler"}
          ref={frame}
          src={latexRuntimePath}
          hidden
        />
      )}
    </section>
  );
}
