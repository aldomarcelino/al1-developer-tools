"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { TextField } from "@/components/ui/text-field";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bug,
  Upload,
  ClipboardList,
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

export function QaWorkspace() {
  const { t } = useI18n();
  const c = t.qaBugReport.workspace;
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
  const [dragging, setDragging] = useState(false);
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
        setError(
          cause instanceof Error ? cause.message : copyRef.current.errReceiveCapture
        );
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
  useToolFile("qa-bug-report", (file) => void load(file));

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      showSnackbar(c.copied.replace("{label}", label));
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
          <ClipboardList size={15} />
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
        <section
          className={`${styles.captureEmpty} ${dragging ? styles.captureEmptyDragging : ""}`}
          aria-label={c.emptyAria}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) void load(dropped);
          }}
        >
          <div className={styles.emptyLead}>
            <div className={styles.emptyGeoStage} aria-hidden="true">
              <span className={styles.emptyIcon}>
                <Bug size={24} />
              </span>
              <span className={styles.emptyPillConnector}>HAR / JSON</span>
              <span className={styles.emptyLilacDot}>
                <Camera size={16} />
              </span>
            </div>
            <h2>{c.emptyTitle}</h2>
            <p>{c.emptyBody}</p>
          </div>
          <div className={styles.emptyModes}>
            <article>
              <span className={styles.modeBadgeGreen}>
                <Network size={19} />
              </span>
              <h3>{c.modeFlowTitle}</h3>
              <p>{c.modeFlowBody}</p>
              <span>
                {c.modeFlowFooter} <ArrowRight size={13} />
              </span>
            </article>
            <article>
              <span className={styles.modeBadgeLilac}>
                <Camera size={19} />
              </span>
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
                {session.environment.value || c.notProvided} ({session.environment.source}
                )
              </span>
              <span>
                <strong>{c.infoBuild}</strong>
                {session.build.value || c.notProvided} ({session.build.source})
              </span>
            </section>
            <p className={styles.hint}>
              {c.sanitizedHint.replace("{count}", String(session.redactions.length))}{" "}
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
                  <TextField
                    aria-label={c.searchAria}
                    placeholder={c.searchPlaceholder}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    standalone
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
                        aria-label={c.attachAria.replace("{id}", r.id)}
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
                              ? "-"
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
