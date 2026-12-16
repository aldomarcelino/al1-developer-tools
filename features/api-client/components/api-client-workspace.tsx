"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Braces,
  Clock,
  Code2,
  Eye,
  EyeOff,
  FileDown,
  Maximize2,
  Minimize2,
  Send,
  Terminal,
  X,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import {
  buildHistoryEntry,
  clearRequestHistory,
  loadRequestHistory,
  MAX_HISTORY_ENTRIES,
  saveRequestHistory,
} from "../lib/history";
import {
  createDefaultAuth,
  createDefaultRequest,
  createEmptyRow,
  defaultContentTypeForBody,
  executeApiRequest,
  formatJsonText,
  parseQueryParamsFromUrl,
  syncParamsToUrl,
} from "../lib/request-engine";
import { buildCurlSnippet, buildFetchSnippet } from "../lib/snippets";
import {
  COMMON_HEADER_SUGGESTIONS,
  HTTP_METHODS,
  type ApiKeyLocation,
  type ApiRequestConfig,
  type ApiResponseState,
  type AuthType,
  type BodyFormat,
  type HistoryEntry,
  type HttpMethod,
  type KeyValueRow,
  type RequestErrorState,
  type RequestMode,
} from "../lib/types";
import { CurlImportModal } from "./curl-import-modal";
import { HistoryDrawer } from "./history-drawer";
import { KeyValueEditor } from "./key-value-editor";
import { ResponseViewer } from "./response-viewer";
import styles from "../styles.module.css";

type ConfigTab = "params" | "headers" | "body" | "auth";

const PROXY_ENABLED =
  process.env.NEXT_PUBLIC_API_CLIENT_PROXY_ENABLED === "true" ||
  (process.env.NODE_ENV === "development" &&
    process.env.NEXT_PUBLIC_API_CLIENT_PROXY_ENABLED !== "false");

