"use client";

import { useToolText } from "@/hooks/use-tool-file";
import { useWorkspaceFullscreen } from "@/hooks/use-workspace-fullscreen";
import { trackToolUsed } from "@/lib/browser/analytics";

import styles from "../styles.module.css";

import { useNotice } from "@/hooks/use-notice";
import { useSnackbar } from "@/hooks/use-snackbar";
import { Snackbar } from "@/components/ui/snackbar";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Copy,
  FileDiff,
  Info,
  Maximize2,
  Minimize2,
  Play,
  ShieldCheck,
  GitCompareArrows,
  Trash2,
  Upload,
} from "lucide-react";
import {
  calculateDiffStats,
  alignDiffRows,
  computeUnifiedDiff,
  DiffOptions,
} from "@/features/diff-viewer/lib/diff";
import { CustomSelect } from "@/components/ui/custom-select";
import { ToolHeader } from "@/components/cummon/tool-header";
import { useI18n } from "@/lib/i18n/context";

export function DiffWorkspace() {
  const { t } = useI18n();
  const c = t.diffViewer;
  const [screen, setScreen] = useState<"input" | "diff">("input");
  const [mode, setMode] = useState<"text" | "json">("text");
  const [view, setView] = useState<"split" | "unified">("split");
  const { expanded, setExpanded } = useWorkspaceFullscreen();
  const workspaceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(max-width: 720px)").matches) {
      setView("unified");
    }
  }, []);
  const [original, setOriginal] = useState("");
  const [modified, setModified] = useState("");
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [normalizeJson, setNormalizeJson] = useState(true);
  const [copied, setCopied] = useState(false);
  const [mobileTab, setMobileTab] = useState<"original" | "modified">("original");
  const [notice, setNoticeWithTimeout] = useNotice();
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const uploadOrigRef = useRef<HTMLInputElement>(null);
  const uploadModRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    const workspace = workspaceRef.current;
    const panel = workspace?.querySelector(".diff-input-editor");
    if (!workspace || !panel || expanded) return;

    const fitPanel = () => {
      const top = Math.ceil(panel.getBoundingClientRect().top + window.scrollY);
      workspace.style.setProperty("--diff-panel-top", `${top}px`);
    };
    fitPanel();

    const observer = new ResizeObserver(fitPanel);
    observer.observe(workspace);
    window.addEventListener("resize", fitPanel);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fitPanel);
    };
  }, [expanded, screen]);

  const diffOptions: DiffOptions = useMemo(
    () => ({
      ignoreWhitespace,
      ignoreCase,
      normalizeJson: mode === "json" && normalizeJson,
    }),
    [ignoreWhitespace, ignoreCase, mode, normalizeJson]
  );

  const comparison = useMemo(() => {
    try {
      return { lines: computeUnifiedDiff(original, modified, diffOptions), error: "" };
    } catch (error) {
      return {
        lines: [],
        error: error instanceof Error ? error.message : c.compareError,
      };
    }
  }, [original, modified, diffOptions, c.compareError]);
  const unifiedDiff = comparison.lines;

  const sideBySideDiff = useMemo(() => alignDiffRows(unifiedDiff), [unifiedDiff]);

  const stats = useMemo(() => calculateDiffStats(unifiedDiff), [unifiedDiff]);

  const handleSwap = () => {
    const temp = original;
    setOriginal(modified);
    setModified(temp);
    setNoticeWithTimeout(c.swappedNotice);
  };

  const handleModeChange = (newMode: string) => {
    const m = newMode as "text" | "json";
    setMode(m);
    setNoticeWithTimeout(c.modeSwitched.replace("{m}", m.toUpperCase()));
  };

  const handleCopyDiff = async () => {
    try {
      const textOutput = unifiedDiff
        .map((line) => {
          const prefix =
            line.type === "added" ? "+ " : line.type === "removed" ? "- " : "  ";
          return prefix + line.text;
        })
        .join("\n");
      await navigator.clipboard.writeText(textOutput);
      trackToolUsed("diff-viewer");
      setCopied(true);
      setNoticeWithTimeout(c.copiedDiff);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNoticeWithTimeout(c.copyFailed);
    }
  };

  const handleUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: "orig" | "mod"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setNoticeWithTimeout(c.fileTooLarge);
      if (target === "orig" && uploadOrigRef.current) uploadOrigRef.current.value = "";
      if (target === "mod" && uploadModRef.current) uploadModRef.current.value = "";
      return;
    }
    try {
      const text = await file.text();
      if (target === "orig") setOriginal(text);
      else setModified(text);
      setNoticeWithTimeout(c.loadedFile.replace("{name}", file.name));
    } catch {
      setNoticeWithTimeout(c.readError);
    } finally {
      if (target === "orig" && uploadOrigRef.current) uploadOrigRef.current.value = "";
      if (target === "mod" && uploadModRef.current) uploadModRef.current.value = "";
    }
  };

  const origLineCount = original ? original.split("\n").length : 0;
  const modLineCount = modified ? modified.split("\n").length : 0;

  useToolText("diff-viewer", (text) => {
    setOriginal(text);
    setModified("");
  });

  return (
    <div
      ref={workspaceRef}
      className={`workspace-page page-width ${styles.scope}${expanded ? ` ${styles.expanded}` : ""}`}
    >
      <input
        ref={uploadOrigRef}
        type="file"
        style={{ display: "none" }}
        onChange={(e) => handleUpload(e, "orig")}
      />
      <input
        ref={uploadModRef}
        type="file"
        style={{ display: "none" }}
        onChange={(e) => handleUpload(e, "mod")}
      />

      {/* Reusable Tool Header (Breadcrumb & Heading) */}
      <ToolHeader
        toolSlug="diff-viewer"
        title="Text & JSON Diff Viewer"
        icon={<FileDiff size={24} />}
      />

      {/* Unified Workspace Toolbar */}
      <div className="workspace-toolbar">
        {/* Left Action Group - Primary & Editor Actions */}
        <div className="toolbar-group">
          {screen === "input" ? (
            <>
              <ActionButton
                variant="primary"
                disabled={Boolean(comparison.error) || (!original && !modified)}
                onClick={() => {
                  setScreen("diff");
                  showSnackbar(c.diffGenerated, "success");
                }}
                title={c.compareTitle}
              >
                <Play size={14} />
                {c.compareBtn.replace("{n}", String(stats.totalChanges))}
              </ActionButton>
              <ActionButton variant="secondary" onClick={handleSwap} title={c.swapTitle}>
                <ArrowLeftRight size={14} />
                {c.swap}
              </ActionButton>
              <ActionButton
                variant="danger"
                onClick={() => {
                  setOriginal("");
                  setModified("");
                  setNoticeWithTimeout(c.clearedBoth);
                }}
                title={c.clearTitle}
              >
                <Trash2 size={14} />
                {c.clear}
              </ActionButton>
            </>
          ) : (
            <>
              <ActionButton
                variant="primary"
                onClick={() => setScreen("input")}
                title={c.backTitle}
              >
                <ArrowLeft size={14} />
                {c.backBtn}
              </ActionButton>
              <ActionButton
                variant="secondary"
                success={copied}
                onClick={handleCopyDiff}
                title={c.copyDiffTitle}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? c.copied : c.copyDiff}
              </ActionButton>
              <ActionButton variant="secondary" onClick={handleSwap} title={c.swapTitle}>
                <ArrowLeftRight size={14} />
                {c.swap}
              </ActionButton>
            </>
          )}
        </div>

        {/* Right Group - Stats & Configuration */}
        <div className={`toolbar-group ${styles.viewControls}`}>
          {screen === "diff" && (
            <>
              <div className="diff-stats-pills">
                {stats.totalChanges === 0 ? (
                  <span className="diff-pill identical">{c.identicalPill}</span>
                ) : (
                  <>
                    <span className="diff-pill additions">+{stats.additions}</span>
                    <span className="diff-pill deletions">-{stats.deletions}</span>
                  </>
                )}
              </div>
              <CustomSelect
                label={c.viewLabel}
                value={view}
                onChange={(v) => setView(v as "split" | "unified")}
                options={[...c.viewOptions]}
              />
            </>
          )}

          <CustomSelect
            label={c.typeLabel}
            value={mode}
            onChange={handleModeChange}
            options={[...c.typeOptions]}
          />
          <ActionButton
            variant="secondary"
            iconOnly
            active={expanded}
            aria-label={expanded ? c.exitFullscreen : c.fullscreen}
            title={expanded ? c.exitFullscreen : c.fullscreen}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? (
              <Minimize2 size={16} aria-hidden="true" />
            ) : (
              <Maximize2 size={16} aria-hidden="true" />
            )}
          </ActionButton>
        </div>
      </div>

      {/* Options Bar */}
      <div className="markdown-format-toolbar">
        <div className="diff-toolbar-options">
          <label className="diff-checkbox-label">
            <Checkbox
              checked={ignoreWhitespace}
              onChange={(e) => setIgnoreWhitespace(e.target.checked)}
            />
            <span>{c.ignoreWhitespace}</span>
          </label>
          <label className="diff-checkbox-label">
            <Checkbox
              checked={ignoreCase}
              onChange={(e) => setIgnoreCase(e.target.checked)}
            />
            <span>{c.ignoreCase}</span>
          </label>
          {mode === "json" && (
            <label className="diff-checkbox-label">
              <Checkbox
                checked={normalizeJson}
                onChange={(e) => setNormalizeJson(e.target.checked)}
              />
              <span>{c.sortJson}</span>
            </label>
          )}
        </div>
      </div>

      {comparison.error && (
        <div className={`feedback error ${styles.feedback}`} role="alert">
          {comparison.error}
        </div>
      )}
      {notice && (
        <div className={`feedback success ${styles.feedback}`} role="status">
          <Info size={15} />
          <span>{notice}</span>
        </div>
      )}

      {/* Mode 1: INPUT MODE */}
      {screen === "input" ? (
        <>
          {/* Mobile Tab Switcher */}
          <div className="mobile-editor-tabs">
            <button
              aria-pressed={mobileTab === "original"}
              onClick={() => setMobileTab("original")}
            >
              {c.origTab.replace("{n}", String(origLineCount))}
            </button>
            <button
              aria-pressed={mobileTab === "modified"}
              onClick={() => setMobileTab("modified")}
            >
              {c.modTab.replace("{n}", String(modLineCount))}
            </button>
          </div>

          {/* Dual Input Editor Panes */}
          <div className="editor-layout diff-input-editor">
            {/* Original Input */}
            <section
              className={`editor-pane ${mobileTab === "original" ? "mobile-active" : ""}`}
            >
              <div className="editor-header">
                <span>
                  <span className="pane-dot" />
                  {c.origHeader} <small>{mode.toUpperCase()}</small>
                </span>
                <div className="editor-actions">
                  <ActionButton
                    variant="ghost"
                    size="sm"
                    iconOnly
                    onClick={() => uploadOrigRef.current?.click()}
                    title={c.uploadOrigTitle}
                  >
                    <Upload size={14} />
                  </ActionButton>
                  <ActionButton
                    variant="danger"
                    size="sm"
                    iconOnly
                    onClick={() => setOriginal("")}
                    title={c.clearOrigTitle}
                  >
                    <Trash2 size={14} />
                  </ActionButton>
                </div>
              </div>
              <div className="editor-body" style={{ height: "100%", flex: 1 }}>
                <textarea
                  className="wrap"
                  value={original}
                  onChange={(event) => {
                    setOriginal(event.target.value);
                    if (event.target.value) trackToolUsed("diff-viewer");
                  }}
                  placeholder={c.origPlaceholder}
                  spellCheck={false}
                  aria-label={c.origAria}
                />
              </div>
              <div className="editor-footer">
                <span>{c.linesCount.replace("{n}", String(origLineCount))}</span>
                <span>{c.origLabel}</span>
              </div>
            </section>

            {/* Modified Input */}
            <section
              className={`editor-pane ${mobileTab === "modified" ? "mobile-active" : ""}`}
            >
              <div className="editor-header">
                <span>
                  <span className="pane-dot green" />
                  {c.modHeader} <small>{mode.toUpperCase()}</small>
                </span>
                <div className="editor-actions">
                  <ActionButton
                    variant="ghost"
                    size="sm"
                    iconOnly
                    onClick={() => uploadModRef.current?.click()}
                    title={c.uploadModTitle}
                  >
                    <Upload size={14} />
                  </ActionButton>
                  <ActionButton
                    variant="danger"
                    size="sm"
                    iconOnly
                    onClick={() => setModified("")}
                    title={c.clearModTitle}
                  >
                    <Trash2 size={14} />
                  </ActionButton>
                </div>
              </div>
              <div className="editor-body" style={{ height: "100%", flex: 1 }}>
                <textarea
                  className="wrap"
                  value={modified}
                  onChange={(event) => {
                    setModified(event.target.value);
                    if (event.target.value) trackToolUsed("diff-viewer");
                  }}
                  placeholder={c.modPlaceholder}
                  spellCheck={false}
                  aria-label={c.modAria}
                />
              </div>
              <div className="editor-footer">
                <span>{c.linesCount.replace("{n}", String(modLineCount))}</span>
                <span>{c.modLabel}</span>
              </div>
            </section>
          </div>
        </>
      ) : (
        /* Mode 2: DIFF PREVIEW MODE */
        <section className="diff-container">
          <div className="diff-container-header">
            <div className="diff-header-side">
              <span className="pane-dot green" />
              <span>{view === "split" ? c.splitTitle : c.unifiedTitle}</span>
            </div>
            <div className="diff-stats-pills">
              <span>
                {stats.totalChanges === 0
                  ? c.identicalMsg
                  : c.modifiedMsg.replace("{n}", String(stats.totalChanges))}
              </span>
            </div>
          </div>

          <div
            className="diff-table-wrapper"
            role="region"
            aria-label={view === "split" ? c.splitTitle : c.unifiedTitle}
          >
            {view === "split" ? (
              <table className="diff-table">
                <colgroup>
                  <col style={{ width: "44px" }} />
                  <col style={{ width: "22px" }} />
                  <col />
                  <col className={styles.splitDivider} />
                  <col style={{ width: "44px" }} />
                  <col style={{ width: "22px" }} />
                  <col />
                </colgroup>
                <tbody>
                  {sideBySideDiff.map((row, index) => (
                    <tr key={index}>
                      {(["original", "modified"] as const).map((side) => {
                        const line = row[side];
                        const type = line?.type ?? "empty";
                        const removed = type === "removed";
                        const added = type === "added";

                        return (
                          <Fragment key={side}>
                            {side === "modified" && (
                              <td className={styles.splitDivider} />
                            )}
                            <td className="diff-num">{line?.lineNumber || ""}</td>
                            <td
                              className={`diff-marker ${
                                removed
                                  ? "diff-unified-marker-del"
                                  : added
                                    ? "diff-unified-marker-add"
                                    : ""
                              }`}
                            >
                              {removed ? "-" : added ? "+" : ""}
                            </td>
                            <td
                              className={`diff-code ${
                                type === "empty" ? "diff-cell-empty" : `diff-row-${type}`
                              }`}
                            >
                              {line?.text}
                            </td>
                          </Fragment>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="diff-table">
                <colgroup>
                  <col style={{ width: "44px" }} />
                  <col style={{ width: "44px" }} />
                  <col style={{ width: "24px" }} />
                  <col />
                </colgroup>
                <tbody>
                  {unifiedDiff.map((line, idx) => {
                    const isAdded = line.type === "added";
                    const isRemoved = line.type === "removed";

                    return (
                      <tr
                        key={idx}
                        className={
                          isAdded
                            ? "diff-row-added"
                            : isRemoved
                              ? "diff-row-removed"
                              : "diff-row-unchanged"
                        }
                      >
                        <td className="diff-num">{line.originalLineNumber || ""}</td>
                        <td className="diff-num">{line.modifiedLineNumber || ""}</td>
                        <td
                          className={`diff-marker ${
                            isAdded
                              ? "diff-unified-marker-add"
                              : isRemoved
                                ? "diff-unified-marker-del"
                                : ""
                          }`}
                        >
                          {isAdded ? "+" : isRemoved ? "-" : " "}
                        </td>
                        <td className="diff-code">{line.text}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="editor-footer" style={{ justifyContent: "space-between" }}>
            <span>
              {c.statsFooter.add.replace("{add}", String(stats.additions))} <i></i>{" "}
              {c.statsFooter.del.replace("{del}", String(stats.deletions))}
            </span>
          </div>
        </section>
      )}

      {/* Documentation Section */}
      <section className="workspace-docs">
        <div>
          <h2>{c.docsTitle}</h2>
          <p>{c.docsDesc}</p>
        </div>

        <div className="docs-details">
          <p>
            <GitCompareArrows size={18} />
            <span>
              <strong>{c.semanticTitle}</strong>
              {c.semanticDesc}
            </span>
          </p>
          <p>
            <ShieldCheck size={18} />
            <span>
              <strong>{c.privacyTitle}</strong>
              {c.privacyDesc}
            </span>
          </p>
        </div>
      </section>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} inline={expanded} />
    </div>
  );
}
