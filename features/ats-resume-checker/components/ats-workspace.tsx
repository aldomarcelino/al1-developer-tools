"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clipboard,
  Copy,
  Download,
  FileText,
  GitCompareArrows,
  HelpCircle,
  Lock,
  Printer,
  RefreshCw,
  ScanSearch,
  Search,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { DropArea } from "@/components/ui/drop-area";
import { useI18n } from "@/lib/i18n/context";
import { formatBytes } from "@/lib/format/file-size";
import shared from "@/styles/shared/toolkit.module.css";
import { analyzeResume, compareAnalyses } from "../lib/engine";
import {
  parseDocxArrayBuffer,
  parsePdfArrayBuffer,
  parsePlainText,
  validateResumeFile,
} from "../lib/parsers";
import {
  formatChecklistText,
  generateAnalysisPdfReport,
} from "../lib/reports";
import type {
  AtsBand,
  DiagnosticFinding,
  ParsedResume,
  ResumeAnalysisResult,
} from "../lib/types";
import styles from "../styles.module.css";

type Translate = (en: string, id: string) => string;

const BAND_COLORS: Record<AtsBand, string> = {
  strong: BRAND_COLORS.green,
  good: BRAND_COLORS.lime,
  needs_improvement: BRAND_COLORS.orange,
  significant_concerns: BRAND_COLORS.lilac,
  unavailable: BRAND_COLORS.lilac,
};

function atsBandLabel(
  band: AtsBand,
  bands: Record<AtsBand, { label: string; summary: string }>
): { label: string; summary: string; color: string } {
  const { label, summary } = bands[band];
  return { label, summary, color: BAND_COLORS[band] };
}

type ResultTab = "overview" | "ats" | "job_match" | "quality" | "extracted";

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ScoreRing({
  score,
  color,
}: {
  score: number | null;
  color: string;
}) {
  const r = 46;
  const c = 2 * Math.PI * r;
  const pct = score !== null ? Math.max(0, Math.min(100, score)) : 0;
  const offset = c - (pct / 100) * c;

  return (
    <svg width="112" height="112" viewBox="0 0 112 112" aria-hidden="true">
      <circle
        cx="56"
        cy="56"
        r={r}
        fill="none"
        stroke="var(--border)"
        strokeWidth="10"
      />
      {score !== null && (
        <circle
          cx="56"
          cy="56"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform="rotate(-90 56 56)"
        />
      )}
      <text
        x="56"
        y="62"
        textAnchor="middle"
        fontSize="24"
        fontWeight="900"
        fill="currentColor"
      >
        {score !== null ? score : "—"}
      </text>
    </svg>
  );
}

