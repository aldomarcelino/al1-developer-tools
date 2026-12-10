"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import styles from "../styles.module.css";

import { useNotice } from "@/hooks/use-notice";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";

import { useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Copy,
  FileDiff,
  Info,
  Play,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  calculateDiffStats,
  alignDiffRows,
  computeUnifiedDiff,
  DiffOptions,
  sampleModifiedJson,
  sampleModifiedText,
  sampleOriginalJson,
  sampleOriginalText,
} from "@/features/diff-viewer/lib/diff";
import { CustomSelect } from "@/components/ui/custom-select";
import { ToolHeader } from "@/components/cummon/tool-header";
import { useI18n } from "@/lib/i18n/context";

const copyByLocale = {
  en: {
    initialNotice: "Sample comparison loaded. Click 'Compare Diff' to view changes.",
    compareError: "Could not compare these inputs.",
    swappedNotice: "Swapped original and modified contents.",
    modeSwitched: (m: string) => `Switched to ${m.toUpperCase()} comparison mode.`,
    copiedDiff: "Unified diff copied to clipboard.",
    copyFailed: "Failed to copy diff.",
    fileTooLarge: "Please choose a file smaller than 2 MB.",
    loadedFile: (name: string) => `Loaded "${name}".`,
    readError: "Could not read uploaded file.",
    typeLabel: "Type",
    typeOptions: [
      { value: "text", label: "Plain Text" },
      { value: "json", label: "JSON Data" },
    ],
    viewLabel: "View",
    viewOptions: [
      { value: "split", label: "Side-by-side" },
      { value: "unified", label: "Unified" },
    ],
    swapTitle: "Swap Original & Modified inputs",
    swap: "Swap",
    clearedBoth: "Cleared both inputs.",
    clearTitle: "Clear both inputs",
    clear: "Clear",
    diffGenerated: "Diff generated.",
    compareTitle: "Compare inputs and view diff",
    compareBtn: (n: number) => `Compare Diff (${n} changes)`,
    identicalPill: "✓ Identical",
    copyDiffTitle: "Copy unified diff output",
    copied: "Copied!",
    copyDiff: "Copy Diff",
    backTitle: "Return to edit inputs",
    backBtn: "Back to Inputs",
    ignoreWhitespace: "Ignore whitespace",
    ignoreCase: "Ignore letter case",
    sortJson: "Sort JSON keys (Semantic)",
    origTab: (n: number) => `Original (${n} lines)`,
    modTab: (n: number) => `Modified (${n} lines)`,
    origHeader: "Original (Before)",
    modHeader: "Modified (After)",
    uploadOrigTitle: "Upload original file",
    clearOrigTitle: "Clear original text",
    uploadModTitle: "Upload modified file",
    clearModTitle: "Clear modified text",
    origPlaceholder: "Paste or type original text / JSON...",
    modPlaceholder: "Paste or type modified text / JSON...",
    origAria: "Original text input",
    modAria: "Modified text input",
    linesCount: (n: number) => `${n} lines`,
    origLabel: "Original",
    modLabel: "Modified",
    splitTitle: "Side-by-Side Comparison (50 / 50)",
    unifiedTitle: "Unified Diff Sequence",
    identicalMsg: "Content is 100% identical",
    modifiedMsg: (n: number) => `${n} line${n > 1 ? "s" : ""} modified`,
    statsFooter: (add: number, del: number) => ({ add: `Additions: +${add}`, del: `Deletions: -${del}` }),
    docsTitle: "Compare Text and JSON with Confidence",
    docsDesc:
      "Whether debugging API payload changes, reviewing config files, or inspecting prose modifications, the Diff Viewer gives you precision at line level.",
    semanticTitle: "Semantic JSON Sorting",
    semanticDesc:
      "When enabled, JSON keys are sorted alphabetically before comparison. This prevents false positives caused solely by reordered keys in your objects.",
    privacyTitle: "100% Client-Side Privacy",
    privacyDesc:
      "Your sensitive tokens, secret configs, and proprietary code never touch our servers. All diff calculations run locally in your browser.",
  },
  id: {
    initialNotice: "Contoh perbandingan sudah dimuat. Klik 'Bandingkan' untuk melihat perbedaannya.",
    compareError: "Input ini tidak dapat dibandingkan.",
    swappedNotice: "Teks awal dan teks revisi berhasil ditukar.",
    modeSwitched: (m: string) => `Beralih ke mode perbandingan ${m.toUpperCase()}.`,
    copiedDiff: "Hasil diff berhasil disalin ke clipboard.",
    copyFailed: "Gagal menyalin hasil diff.",
    fileTooLarge: "Pilih file dengan ukuran di bawah 2 MB.",
    loadedFile: (name: string) => `Berhasil memuat "${name}".`,
    readError: "File yang diunggah tidak dapat dibaca.",
    typeLabel: "Format",
    typeOptions: [
      { value: "text", label: "Teks Biasa" },
      { value: "json", label: "Data JSON" },
    ],
    viewLabel: "Tampilan",
    viewOptions: [
      { value: "split", label: "Berdampingan" },
      { value: "unified", label: "Menyatu" },
    ],
    swapTitle: "Tukar isi Teks Awal & Teks Revisi",
    swap: "Tukar",
    clearedBoth: "Kedua kolom input sudah dibersihkan.",
    clearTitle: "Bersihkan kedua input",
    clear: "Bersihkan",
    diffGenerated: "Perbandingan selesai dibuat.",
    compareTitle: "Bandingkan kedua input dan lihat perubahannya",
    compareBtn: (n: number) => `Bandingkan (${n} perubahan)`,
    identicalPill: "✓ Identik",
    copyDiffTitle: "Salin hasil unified diff",
    copied: "Tersalin!",
    copyDiff: "Salin Diff",
    backTitle: "Kembali untuk mengubah input",
    backBtn: "Edit Input",
    ignoreWhitespace: "Abaikan spasi",
    ignoreCase: "Abaikan huruf besar/kecil",
    sortJson: "Urutkan key JSON (Semantik)",
    origTab: (n: number) => `Awal (${n} baris)`,
    modTab: (n: number) => `Revisi (${n} baris)`,
    origHeader: "Teks Awal (Sebelum)",
    modHeader: "Teks Revisi (Sesudah)",
    uploadOrigTitle: "Unggah file awal",
    clearOrigTitle: "Bersihkan teks awal",
    uploadModTitle: "Unggah file revisi",
    clearModTitle: "Bersihkan teks revisi",
    origPlaceholder: "Tempel atau ketik teks / JSON awal...",
    modPlaceholder: "Tempel atau ketik teks / JSON revisi...",
    origAria: "Input teks awal",
    modAria: "Input teks revisi",
    linesCount: (n: number) => `${n} baris`,
    origLabel: "Awal",
    modLabel: "Revisi",
    splitTitle: "Perbandingan Berdampingan (50 / 50)",
    unifiedTitle: "Urutan Diff Menyatu",
    identicalMsg: "Kedua isi sama persis (100% identik)",
    modifiedMsg: (n: number) => `${n} baris berubah`,
    statsFooter: (add: number, del: number) => ({ add: `Penambahan: +${add}`, del: `Penghapusan: -${del}` }),
    docsTitle: "Bandingkan Teks dan JSON dengan Akurat",
    docsDesc:
      "Baik saat melacak perubahan payload API, meninjau file konfigurasi, maupun memeriksa revisi naskah, Diff Viewer menampilkan perbedaan hingga tingkat baris.",
    semanticTitle: "Pengurutan JSON Semantik",
    semanticDesc:
      "Saat diaktifkan, key JSON diurutkan sesuai abjad sebelum dibandingkan agar perubahan urutan key saja tidak terbaca sebagai perbedaan.",
    privacyTitle: "100% Diproses di Browser",
    privacyDesc:
      "Token, konfigurasi rahasia, maupun kode internal Anda tidak pernah dikirim ke server. Semua perbandingan berjalan lokal di perangkat Anda.",
  },
} as const;

