"use client";
import { useRef, useState } from "react";
import { FileText, Download, ImagePlus, Trash2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import {
  limits,
  packageSession,
  type Session,
  type Report,
  type Attachment,
} from "../lib/model";
import { validatePackage } from "../lib/validate";
import { exportEvidence, reportMarkdown, curlFor } from "../lib/report";
import { defaultSecretKeys, type RedactionRules } from "../lib/redact";
import { CopyAction, type CopyEvidence } from "./evidence-detail";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    curlPosixBadge: "POSIX shell",
    curlCopyLabel: "POSIX cURL",
    curlUnavailable: "Body-faithful cURL is not available for this evidence.",
    errMaxScreenshots: "Up to two screenshots per session.",
    errScreenshotSize: "Screenshot exceeds 2 MiB.",
    errScreenshotType: "Choose a PNG, JPEG, or WebP screenshot.",
    screenshotAdded:
      "Screenshot added. Review it separately; text redaction does not modify images.",
    errAddScreenshot: "Could not add screenshot.",
    markdownReportLabel: "Markdown report",
    errExportFailed: "Export failed.",
    sectionAria: "Report builder",
    eyebrow: "THE HANDOFF",
    heading: "Bug report",
    modeAria: "Report mode",
    tabWrite: "Write",
    tabPreview: "Preview",
    tabPrivacy: "Privacy review",
    titleLabel: "Title *",
    envLabel: "Environment (manual)",
    buildLabel: "Application build (manual)",
    fields: {
      description: "Description",
      preconditions: "Preconditions",
      steps: "Steps to reproduce",
      expected: "Expected result *",
      actual: "Actual result *",
    },
    frequencyLabel: "Frequency",
    frequencyOptions: {
      always: "always",
      intermittent: "intermittent",
      once: "once",
      unknown: "unknown",
    },
    severityLabel: "Severity (optional)",
    severityNotSpecified: "Not specified",
    severityOptions: {
      Critical: "Critical",
      High: "High",
      Medium: "Medium",
      Low: "Low",
    },
    attachedRequests: (n: number) => `Attached requests (${n})`,
    attachedRequestsHint:
      "Select request checkboxes in the request list to attach technical evidence.",
    optionalScreenshots: "Optional screenshots",
    addScreenshot: "Add screenshot",
    attachedScreenshotAlt: (name: string) => `Attached screenshot: ${name}`,
    reviewedCheckbox: "I reviewed this image for sensitive data",
    removeScreenshotTitle: (name: string) => `Remove screenshot ${name}`,
    screenshotsHint:
      "PNG/JPEG/WebP, up to 2 MiB each. Screenshots are never automatically redacted. Remove or edit sensitive images externally before adding them.",
    previewHint:
      "Plain-text Markdown preview. No links, HTML, or remote images execute here. Only selected requests are exported; screenshots default to excluded.",
    privacyWarning:
      "The view and all copy/export actions use sanitized evidence. Source request data remains unchanged in page memory. Redaction is a best-effort aid, not a guarantee. Images require separate review.",
    defaultPatternsHint: (keys: string) =>
      `Default sensitive key patterns: ${keys}. Also scans bearer/JWT and common raw key-value patterns.`,
    extraKeysLabel: "Additional sensitive key names (comma-separated)",
    errExtraKeys:
      "Use up to 20 simple key names (letters, digits, underscores, hyphens).",
    rulesApplied: "Redaction rules applied to the sanitized view.",
    applyRules: "Apply redaction rules",
    redactionSummary: (n: number) => `Redaction summary (${n})`,
    noRedactionsHint:
      "No fields matched the active rules. Check evidence manually before sharing.",
    includeScreenshots: "Include reviewed screenshots in package",
    markdownBtn: "Markdown",
    exportBtn: "Export evidence package",
    exportHint:
      "Export validates title, expected/actual results and selected evidence. The package includes a manifest, selected requests, session markers, report, and optionally reviewed screenshots. Open it locally in this viewer without an account.",
  },
  id: {
    curlPosixBadge: "Shell POSIX",
    curlCopyLabel: "cURL POSIX",
    curlUnavailable: "cURL dengan body yang persis tidak tersedia untuk bukti ini.",
    errMaxScreenshots: "Maksimal dua screenshot per sesi.",
    errScreenshotSize: "Ukuran screenshot melebihi 2 MiB.",
    errScreenshotType: "Pilih screenshot PNG, JPEG, atau WebP.",
    screenshotAdded:
      "Screenshot ditambahkan. Tinjau secara terpisah; penyensoran teks tidak mengubah gambar.",
    errAddScreenshot: "Gagal menambahkan screenshot.",
    markdownReportLabel: "laporan Markdown",
    errExportFailed: "Ekspor gagal.",
    sectionAria: "Penyusun laporan",
    eyebrow: "SERAH TERIMA",
    heading: "Laporan bug",
    modeAria: "Mode laporan",
    tabWrite: "Tulis",
    tabPreview: "Pratinjau",
    tabPrivacy: "Tinjauan privasi",
    titleLabel: "Judul *",
    envLabel: "Lingkungan (manual)",
    buildLabel: "Build aplikasi (manual)",
    fields: {
      description: "Deskripsi",
      preconditions: "Prasyarat",
      steps: "Langkah reproduksi",
      expected: "Hasil yang diharapkan *",
      actual: "Hasil aktual *",
    },
    frequencyLabel: "Frekuensi",
    frequencyOptions: {
      always: "Selalu",
      intermittent: "Kadang-kadang",
      once: "Sekali",
      unknown: "Tidak diketahui",
    },
    severityLabel: "Tingkat keparahan (opsional)",
    severityNotSpecified: "Tidak ditentukan",
    severityOptions: {
      Critical: "Kritis",
      High: "Tinggi",
      Medium: "Sedang",
      Low: "Rendah",
    },
    attachedRequests: (n: number) => `Request terlampir (${n})`,
    attachedRequestsHint:
      "Centang request di daftar request untuk melampirkan bukti teknis.",
    optionalScreenshots: "Screenshot opsional",
    addScreenshot: "Tambah screenshot",
    attachedScreenshotAlt: (name: string) => `Screenshot terlampir: ${name}`,
    reviewedCheckbox: "Saya sudah meninjau gambar ini dari data sensitif",
    removeScreenshotTitle: (name: string) => `Hapus screenshot ${name}`,
    screenshotsHint:
      "PNG/JPEG/WebP, maksimal 2 MiB per gambar. Screenshot tidak pernah disensor otomatis. Hapus atau edit gambar sensitif di luar alat ini sebelum menambahkannya.",
    previewHint:
      "Pratinjau Markdown teks polos. Tidak ada tautan, HTML, atau gambar eksternal yang dijalankan di sini. Hanya request terpilih yang diekspor; screenshot secara bawaan tidak disertakan.",
    privacyWarning:
      "Tampilan dan semua aksi salin/ekspor memakai bukti yang sudah disensor. Data request asli tetap tidak berubah di memori halaman. Penyensoran adalah alat bantu terbaik, bukan jaminan. Gambar perlu ditinjau terpisah.",
    defaultPatternsHint: (keys: string) =>
      `Pola nama kunci sensitif bawaan: ${keys}. Juga memindai bearer/JWT dan pola key-value mentah yang umum.`,
    extraKeysLabel: "Nama kunci sensitif tambahan (dipisahkan koma)",
    errExtraKeys:
      "Gunakan maksimal 20 nama kunci sederhana (huruf, angka, garis bawah, tanda hubung).",
    rulesApplied: "Aturan penyensoran diterapkan ke tampilan tersensor.",
    applyRules: "Terapkan aturan penyensoran",
    redactionSummary: (n: number) => `Ringkasan penyensoran (${n})`,
    noRedactionsHint:
      "Tidak ada field yang cocok dengan aturan aktif. Periksa bukti secara manual sebelum dibagikan.",
    includeScreenshots: "Sertakan screenshot yang sudah ditinjau ke dalam paket",
    markdownBtn: "Markdown",
    exportBtn: "Ekspor paket bukti",
    exportHint:
      "Ekspor memvalidasi judul, hasil diharapkan/aktual, dan bukti terpilih. Paket berisi manifes, request terpilih, penanda sesi, laporan, dan opsional screenshot yang sudah ditinjau. Buka secara lokal di viewer ini tanpa perlu akun.",
  },
} as const;
export function CurlPanel({
  session,
  requestId,
  copy,
}: {
  session: Session;
  requestId: string;
  copy: CopyEvidence;
}) {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const request = session.requests.find((r) => r.id === requestId);
  if (!request) return null;
  const result = curlFor(request);
  return (
    <div className={styles.block}>
      <div className={styles.blockHeading}>
        <h3>
          cURL <span className={styles.badge}>{c.curlPosixBadge}</span>
        </h3>
        <CopyAction text={result.command ?? ""} label={c.curlCopyLabel} copy={copy} />
      </div>
      {result.command ? (
        <pre className={styles.code} tabIndex={0}>
          {result.command}
        </pre>
      ) : (
        <p className={styles.warning}>{c.curlUnavailable}</p>
      )}
      <ul className={styles.notes}>
        {result.warnings.map((w) => (
          <li key={w}>{w}</li>
        ))}
      </ul>
    </div>
  );
}
export function ReportBuilder({
  session,
  onChange,
  rules,
  onRules,
  copy,
  notify,
}: {
  session: Session;
  onChange: (change: Partial<Session>) => void;
  rules: RedactionRules;
  onRules: (rules: RedactionRules) => void;
  copy: CopyEvidence;
  notify: (text: string, error?: boolean) => void;
}) {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [tab, setTab] = useState("write");
  const [includeScreenshots, setIncludeScreenshots] = useState(false);
  const [extra, setExtra] = useState(rules.extraKeys.join(", "));
  const imageInput = useRef<HTMLInputElement>(null);
  const update = (patch: Partial<Report>) =>
    onChange({ report: { ...session.report, ...patch } });
  const preview = reportMarkdown(session);
  async function attach(file: File) {
    try {
      if (session.attachments.length >= limits.screenshots)
        throw new Error(c.errMaxScreenshots);
      if (file.size > limits.screenshotBytes) throw new Error(c.errScreenshotSize);
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
        throw new Error(c.errScreenshotType);
      const bytes = new Uint8Array(await file.arrayBuffer());
      let text = "";
      for (let i = 0; i < bytes.length; i += 8192)
        text += String.fromCharCode(...bytes.subarray(i, i + 8192));
      const attachment: Attachment = {
        id: crypto.randomUUID(),
        sessionId: session.id,
        name: file.name.replace(/[/\\\x00]/g, "_").slice(0, 120),
        mimeType: file.type as Attachment["mimeType"],
        base64: btoa(text),
        reviewed: false,
      };
      const attachments = [...session.attachments, attachment];
      validatePackage(packageSession({ ...session, attachments }));
      onChange({ attachments });
      notify(c.screenshotAdded);
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : c.errAddScreenshot, true);
    }
  }
  function output(kind: "json" | "markdown" | "copy") {
    try {
      const data = exportEvidence(session, rules, includeScreenshots);
      if (kind === "copy") copy(data.markdown, c.markdownReportLabel);
      else
        downloadBlob(
          new Blob([kind === "json" ? data.json : data.markdown], {
            type: kind === "json" ? "application/json" : "text/markdown;charset=utf-8",
          }),
          `qa-${session.id}.${kind === "json" ? "ramupod.json" : "md"}`
        );
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : c.errExportFailed, true);
    }
  }
  return (
    <section className={`${styles.panel} ${styles.report}`} aria-label={c.sectionAria}>
      <div className={styles.panelHeading}>
        <div>
          <span className={styles.eyebrow}>{c.eyebrow}</span>
          <h2>
            <FileText size={16} /> {c.heading}
          </h2>
        </div>
        <SegmentedTabs
          size="sm"
          ariaLabel={c.modeAria}
          value={tab}
          onChange={setTab}
          options={[
            { value: "write", label: c.tabWrite },
            { value: "preview", label: c.tabPreview },
            { value: "privacy", label: c.tabPrivacy },
          ]}
        />
      </div>
      {tab === "write" && (
        <>
          <div className={styles.formGrid}>
            <label className={styles.full}>
              {c.titleLabel}
              <input
                value={session.report.title}
                maxLength={10000}
                onChange={(e) => update({ title: e.target.value })}
              />
            </label>
            <label>
              {c.envLabel}
              <input
                value={session.environment.value}
                maxLength={300}
                onChange={(e) =>
                  onChange({
                    environment: {
                      value: e.target.value,
                      source: e.target.value ? "manual" : "not-provided",
                    },
                  })
                }
              />
            </label>
            <label>
              {c.buildLabel}
              <input
                value={session.build.value}
                maxLength={300}
                onChange={(e) =>
                  onChange({
                    build: {
                      value: e.target.value,
                      source: e.target.value ? "manual" : "not-provided",
                    },
                  })
                }
              />
            </label>
            {(
              [
                ["description", c.fields.description],
                ["preconditions", c.fields.preconditions],
                ["steps", c.fields.steps],
                ["expected", c.fields.expected],
                ["actual", c.fields.actual],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className={key === "steps" || key === "description" ? styles.full : ""}
              >
                {label}
                <textarea
                  rows={key === "steps" ? 4 : 3}
                  value={session.report[key]}
                  maxLength={10000}
                  onChange={(e) => update({ [key]: e.target.value })}
                />
              </label>
            ))}
            <CustomSelect
              layout="stacked"
              label={c.frequencyLabel}
              value={session.report.frequency}
              onChange={(v) => update({ frequency: v as Report["frequency"] })}
              options={(["always", "intermittent", "once", "unknown"] as const).map(
                (value) => ({
                  value,
                  label: c.frequencyOptions[value],
                })
              )}
            />
            <CustomSelect
              layout="stacked"
              label={c.severityLabel}
              value={session.report.severity}
              onChange={(v) => update({ severity: v })}
              options={[
                { value: "", label: c.severityNotSpecified },
                ...(["Critical", "High", "Medium", "Low"] as const).map((value) => ({
                  value,
                  label: c.severityOptions[value],
                })),
              ]}
            />
          </div>
          <h3 className={styles.smallHeading}>
            {c.attachedRequests(session.report.requestIds.length)}
          </h3>
          {session.report.requestIds.length ? (
            <ul className={styles.notes}>
              {session.requests
                .filter((r) => session.report.requestIds.includes(r.id))
                .map((r) => (
                  <li key={r.id}>
                    {r.method} {r.url}
                    <br />
                    <code>{r.id}</code>
                  </li>
                ))}
            </ul>
          ) : (
            <p className={styles.hint}>{c.attachedRequestsHint}</p>
          )}
          <div className={styles.blockHeading}>
            <h3 className={styles.smallHeading}>{c.optionalScreenshots}</h3>
            <ActionButton
              size="sm"
              onClick={() => imageInput.current?.click()}
              disabled={session.attachments.length >= limits.screenshots}
            >
              <ImagePlus size={15} />
              {c.addScreenshot}
            </ActionButton>
          </div>
          <input
            ref={imageInput}
            hidden
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void attach(f);
              e.target.value = "";
            }}
          />
          <div className={styles.screenshots}>
            {session.attachments.map((a) => (
              <div className={styles.screenshot} key={a.id}>
                {/* eslint-disable-next-line @next/next/no-img-element -- Reviewed local raster data must bypass remote image optimization. */}
                <img
                  src={`data:${a.mimeType};base64,${a.base64}`}
                  alt={c.attachedScreenshotAlt(a.name)}
                />
                <span>{a.name}</span>
                <label className={styles.check}>
                  <Checkbox
                    checked={a.reviewed}
                    onChange={(e) =>
                      onChange({
                        attachments: session.attachments.map((item) =>
                          item.id === a.id
                            ? { ...item, reviewed: e.target.checked }
                            : item
                        ),
                      })
                    }
                  />
                  {c.reviewedCheckbox}
                </label>
                <ActionButton
                  iconOnly
                  size="sm"
                  variant="danger"
                  title={c.removeScreenshotTitle(a.name)}
                  onClick={() =>
                    onChange({
                      attachments: session.attachments.filter((item) => item.id !== a.id),
                    })
                  }
                >
                  <Trash2 size={14} />
                </ActionButton>
              </div>
            ))}
          </div>
          <p className={styles.hint}>{c.screenshotsHint}</p>
        </>
      )}
      {tab === "preview" && (
        <>
          <p className={styles.hint}>{c.previewHint}</p>
          <pre className={styles.code} tabIndex={0}>
            {preview}
          </pre>
        </>
      )}
      {tab === "privacy" && (
        <>
          <p className={styles.warning}>{c.privacyWarning}</p>
          <p className={styles.hint}>
            {c.defaultPatternsHint(defaultSecretKeys.join(", "))}
          </p>
          <label>
            {c.extraKeysLabel}
            <input
              value={extra}
              maxLength={1000}
              placeholder="customer_id, account_number"
              onChange={(e) => setExtra(e.target.value)}
            />
          </label>
          <ActionButton
            size="sm"
            onClick={() => {
              const keys = extra
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean);
              if (
                keys.length > 20 ||
                keys.some((s) => !/^[a-zA-Z0-9_-]{1,80}$/.test(s))
              ) {
                notify(c.errExtraKeys, true);
                return;
              }
              onRules({ extraKeys: keys });
              notify(c.rulesApplied);
            }}
          >
            {c.applyRules}
          </ActionButton>
          <h3 className={styles.smallHeading}>
            {c.redactionSummary(session.redactions.length)}
          </h3>
          {session.redactions.length ? (
            <ul className={`${styles.notes} ${styles.audit}`}>
              {session.redactions.map((a, i) => (
                <li key={i}>
                  <code>{a.location}</code> — {a.reason}
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.hint}>{c.noRedactionsHint}</p>
          )}
        </>
      )}
      <div className={styles.exportBar}>
        <label className={styles.check}>
          <Checkbox
            checked={includeScreenshots}
            onChange={(e) => setIncludeScreenshots(e.target.checked)}
          />
          {c.includeScreenshots}
        </label>
        <div className={styles.inline}>
          <CopyAction
            text="report"
            label={c.markdownReportLabel}
            copy={() => output("copy")}
          />
          <ActionButton onClick={() => output("markdown")}>
            <Download size={15} />
            {c.markdownBtn}
          </ActionButton>
          <ActionButton variant="primary" onClick={() => output("json")}>
            <Download size={15} />
            {c.exportBtn}
          </ActionButton>
        </div>
      </div>
      <p className={styles.hint}>{c.exportHint}</p>
    </section>
  );
}
