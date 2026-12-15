"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { useEffect, useRef, useState } from "react";
import { BookOpen, Download, FileCode, Play, Upload, X } from "lucide-react";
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
  const ready = useRef(false);
  const pending = useRef<{ id: number; source: string; name: string } | null>(null);
  const sequence = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const busy = status === "starting" || status === "compiling";
  const stale = Boolean(output && (output.source !== source || output.name !== name));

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
    if (new TextEncoder().encode(source).byteLength > maxLatexBytes) {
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
    <section className={`workspace-page page-width ${ui.toolkit}`}>
      <ToolHeader title={labels.title} icon={<FileCode size={24} />} />
      <div className={ui.layout}>
        <div className={`${ui.panel} ${ui.stack}`}>
          <label className={`${ui.field} ${styles.source}`}>
            {labels.source}
            <textarea
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              value={source}
              onChange={(event) => setSource(event.target.value)}
            />
          </label>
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
          <div className={ui.row}>
            <ActionButton
              disabled={busy || reading}
              onClick={() => upload.current?.click()}
            >
              <Upload size={16} aria-hidden="true" /> {labels.open}
            </ActionButton>
            <ActionButton
              disabled={!source.trim()}
              onClick={() =>
                downloadBlob(
                  new Blob([source], { type: "text/plain;charset=utf-8" }),
                  `${name}.tex`
                )
              }
            >
              <Download size={16} aria-hidden="true" /> {labels.save}
            </ActionButton>
            <ActionButton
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
              <BookOpen size={16} aria-hidden="true" /> {labels.template}
            </ActionButton>
          </div>
          <div className={ui.row}>
            <ActionButton
              variant="primary"
              loading={busy}
              disabled={!source.trim() || reading}
              onClick={compile}
            >
              <Play size={16} aria-hidden="true" /> {labels.compile}
            </ActionButton>
            {busy && (
              <ActionButton onClick={() => stop("cancelled")}>
                <X size={16} aria-hidden="true" /> {labels.cancel}
              </ActionButton>
            )}
          </div>
          <p className={ui.hint}>{labels.privacy}</p>
          {status && (
            <p role="status" className={error ? ui.error : ui.hint}>
              {labels[status]}
            </p>
          )}
          {log && (
            <details open className={styles.log}>
              <summary>{labels.log}</summary>
              <pre>{log}</pre>
            </details>
          )}
        </div>
        <div className={`${ui.panel} ${ui.stack}`}>
          <div className={`${ui.row} ${styles.previewHeader}`}>
            <h2>{labels.output}</h2>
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
              <Download size={16} aria-hidden="true" /> {labels.download}
            </ActionButton>
          </div>
          {stale && <p className={ui.hint}>{labels.edited}</p>}
          {output ? (
            <LatexPreview key={output.id} pdf={output.pdf} copy={labels} />
          ) : (
            <p className={ui.hint}>{labels.empty}</p>
          )}
        </div>
      </div>
      {showRuntime && (
        <iframe title="LaTeX compiler" ref={frame} src={latexRuntimePath} hidden />
      )}
    </section>
  );
}
