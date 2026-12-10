"use client";
import { useState } from "react";
import {
  Copy,
  Download,
  ArrowUpRight,
  Camera,
  Flag,
  Network,
  ShieldCheck,
  FilePenLine,
  Clock3,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Accordion } from "@/components/ui/accordion";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import { bytes, limits, packageSession, type Session } from "../lib/model";
import { curlFor } from "../lib/report";
import { ScreenshotGallery } from "./screenshot-gallery";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    exceedsLimit:
      "Capture exceeds 12 MiB. Remove screenshots in the detailed report before exporting.",
    syntheticSample: "SYNTHETIC SAMPLE",
    captureInProgress: "CAPTURE IN PROGRESS",
    capturePaused: "CAPTURE PAUSED",
    sessionOverview: "SESSION OVERVIEW",
    sectionAria: "Capture summary",
    defaultTitle: "Review your capture.",
    subtitle: "Keep the useful evidence. Add a detailed report when you need one.",
    addReport: "Add a detailed report",
    downloadCapture: "Download capture",
    notFinished: "Not finished",
    manual: "(manual)",
    statCaptured: "Captured requests",
    statMarked: "Marked for report",
    statErrors: "HTTP / network errors",
    statScreenshots: "Screenshots",
    requestReviewAria: "Request review",
    requestEvidence: "Request evidence",
    requestEvidenceHint: "Flags selected in the extension are ready here.",
    openInspector: "Open inspector",
    filterAria: "Summary request filter",
    tabMarked: (n: number) => `Marked (${n})`,
    tabErrors: (n: number) => `HTTP errors (${n})`,
    tabAll: (n: number) => `All (${n})`,
    failed: "Failed",
    noTiming: "No timing",
    markAria: (id: string) => `Mark request ${id}`,
    removeFromReport: "Remove from report evidence",
    markForReport: "Mark for report",
    copyCurlAria: (id: string) => `Copy cURL for ${id}`,
    copyCurlTooltip: "Copy cURL · POSIX shell",
    curlUnavailable: "cURL unavailable for this payload",
    inspect: "Inspect",
    responsePreview: "Response preview",
    emptyResponseBody: "Empty response body.",
    notCapturedResponseBody: "Response body not captured.",
    previewTruncated:
      "Preview limited to 2,000 characters. Inspect for the complete captured body.",
    emptyMarkedTitle: "No requests marked yet",
    emptyErrorsTitle: "No HTTP errors captured",
    emptyAllTitle: "No completed requests captured",
    emptyMarkedBody: "Open All and flag the requests that belong in your report.",
    emptyErrorsBody:
      "HTTP 200 can still contain a business error. Review the evidence when needed.",
    emptyAllBody: "Screenshots can still be used as report evidence.",
    viewAllRequests: "View all requests",
    showingLimit: (n: number) =>
      `Showing 20 of ${n} matching requests. Open the inspector to search the full session.`,
    footnote:
      "HTTP errors are candidates to review, not confirmed bugs. cURL targets POSIX shells and may need fresh credentials or replacement of redacted values.",
    privacyLine: (n: number) =>
      `On-device review · ${n} redaction records · Downloads include reviewed images only. Automatic redaction can miss sensitive data.`,
    sessionNotes: (n: number) => `Session notes (${n})`,
  },
  id: {
    exceedsLimit:
      "Hasil tangkapan melebihi 12 MiB. Hapus screenshot di laporan terperinci sebelum mengekspor.",
    syntheticSample: "SAMPEL SINTETIS",
    captureInProgress: "PEREKAMAN BERLANGSUNG",
    capturePaused: "PEREKAMAN DIJEDA",
    sessionOverview: "RINGKASAN SESI",
    sectionAria: "Ringkasan tangkapan",
    defaultTitle: "Tinjau hasil tangkapan Anda.",
    subtitle: "Simpan bukti yang berguna. Tambahkan laporan terperinci bila diperlukan.",
    addReport: "Tambah laporan terperinci",
    downloadCapture: "Unduh tangkapan",
    notFinished: "Belum selesai",
    manual: "(manual)",
    statCaptured: "Request terekam",
    statMarked: "Ditandai untuk laporan",
    statErrors: "Error HTTP / jaringan",
    statScreenshots: "Screenshot",
    requestReviewAria: "Tinjauan request",
    requestEvidence: "Bukti request",
    requestEvidenceHint: "Request yang ditandai di ekstensi sudah siap di sini.",
    openInspector: "Buka inspektor",
    filterAria: "Filter ringkasan request",
    tabMarked: (n: number) => `Ditandai (${n})`,
    tabErrors: (n: number) => `Error HTTP (${n})`,
    tabAll: (n: number) => `Semua (${n})`,
    failed: "Gagal",
    noTiming: "Tanpa durasi",
    markAria: (id: string) => `Tandai request ${id}`,
    removeFromReport: "Hapus dari bukti laporan",
    markForReport: "Tandai untuk laporan",
    copyCurlAria: (id: string) => `Salin cURL untuk ${id}`,
    copyCurlTooltip: "Salin cURL · shell POSIX",
    curlUnavailable: "cURL tidak tersedia untuk payload ini",
    inspect: "Periksa",
    responsePreview: "Pratinjau respons",
    emptyResponseBody: "Body respons kosong.",
    notCapturedResponseBody: "Body respons tidak terekam.",
    previewTruncated:
      "Pratinjau dibatasi hingga 2.000 karakter. Periksa untuk melihat isi lengkap yang terekam.",
    emptyMarkedTitle: "Belum ada request yang ditandai",
    emptyErrorsTitle: "Tidak ada error HTTP yang terekam",
    emptyAllTitle: "Tidak ada request selesai yang terekam",
    emptyMarkedBody:
      "Buka Semua lalu tandai request yang perlu masuk ke laporan Anda.",
    emptyErrorsBody:
      "HTTP 200 tetap bisa berisi error bisnis. Tinjau bukti bila diperlukan.",
    emptyAllBody: "Screenshot tetap bisa digunakan sebagai bukti laporan.",
    viewAllRequests: "Lihat semua request",
    showingLimit: (n: number) =>
      `Menampilkan 20 dari ${n} request yang cocok. Buka inspektor untuk mencari di seluruh sesi.`,
    footnote:
      "Error HTTP adalah kandidat untuk ditinjau, bukan bug yang sudah pasti. cURL ditujukan untuk shell POSIX dan mungkin memerlukan kredensial baru atau penggantian nilai yang disensor.",
    privacyLine: (n: number) =>
      `Tinjauan di perangkat · ${n} catatan penyensoran · Unduhan hanya menyertakan gambar yang sudah ditinjau. Penyensoran otomatis bisa saja melewatkan data sensitif.`,
    sessionNotes: (n: number) => `Catatan sesi (${n})`,
  },
} as const;
export function CaptureSummary({
  session,
  copy,
  inspect,
  onReport,
  notify,
  onToggleRequest,
  onReviewImage,
}: {
  session: Session;
  copy: (text: string, label: string) => void;
  inspect: (id: string) => void;
  onReport: () => void;
  notify: (message: string) => void;
  onToggleRequest: (id: string) => void;
  onReviewImage: (id: string, reviewed: boolean) => void;
}) {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const errors = session.requests.filter(
      (r) => r.response.status === 0 || r.response.status >= 400
    ),
    marked = session.requests.filter((r) => session.report.requestIds.includes(r.id));
  const [view, setView] = useState(() =>
    marked.length ? "marked" : errors.length ? "errors" : "all"
  );
  const matches =
    view === "marked" ? marked : view === "errors" ? errors : session.requests;
  const duration = session.endedAt
    ? Math.max(
        0,
        Math.round((Date.parse(session.endedAt) - Date.parse(session.startedAt)) / 1000)
      )
    : null;
  function download() {
    const safe = {
      ...session,
      attachments: session.attachments.filter((a) => a.reviewed),
    };
    const json = JSON.stringify(packageSession(safe, true), null, 2);
    if (bytes(json) > limits.importBytes) {
      notify(c.exceedsLimit);
      return;
    }
    downloadBlob(
      new Blob([json], { type: "application/json" }),
      `ramupod-${session.id}.ramupod.json`
    );
  }
  const sourceLabel =
    session.capture === "synthetic"
      ? c.syntheticSample
      : session.state === "recording"
        ? c.captureInProgress
        : session.state === "paused"
          ? c.capturePaused
          : c.sessionOverview;
  return (
    <section className={styles.quickSummary} aria-label={c.sectionAria}>
      <header className={styles.summaryHeader}>
        <div>
          <span className={styles.eyebrow}>{sourceLabel}</span>
          <h2>{session.report.title || c.defaultTitle}</h2>
          <p>{c.subtitle}</p>
        </div>
        <div className={styles.summaryActions}>
          <ActionButton onClick={onReport}>
            <FilePenLine size={15} />
            {c.addReport}
          </ActionButton>
          <ActionButton variant="primary" onClick={download}>
            <Download size={15} />
            {c.downloadCapture}
          </ActionButton>
        </div>
      </header>
      <div className={styles.captureContext}>
        <code>{session.pageUrl}</code>
        <span>
          <Clock3 size={13} />
          {duration === null
            ? c.notFinished
            : duration >= 60
              ? `${Math.floor(duration / 60)}m ${duration % 60}s`
              : `${duration}s`}{" "}
          · {new Date(session.startedAt).toLocaleString()}
        </span>
        {session.environment.value && (
          <span>
            {session.environment.value} <span className={styles.hint}>{c.manual}</span>
          </span>
        )}
      </div>
      <div className={styles.summaryStats}>
        {[
          {
            icon: <Network size={17} />,
            count: session.requests.length,
            label: c.statCaptured,
          },
          { icon: <Flag size={17} />, count: marked.length, label: c.statMarked },
          {
            icon: <ShieldCheck size={17} />,
            count: errors.length,
            label: c.statErrors,
          },
          {
            icon: <Camera size={17} />,
            count: session.attachments.length,
            label: c.statScreenshots,
          },
        ].map((item) => (
          <div key={item.label}>
            {item.icon}
            <strong>{item.count}</strong>
            <span>{item.label}</span>
          </div>
        ))}
      </div>
      <div className={styles.reviewGrid}>
        <section className={styles.requestReview} aria-label={c.requestReviewAria}>
          <div className={styles.reviewHeading}>
            <div>
              <h3>{c.requestEvidence}</h3>
              <p>{c.requestEvidenceHint}</p>
            </div>
            <ActionButton
              size="sm"
              variant="ghost"
              disabled={!session.requests.length}
              onClick={() => inspect(matches[0]?.id ?? session.requests[0]?.id ?? "")}
            >
              {c.openInspector} <ArrowUpRight size={14} />
            </ActionButton>
          </div>
          <SegmentedTabs
            size="sm"
            ariaLabel={c.filterAria}
            value={view}
            onChange={setView}
            options={[
              { value: "marked", label: c.tabMarked(marked.length) },
              { value: "errors", label: c.tabErrors(errors.length) },
              { value: "all", label: c.tabAll(session.requests.length) },
            ]}
          />
          <div className={styles.summaryRequestList}>
            {matches.slice(0, 20).map((r) => {
              const selected = session.report.requestIds.includes(r.id),
                curl = curlFor(r);
              let preview = r.response.body.text;
              try {
                preview = JSON.stringify(JSON.parse(preview), null, 2);
              } catch {
                /* Preserve non-JSON as inert text. */
              }
              const shortened = preview.length > 2000;
              preview = preview.slice(0, 2000);
              return (
                <article
                  className={`${styles.summaryRequest} ${selected ? styles.markedRequest : ""}`}
                  key={r.id}
                >
                  <div className={styles.summaryRequestTop}>
                    <span className={styles.methodBadge}>{r.method}</span>
                    <span
                      className={`${styles.badge} ${r.response.status === 0 || r.response.status >= 400 ? styles.errorBadge : ""}`}
                    >
                      {r.response.status || c.failed}
                    </span>
                    <span className={styles.requestDuration}>
                      {r.durationMs === null
                        ? c.noTiming
                        : `${Math.round(r.durationMs)} ms`}
                    </span>
                    <div className={styles.requestActions}>
                      <ActionButton
                        iconOnly
                        aria-label={c.markAria(r.id)}
                        aria-pressed={selected}
                        tooltip={selected ? c.removeFromReport : c.markForReport}
                        active={selected}
                        onClick={() => onToggleRequest(r.id)}
                      >
                        <Flag size={15} fill={selected ? "currentColor" : "none"} />
                      </ActionButton>
                      <ActionButton
                        iconOnly
                        aria-label={c.copyCurlAria(r.id)}
                        tooltip={curl.command ? c.copyCurlTooltip : c.curlUnavailable}
                        disabled={!curl.command}
                        onClick={() => curl.command && copy(curl.command, "cURL")}
                      >
                        <Copy size={15} />
                      </ActionButton>
                      <ActionButton size="sm" onClick={() => inspect(r.id)}>
                        {c.inspect} <ArrowUpRight size={14} />
                      </ActionButton>
                    </div>
                  </div>
                  <code className={styles.summaryEndpoint}>{r.url}</code>
                  <Accordion
                    variant="inline"
                    title={c.responsePreview}
                    description={r.response.body.status}
                    className={styles.responsePreview}
                  >
                    <pre className={styles.code} tabIndex={0}>
                      {preview ||
                        r.response.body.reason ||
                        (r.response.body.status === "Empty"
                          ? c.emptyResponseBody
                          : c.notCapturedResponseBody)}
                    </pre>
                    {shortened && <p className={styles.hint}>{c.previewTruncated}</p>}
                  </Accordion>
                </article>
              );
            })}
            {!matches.length && (
              <div className={styles.summaryNoRequests}>
                <Flag size={22} />
                <h4>
                  {view === "marked"
                    ? c.emptyMarkedTitle
                    : view === "errors"
                      ? c.emptyErrorsTitle
                      : c.emptyAllTitle}
                </h4>
                <p>
                  {view === "marked"
                    ? c.emptyMarkedBody
                    : view === "errors"
                      ? c.emptyErrorsBody
                      : c.emptyAllBody}
                </p>
                {view !== "all" && (
                  <ActionButton size="sm" onClick={() => setView("all")}>
                    {c.viewAllRequests}
                  </ActionButton>
                )}
              </div>
            )}
          </div>
          {matches.length > 20 && (
            <p className={styles.hint}>{c.showingLimit(matches.length)}</p>
          )}
          <p className={styles.reviewFootnote}>{c.footnote}</p>
        </section>
        <ScreenshotGallery
          images={session.attachments}
          onReview={onReviewImage}
          notify={notify}
        />
      </div>
      <div className={styles.privacyLine}>
        <ShieldCheck size={15} />
        <span>{c.privacyLine(session.redactions.length)}</span>
      </div>
      {session.markers.some((m) => m.source !== "navigation") && (
        <Accordion
          variant="inline"
          title={c.sessionNotes(
            session.markers.filter((m) => m.source !== "navigation").length
          )}
        >
          <div className={styles.summaryMarkers}>
            {session.markers
              .filter((m) => m.source !== "navigation")
              .map((m) => (
                <p key={m.id}>
                  <time>{new Date(m.at).toLocaleTimeString()}</time>
                  {m.description}
                </p>
              ))}
          </div>
        </Accordion>
      )}
    </section>
  );
}