export function DiffWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [screen, setScreen] = useState<"input" | "diff">("input");
  const [mode, setMode] = useState<"text" | "json">("text");
  const [view, setView] = useState<"split" | "unified">("split");
  const [original, setOriginal] = useState(sampleOriginalText);
  const [modified, setModified] = useState(sampleModifiedText);
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [normalizeJson, setNormalizeJson] = useState(true);
  const [copied, setCopied] = useState(false);
  const [mobileTab, setMobileTab] = useState<"original" | "modified">("original");
  const [notice, setNoticeWithTimeout] = useNotice(c.initialNotice);

  const uploadOrigRef = useRef<HTMLInputElement>(null);
  const uploadModRef = useRef<HTMLInputElement>(null);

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
    if (m === "json") {
      setOriginal(sampleOriginalJson);
      setModified(sampleModifiedJson);
    } else {
      setOriginal(sampleOriginalText);
      setModified(sampleModifiedText);
    }
    setNoticeWithTimeout(c.modeSwitched(m));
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
      setNoticeWithTimeout(c.loadedFile(file.name));
    } catch {
      setNoticeWithTimeout(c.readError);
    } finally {
      if (target === "orig" && uploadOrigRef.current) uploadOrigRef.current.value = "";
      if (target === "mod" && uploadModRef.current) uploadModRef.current.value = "";
    }
  };

  const origLineCount = original ? original.split("\n").length : 0;
  const modLineCount = modified ? modified.split("\n").length : 0;

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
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
      <ToolHeader toolSlug="diff-viewer" title="Text & JSON Diff Viewer" icon={<FileDiff size={24} />} />

      {/* Unified Workspace Toolbar */}
      <div className="workspace-toolbar">
        <div className="toolbar-group">
          <CustomSelect
            label={c.typeLabel}
            value={mode}
            onChange={handleModeChange}
            options={[...c.typeOptions]}
          />

          {screen === "diff" && (
            <CustomSelect
              label={c.viewLabel}
              value={view}
              onChange={(v) => setView(v as "split" | "unified")}
              options={[...c.viewOptions]}
            />
          )}

          <ActionButton
            variant="secondary"
            onClick={handleSwap}
            title={c.swapTitle}
          >
            <ArrowLeftRight size={14} />
            {c.swap}
          </ActionButton>

          {screen === "input" && (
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
          )}
        </div>

        {/* Right Action Group - Consistent Positions */}
        <div className="toolbar-group">
          {screen === "input" ? (
            <ActionButton
              variant="primary"
              disabled={Boolean(comparison.error)}
              onClick={() => {
                setScreen("diff");
                setNoticeWithTimeout(c.diffGenerated);
              }}
              title={c.compareTitle}
            >
              <Play size={14} />
              {c.compareBtn(stats.totalChanges)}
            </ActionButton>
          ) : (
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
              <ActionButton
                variant="secondary"
                success={copied}
                onClick={handleCopyDiff}
                title={c.copyDiffTitle}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? c.copied : c.copyDiff}
              </ActionButton>
              <ActionButton
                variant="primary"
                onClick={() => setScreen("input")}
                title={c.backTitle}
              >
                <ArrowLeft size={14} />
                {c.backBtn}
              </ActionButton>
            </>
          )}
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

      {/* Mode 1: INPUT MODE */}
      {screen === "input" ? (
        <>
          {/* Mobile Tab Switcher */}
          <div className="mobile-editor-tabs">
            <button
              aria-pressed={mobileTab === "original"}
              onClick={() => setMobileTab("original")}
            >
              {c.origTab(origLineCount)}
            </button>
            <button
              aria-pressed={mobileTab === "modified"}
              onClick={() => setMobileTab("modified")}
            >
              {c.modTab(modLineCount)}
            </button>
          </div>

          {/* Dual Input Editor Panes */}
          <div className="editor-layout" style={{ minHeight: "640px", height: "700px" }}>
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
                <span>{c.linesCount(origLineCount)}</span>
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
                <span>{c.linesCount(modLineCount)}</span>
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
              <span>
                {view === "split" ? c.splitTitle : c.unifiedTitle}
              </span>
            </div>
            <div className="diff-stats-pills">
              <span>
                {stats.totalChanges === 0
                  ? c.identicalMsg
                  : c.modifiedMsg(stats.totalChanges)}
              </span>
            </div>
          </div>

          <div className="diff-table-wrapper">
            {view === "split" ? (
              /* Side By Side Table with Fixed 50/50 Colgroup */
              <table className="diff-table">
                <colgroup>
                  <col style={{ width: "44px" }} />
                  <col style={{ width: "22px" }} />
                  <col style={{ width: "calc(50% - 67px)" }} />
                  <col style={{ width: "1px" }} />
                  <col style={{ width: "44px" }} />
                  <col style={{ width: "22px" }} />
                  <col style={{ width: "calc(50% - 67px)" }} />
                </colgroup>
                <tbody>
                  {sideBySideDiff.map((row, idx) => {
                    const origType = row.original?.type || "empty";
                    const modType = row.modified?.type || "empty";

                    return (
                      <tr
                        key={idx}
                        className={
                          origType === "removed" || modType === "added"
                            ? origType === "removed" && modType === "added"
                              ? "diff-row-modified"
                              : origType === "removed"
                                ? "diff-row-removed"
                                : "diff-row-added"
                            : "diff-row-unchanged"
                        }
                      >
                        {/* Original Side */}
                        <td className="diff-num">{row.original?.lineNumber || ""}</td>
                        <td
                          className={`diff-marker ${
                            origType === "removed" ? "diff-unified-marker-del" : ""
                          }`}
                        >
                          {origType === "removed" ? "-" : ""}
                        </td>
                        <td
                          className={`diff-code ${
                            origType === "empty"
                              ? "diff-cell-empty"
                              : origType === "removed"
                                ? "diff-row-removed"
                                : ""
                          }`}
                        >
                          {row.original?.text || ""}
                        </td>

                        <td className="diff-sep" />

                        {/* Modified Side */}
                        <td className="diff-num">{row.modified?.lineNumber || ""}</td>
                        <td
                          className={`diff-marker ${
                            modType === "added" ? "diff-unified-marker-add" : ""
                          }`}
                        >
                          {modType === "added" ? "+" : ""}
                        </td>
                        <td
                          className={`diff-code ${
                            modType === "empty"
                              ? "diff-cell-empty"
                              : modType === "added"
                                ? "diff-row-added"
                                : ""
                          }`}
                        >
                          {row.modified?.text || ""}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              /* Unified Single Column Table with Colgroup */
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
              {c.statsFooter(stats.additions, stats.deletions).add} <i></i>{" "}
              {c.statsFooter(stats.additions, stats.deletions).del}
            </span>
          </div>
        </section>
      )}

      {/* Feedback banner */}
      {comparison.error && (
        <div className="feedback error" role="alert">
          {comparison.error}
        </div>
      )}
      {notice && (
        <div className="feedback success" role="status">
          <Info size={15} />
          <span>{notice}</span>
        </div>
      )}

      {/* Documentation Section */}
      <section className="workspace-docs">
        <div>
          <h2>{c.docsTitle}</h2>
          <p>{c.docsDesc}</p>
        </div>

        <div className="docs-details">
          <p>
            <Sparkles size={18} />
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
    </div>
  );
}
