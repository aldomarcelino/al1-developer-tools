"use client";

import React, { useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CodePreview } from "@/components/ui/code-preview";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";
import { formatByteSize, formatDurationMs } from "../lib/request-engine";
import {
  MAX_SYNTAX_HIGHLIGHT_CHARS,
  type ApiResponseState,
  type RequestErrorState,
} from "../lib/types";
import styles from "../styles.module.css";

type ResponseViewTab = "pretty" | "raw" | "headers";

function statusToneClass(status: number): string {
  if (status >= 200 && status < 300) return styles.status2xx;
  if (status >= 300 && status < 400) return styles.status3xx;
  if (status >= 400 && status < 500) return styles.status4xx;
  return styles.status5xx;
}

export interface ResponseViewerProps {
  loading: boolean;
  response: ApiResponseState | null;
  error: RequestErrorState | null;
  proxyEnabled: boolean;
  onCancel: () => void;
  onSwitchToProxy: () => void;
  onTrySample: (sampleUrl: string) => void;
  onNotify: (message: string, variant?: "success" | "error" | "info") => void;
}

export function ResponseViewer({
  loading,
  response,
  error,
  proxyEnabled,
  onCancel,
  onSwitchToProxy,
  onTrySample,
  onNotify,
}: ResponseViewerProps) {
  const { t } = useI18n();
  const r = t.apiClient.response;
  const [view, setView] = useState<ResponseViewTab>("pretty");
  const [copied, setCopied] = useState(false);

  const handleCopyBody = async () => {
    if (!response) return;
    const text =
      view === "pretty" && response.formattedJson
        ? response.formattedJson
        : response.bodyText;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onNotify(r.copiedToast, "success");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify(r.copyFailed, "error");
    }
  };

  return (
    <section className={styles.panel} aria-label={r.ariaLabel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>{r.title}</h2>
        {response ? (
          <div className={styles.responseMetaBar}>
            <span className={`${styles.statusBadge} ${statusToneClass(response.status)}`}>
              {response.status} {response.statusText}
            </span>
            <span className={styles.metaPill}>
              {formatDurationMs(response.durationMs)}
            </span>
            <span className={styles.metaPill}>{formatByteSize(response.sizeBytes)}</span>
            <span className={styles.metaPill}>
              {response.mode === "proxy" ? r.modeProxy : r.modeDirect}
            </span>
          </div>
        ) : null}
      </div>

      {loading ? (
        <div className={styles.loadingBox} role="status" aria-live="polite">
          <span>{r.sending}</span>
          <ActionButton size="sm" variant="secondary" onClick={onCancel}>
            <X size={14} aria-hidden="true" />
            {r.cancelBtn}
          </ActionButton>
        </div>
      ) : null}

      {error ? (
        <Alert
          variant={error.kind === "aborted" ? "info" : "error"}
          title={
            error.kind === "cors-or-network"
              ? r.corsTitle
              : error.kind === "timeout"
                ? r.timeoutTitle
                : error.kind === "proxy-disabled"
                  ? r.proxyDisabledTitle
                  : r.errorTitle
          }
        >
          <div>{error.message}</div>
          {error.kind === "cors-or-network" ? (
            <div className={styles.errorActions}>
              {proxyEnabled ? (
                <ActionButton size="sm" variant="secondary" onClick={onSwitchToProxy}>
                  {r.switchToProxyBtn}
                </ActionButton>
              ) : (
                <span className={styles.helperText}>{r.proxyUnavailableHint}</span>
              )}
            </div>
          ) : null}
        </Alert>
      ) : null}

      {!loading && !response && !error ? (
        <div className={styles.emptyState}>
          <h3 className={styles.emptyStateTitle}>{r.emptyTitle}</h3>
          <p className={styles.emptyStateBody}>{r.emptyBody}</p>
          <div className={styles.sampleBtnRow}>
            <ActionButton
              size="sm"
              variant="secondary"
              onClick={() => onTrySample("https://jsonplaceholder.typicode.com/todos/1")}
            >
              {r.sampleGetBtn}
            </ActionButton>
            <ActionButton
              size="sm"
              variant="secondary"
              onClick={() => onTrySample("https://httpbin.org/get")}
            >
              {r.sampleHttpbinBtn}
            </ActionButton>
          </div>
        </div>
      ) : null}

      {response ? (
        <>
          <div className={styles.responseToolbar}>
            <SegmentedTabs<ResponseViewTab>
              size="xs"
              ariaLabel={r.viewTabsAria}
              value={view}
              onChange={setView}
              options={[
                { value: "pretty", label: r.tabs.pretty },
                { value: "raw", label: r.tabs.raw },
                {
                  value: "headers",
                  label: r.tabs.headers,
                  badge: response.headers.length,
                },
              ]}
            />
            {view !== "headers" ? (
              <ActionButton size="sm" variant="secondary" onClick={handleCopyBody}>
                {copied ? (
                  <Check size={13} aria-hidden="true" />
                ) : (
                  <Copy size={13} aria-hidden="true" />
                )}
                {copied ? r.copiedBtn : r.copyBtn}
              </ActionButton>
            ) : null}
          </div>

          {response.truncated ? (
            <Alert variant="warning" size="sm">
              {r.truncatedNotice}
            </Alert>
          ) : null}

          {response.redirectLocation ? (
            <Alert variant="info" size="sm">
              {r.redirectNotice.replace("{location}", response.redirectLocation)}
            </Alert>
          ) : null}

          {view === "headers" ? (
            response.headers.length === 0 ? (
              <p className={styles.helperText}>{r.noHeaders}</p>
            ) : (
              <div className={styles.headersTableWrap}>
                <table className={styles.headersTable}>
                  <thead>
                    <tr>
                      <th scope="col">{r.headerName}</th>
                      <th scope="col">{r.headerValue}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {response.headers.map((entry, idx) => (
                      <tr key={`${entry.key}-${idx}`}>
                        <th scope="row">{entry.key}</th>
                        <td>{entry.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : !response.bodyText ? (
            <p className={styles.helperText}>{r.emptyBodyResponse}</p>
          ) : view === "pretty" &&
            response.isJson &&
            response.formattedJson &&
            response.formattedJson.length <= MAX_SYNTAX_HIGHLIGHT_CHARS ? (
            <CodePreview
              value={response.formattedJson}
              language="json"
              ariaLabel={r.bodyAria}
              className={styles.responseCodeBox}
            />
          ) : (
            <>
              {view === "pretty" &&
              response.formattedJson &&
              response.formattedJson.length > MAX_SYNTAX_HIGHLIGHT_CHARS ? (
                <Alert variant="info" size="sm">
                  {r.largeHighlightDisabled}
                </Alert>
              ) : null}
              <pre className={styles.rawPre}>
                {view === "pretty" && response.formattedJson
                  ? response.formattedJson
                  : response.bodyText}
              </pre>
            </>
          )}
        </>
      ) : null}
    </section>
  );
}
