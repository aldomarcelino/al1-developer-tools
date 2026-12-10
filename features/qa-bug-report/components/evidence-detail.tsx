"use client";
import { useState } from "react";
import { Copy, Download } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import type { Body, Pair, RequestEvidence } from "../lib/model";
import { identifiers } from "../lib/correlation";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    copyTitle: (label: string) => `Copy ${label}`,
    notCaptured: "Not captured",
    formatAria: (label: string) => `${label} format`,
    pretty: "Pretty",
    raw: "Raw",
    downloadTitle: (label: string) => `Download ${label}`,
    mimeNotCaptured: "MIME type not captured",
    bytesReported: (bytes: number) => `${bytes.toLocaleString()} bytes reported`,
    emptyBody: "Empty body (no content).",
    noBody: "No body content available.",
    sectionAria: "Request evidence",
    eyebrow: "REQUEST EVIDENCE",
    networkFailure: "Network failure",
    requestUrlLabel: "request URL",
    internalId: "Internal ID",
    timingUnavailable: "Timing unavailable",
    evidenceSectionAria: "Evidence section",
    requestTab: "Request",
    responseTab: "Response",
    queryParams: "Query parameters",
    requestHeaders: "Request headers",
    payload: "Payload",
    responseHeaders: "Response headers",
    responseBody: "Response body",
    timings: "Timings",
    identifiersHeading: "Captured identifier candidates",
    allIdentifiersLabel: "all identifiers",
    identifierLabel: (kind: string, source: string) => `${kind} from ${source}`,
    noIdentifiers:
      "Not captured. The internal tool request ID is not a backend trace or request ID.",
  },
  id: {
    copyTitle: (label: string) => `Salin ${label}`,
    notCaptured: "Tidak terekam",
    formatAria: (label: string) => `Format ${label}`,
    pretty: "Terformat",
    raw: "Mentah",
    downloadTitle: (label: string) => `Unduh ${label}`,
    mimeNotCaptured: "Tipe MIME tidak terekam",
    bytesReported: (bytes: number) => `${bytes.toLocaleString()} byte tercatat`,
    emptyBody: "Body kosong (tidak ada konten).",
    noBody: "Isi body tidak tersedia.",
    sectionAria: "Bukti request",
    eyebrow: "BUKTI REQUEST",
    networkFailure: "Kegagalan jaringan",
    requestUrlLabel: "URL request",
    internalId: "ID internal",
    timingUnavailable: "Durasi tidak tersedia",
    evidenceSectionAria: "Bagian bukti",
    requestTab: "Request",
    responseTab: "Respons",
    queryParams: "Parameter query",
    requestHeaders: "Header request",
    payload: "Payload",
    responseHeaders: "Header respons",
    responseBody: "Body respons",
    timings: "Waktu proses",
    identifiersHeading: "Kandidat identifier yang terekam",
    allIdentifiersLabel: "semua identifier",
    identifierLabel: (kind: string, source: string) => `${kind} dari ${source}`,
    noIdentifiers:
      "Tidak terekam. ID request internal alat ini bukan trace ID atau request ID dari backend.",
  },
} as const;
export type CopyEvidence = (text: string, label: string) => void;
export function CopyAction({
  text,
  label,
  copy,
  disabled = false,
}: {
  text: string;
  label: string;
  copy: CopyEvidence;
  disabled?: boolean;
}) {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  return (
    <ActionButton
      iconOnly
      size="sm"
      variant="ghost"
      title={c.copyTitle(label)}
      aria-label={c.copyTitle(label)}
      disabled={disabled || !text}
      onClick={() => copy(text, label)}
    >
      <Copy size={15} />
    </ActionButton>
  );
}
export function HeaderList({
  items,
  label,
  copy,
}: {
  items: Pair[];
  label: string;
  copy: CopyEvidence;
}) {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  return (
    <div className={styles.block}>
      <div className={styles.blockHeading}>
        <h3>{label}</h3>
        <CopyAction
          text={items.map((p) => `${p.name}: ${p.value}`).join("\n")}
          label={label}
          copy={copy}
        />
      </div>
      {items.length ? (
        <dl className={styles.facts}>
          {items.map((h, i) => (
            <div key={i}>
              <dt>{h.name}</dt>
              <dd>{h.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className={styles.hint}>{c.notCaptured}</p>
      )}
    </div>
  );
}
export function BodyPanel({
  value,
  label,
  copy,
  filename,
}: {
  value: Body;
  label: string;
  copy: CopyEvidence;
  filename: string;
}) {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [pretty, setPretty] = useState(true);
  let formatted = value.text,
    json = false;
  if (value.text && value.encoding === "utf8") {
    try {
      formatted = JSON.stringify(JSON.parse(value.text), null, 2);
      json = true;
    } catch {}
  }
  const text = pretty && json ? formatted : value.text;
  return (
    <div className={styles.block}>
      <div className={styles.blockHeading}>
        <h3>
          {label} <span className={styles.badge}>{value.status}</span>
        </h3>
        <div className={styles.inline}>
          {json && (
            <SegmentedTabs
              size="sm"
              ariaLabel={c.formatAria(label)}
              value={pretty ? "pretty" : "raw"}
              onChange={(v) => setPretty(v === "pretty")}
              options={[
                { value: "pretty", label: c.pretty },
                { value: "raw", label: c.raw },
              ]}
            />
          )}
          <CopyAction text={text} label={label} copy={copy} />
          <ActionButton
            iconOnly
            size="sm"
            variant="ghost"
            title={c.downloadTitle(label)}
            disabled={!text}
            onClick={() =>
              downloadBlob(
                new Blob([value.text], { type: "text/plain;charset=utf-8" }),
                `${filename}.${json ? "json" : "txt"}`
              )
            }
          >
            <Download size={15} />
          </ActionButton>
        </div>
      </div>
      <p className={styles.hint}>
        {value.mimeType || c.mimeNotCaptured}
        {value.originalBytes !== null
          ? ` · ${c.bytesReported(value.originalBytes)}`
          : ""}
        {value.reason ? ` · ${value.reason}` : ""}
      </p>
      {text ? (
        <pre className={styles.code} tabIndex={0}>
          {text}
        </pre>
      ) : (
        <p className={styles.emptyBody}>
          {value.status === "Empty" ? c.emptyBody : c.noBody}
        </p>
      )}
    </div>
  );
}
export function EvidenceDetail({
  request,
  copy,
  children,
}: {
  request: RequestEvidence;
  copy: CopyEvidence;
  children?: React.ReactNode;
}) {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [tab, setTab] = useState("request");
  const ids = identifiers(request);
  return (
    <section className={styles.detail} aria-label={c.sectionAria}>
      <div className={styles.panelHeading}>
        <div>
          <span className={styles.eyebrow}>{c.eyebrow}</span>
          <h2>
            {request.method}{" "}
            <span className={styles.badge}>
              {request.response.status || c.networkFailure}
            </span>
          </h2>
        </div>
        <CopyAction text={request.url} label={c.requestUrlLabel} copy={copy} />
      </div>
      <p className={styles.url}>{request.url}</p>
      <p className={styles.hint}>
        {c.internalId}: {request.id} · {request.startedAt} ·{" "}
        {request.durationMs === null ? c.timingUnavailable : `${request.durationMs} ms`}
      </p>
      <SegmentedTabs
        size="sm"
        ariaLabel={c.evidenceSectionAria}
        value={tab}
        onChange={setTab}
        options={[
          { value: "request", label: c.requestTab },
          { value: "response", label: c.responseTab },
        ]}
      />
      {tab === "request" ? (
        <>
          <HeaderList items={request.query} label={c.queryParams} copy={copy} />
          <HeaderList items={request.headers} label={c.requestHeaders} copy={copy} />
          <BodyPanel
            value={request.body}
            label={c.payload}
            filename={`${request.id}-payload`}
            copy={copy}
          />
        </>
      ) : (
        <>
          <HeaderList
            items={request.response.headers}
            label={c.responseHeaders}
            copy={copy}
          />
          <BodyPanel
            value={request.response.body}
            label={c.responseBody}
            filename={`${request.id}-response`}
            copy={copy}
          />
          <HeaderList
            items={Object.entries(request.timings).map(([name, value]) => ({
              name,
              value: `${value} ms`,
            }))}
            label={c.timings}
            copy={copy}
          />
        </>
      )}
      {request.completeness.length > 0 && (
        <p className={styles.warning}>{request.completeness.join(" ")}</p>
      )}
      <div className={styles.block}>
        <div className={styles.blockHeading}>
          <h3>{c.identifiersHeading}</h3>
          <CopyAction
            text={ids.map((id) => `${id.kind}: ${id.value} (${id.source})`).join("\n")}
            label={c.allIdentifiersLabel}
            copy={copy}
          />
        </div>
        {ids.length ? (
          ids.map((id, i) => (
            <div className={styles.identifier} key={i}>
              <div>
                <span className={styles.badge}>{id.kind}</span>
                <strong>{id.name}</strong>
                <code>{id.value}</code>
                <span className={styles.hint}>
                  {id.source}
                  {id.note ? ` · ${id.note}` : ""}
                </span>
              </div>
              <CopyAction
                text={id.value}
                label={c.identifierLabel(id.kind, id.source)}
                copy={copy}
              />
            </div>
          ))
        ) : (
          <p className={styles.hint}>{c.noIdentifiers}</p>
        )}
      </div>
      {children}
    </section>
  );
}