export function AtsWorkspace() {
  const { locale, t: dict } = useI18n();
  const t: Translate = (en, id) => (locale === "id" ? id : en);

  // Input state
  const [inputMode, setInputMode] = useState<"file" | "paste">("file");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState("");
  const [showJd, setShowJd] = useState(false);
  const [jobDescription, setJobDescription] = useState("");
  const [targetTitle, setTargetTitle] = useState("");
  const [companyName, setCompanyName] = useState("");

  // Processing & result state
  const [stage, setStage] = useState<"idle" | "parsing" | "analyzing">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ResumeAnalysisResult | null>(null);
  const [previousResult, setPreviousResult] = useState<ResumeAnalysisResult | null>(null);
  const [isComparing, setIsComparing] = useState(false);

  // Results UI state
  const [activeTab, setActiveTab] = useState<ResultTab>("overview");
  const [addressedIds, setAddressedIds] = useState<Set<string>>(() => new Set());
  const [previewSearch, setPreviewSearch] = useState("");
  const [highlightPreview, setHighlightPreview] = useState(true);
  const [showPdfOriginal, setShowPdfOriginal] = useState(false);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Revoke PDF preview object URL on change/unmount
  useEffect(() => {
    if (!selectedFile || !selectedFile.name.toLowerCase().endsWith(".pdf")) {
      setPdfPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPdfPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedFile]);

  const showToast = (msg: string) => {
    setCopiedBanner(msg);
    window.setTimeout(() => setCopiedBanner(null), 2500);
  };

  const handleFileSelect = (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const check = validateResumeFile(file);
    if (!check.valid) {
      setErrorMsg(check.error ?? t("Invalid file.", "File tidak valid."));
      return;
    }
    setErrorMsg(null);
    setSelectedFile(file);
  };

  const runAnalysis = async () => {
    setErrorMsg(null);
    setStage("parsing");
    try {
      let parsed: ParsedResume;
      if (inputMode === "paste") {
        if (pastedText.trim().length < 20) {
          setErrorMsg(
            t(
              "Please paste at least 20 characters of resume text.",
              "Harap tempel minimal 20 karakter teks CV."
            )
          );
          setStage("idle");
          return;
        }
        parsed = parsePlainText(pastedText, "pasted-resume.txt", pastedText.length, "pasted");
      } else {
        if (!selectedFile) {
          setErrorMsg(t("Please select a resume file first.", "Harap pilih file CV terlebih dahulu."));
          setStage("idle");
          return;
        }
        const check = validateResumeFile(selectedFile);
        if (!check.valid || !check.sourceType) {
          setErrorMsg(check.error ?? t("Unsupported file.", "Format file tidak didukung."));
          setStage("idle");
          return;
        }

        if (check.sourceType === "txt") {
          const text = await selectedFile.text();
          parsed = parsePlainText(text, selectedFile.name, selectedFile.size, "txt");
        } else if (check.sourceType === "docx") {
          const buf = new Uint8Array(await selectedFile.arrayBuffer());
          parsed = await parseDocxArrayBuffer(buf, selectedFile.name, selectedFile.size);
        } else {
          const buf = new Uint8Array(await selectedFile.arrayBuffer());
          parsed = await parsePdfArrayBuffer(buf, selectedFile.name, selectedFile.size);
        }
      }

      setStage("analyzing");
      const next = analyzeResume(parsed, {
        jobDescription: showJd ? jobDescription : undefined,
        targetTitle,
        companyName,
      });

      if (isComparing && result) {
        setPreviousResult(result);
        setIsComparing(false);
      } else if (!isComparing) {
        setPreviousResult(null);
      }
      setResult(next);
      setAddressedIds(new Set());
      setActiveTab("overview");
      setShowPdfOriginal(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t(
              "We couldn't read this document. It may be corrupted or encrypted.",
              "Dokumen ini tidak dapat dibaca. File mungkin rusak atau terenkripsi."
            )
      );
    } finally {
      setStage("idle");
    }
  };

  const comparison = useMemo(() => {
    if (!previousResult || !result) return null;
    return compareAnalyses(previousResult, result);
  }, [previousResult, result]);

  const severityBadge = (sev: DiagnosticFinding["severity"]) => {
    switch (sev) {
      case "high":
        return { icon: XCircle, label: t("High impact", "Dampak tinggi"), color: "var(--error)" };
      case "medium":
        return { icon: AlertTriangle, label: t("Recommended", "Disarankan"), color: "var(--palette-orange)" };
      case "low":
        return { icon: HelpCircle, label: t("Optional", "Opsional"), color: "var(--palette-lilac)" };
      case "pass":
        return { icon: CheckCircle2, label: t("Passed", "Lolos"), color: "var(--palette-green)" };
      case "unavailable":
        return { icon: HelpCircle, label: t("Unavailable", "Tidak tersedia"), color: "var(--palette-lilac)" };
    }
  };

  const renderExtractedPreview = (res: ResumeAnalysisResult) => {
    const sectionSet = new Set(res.extracted.sections.map((s) => s.heading));
    const matchedTerms = res.jobMatch?.matched.flatMap((m) => m.matchedTokens) ?? [];
    const query = previewSearch.trim().toLowerCase();

    return res.parsed.rawText.split("\n").map((line, idx) => {
      const trimmed = line.trim();
      const isHeading = highlightPreview && sectionSet.has(trimmed);
      const matchesSearch = query ? line.toLowerCase().includes(query) : false;
      const hasKeyword =
        highlightPreview &&
        matchedTerms.some((tok) => line.toLowerCase().includes(tok.toLowerCase()));

      return (
        <div
          key={idx}
          style={{
            background: matchesSearch ? "rgba(248, 255, 118, 0.45)" : undefined,
            padding: "1px 0",
          }}
        >
          <span
            className={
              isHeading
                ? styles.highlightSection
                : hasKeyword
                  ? styles.highlightKeyword
                  : undefined
            }
          >
            {line || " "}
          </span>
        </div>
      );
    });
  };

  const bandInfo = result ? atsBandLabel(result.atsBand, dict.atsResumeChecker.bands) : null;

  return (
    <div className={`${shared.shell} page-width ${styles.shell}`}>
      <ToolHeader
        title={t("ATS Resume Checker", "Pemeriksa CV ATS")}
        toolSlug="ats-resume-checker"
        icon={<ScanSearch size={22} />}
        showBreadcrumbs
      />

      {/* Intro Hero */}
      <section className={styles.heroIntro}>
        <div>
          <h2 className={styles.heroTitle}>
            {t(
              "Know what's holding your resume back before you apply.",
              "Ketahui hambatan CV Anda sebelum melamar kerja."
            )}
          </h2>
          <p className={styles.heroSub}>
            {t(
              "Check text extractability, section structure, formatting risks, and optional job-description keyword match. Everything runs locally in your browser.",
              "Periksa keterbacaan teks, struktur bagian, risiko format, dan kecocokan kata kunci lowongan secara opsional. Seluruh proses berjalan lokal di browser Anda."
            )}
          </p>
          <div style={{ marginTop: 12 }}>
            <span className={styles.privacyBanner}>
              <Lock size={13} color="var(--palette-green)" />
              {t(
                "Your resume stays on your device. All analysis happens locally in your browser.",
                "CV Anda tetap di perangkat Anda. Seluruh analisis berjalan lokal di browser."
              )}
            </span>
          </div>
        </div>

        {/* Geometric resume scanning illustration */}
        <div style={{ display: "flex", justifyContent: "center" }} aria-hidden="true">
          <svg width="210" height="128" viewBox="0 0 210 128" fill="none">
            <rect x="20" y="14" width="110" height="100" rx="14" fill="var(--palette-lime)" stroke="var(--ink)" strokeWidth="2" />
            <rect x="44" y="8" width="116" height="106" rx="16" fill={BRAND_COLORS.surface} stroke="var(--ink)" strokeWidth="2" />
            <rect x="58" y="24" width="52" height="10" rx="5" fill="var(--ink)" />
            <rect x="58" y="42" width="84" height="8" rx="4" fill="var(--muted)" />
            <rect x="58" y="56" width="70" height="8" rx="4" fill="var(--muted)" />
            <rect x="58" y="74" width="84" height="12" rx="6" fill="var(--palette-green)" fillOpacity="0.3" stroke="var(--palette-green)" strokeWidth="1.5" />
            <line x1="36" y1="68" x2="176" y2="68" stroke="var(--palette-orange)" strokeWidth="3" strokeLinecap="round" />
            <circle cx="164" cy="36" r="18" fill="var(--palette-lilac)" stroke="var(--ink)" strokeWidth="2" />
            <path d="M157 36l5 5 10-10" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </section>

      {/* Stage 1 & 2: Upload & Optional JD */}
      {(!result || isComparing) && (
        <section className={styles.stageGrid}>
          <div className={styles.panel}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 800 }}>
                {isComparing
                  ? t("Upload Revised Resume to Compare", "Unggah CV Revisi untuk Dibandingkan")
                  : t("1. Upload or Paste Your Resume", "1. Unggah atau Tempel CV Anda")}
              </h3>
              <div className={styles.tabsBar}>
                <button
                  type="button"
                  className={`${styles.tabBtn} ${inputMode === "file" ? styles.tabBtnActive : ""}`}
                  onClick={() => setInputMode("file")}
                >
                  {t("Upload File", "Unggah File")}
                </button>
                <button
                  type="button"
                  className={`${styles.tabBtn} ${inputMode === "paste" ? styles.tabBtnActive : ""}`}
                  onClick={() => setInputMode("paste")}
                >
                  {t("Paste Text", "Tempel Teks")}
                </button>
              </div>
            </div>

            {inputMode === "file" ? (
              selectedFile ? (
                <div
                  style={{
                    padding: 16,
                    borderRadius: 14,
                    border: "1.5px solid var(--border-strong)",
                    background: "var(--surface-inset)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                    <FileText size={22} color="var(--palette-orange)" />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {selectedFile.name}
                      </div>
                      <div style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                        {formatBytes(selectedFile.size)}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      className={styles.btn}
                      onClick={() => setSelectedFile(null)}
                    >
                      <Trash2 size={14} />
                      {t("Remove", "Hapus")}
                    </button>
                  </div>
                </div>
              ) : (
                <DropArea
                  title={t("Drop your resume here", "Letakkan CV Anda di sini")}
                  description={t(
                    "Supports PDF, DOCX, and TXT files up to 20 MB.",
                    "Mendukung file PDF, DOCX, dan TXT hingga 20 MB."
                  )}
                  accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                  fileKind="doc"
                  buttonLabel={t("Browse resume", "Pilih file CV")}
                  onFiles={handleFileSelect}
                />
              )
            ) : (
              <textarea
                className={styles.textarea}
                style={{ minHeight: 200 }}
                placeholder={t(
                  "Paste your resume text here...",
                  "Tempel teks CV Anda di sini..."
                )}
                aria-label={t("Paste resume text", "Tempel teks CV")}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
              />
            )}

            {errorMsg && (
              <div
                role="alert"
                style={{
                  padding: "10px 14px",
                  borderRadius: 12,
                  border: "1px solid var(--error)",
                  background: "color-mix(in srgb, var(--error) 12%, var(--surface))",
                  color: "var(--error)",
                  fontSize: "0.85rem",
                  fontWeight: 600,
                }}
              >
                {errorMsg}
              </div>
            )}

            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <button
                type="button"
                className={styles.primaryBtn}
                disabled={stage !== "idle"}
                onClick={runAnalysis}
              >
                <Sparkles size={16} />
                {stage === "parsing"
                  ? t("Reading document...", "Membaca dokumen...")
                  : stage === "analyzing"
                    ? t("Analyzing compatibility...", "Menganalisis kompatibilitas...")
                    : isComparing
                      ? t("Compare Revised Resume", "Bandingkan CV Revisi")
                      : t("Analyze Resume", "Analisis CV")}
              </button>
              {isComparing && (
                <button
                  type="button"
                  className={styles.btn}
                  onClick={() => setIsComparing(false)}
                >
                  {t("Cancel Comparison", "Batal Bandingkan")}
                </button>
              )}
            </div>
          </div>

          {/* Optional Job Description Panel */}
          <div className={styles.panel}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 800 }}>
                  {t("2. Job Description (Optional)", "2. Deskripsi Lowongan (Opsional)")}
                </h3>
                <p style={{ margin: "4px 0 0", fontSize: "0.82rem", color: "var(--muted)" }}>
                  {t(
                    "Applying for a specific role? Add the job description to see how well your resume matches.",
                    "Melamar posisi tertentu? Tambahkan deskripsi lowongan untuk melihat kesesuaian CV Anda."
                  )}
                </p>
              </div>
              <button
                type="button"
                className={styles.btn}
                onClick={() => setShowJd((v) => !v)}
              >
                {showJd ? t("Hide", "Tutup") : t("Add JD", "Tambah Lowongan")}
              </button>
            </div>

            {showJd && (
              <>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <input
                    type="text"
                    className={styles.input}
                    placeholder={t("Target job title (optional)", "Judul posisi (opsional)")}
                    value={targetTitle}
                    onChange={(e) => setTargetTitle(e.target.value)}
                  />
                  <input
                    type="text"
                    className={styles.input}
                    placeholder={t("Company name (optional)", "Nama perusahaan (opsional)")}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                  />
                </div>
                <textarea
                  className={styles.textarea}
                  placeholder={t(
                    "Paste required and preferred qualifications here...",
                    "Tempel kualifikasi wajib dan nilai tambah lowongan di sini..."
                  )}
                  aria-label={t("Job description", "Deskripsi lowongan")}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                />
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.78rem", color: "var(--muted)" }}>
                  <span>{jobDescription.length} {t("characters", "karakter")}</span>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className={styles.btn}
                      onClick={async () => {
                        try {
                          const clip = await navigator.clipboard.readText();
                          if (clip) setJobDescription(clip);
                        } catch {
                          // ignore clipboard deny
                        }
                      }}
                    >
                      <Clipboard size={13} />
                      {t("Paste", "Tempel")}
                    </button>
                    {jobDescription && (
                      <button
                        type="button"
                        className={styles.btn}
                        onClick={() => setJobDescription("")}
                      >
                        {t("Clear", "Bersihkan")}
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* Stage 3: Results Dashboard */}
      {result && !isComparing && bandInfo && (
        <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Action Bar */}
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span style={{ fontWeight: 800, fontSize: "0.95rem" }}>{result.fileName}</span>
              <span className={styles.chip}>
                {t("Coverage:", "Cakupan:")} {result.coveragePercent}%
              </span>
              {copiedBanner && (
                <span className={`${styles.chip} ${styles.chipMatched}`}>
                  <Check size={13} /> {copiedBanner}
                </span>
              )}
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button
                type="button"
                className={styles.btn}
                onClick={() => {
                  setIsComparing(true);
                  setSelectedFile(null);
                }}
              >
                <GitCompareArrows size={14} />
                {t("Compare Revised", "Bandingkan Revisi")}
              </button>
              <button
                type="button"
                className={styles.btn}
                disabled={exportingPdf}
                onClick={async () => {
                  setExportingPdf(true);
                  try {
                    const blob = await generateAnalysisPdfReport(result, locale);
                    triggerDownload(blob, `ramupod-ats-report-${result.analyzedAt.slice(0, 10)}.pdf`);
                  } finally {
                    setExportingPdf(false);
                  }
                }}
              >
                <Download size={14} />
                {exportingPdf ? t("Exporting...", "Mengekspor...") : t("PDF Report", "Laporan PDF")}
              </button>
              <button
                type="button"
                className={styles.btn}
                onClick={() => {
                  navigator.clipboard?.writeText(formatChecklistText(result, locale));
                  showToast(t("Checklist copied", "Checklist disalin"));
                }}
              >
                <Copy size={14} />
                {t("Copy Checklist", "Salin Checklist")}
              </button>
              <button type="button" className={styles.btn} onClick={() => window.print()}>
                <Printer size={14} />
                {t("Print", "Cetak")}
              </button>
              <button
                type="button"
                className={styles.btn}
                onClick={() => {
                  setResult(null);
                  setPreviousResult(null);
                  setSelectedFile(null);
                }}
              >
                <RefreshCw size={14} />
                {t("New Check", "Cek Baru")}
              </button>
            </div>
          </div>

          {/* Before/After Comparison Banner */}
          {comparison && (
            <div className={styles.panel} style={{ borderColor: "var(--palette-green)" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 800 }}>
                    {t("Resume Comparison Summary", "Ringkasan Perbandingan CV")}
                  </h3>
                  <p style={{ margin: "4px 0 0", fontSize: "0.84rem", color: "var(--muted)" }}>
                    {t(
                      `Previous: ${comparison.previousScore ?? "—"} -> Updated: ${comparison.updatedScore ?? "—"}`,
                      `Sebelumnya: ${comparison.previousScore ?? "—"} -> Terbaru: ${comparison.updatedScore ?? "—"}`
                    )}
                    {comparison.scoreDelta !== null &&
                      ` (${comparison.scoreDelta >= 0 ? "+" : ""}${comparison.scoreDelta})`}
                  </p>
                </div>
                <div className={styles.chipGroup}>
                  <span className={`${styles.chip} ${styles.chipMatched}`}>
                    {comparison.resolvedFindings.length} {t("resolved", "terselesaikan")}
                  </span>
                  <span className={styles.chip}>
                    {comparison.remainingFindings.length} {t("remaining", "tersisa")}
                  </span>
                  <span className={`${styles.chip} ${styles.chipMissing}`}>
                    {comparison.newFindings.length} {t("new", "baru")}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Navigation Tabs */}
          <div className={styles.tabsBar} role="tablist">
            {(
              [
                ["overview", t("Overview", "Ringkasan")],
                ["ats", t("ATS Compatibility", "Kompatibilitas ATS")],
                ["job_match", t("Job Match", "Kecocokan Lowongan")],
                ["quality", t("Resume Quality", "Kualitas Penulisan")],
                ["extracted", t("What an ATS might read", "Yang Mungkin Dibaca ATS")],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                className={`${styles.tabBtn} ${activeTab === id ? styles.tabBtnActive : ""}`}
                onClick={() => setActiveTab(id)}
              >
                {label}
              </button>
            ))}
          </div>

          {/* TAB 1: Overview */}
          {activeTab === "overview" && (
            <>
              <div className={styles.bentoOverview}>
                <div className={styles.scoreHero}>
                  <ScoreRing score={result.atsScore} color={bandInfo.color} />
                  <div>
                    <div style={{ fontSize: "0.76rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--muted)" }}>
                      {t("Ramupod ATS Diagnostic Score", "Skor Diagnostik ATS Ramupod")}
                    </div>
                    <div style={{ fontSize: "1.25rem", fontWeight: 900, margin: "4px 0" }}>
                      {bandInfo.label}
                    </div>
                    <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--muted)", lineHeight: 1.45 }}>
                      {bandInfo.summary}
                    </p>
                  </div>
                </div>

                {/* Separate Job Match Hero */}
                <div className={styles.panel}>
                  <div style={{ fontSize: "0.76rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--muted)" }}>
                    {t("Job Description Match (Separate Metric)", "Kecocokan Lowongan (Metrik Terpisah)")}
                  </div>
                  {result.jobMatch ? (
                    result.jobMatch.available ? (
                      <>
                        <div className={styles.bigScore}>
                          {result.jobMatch.overallMatchScore ?? 0}%
                        </div>
                        <div style={{ fontSize: "0.84rem", color: "var(--muted)" }}>
                          {result.jobMatch.matched.length}/{result.jobMatch.totalRequirements}{" "}
                          {t("detected requirements found in resume", "persyaratan terdeteksi ditemukan di CV")}
                        </div>
                      </>
                    ) : (
                      <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--muted)" }}>
                        {locale === "id"
                          ? result.jobMatch.reasonIfUnavailableId
                          : result.jobMatch.reasonIfUnavailable}
                      </p>
                    )
                  ) : (
                    <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--muted)" }}>
                      {t(
                        "No job description provided. General ATS compatibility checks ran independently.",
                        "Tidak ada deskripsi lowongan. Pemeriksaan ATS umum dijalankan secara terpisah."
                      )}
                    </p>
                  )}
                </div>
              </div>

              {/* Category Breakdown */}
              <div className={styles.panel}>
                <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 800 }}>
                  {t("Score Breakdown", "Rincian Skor")}
                </h3>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
                  {result.categoryBreakdowns.map((cat) => (
                    <div key={cat.id} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.84rem", fontWeight: 700 }}>
                        <span>{locale === "id" ? cat.labelId : cat.label}</span>
                        <span>
                          {cat.score !== null ? `${cat.score}/100` : t("N/A", "N/A")} ({Math.round(cat.weight * 100)}%)
                        </span>
                      </div>
                      <div className={styles.barTrack}>
                        <div
                          className={styles.barFill}
                          style={{
                            width: `${cat.score ?? 0}%`,
                            background:
                              cat.score === null
                                ? "var(--border)"
                                : cat.score >= 85
                                  ? BRAND_COLORS.green
                                  : cat.score >= 65
                                    ? BRAND_COLORS.orange
                                    : BRAND_COLORS.lilac,
                          }}
                        />
                      </div>
                      <span style={{ fontSize: "0.76rem", color: "var(--muted)" }}>
                        {locale === "id" ? cat.explanationId : cat.explanation}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Prioritized Checklist */}
              <div className={styles.panel}>
                <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 800 }}>
                  {t("Prioritized Findings & Checklist", "Temuan & Checklist Prioritas")}
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {result.findings.map((f) => {
                    const badge = severityBadge(f.severity);
                    const Icon = badge.icon;
                    const addressed = addressedIds.has(f.id);
                    return (
                      <div
                        key={f.id}
                        className={`${styles.findingCard} ${addressed ? styles.findingAddressed : ""}`}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <Icon size={17} color={badge.color} />
                            <strong style={{ fontSize: "0.92rem" }}>
                              {locale === "id" ? f.titleId : f.title}
                            </strong>
                            <span className={styles.chip}>{badge.label}</span>
                          </div>
                          {f.severity !== "pass" && f.severity !== "unavailable" && (
                            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.78rem", fontWeight: 600, cursor: "pointer" }}>
                              <input
                                type="checkbox"
                                checked={addressed}
                                onChange={() =>
                                  setAddressedIds((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(f.id)) next.delete(f.id);
                                    else next.add(f.id);
                                    return next;
                                  })
                                }
                              />
                              {t("Mark addressed", "Tandai selesai")}
                            </label>
                          )}
                        </div>
                        <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--muted)" }}>
                          {locale === "id" ? f.explanationId : f.explanation}
                        </p>
                        <div style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                          <strong>{t("Evidence:", "Bukti:")}</strong> {f.evidence}
                        </div>
                        <div style={{ fontSize: "0.82rem", fontWeight: 600 }}>
                          <strong>{t("Recommended fix:", "Saran perbaikan:")}</strong>{" "}
                          {locale === "id" ? f.recommendationId : f.recommendation}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* TAB 2: ATS Compatibility */}
          {activeTab === "ats" && (
            <div className={styles.panel}>
              <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800 }}>
                {t("Technical ATS Compatibility Details", "Detail Teknis Kompatibilitas ATS")}
              </h3>
              {result.categoryBreakdowns.map((cat) => (
                <div key={cat.id} className={styles.findingCard}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800 }}>
                    <span>{locale === "id" ? cat.labelId : cat.label}</span>
                    <span>{cat.score !== null ? `${cat.score}/100` : t("Unavailable", "Tidak tersedia")}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--muted)" }}>
                    {locale === "id" ? cat.explanationId : cat.explanation}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: Job Match */}
          {activeTab === "job_match" && (
            <div className={styles.panel}>
              <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800 }}>
                {t("Job Description Requirement Match", "Kecocokan Persyaratan Lowongan")}
              </h3>
              {!result.jobMatch ? (
                <p style={{ margin: 0, color: "var(--muted)" }}>
                  {t(
                    "Start a new check or add a job description to compare specific skills and keywords.",
                    "Mulai pemeriksaan baru dan tambahkan deskripsi lowongan untuk membandingkan kata kunci."
                  )}
                </p>
              ) : !result.jobMatch.available ? (
                <p style={{ margin: 0, color: "var(--muted)" }}>
                  {locale === "id"
                    ? result.jobMatch.reasonIfUnavailableId
                    : result.jobMatch.reasonIfUnavailable}
                </p>
              ) : (
                <>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                    {result.jobMatch.requiredCoverage !== null && (
                      <span className={styles.chip}>
                        {t("Required coverage:", "Cakupan wajib:")} {result.jobMatch.requiredCoverage}%
                      </span>
                    )}
                    {result.jobMatch.preferredCoverage !== null && (
                      <span className={styles.chip}>
                        {t("Preferred coverage:", "Nilai tambah:")} {result.jobMatch.preferredCoverage}%
                      </span>
                    )}
                    {result.jobMatch.missing.length > 0 && (
                      <button
                        type="button"
                        className={styles.btn}
                        onClick={() => {
                          navigator.clipboard?.writeText(
                            result.jobMatch!.missing.map((m) => m.requirement.canonical).join(", ")
                          );
                          showToast(t("Missing keywords copied", "Kata kunci disalin"));
                        }}
                      >
                        <Copy size={13} />
                        {t("Copy missing keywords", "Salin kata kunci belum ditemukan")}
                      </button>
                    )}
                  </div>

                  <div>
                    <h4 style={{ margin: "0 0 8px", fontSize: "0.9rem", fontWeight: 800 }}>
                      {t("Matched in your resume", "Ditemukan di CV Anda")} ({result.jobMatch.matched.length})
                    </h4>
                    <div className={styles.chipGroup}>
                      {result.jobMatch.matched.map((m) => (
                        <span key={m.requirement.id} className={`${styles.chip} ${styles.chipMatched}`}>
                          <CheckCircle2 size={13} /> {m.requirement.canonical}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 style={{ margin: "0 0 8px", fontSize: "0.9rem", fontWeight: 800 }}>
                      {t("Not found in your resume", "Belum ditemukan di CV Anda")} ({result.jobMatch.missing.length})
                    </h4>
                    <div className={styles.chipGroup}>
                      {result.jobMatch.missing.map((m) => (
                        <span key={m.requirement.id} className={`${styles.chip} ${styles.chipMissing}`}>
                          <AlertTriangle size={13} /> {m.requirement.canonical}
                        </span>
                      ))}
                    </div>
                  </div>

                  {result.jobMatch.unverified.length > 0 && (
                    <div>
                      <h4 style={{ margin: "0 0 8px", fontSize: "0.9rem", fontWeight: 800 }}>
                        {t("Requires manual verification", "Perlu verifikasi manual")} ({result.jobMatch.unverified.length})
                      </h4>
                      <div className={styles.chipGroup}>
                        {result.jobMatch.unverified.map((m) => (
                          <span key={m.requirement.id} className={styles.chip}>
                            <HelpCircle size={13} /> {m.requirement.canonical}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 4: Resume Quality */}
          {activeTab === "quality" && (
            <div className={styles.panel}>
              <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800 }}>
                {t("Resume Writing Quality (Separate from ATS Score)", "Kualitas Penulisan CV (Terpisah dari Skor ATS)")}
              </h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
                <div className={styles.findingCard}>
                  <span style={{ fontSize: "0.78rem", color: "var(--muted)", fontWeight: 700 }}>
                    {t("Quantified Achievements", "Pencapaian Terukur")}
                  </span>
                  <strong style={{ fontSize: "1.4rem" }}>
                    {result.qualityInsights.quantifiedCount}/{result.qualityInsights.totalBullets}
                  </strong>
                  <span style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                    {t("bullets include measurable metrics", "poin menyertakan angka/metrik terukur")}
                  </span>
                </div>
                <div className={styles.findingCard}>
                  <span style={{ fontSize: "0.78rem", color: "var(--muted)", fontWeight: 700 }}>
                    {t("Overly Long Bullets (>35 words)", "Poin Terlalu Panjang (>35 kata)")}
                  </span>
                  <strong style={{ fontSize: "1.4rem" }}>{result.qualityInsights.longBulletsCount}</strong>
                </div>
              </div>

              {result.qualityInsights.weakBulletExamples.length > 0 && (
                <div>
                  <h4 style={{ margin: "0 0 8px", fontSize: "0.9rem", fontWeight: 800 }}>
                    {t("Opportunities to strengthen phrasing", "Peluang memperkuat kalimat")}
                  </h4>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {result.qualityInsights.weakBulletExamples.map((ex, i) => (
                      <div key={i} className={styles.findingCard}>
                        <div style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
                          <strong>{t("Original:", "Asli:")}</strong> {ex.original}
                        </div>
                        <div style={{ fontSize: "0.84rem", fontWeight: 600 }}>
                          <strong>{t("Suggested structure:", "Struktur saran:")}</strong>{" "}
                          {locale === "id" ? ex.suggestionId : ex.suggestion}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: Extracted Text & PDF Preview */}
          {activeTab === "extracted" && (
            <div className={styles.panel}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800 }}>
                    {t("What an ATS might read", "Yang Mungkin Dibaca ATS")}
                  </h3>
                  <p style={{ margin: "2px 0 0", fontSize: "0.78rem", color: "var(--muted)" }}>
                    {t(
                      "This is Ramupod's extracted text representation in detected reading order, not the output of every ATS vendor.",
                      "Ini adalah representasi teks hasil ekstraksi Ramupod sesuai urutan baca, bukan keluaran semua produk ATS."
                    )}
                  </p>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  {pdfPreviewUrl && (
                    <button
                      type="button"
                      className={styles.btn}
                      onClick={() => setShowPdfOriginal((v) => !v)}
                    >
                      {showPdfOriginal
                        ? t("Show Extracted Text", "Tampilkan Teks Ekstraksi")
                        : t("Show Original PDF", "Tampilkan PDF Asli")}
                    </button>
                  )}
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() => setHighlightPreview((v) => !v)}
                  >
                    {highlightPreview
                      ? t("Highlights: On", "Sorotan: Aktif")
                      : t("Highlights: Off", "Sorotan: Nonaktif")}
                  </button>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() => {
                      navigator.clipboard?.writeText(result.parsed.rawText);
                      showToast(t("Text copied", "Teks disalin"));
                    }}
                  >
                    <Copy size={13} />
                    {t("Copy", "Salin")}
                  </button>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() =>
                      triggerDownload(
                        new Blob([result.parsed.rawText], { type: "text/plain;charset=utf-8" }),
                        `extracted-${result.fileName}.txt`
                      )
                    }
                  >
                    <Download size={13} />
                    .TXT
                  </button>
                </div>
              </div>

              {!showPdfOriginal && (
                <div style={{ position: "relative", maxWidth: 280 }}>
                  <Search size={14} style={{ position: "absolute", left: 10, top: 12, color: "var(--muted)" }} />
                  <input
                    type="search"
                    className={styles.input}
                    style={{ paddingLeft: 30 }}
                    placeholder={t("Search extracted text...", "Cari dalam teks...")}
                    value={previewSearch}
                    onChange={(e) => setPreviewSearch(e.target.value)}
                  />
                </div>
              )}

              {showPdfOriginal && pdfPreviewUrl ? (
                <iframe
                  src={pdfPreviewUrl}
                  title={t("Original PDF preview", "Pratinjau PDF asli")}
                  style={{ width: "100%", height: 560, border: "1px solid var(--border)", borderRadius: 12 }}
                />
              ) : (
                <pre className={styles.previewPre}>{renderExtractedPreview(result)}</pre>
              )}
            </div>
          )}
        </section>
      )}

      {/* Career Tool Cross-Links */}
      <section className={styles.panel}>
        <h3 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 800 }}>
          {t("Continue with Ramupod Career Tools", "Lanjutkan dengan Alat Karier Ramupod")}
        </h3>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <Link href="/tools/cv-builder" className={styles.btn} style={{ textDecoration: "none" }}>
            {t("Build an ATS-clean CV", "Buat CV Rapi di Pembuat CV")} <ArrowRight size={14} />
          </Link>
          <Link href="/tools/job-application-tracker" className={styles.btn} style={{ textDecoration: "none" }}>
            {t("Track your job applications", "Catat Lamaran Kerja Anda")} <ArrowRight size={14} />
          </Link>
        </div>
      </section>

      {/* FAQs */}
      <section aria-label={t("Frequently Asked Questions", "Pertanyaan Umum")}>
        <h2 style={{ fontSize: "1.15rem", fontWeight: 800, margin: "4px 0 8px" }}>
          {t("Frequently Asked Questions", "Pertanyaan Umum")}
        </h2>
        <div className={styles.faqGrid}>
          {dict.atsResumeChecker.faqs.map((item) => (
            <article key={item.q} className={styles.faqCard}>
              <h3>{item.q}</h3>
              <p>{item.a}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