export function ApiClientWorkspace() {
  const { t } = useI18n();
  const copy = t.apiClient;

  const [request, setRequest] = useState<ApiRequestConfig>(() => createDefaultRequest());
  const [mode, setMode] = useState<RequestMode>("direct");
  const [activeTab, setActiveTab] = useState<ConfigTab>("params");
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<ApiResponseState | null>(null);
  const [error, setError] = useState<RequestErrorState | null>(null);
  const [jsonFormatError, setJsonFormatError] = useState<string | null>(null);

  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [curlModalOpen, setCurlModalOpen] = useState(false);
  const [revealSecret, setRevealSecret] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  useEffect(() => {
    setHistory(loadRequestHistory());
  }, []);

  const activeParamCount = useMemo(
    () => request.params.filter((p) => p.enabled && p.key.trim()).length,
    [request.params]
  );
  const activeHeaderCount = useMemo(
    () => request.headers.filter((h) => h.enabled && h.key.trim()).length,
    [request.headers]
  );

  const handleCancel = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const handleSend = useCallback(
    async (overrideRequest?: ApiRequestConfig) => {
      const targetReq = overrideRequest ?? request;

      if (mode === "proxy" && !PROXY_ENABLED) {
        setError({
          kind: "proxy-disabled",
          message: copy.proxy.disabledError,
        });
        return;
      }

      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);
      setResponse(null);
      trackToolUsed("api-client");

      const result = await executeApiRequest(targetReq, mode, controller.signal);

      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setLoading(false);

      if (result.error) {
        setError(result.error);
        if (result.error.kind !== "validation" && result.error.kind !== "aborted") {
          const entry = buildHistoryEntry(targetReq, result.error.status ?? null);
          if (entry.sanitizedUrl) {
            setHistory((prev) => {
              const next = [entry, ...prev].slice(0, MAX_HISTORY_ENTRIES);
              saveRequestHistory(next);
              return next;
            });
          }
        }
        return;
      }

      if (result.response) {
        setResponse(result.response);
        const entry = buildHistoryEntry(targetReq, result.response.status);
        if (entry.sanitizedUrl) {
          setHistory((prev) => {
            const next = [entry, ...prev].slice(0, MAX_HISTORY_ENTRIES);
            saveRequestHistory(next);
            return next;
          });
        }
      }
    },
    [request, mode, copy.proxy.disabledError]
  );

  // Lock body scroll while Focus Mode overlay is active
  useEffect(() => {
    if (!focusMode) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [focusMode]);

  // Keyboard shortcuts: Cmd/Ctrl + Enter to Send, Escape to Cancel active request or exit Focus Mode
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if ((ev.metaKey || ev.ctrlKey) && ev.key === "Enter") {
        ev.preventDefault();
        if (!loading) {
          void handleSend();
        }
      } else if (ev.key === "Escape") {
        if (loading) {
          ev.preventDefault();
          handleCancel();
        } else if (focusMode && !curlModalOpen) {
          ev.preventDefault();
          setFocusMode(false);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [loading, focusMode, curlModalOpen, handleSend, handleCancel]);

  const handleUrlChange = (nextUrl: string) => {
    setRequest((prev) => {
      const parsedParams = parseQueryParamsFromUrl(nextUrl);
      return {
        ...prev,
        url: nextUrl,
        ...(parsedParams ? { params: parsedParams } : {}),
      };
    });
  };

  const handleParamsChange = (nextParams: KeyValueRow[]) => {
    setRequest((prev) => ({
      ...prev,
      params: nextParams,
      url: prev.url.trim() ? syncParamsToUrl(prev.url, nextParams) : prev.url,
    }));
  };

  const handleBodyFormatChange = (nextFormat: BodyFormat) => {
    setJsonFormatError(null);
    setRequest((prev) => {
      const autoCt = defaultContentTypeForBody(nextFormat);
      const nextHeaders = [...prev.headers];
      const ctIdx = nextHeaders.findIndex(
        (h) => h.key.trim().toLowerCase() === "content-type"
      );

      if (autoCt) {
        if (ctIdx >= 0) {
          nextHeaders[ctIdx] = { ...nextHeaders[ctIdx], value: autoCt, enabled: true };
        } else {
          nextHeaders.push(createEmptyRow("Content-Type", autoCt, true));
        }
      }

      return {
        ...prev,
        bodyFormat: nextFormat,
        headers: nextHeaders,
      };
    });
  };

  const handleFormatJson = () => {
    const res = formatJsonText(request.bodyText);
    if (res.error) {
      setJsonFormatError(res.error);
      return;
    }
    setJsonFormatError(null);
    setRequest((prev) => ({ ...prev, bodyText: res.formatted ?? "" }));
    showSnackbar(copy.body.formattedToast, "success");
  };

  const handleCopySnippet = async (kind: "curl" | "fetch") => {
    const result =
      kind === "curl" ? buildCurlSnippet(request) : buildFetchSnippet(request);
    if (result.error || !result.code) {
      showSnackbar(result.error ?? copy.utilities.invalidUrlToast, "error");
      return;
    }
    try {
      await navigator.clipboard.writeText(result.code);
      if (result.hasSensitiveData) {
        showSnackbar(copy.utilities.copiedSensitiveWarning, "info");
      } else {
        showSnackbar(
          kind === "curl" ? copy.utilities.copiedCurl : copy.utilities.copiedFetch,
          "success"
        );
      }
    } catch {
      showSnackbar(copy.response.copyFailed, "error");
    }
  };

  const handleImportCurl = (imported: ApiRequestConfig, warnings: string[]) => {
    setRequest(imported);
    setError(null);
    setJsonFormatError(null);
    showSnackbar(
      warnings.length > 0
        ? `${copy.curlModal.importedToast} ${warnings[0]}`
        : copy.curlModal.importedToast,
      "success"
    );
  };

  const handleRestoreHistory = (entry: HistoryEntry) => {
    setRequest({
      method: entry.method,
      url: entry.sanitizedUrl,
      params: entry.params.length > 0 ? entry.params : [createEmptyRow()],
      headers:
        entry.headers.length > 0
          ? entry.headers
          : [createEmptyRow("Accept", "application/json", true)],
      bodyFormat: entry.bodyFormat,
      bodyText: "",
      formParams: [createEmptyRow()],
      auth: createDefaultAuth(),
    });
    setError(null);
    showSnackbar(copy.history.restoredToast, "info");
  };

  const handleDeleteHistory = (id: string) => {
    setHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveRequestHistory(next);
      return next;
    });
  };

  const handleClearHistory = () => {
    clearRequestHistory();
    setHistory([]);
    showSnackbar(copy.history.clearedToast, "info");
  };

  const handleTrySample = (sampleUrl: string) => {
    const nextReq: ApiRequestConfig = {
      ...createDefaultRequest(),
      method: "GET",
      url: sampleUrl,
    };
    setRequest(nextReq);
    void handleSend(nextReq);
  };

  const bodyDisabledForMethod = request.method === "GET" || request.method === "HEAD";

  return (
    <main
      className={[
        "workspace-page",
        !focusMode && "page-width",
        styles.workspace,
        focusMode && styles.workspaceFocus,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Compact Header & Developer Utilities */}
      <div className={styles.topRow}>
        <div className={styles.headingBlock}>
          <ToolHeader title={copy.title} toolSlug="api-client" />
          <p className={styles.subtitle}>{copy.subtitle}</p>
        </div>

        <div className={styles.utilityBar}>
          <ActionButton
            size="sm"
            variant="secondary"
            onClick={() => setCurlModalOpen(true)}
          >
            <FileDown size={14} aria-hidden="true" />
            {copy.utilities.importCurl}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="secondary"
            onClick={() => void handleCopySnippet("curl")}
          >
            <Terminal size={14} aria-hidden="true" />
            {copy.utilities.copyCurl}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="secondary"
            onClick={() => void handleCopySnippet("fetch")}
          >
            <Code2 size={14} aria-hidden="true" />
            {copy.utilities.copyFetch}
          </ActionButton>
          <ActionButton
            size="sm"
            variant={historyOpen ? "primary" : "secondary"}
            onClick={() => setHistoryOpen((open) => !open)}
          >
            <Clock size={14} aria-hidden="true" />
            {copy.utilities.historyBtn} ({history.length})
          </ActionButton>
          <ActionButton
            size="sm"
            variant={focusMode ? "primary" : "secondary"}
            onClick={() => setFocusMode((v) => !v)}
          >
            {focusMode ? (
              <Minimize2 size={14} aria-hidden="true" />
            ) : (
              <Maximize2 size={14} aria-hidden="true" />
            )}
            {focusMode ? copy.utilities.exitFocusBtn : copy.utilities.focusBtn}
          </ActionButton>
        </div>
      </div>

      {/* Collapsible Recent History */}
      {historyOpen ? (
        <HistoryDrawer
          entries={history}
          onRestore={handleRestoreHistory}
          onDelete={handleDeleteHistory}
          onClearAll={handleClearHistory}
        />
      ) : null}

      {/* Prominent Full-Width Request Bar */}
      <form
        className={styles.requestBarCard}
        aria-label={copy.requestBar.formAria}
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!loading) {
            void handleSend();
          }
        }}
      >
        <div className={styles.requestBarRow}>
          <div className={styles.methodSelect}>
            <CustomSelect
              ariaLabel={copy.requestBar.methodAria}
              value={request.method}
              onChange={(val) =>
                setRequest((prev) => ({ ...prev, method: val as HttpMethod }))
              }
              options={HTTP_METHODS.map((m) => ({ value: m, label: m }))}
            />
          </div>

          <TextField
            standalone
            mono
            type="url"
            inputMode="url"
            placeholder={copy.requestBar.urlPlaceholder}
            aria-label={copy.requestBar.urlAria}
            className={styles.urlInput}
            value={request.url}
            onChange={(ev) => handleUrlChange(ev.target.value)}
          />

          {loading ? (
            <ActionButton type="button" variant="secondary" onClick={handleCancel}>
              <X size={15} aria-hidden="true" />
              {copy.requestBar.cancelBtn}
            </ActionButton>
          ) : (
            <ActionButton type="submit" variant="primary">
              <Send size={15} aria-hidden="true" />
              {copy.requestBar.sendBtn}
            </ActionButton>
          )}
        </div>

        <div className={styles.requestBarFooter}>
          <div className={styles.modeControls}>
            <span className={styles.modeLabel}>{copy.proxy.modeLabel}</span>
            <SegmentedTabs<RequestMode>
              size="xs"
              ariaLabel={copy.proxy.modeAria}
              value={mode}
              onChange={(nextMode) => {
                setMode(nextMode);
                setError(null);
              }}
              options={[
                { value: "direct", label: copy.proxy.directLabel },
                { value: "proxy", label: copy.proxy.proxyLabel },
              ]}
            />
            {mode === "proxy" && !PROXY_ENABLED ? (
              <span className={styles.proxyBadgeMuted}>{copy.proxy.disabledBadge}</span>
            ) : null}
          </div>

          <span className={styles.shortcutHint}>{copy.requestBar.shortcutHint}</span>
        </div>

        {mode === "proxy" ? (
          <Alert variant={PROXY_ENABLED ? "warning" : "info"} size="sm">
            {PROXY_ENABLED ? copy.proxy.notice : copy.proxy.disabledNotice}
          </Alert>
        ) : null}
      </form>

      {/* Main Split Workspace: Left Request Config | Right Response Viewer */}
      <div className={styles.splitGrid}>
        {/* Left Panel: Request Configuration */}
        <section className={styles.panel} aria-label={copy.config.ariaLabel}>
          <div className={styles.panelHeader}>
            <SegmentedTabs<ConfigTab>
              size="xs"
              ariaLabel={copy.config.tabsAria}
              value={activeTab}
              onChange={setActiveTab}
              options={[
                {
                  value: "params",
                  label: copy.config.tabs.params,
                  badge: activeParamCount > 0 ? activeParamCount : undefined,
                },
                {
                  value: "headers",
                  label: copy.config.tabs.headers,
                  badge: activeHeaderCount > 0 ? activeHeaderCount : undefined,
                },
                {
                  value: "body",
                  label: copy.config.tabs.body,
                  badge: request.bodyFormat !== "none" ? "•" : undefined,
                },
                {
                  value: "auth",
                  label: copy.config.tabs.auth,
                  badge: request.auth.type !== "none" ? "•" : undefined,
                },
              ]}
            />
          </div>

          {/* PARAMS TAB */}
          {activeTab === "params" ? (
            <KeyValueEditor
              rows={request.params}
              onChange={handleParamsChange}
              keyPlaceholder={copy.params.keyPlaceholder}
              valuePlaceholder={copy.params.valuePlaceholder}
              addLabel={copy.params.addBtn}
              removeLabel={copy.params.removeAria}
              enableRowAria={copy.params.enableAria}
            />
          ) : null}

          {/* HEADERS TAB */}
          {activeTab === "headers" ? (
            <>
              <KeyValueEditor
                rows={request.headers}
                onChange={(nextHeaders) =>
                  setRequest((prev) => ({ ...prev, headers: nextHeaders }))
                }
                keyPlaceholder={copy.headers.keyPlaceholder}
                valuePlaceholder={copy.headers.valuePlaceholder}
                addLabel={copy.headers.addBtn}
                removeLabel={copy.headers.removeAria}
                enableRowAria={copy.headers.enableAria}
                suggestions={COMMON_HEADER_SUGGESTIONS}
                suggestionsLabel={copy.headers.suggestionsLabel}
              />
              <p className={styles.helperText}>{copy.headers.autoContentTypeHint}</p>
            </>
          ) : null}

          {/* BODY TAB */}
          {activeTab === "body" ? (
            <div className={styles.authStack}>
              {bodyDisabledForMethod ? (
                <Alert variant="info" size="sm">
                  {copy.body.noBodyForMethod.replace("{method}", request.method)}
                </Alert>
              ) : null}

              <div className={styles.bodyToolbar}>
                <SegmentedTabs<BodyFormat>
                  size="xs"
                  ariaLabel={copy.body.formatAria}
                  value={request.bodyFormat}
                  onChange={handleBodyFormatChange}
                  options={[
                    { value: "none", label: copy.body.formats.none },
                    { value: "json", label: copy.body.formats.json },
                    { value: "text", label: copy.body.formats.text },
                    { value: "form-urlencoded", label: copy.body.formats.form },
                  ]}
                />

                {request.bodyFormat === "json" ? (
                  <ActionButton size="sm" variant="secondary" onClick={handleFormatJson}>
                    <Braces size={13} aria-hidden="true" />
                    {copy.body.formatJsonBtn}
                  </ActionButton>
                ) : null}
              </div>

              {request.bodyFormat === "none" ? (
                <p className={styles.helperText}>{copy.body.noneHint}</p>
              ) : request.bodyFormat === "form-urlencoded" ? (
                <KeyValueEditor
                  rows={request.formParams}
                  onChange={(nextForm) =>
                    setRequest((prev) => ({ ...prev, formParams: nextForm }))
                  }
                  keyPlaceholder={copy.body.formKeyPlaceholder}
                  valuePlaceholder={copy.body.formValuePlaceholder}
                  addLabel={copy.body.addFieldBtn}
                  removeLabel={copy.params.removeAria}
                  enableRowAria={copy.params.enableAria}
                />
              ) : (
                <TextAreaField
                  label={
                    request.bodyFormat === "json"
                      ? copy.body.jsonLabel
                      : copy.body.textLabel
                  }
                  hideLabel
                  mono
                  className={styles.bodyTextarea}
                  placeholder={
                    request.bodyFormat === "json"
                      ? copy.body.jsonPlaceholder
                      : copy.body.textPlaceholder
                  }
                  error={jsonFormatError}
                  value={request.bodyText}
                  onChange={(ev) => {
                    if (jsonFormatError) setJsonFormatError(null);
                    setRequest((prev) => ({ ...prev, bodyText: ev.target.value }));
                  }}
                />
              )}
            </div>
          ) : null}

          {/* AUTH TAB */}
          {activeTab === "auth" ? (
            <div className={styles.authStack}>
              <CustomSelect
                label={copy.auth.typeLabel}
                layout="stacked"
                value={request.auth.type}
                onChange={(val) =>
                  setRequest((prev) => ({
                    ...prev,
                    auth: { ...prev.auth, type: val as AuthType },
                  }))
                }
                options={[
                  { value: "none", label: copy.auth.types.none },
                  { value: "bearer", label: copy.auth.types.bearer },
                  { value: "basic", label: copy.auth.types.basic },
                  { value: "api-key", label: copy.auth.types.apiKey },
                ]}
              />

              {request.auth.type === "none" ? (
                <p className={styles.helperText}>{copy.auth.noneHint}</p>
              ) : null}

              {request.auth.type === "bearer" ? (
                <div className={styles.secretFieldWrap}>
                  <TextField
                    label={copy.auth.bearerLabel}
                    mono
                    type={revealSecret ? "text" : "password"}
                    placeholder={copy.auth.bearerPlaceholder}
                    value={request.auth.bearerToken}
                    onChange={(ev) =>
                      setRequest((prev) => ({
                        ...prev,
                        auth: { ...prev.auth, bearerToken: ev.target.value },
                      }))
                    }
                  />
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    iconOnly
                    aria-label={
                      revealSecret ? copy.auth.hideSecret : copy.auth.showSecret
                    }
                    title={revealSecret ? copy.auth.hideSecret : copy.auth.showSecret}
                    onClick={() => setRevealSecret((v) => !v)}
                  >
                    {revealSecret ? <EyeOff size={15} /> : <Eye size={15} />}
                  </ActionButton>
                </div>
              ) : null}

              {request.auth.type === "basic" ? (
                <div className={styles.authGrid2}>
                  <TextField
                    label={copy.auth.usernameLabel}
                    mono
                    placeholder={copy.auth.usernamePlaceholder}
                    value={request.auth.basicUsername}
                    onChange={(ev) =>
                      setRequest((prev) => ({
                        ...prev,
                        auth: { ...prev.auth, basicUsername: ev.target.value },
                      }))
                    }
                  />
                  <div className={styles.secretFieldWrap}>
                    <TextField
                      label={copy.auth.passwordLabel}
                      mono
                      type={revealSecret ? "text" : "password"}
                      placeholder={copy.auth.passwordPlaceholder}
                      value={request.auth.basicPassword}
                      onChange={(ev) =>
                        setRequest((prev) => ({
                          ...prev,
                          auth: { ...prev.auth, basicPassword: ev.target.value },
                        }))
                      }
                    />
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      iconOnly
                      aria-label={
                        revealSecret ? copy.auth.hideSecret : copy.auth.showSecret
                      }
                      title={revealSecret ? copy.auth.hideSecret : copy.auth.showSecret}
                      onClick={() => setRevealSecret((v) => !v)}
                    >
                      {revealSecret ? <EyeOff size={15} /> : <Eye size={15} />}
                    </ActionButton>
                  </div>
                </div>
              ) : null}

              {request.auth.type === "api-key" ? (
                <>
                  <div className={styles.authGrid2}>
                    <TextField
                      label={copy.auth.apiKeyNameLabel}
                      mono
                      placeholder="X-API-Key"
                      value={request.auth.apiKeyName}
                      onChange={(ev) =>
                        setRequest((prev) => ({
                          ...prev,
                          auth: { ...prev.auth, apiKeyName: ev.target.value },
                        }))
                      }
                    />
                    <CustomSelect
                      label={copy.auth.apiKeyInLabel}
                      layout="stacked"
                      value={request.auth.apiKeyIn}
                      onChange={(val) =>
                        setRequest((prev) => ({
                          ...prev,
                          auth: { ...prev.auth, apiKeyIn: val as ApiKeyLocation },
                        }))
                      }
                      options={[
                        { value: "header", label: copy.auth.locations.header },
                        { value: "query", label: copy.auth.locations.query },
                      ]}
                    />
                  </div>
                  <div className={styles.secretFieldWrap}>
                    <TextField
                      label={copy.auth.apiKeyValueLabel}
                      mono
                      type={revealSecret ? "text" : "password"}
                      placeholder={copy.auth.apiKeyValuePlaceholder}
                      value={request.auth.apiKeyValue}
                      onChange={(ev) =>
                        setRequest((prev) => ({
                          ...prev,
                          auth: { ...prev.auth, apiKeyValue: ev.target.value },
                        }))
                      }
                    />
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      iconOnly
                      aria-label={
                        revealSecret ? copy.auth.hideSecret : copy.auth.showSecret
                      }
                      title={revealSecret ? copy.auth.hideSecret : copy.auth.showSecret}
                      onClick={() => setRevealSecret((v) => !v)}
                    >
                      {revealSecret ? <EyeOff size={15} /> : <Eye size={15} />}
                    </ActionButton>
                  </div>
                </>
              ) : null}

              <p className={styles.helperText}>{copy.auth.memoryOnlyHint}</p>
            </div>
          ) : null}
        </section>

        {/* Right Panel: Response Viewer */}
        <ResponseViewer
          loading={loading}
          response={response}
          error={error}
          proxyEnabled={PROXY_ENABLED}
          onCancel={handleCancel}
          onSwitchToProxy={() => {
            setMode("proxy");
            setError(null);
          }}
          onTrySample={handleTrySample}
          onNotify={showSnackbar}
        />
      </div>

      <CurlImportModal
        open={curlModalOpen}
        onClose={() => setCurlModalOpen(false)}
        onImport={handleImportCurl}
      />

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </main>
  );
}
