"use client";

import { trackToolUsed } from "@/lib/browser/analytics";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bug,
  Upload,
  Sparkles,
  Trash2,
  Search,
  Puzzle,
  FileText,
  ScanSearch,
  Camera,
  Network,
  ArrowRight,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Accordion } from "@/components/ui/accordion";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import { importEvidence } from "../lib/import";
import { samplePackage } from "../lib/sample";
import { sanitizeSession } from "../lib/redact";
import { limits, type Session } from "../lib/model";
import { CaptureSummary } from "./capture-summary";
import { CaptureGuide } from "./capture-guide";
import { EvidenceDetail } from "./evidence-detail";
import { Timeline } from "./timeline";
import { CurlPanel, ReportBuilder } from "./report-builder";
import {
  aroundMarker,
  candidateReasons,
  defaultCandidateRules,
} from "../lib/correlation";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    errSessionAlreadyOpen:
      "Another session is already open. Download and import the quick capture instead.",
    errReceiveCapture: "Could not receive capture.",
    errFileSize: "File exceeds 12 MiB. Choose a smaller session.",
    loadedLocally: "Evidence loaded locally. Source file remains unchanged.",
    errReadEvidence: "Could not read evidence.",
    copied: (label: string) => `${label} copied.`,
    clipboardUnavailable:
      "Clipboard unavailable. Select the evidence text and copy manually.",
    toolTitle: "QA Bug Capture & Handoff",
    guideAccordionTitle: "Capture a new session with the Chrome extension",
    guideAccordionDesc:
      "Install the extension, record your test, and bring the evidence here.",
    syntheticSample: "Synthetic sample",
    captureLoaded: "Capture loaded",
    evidenceStaysHint: "Evidence stays in this page until downloaded",
    reading: "Reading…",
    importBtn: "Import capture / HAR",
    trySampleBtn: "Try synthetic sample",
    sampleLoaded: "Synthetic sample loaded. No real incident data.",
    clearBtn: "Clear session",
    sessionCleared: "Session cleared from this page.",
    validating: "Validating local evidence…",
    emptyAria: "Get started with QA capture",
    emptyTitle: "Bring the evidence. Keep the story clear.",
    emptyBody:
      "Finish a test in the extension to open its results here automatically, or import a capture to review.",
    modeFlowTitle: "Test a flow",
    modeFlowBody:
      "Start testing → inspect requests, flag useful evidence, and save screenshots → Finish.",
    modeFlowFooter: "Results open here · detailed report optional",
    modeVisualTitle: "Capture a visual issue",
    modeVisualBody:
      "Click or drag an area, annotate the screenshot, then download the PNG.",
    modeVisualFooter: "Standalone screenshots save directly to your device",
    emptyLocalNote:
      "Local processing · No upload or automatic replay · Only requests recorded during testing are available",
    technicalTitle: "Inspect technical evidence",
    technicalDesc: "Review requests, responses, and the event timeline.",
    infoSession: "Session",
    infoSource: "Source",
    infoTime: "Time",
    infoEnvironment: "Environment",
    infoBuild: "Build",
    notProvided: "Not provided",
    sanitizedHint: (n: number) =>
      `Sanitized view · ${n} redaction records · Original import stays unchanged in memory. No URLs are fetched.`,
    syntheticNote: "Synthetic evidence, not a real incident.",
    errMarkerRange: "Choose a marker time within this session (up to 100 markers).",
    markerAdded: "Manual event marker added.",
    requestsAria: "Session requests",
    requestsHeading: "Requests",
    searchAria: "Search requests",
    searchPlaceholder: "Search method, URL, internal ID…",
    filterLabel: "Request filter",
    filterAll: "All requests",
    filterMarked: "Marked for report",
    filterErrors: "HTTP / network errors",
    filterCandidates: "Candidates to review",
    filterIncomplete: "Incomplete evidence",
    attachAria: (id: string) => `Attach ${id} to report`,
    failed: "Failed",
    noMatchingRequests: "No matching requests.",
    selectRequestTitle: "Select a request",
    selectRequestBody: "Choose evidence to inspect request and response details.",
    reportTitle: "Write a detailed report",
    reportDesc: "Optional · Add context and prepare a handoff for the next engineer.",
  },
  id: {
    errSessionAlreadyOpen:
      "Sesi lain sudah terbuka. Unduh dan impor tangkapan cepat sebagai gantinya.",
    errReceiveCapture: "Gagal menerima hasil tangkapan.",
    errFileSize: "Ukuran file melebihi 12 MiB. Pilih sesi yang lebih kecil.",
    loadedLocally: "Bukti dimuat secara lokal. File sumber tetap tidak berubah.",
    errReadEvidence: "Gagal membaca bukti.",
    copied: (label: string) => `${label} disalin.`,
    clipboardUnavailable:
      "Papan klip tidak tersedia. Pilih teks bukti lalu salin secara manual.",
    toolTitle: "Tangkapan Bug QA & Serah Terima",
    guideAccordionTitle: "Rekam sesi baru dengan ekstensi Chrome",
    guideAccordionDesc:
      "Pasang ekstensi, rekam pengujian Anda, lalu bawa buktinya ke sini.",
    syntheticSample: "Sampel sintetis",
    captureLoaded: "Tangkapan dimuat",
    evidenceStaysHint: "Bukti tetap di halaman ini hingga diunduh",
    reading: "Membaca…",
    importBtn: "Impor tangkapan / HAR",
    trySampleBtn: "Coba sampel sintetis",
    sampleLoaded: "Sampel sintetis dimuat. Bukan data insiden nyata.",
    clearBtn: "Bersihkan sesi",
    sessionCleared: "Sesi dibersihkan dari halaman ini.",
    validating: "Memvalidasi bukti lokal…",
    emptyAria: "Mulai dengan tangkapan QA",
    emptyTitle: "Bawa buktinya. Jaga alur ceritanya tetap jelas.",
    emptyBody:
      "Selesaikan pengujian di ekstensi untuk membuka hasilnya di sini secara otomatis, atau impor tangkapan untuk ditinjau.",
    modeFlowTitle: "Uji sebuah alur",
    modeFlowBody:
      "Start testing → periksa request, tandai bukti yang berguna, dan simpan screenshot → Finish.",
    modeFlowFooter: "Hasil terbuka di sini · laporan terperinci opsional",
    modeVisualTitle: "Tangkap masalah visual",
    modeVisualBody:
      "Klik atau seret area, beri anotasi pada screenshot, lalu unduh PNG.",
    modeVisualFooter: "Screenshot terpisah langsung tersimpan ke perangkat Anda",
    emptyLocalNote:
      "Pemrosesan lokal · Tanpa unggah atau putar ulang otomatis · Hanya request yang direkam selama pengujian yang tersedia",
    technicalTitle: "Periksa bukti teknis",
    technicalDesc: "Tinjau request, respons, dan linimasa kejadian.",
    infoSession: "Sesi",
    infoSource: "Sumber",
    infoTime: "Waktu",
    infoEnvironment: "Lingkungan",
    infoBuild: "Build",
    notProvided: "Tidak diisi",
    sanitizedHint: (n: number) =>
      `Tampilan tersensor · ${n} catatan penyensoran · Data impor asli tetap utuh di memori. Tidak ada URL yang dipanggil.`,
    syntheticNote: "Bukti sintetis, bukan insiden nyata.",
    errMarkerRange:
      "Pilih waktu penanda di dalam sesi ini (maksimal 100 penanda).",
    markerAdded: "Penanda kejadian manual ditambahkan.",
    requestsAria: "Request sesi",
    requestsHeading: "Request",
    searchAria: "Cari request",
    searchPlaceholder: "Cari metode, URL, ID internal…",
    filterLabel: "Filter request",
    filterAll: "Semua request",
    filterMarked: "Ditandai untuk laporan",
    filterErrors: "Error HTTP / jaringan",
    filterCandidates: "Kandidat untuk ditinjau",
    filterIncomplete: "Bukti tidak lengkap",
    attachAria: (id: string) => `Lampirkan ${id} ke laporan`,
    failed: "Gagal",
    noMatchingRequests: "Tidak ada request yang cocok.",
    selectRequestTitle: "Pilih sebuah request",
    selectRequestBody: "Pilih bukti untuk memeriksa detail request dan respons.",
    reportTitle: "Tulis laporan terperinci",
    reportDesc:
      "Opsional · Tambahkan konteks dan siapkan serah terima untuk engineer berikutnya.",
  },
} as const;
export function QaWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const copyRef = useRef(c);
  useEffect(() => {
    copyRef.current = c;
  }, [c]);
  const [technical, setTechnical] = useState(false);
  const [detailedReport, setDetailedReport] = useState(false);
  const [source, setSource] = useState<Session | null>(null);
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeMarker, setActiveMarker] = useState("");
  const [before, setBefore] = useState(10);
  const [after, setAfter] = useState(10);
  const [rules, setRules] = useState(defaultCandidateRules);
  const [redactionRules, setRedactionRules] = useState({ extraKeys: [] as string[] });
  const file = useRef<HTMLInputElement>(null),
    revision = useRef(0);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  useEffect(() => {
    const nonce = new URLSearchParams(location.hash.slice(1)).get("qa-capture");
    if (!nonce || !/^[a-f0-9-]{36}$/.test(nonce)) return;
    const version = revision.current;
    const receive = (event: MessageEvent) => {
      if (
        event.source !== window ||
        event.origin !== location.origin ||
        event.data?.nonce !== nonce
      )
        return;
      if (event.data.type === "ramupod-qa-offer") {
        window.postMessage({ type: "ramupod-qa-ready", nonce }, location.origin);
      }
      if (event.data.type !== "ramupod-qa-package") return;
      try {
        if (revision.current !== version)
          throw new Error(copyRef.current.errSessionAlreadyOpen);
        if (event.data.error) throw new Error(String(event.data.error));
        const data = importEvidence(JSON.stringify(event.data.package));
        revision.current++;
        setSource(data.session);
        trackToolUsed("qa-bug-report");
        setSelected(
          data.session.report.requestIds[0] ?? data.session.requests[0]?.id ?? ""
        );
        setTechnical(false);
        setDetailedReport(false);
        setError("");
        window.postMessage({ type: "ramupod-qa-accepted", nonce }, location.origin);
        history.replaceState(null, "", location.pathname + location.search);
        window.removeEventListener("message", receive);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : copyRef.current.errReceiveCapture);
      }
    };
    window.addEventListener("message", receive);
    window.postMessage({ type: "ramupod-qa-ready", nonce }, location.origin);
    const timeout = setTimeout(() => {
      window.removeEventListener("message", receive);
    }, 30000);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("message", receive);
    };
  }, []);
  const session = useMemo(
    () => (source ? sanitizeSession(source, redactionRules) : null),
    [source, redactionRules]
  );
  const requests =
    aroundMarker(
      session?.requests ?? [],
      session?.markers.find((m) => m.id === activeMarker),
      before,
      after
    ).filter(
      (r) =>
        `${r.method} ${r.url} ${r.id}`.toLowerCase().includes(query.toLowerCase()) &&
        (filter === "all" ||
          (filter === "marked" && !!session?.report.requestIds.includes(r.id)) ||
          (filter === "errors" &&
            (r.response.status === 0 || r.response.status >= 400)) ||
          (filter === "candidates" && candidateReasons(r, rules).length > 0) ||
          (filter === "incomplete" &&
            [r.body.status, r.response.body.status].some((s) =>
              ["Unavailable", "Truncated", "Unsupported"].includes(s)
            )))
    ) ?? [];
  const current = session?.requests.find((r) => r.id === selected);
  function toggleRequest(id: string) {
    setSource((old) =>
      old && old.requests.some((r) => r.id === id)
        ? {
            ...old,
            report: {
              ...old.report,
              requestIds: old.report.requestIds.includes(id)
                ? old.report.requestIds.filter((value) => value !== id)
                : [...old.report.requestIds, id],
            },
          }
        : old
    );
  }
  async function load(input: File) {
    const version = ++revision.current;
    setLoading(true);
    setError("");
    try {
      if (input.size > limits.importBytes) throw new Error(c.errFileSize);
      const text = await input.text();
      if (version !== revision.current) return;
      const data = importEvidence(text);
      setSource(data.session);
      trackToolUsed("qa-bug-report");
      setTechnical(data.session.capture !== "extension-debugger");
      setDetailedReport(false);
      setSelected(
        data.session.report.requestIds[0] ?? data.session.requests[0]?.id ?? ""
      );
      setQuery("");
      setFilter("all");
      setActiveMarker("");
      showSnackbar(c.loadedLocally);
    } catch (cause) {
      if (version === revision.current)
        setError(cause instanceof Error ? cause.message : c.errReadEvidence);
    } finally {
      if (version === revision.current) setLoading(false);
    }
  }
  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      showSnackbar(c.copied(label));
    } catch {
      showSnackbar(c.clipboardUnavailable, "error");
    }
  }
  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
      <ToolHeader toolSlug="qa-bug-report" title={c.toolTitle} icon={<Bug size={24} />} />
      <Accordion
        hidden={source?.capture === "extension-debugger"}
        title={c.guideAccordionTitle}
        description={c.guideAccordionDesc}
        icon={<Puzzle size={18} />}
      >
        <CaptureGuide />
      </Accordion>
      <div className={`${styles.toolbar} ${session ? styles.loadedToolbar : ""}`}>
        {session && (
          <span className={styles.loadedLabel}>
            {session.capture === "synthetic" ? c.syntheticSample : c.captureLoaded}
            <span>{c.evidenceStaysHint}</span>
          </span>
        )}
        <ActionButton
          variant={session ? "secondary" : "primary"}
          disabled={loading}
          onClick={() => file.current?.click()}
        >
          <Upload size={15} />
          {loading ? c.reading : c.importBtn}
        </ActionButton>
        <ActionButton
          hidden={!!session}
          onClick={() => {
            revision.current++;
            setLoading(false);
            setSource(samplePackage().session);
            setTechnical(false);
            setDetailedReport(false);
            setSelected("sample-request-2");
            setError("");
            setQuery("");
            setFilter("all");
            setActiveMarker("sample-marker-1");
            showSnackbar(c.sampleLoaded);
          }}
        >
          <Sparkles size={15} />
          {c.trySampleBtn}
        </ActionButton>
        {(source || loading) && (
          <ActionButton
            variant="danger"
            disabled={!source && !loading}
            onClick={() => {
              revision.current++;
              setSource(null);
              setSelected("");
              setQuery("");
              setFilter("all");
              setActiveMarker("");
              setRedactionRules({ extraKeys: [] });
              setRules(defaultCandidateRules);
              setLoading(false);
              setError("");
              showSnackbar(c.sessionCleared);
            }}
          >
            <Trash2 size={15} />
            {c.clearBtn}
          </ActionButton>
        )}
        <input
          ref={file}
          type="file"
          hidden
          accept=".json,.har,application/json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void load(f);
            e.target.value = "";
          }}
        />
      </div>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {loading && (
        <div className={styles.skeleton} role="status">
          {c.validating}
        </div>
      )}
      {!session ? (
        <section className={styles.captureEmpty} aria-label={c.emptyAria}>
          <div className={styles.emptyLead}>
            <span className={styles.emptyIcon}>
              <Bug size={25} />
            </span>
            <h2>{c.emptyTitle}</h2>
            <p>{c.emptyBody}</p>
          </div>
          <div className={styles.emptyModes}>
            <article>
              <Network size={20} />
              <h3>{c.modeFlowTitle}</h3>
              <p>{c.modeFlowBody}</p>
              <span>
                {c.modeFlowFooter} <ArrowRight size={13} />
              </span>
            </article>
            <article>
              <Camera size={20} />
              <h3>{c.modeVisualTitle}</h3>
              <p>{c.modeVisualBody}</p>
              <span>{c.modeVisualFooter}</span>
            </article>
          </div>
          <p className={styles.emptyLocal}>{c.emptyLocalNote}</p>
        </section>
      ) : (
        <>
          <CaptureSummary
            key={session.id}
            onToggleRequest={toggleRequest}
            onReviewImage={(id, reviewed) =>
              setSource((old) =>
                old
                  ? {
                      ...old,
                      attachments: old.attachments.map((image) =>
                        image.id === id ? { ...image, reviewed } : image
                      ),
                    }
                  : old
              )
            }
            notify={(message) => showSnackbar(message, "error")}
            session={session}
            copy={(text, label) => void copy(text, label)}
            inspect={(id) => {
              setSelected(id);
              setQuery("");
              setFilter("all");
              setActiveMarker("");
              setTechnical(true);
              setTimeout(
                () =>
                  document
                    .getElementById("qa-technical")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                0
              );
            }}
            onReport={() => {
              setDetailedReport(true);
              setTimeout(
                () =>
                  document
                    .getElementById("qa-report")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                0
              );
            }}
          />
          <Accordion
            title={c.technicalTitle}
            description={c.technicalDesc}
            icon={<ScanSearch size={18} />}
            id="qa-technical"
            open={technical}
            onToggle={(event) => setTechnical(event.currentTarget.open)}
          >
            <section className={styles.sessionInfo}>
              <span>
                <strong>{c.infoSession}</strong>
                <code>{session.id}</code>
              </span>
              <span>
                <strong>{c.infoSource}</strong>
                {session.capture}
              </span>
              <span>
                <strong>{c.infoTime}</strong>
                {session.startedAt} · {session.timezone}
              </span>
              <span>
                <strong>{c.infoEnvironment}</strong>
                {session.environment.value || c.notProvided} ({session.environment.source})
              </span>
              <span>
                <strong>{c.infoBuild}</strong>
                {session.build.value || c.notProvided} ({session.build.source})
              </span>
            </section>
            <p className={styles.hint}>
              {c.sanitizedHint(session.redactions.length)}{" "}
              {session.capture === "synthetic" ? c.syntheticNote : ""}
            </p>
            {session.notices.map((note, i) => (
              <p className={styles.warning} key={i}>
                {note}
              </p>
            ))}
            <Timeline
              session={session}
              activeMarker={activeMarker}
              onMarker={setActiveMarker}
              before={before}
              after={after}
              onWindow={(b, a) => {
                setBefore(b);
                setAfter(a);
              }}
              rules={rules}
              onRules={setRules}
              onAttach={(ids) =>
                setSource((old) =>
                  old ? { ...old, report: { ...old.report, markerIds: ids } } : old
                )
              }
              onAdd={(description, offset) => {
                const max =
                  (Date.parse(session.endedAt ?? session.startedAt) -
                    Date.parse(session.startedAt)) /
                  1000;
                if (
                  !Number.isFinite(offset) ||
                  offset < 0 ||
                  offset > max ||
                  session.markers.length >= limits.markers
                ) {
                  showSnackbar(c.errMarkerRange, "error");
                  return;
                }
                const marker = {
                  id: crypto.randomUUID(),
                  sessionId: session.id,
                  at: new Date(
                    Date.parse(session.startedAt) + offset * 1000
                  ).toISOString(),
                  description,
                  source: "manual" as const,
                };
                setSource((old) =>
                  old ? { ...old, markers: [...old.markers, marker] } : old
                );
                setActiveMarker(marker.id);
                showSnackbar(c.markerAdded);
              }}
            />
            <div className={styles.workspace}>
              <section className={styles.requestList} aria-label={c.requestsAria}>
                <div className={styles.panelHeading}>
                  <h2>
                    {c.requestsHeading}{" "}
                    <span className={styles.badge}>{session.requests.length}</span>
                  </h2>
                </div>
                <label className={styles.search}>
                  <Search size={15} />
                  <input
                    aria-label={c.searchAria}
                    placeholder={c.searchPlaceholder}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
                <CustomSelect
                  label={c.filterLabel}
                  value={filter}
                  onChange={setFilter}
                  options={[
                    { value: "all", label: c.filterAll },
                    { value: "marked", label: c.filterMarked },
                    { value: "errors", label: c.filterErrors },
                    { value: "candidates", label: c.filterCandidates },
                    { value: "incomplete", label: c.filterIncomplete },
                  ]}
                />
                <div className={styles.requestRows}>
                  {requests.map((r) => (
                    <div
                      key={r.id}
                      className={`${styles.requestRow} ${selected === r.id ? styles.selected : ""}`}
                    >
                      <Checkbox
                        aria-label={c.attachAria(r.id)}
                        checked={session.report.requestIds.includes(r.id)}
                        onChange={() => toggleRequest(r.id)}
                      />
                      <button
                        onClick={() => setSelected(r.id)}
                        aria-pressed={selected === r.id}
                      >
                        <span className={styles.requestMeta}>
                          <strong>{r.method}</strong>
                          <span
                            className={
                              r.response.status >= 400 || r.response.status === 0
                                ? styles.statusError
                                : ""
                            }
                          >
                            {r.response.status || c.failed}
                          </span>
                          <time>{r.startedAt.slice(11, 23)}</time>
                          <span>
                            {r.durationMs === null
                              ? "—"
                              : `${Math.round(r.durationMs)} ms`}
                          </span>
                        </span>
                        <span className={styles.endpoint}>{r.url}</span>
                        <span className={styles.hint}>
                          {r.response.body.status} · {r.id}
                        </span>
                        {candidateReasons(r, rules).length > 0 && (
                          <span className={styles.candidate}>
                            {candidateReasons(r, rules).join(" · ")}
                          </span>
                        )}
                      </button>
                    </div>
                  ))}
                  {!requests.length && (
                    <p className={styles.emptyBody}>{c.noMatchingRequests}</p>
                  )}
                </div>
              </section>
              {current ? (
                <EvidenceDetail
                  request={current}
                  copy={(text, label) => void copy(text, label)}
                >
                  <CurlPanel
                    session={session}
                    requestId={current.id}
                    copy={(text, label) => void copy(text, label)}
                  />
                </EvidenceDetail>
              ) : (
                <section className={styles.empty}>
                  <h2>{c.selectRequestTitle}</h2>
                  <p>{c.selectRequestBody}</p>
                </section>
              )}
            </div>
          </Accordion>
          <Accordion
            title={c.reportTitle}
            description={c.reportDesc}
            icon={<FileText size={18} />}
            id="qa-report"
            open={detailedReport}
            onToggle={(event) => setDetailedReport(event.currentTarget.open)}
          >
            <ReportBuilder
              session={session}
              rules={redactionRules}
              onRules={setRedactionRules}
              copy={(text, label) => void copy(text, label)}
              notify={(text, error) => showSnackbar(text, error ? "error" : "success")}
              onChange={(change) =>
                setSource((old) => (old?.id === session.id ? { ...old, ...change } : old))
              }
            />
          </Accordion>
        </>
      )}
    </div>
  );
}
