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
  const { t } = useI18n();
  const c = t.qaBugReport.captureSummary;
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
              {
                value: "marked",
                label: c.tabMarked.replace("{count}", String(marked.length)),
              },
              {
                value: "errors",
                label: c.tabErrors.replace("{count}", String(errors.length)),
              },
              {
                value: "all",
                label: c.tabAll.replace("{count}", String(session.requests.length)),
              },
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
                        aria-label={c.markAria.replace("{id}", r.id)}
                        aria-pressed={selected}
                        tooltip={selected ? c.removeFromReport : c.markForReport}
                        active={selected}
                        onClick={() => onToggleRequest(r.id)}
                      >
                        <Flag size={15} fill={selected ? "currentColor" : "none"} />
                      </ActionButton>
                      <ActionButton
                        iconOnly
                        aria-label={c.copyCurlAria.replace("{id}", r.id)}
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
            <p className={styles.hint}>
              {c.showingLimit.replace("{count}", String(matches.length))}
            </p>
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
        <span>
          {c.privacyLine.replace("{count}", String(session.redactions.length))}
        </span>
      </div>
      {session.markers.some((m) => m.source !== "navigation") && (
        <Accordion
          variant="inline"
          title={c.sessionNotes.replace(
            "{count}",
            String(session.markers.filter((m) => m.source !== "navigation").length)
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
