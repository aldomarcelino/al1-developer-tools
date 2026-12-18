"use client";
/* eslint-disable @next/next/no-img-element -- Previews use local object URLs. */
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Aperture, ClipboardPaste, Download, Maximize2, Minus, Plus } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { DropArea } from "@/components/ui/drop-area";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextField } from "@/components/ui/text-field";
import { useToolFile } from "@/hooks/use-tool-file";
import { downloadBlob } from "@/lib/browser/download";
import { trackToolUsed } from "@/lib/browser/analytics";
import { getAnalyticsConsent } from "@/lib/browser/analytics-consent";
import { formatBytes } from "@/lib/format/file-size";
import { loadImage, MAX_IMAGE_BYTES } from "@/lib/browser/image-codec";
import { useI18n } from "@/lib/i18n/context";
import type { Credentials } from "../lib/credentials";
import {
  capabilities,
  canClean,
  cleanMetadata,
  cleanupFamilies,
  inspectImageMetadata,
  summarizeReport,
  type CleanupFamily,
  type Family,
  type ImageReport,
} from "../lib/image-metadata";
import styles from "../styles.module.css";

type Photo = {
  id: string;
  name: string;
  url: string;
  blob: Blob;
  bytes: Uint8Array;
  report: ImageReport;
};
type Output = Awaited<ReturnType<typeof cleanMetadata>>;
type Preset = "privacy" | "custom" | "inspect";
type Tab = "overview" | "metadata" | "credentials" | "cleanup";
const tabs: Tab[] = ["overview", "metadata", "credentials", "cleanup"];
const families: Family[] = [
  "exif",
  "xmp",
  "iptc",
  "icc",
  "comments",
  "text",
  "credentials",
];
const accept = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";
const metrics = [
  "fileSize",
  "dimensions",
  "exif",
  "gps",
  "xmp",
  "iptc",
  "icc",
  "credentials",
] as const;
const rename = (photo: Photo) =>
  `${
    photo.name
      .replace(/\.[^.]+$/, "")
      .replace(/[\\/\x00-\x1f]/g, "_")
      .slice(0, 140) || "image"
  }-clean.${capabilities[photo.report.format].extension}`;
const privacyChoices = (report: ImageReport): CleanupFamily[] =>
  (["exif", "comments", "text"] as const).filter(
    (family) =>
      canClean(report, family) &&
      !(
        family === "exif" &&
        report.rows.some((row) => /copyright|artist|creator/i.test(row.key))
      ) &&
      !(
        family === "text" &&
        report.rows.some(
          (row) =>
            row.family === "text" && /copyright|author|creator|license/i.test(row.key)
        )
      )
  );

const metadataGroups = [
  "image",
  "device",
  "location",
  "time",
  "author",
  "software",
  "raw",
] as const;
function metadataGroup(key: string, family: Family): (typeof metadataGroups)[number] {
  if (/gps|latitude|longitude|altitude/i.test(key)) return "location";
  if (/date|time|offsettime/i.test(key)) return "time";
  if (/creator(?!tool)|copyright|artist|author|license|rights|contact/i.test(key))
    return "author";
  if (/software|creatortool|history|processing/i.test(key)) return "software";
  if (/make|model|lens|serial|exposure|iso|aperture|shutter|focal/i.test(key))
    return "device";
  if (
    family === "icc" ||
    /orientation|resolution|width|height|bits|colorspace/i.test(key)
  )
    return "image";
  return "raw";
}

export function ExifWorkspace() {
  const { t, locale } = useI18n();
  const c = t.exifViewerRemover;
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [selected, setSelected] = useState("");
  const [tab, setTab] = useState<Tab>("overview");
  const [search, setSearch] = useState("");
  const [zoom, setZoom] = useState<number | "fit">("fit");
  const [preset, setPreset] = useState<Preset>("privacy");
  const [overrides, setOverrides] = useState<Record<string, CleanupFamily[]>>({});
  const [outputs, setOutputs] = useState<Record<string, Output>>({});
  const [credentials, setCredentials] = useState<Record<string, Credentials>>({});
  const [work, setWork] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const expanded = useRef<HTMLDialogElement>(null);
  const ownedUrls = useRef(new Set<string>());
  const currentJob = useRef<AbortController | null>(null);
  const photo = photos.find((item) => item.id === selected) ?? photos[0];
  const report = photo?.report;
  const output = photo && outputs[photo.id];
  const credential = (photo && credentials[photo.id]) || {
    status: "notEvaluated" as const,
  };
  const busy = Boolean(work);
  const fmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const choiceFor = (item: Photo) =>
    preset === "inspect"
      ? []
      : preset === "privacy"
        ? privacyChoices(item.report)
        : (overrides[item.id] ?? privacyChoices(item.report));

  useEffect(
    () => () => {
      currentJob.current?.abort();
      for (const url of ownedUrls.current) URL.revokeObjectURL(url);
      ownedUrls.current.clear();
    },
    []
  );

  function begin(label: string) {
    if (currentJob.current) return null;
    const job = new AbortController();
    currentJob.current = job;
    setWork(label);
    setErrors([]);
    setNotice("");
    return job;
  }
  function finish(job: AbortController) {
    if (currentJob.current !== job) return;
    currentJob.current = null;
    setWork("");
    if (job.signal.aborted) setNotice(c.cancelled);
  }
  function failure(error: unknown) {
    const reason = error instanceof Error ? error.message : "";
    return reason === "unsupported"
      ? c.unsupportedFile
      : reason === "resolution"
        ? c.largeResolution
        : c.invalidFile;
  }
  async function addFiles(files: File[]) {
    if (!files.length) return;
    const job = begin(c.inspecting);
    if (!job) return;
    const trackInspection = getAnalyticsConsent() === "granted";
    const added: Photo[] = [];
    let bytesLoaded = photos.reduce((total, item) => total + item.blob.size, 0);
    try {
      for (const [index, file] of files.slice(0, 20).entries()) {
        if (job.signal.aborted) break;
        setWork(`${c.inspecting} ${index + 1}/${Math.min(files.length, 20)}`);
        if (
          !file.size ||
          file.size > MAX_IMAGE_BYTES ||
          bytesLoaded + file.size > 150 * 1024 * 1024 ||
          photos.length + added.length >= 20
        ) {
          setErrors((prev) => [...prev, `${file.name} — ${c.fileLimit}`]);
          continue;
        }
        let url: string | undefined;
        try {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const report = await inspectImageMetadata(bytes);
          job.signal.throwIfAborted();
          const blob = new Blob([file], { type: capabilities[report.format].mime });
          url = URL.createObjectURL(blob);
          await loadImage(url);
          job.signal.throwIfAborted();
          ownedUrls.current.add(url);
          added.push({
            id: crypto.randomUUID(),
            name: file.name,
            url,
            blob,
            bytes,
            report,
          });
          bytesLoaded += file.size;
        } catch (error) {
          if (url) URL.revokeObjectURL(url);
          if (!job.signal.aborted)
            setErrors((prev) => [...prev, `${file.name} — ${failure(error)}`]);
        }
      }
      if (!job.signal.aborted && files.length > 20)
        setErrors((prev) => [...prev, c.fileLimit]);
      if (added.length && (!job.signal.aborted || ownedUrls.current.has(added[0].url))) {
        if (trackInspection && !job.signal.aborted) trackToolUsed("exif-viewer-remover");
        setPhotos((prev) => [...prev, ...added]);
        setSelected(added[0].id);
        setSearch("");
        setZoom("fit");
      }
    } finally {
      finish(job);
    }
  }
  useToolFile("exif-viewer-remover", (file) => {
    void addFiles([file]);
  });
  const pasteFiles = useEffectEvent((files: File[]) => void addFiles(files));
  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest("input, textarea, [contenteditable]")
      )
        return;
      const files = Array.from(event.clipboardData?.files ?? []);
      if (!files.length) return;
      event.preventDefault();
      pasteFiles(files);
    };
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  }, []);

  async function readClipboard() {
    try {
      const files: File[] = [];
      const items = await navigator.clipboard.read();
      for (const item of items.slice(0, 20)) {
        const format = Object.values(capabilities).find(({ mime }) =>
          item.types.includes(mime)
        );
        if (!format) continue;
        const blob = await item.getType(format.mime);
        files.push(
          new File([blob], `clipboard-${files.length + 1}.${format.extension}`, {
            type: format.mime,
          })
        );
      }
      if (files.length) await addFiles(files);
      else setNotice(c.clipboardEmpty);
    } catch {
      setNotice(c.copyFailed);
    }
  }

  function select(id: string) {
    setSelected(id);
    setSearch("");
    setZoom("fit");
  }
  function clear(id?: string) {
    for (const item of photos) {
      if (!id || item.id === id) {
        URL.revokeObjectURL(item.url);
        ownedUrls.current.delete(item.url);
      }
    }
    setPhotos(id ? photos.filter((item) => item.id !== id) : []);
    if (!id || selected === id) select("");
    setOutputs((prev) =>
      id ? Object.fromEntries(Object.entries(prev).filter(([key]) => key !== id)) : {}
    );
    setCredentials((prev) =>
      id ? Object.fromEntries(Object.entries(prev).filter(([key]) => key !== id)) : {}
    );
    setOverrides((prev) =>
      id ? Object.fromEntries(Object.entries(prev).filter(([key]) => key !== id)) : {}
    );
    setErrors([]);
    setNotice("");
  }
  async function verifyCredentials() {
    if (!photo) return;
    const job = begin(c.verifying);
    if (!job) return;
    try {
      const { readCredentials } = await import("../lib/credentials");
      const state = await readCredentials(photo.blob, job.signal);
      if (!job.signal.aborted) setCredentials((prev) => ({ ...prev, [photo.id]: state }));
    } catch {
      if (!job.signal.aborted)
        setCredentials((prev) => ({ ...prev, [photo.id]: { status: "unavailable" } }));
    } finally {
      finish(job);
    }
  }
  const cleanupBlocked = (item: Photo) =>
    item.report.trailing ||
    item.report.blocks.some((block) => block.family === "credentials") ||
    Boolean(credentials[item.id]?.active) ||
    item.report.rows.some(
      (row) => row.family === "xmp" && /dcterms:provenance|c2pa/i.test(row.value)
    );
  async function cleanup(batch: boolean) {
    if (!photo) return;
    const job = begin(c.cleaning);
    if (!job) return;
    const completed: { item: Photo; result: Output }[] = [];
    try {
      const items = batch ? photos : [photo];
      for (const [index, item] of items.entries()) {
        if (job.signal.aborted) return;
        setWork(`${c.cleaning} ${index + 1}/${items.length}`);
        const choices = choiceFor(item);
        if (!choices.length || cleanupBlocked(item)) {
          if (batch) setErrors((prev) => [...prev, `${item.name} — ${c.skipped}`]);
          continue;
        }
        try {
          const result = await cleanMetadata(item.bytes, item.report, choices);
          job.signal.throwIfAborted();
          completed.push({ item, result });
          setOutputs((prev) => ({ ...prev, [item.id]: result }));
        } catch {
          if (!job.signal.aborted)
            setErrors((prev) => [...prev, `${item.name} — ${c.verifyFailed}`]);
        }
        if (batch) await new Promise((resolve) => setTimeout(resolve, 0));
      }
      if (batch && completed.length && !job.signal.aborted) {
        const { zip } = await import("fflate");
        const files = Object.fromEntries(
          completed.map(({ item, result }, i) => [
            `${i + 1}-${rename(item)}`,
            result.bytes,
          ])
        );
        const bytes = await new Promise<Uint8Array>((resolve, reject) => {
          const cancel = () => {
            stop();
            reject(job.signal.reason);
          };
          const stop = zip(files, { level: 0 }, (error, data) => {
            job.signal.removeEventListener("abort", cancel);
            if (error) reject(error);
            else resolve(data);
          });
          job.signal.addEventListener("abort", cancel, { once: true });
        });
        if (!job.signal.aborted)
          downloadBlob(
            new Blob([new Uint8Array(bytes)], { type: "application/zip" }),
            "clean-images.zip"
          );
      }
    } catch {
      if (!job.signal.aborted) setErrors((prev) => [...prev, c.verifyFailed]);
    } finally {
      finish(job);
    }
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(c.copied);
    } catch {
      setNotice(c.copyFailed);
    }
  }
  function exportReport() {
    if (!photo) return;
    const data = {
      filename: photo.name,
      original: summarizeReport(photo.report),
      credentials: credential,
      ...(output && {
        exported: summarizeReport(output.after),
        removed: output.removed,
        reencoded: false,
      }),
    };
    downloadBlob(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      "image-metadata.json"
    );
  }

  const state = (item: ImageReport, family: Family) =>
    !(capabilities[item.format].families as readonly Family[]).includes(family)
      ? c.states.unsupported
      : item.unreadable.includes(family)
        ? c.states.unable
        : item.blocks.some((block) => block.family === family)
          ? c.states.detected
          : c.states.notDetected;
  const hasField = (item: ImageReport, pattern: RegExp) =>
    item.rows.some(
      (row) => pattern.test(row.key) || (row.family === "xmp" && pattern.test(row.value))
    );
  const gpsState = (item: ImageReport) =>
    hasField(item, /GPSLatitude|GPSLongitude|gps\.latitude|gps\.longitude/i)
      ? c.states.detected
      : item.unreadable.includes("exif") || item.unreadable.includes("xmp")
        ? c.states.unable
        : c.states.notDetected;
  const metric = (
    item: ImageReport,
    size: number,
    key: (typeof metrics)[number],
    after: boolean
  ) => {
    if (key === "fileSize") return formatBytes(size);
    if (key === "dimensions") return `${item.width} × ${item.height}`;
    if (key === "gps") return gpsState(item);
    if (key === "credentials" && !after) return c.states[credential.status];
    return state(item, key);
  };
  const choices = photo ? choiceFor(photo) : [];
  const rows =
    report?.rows.filter((row) =>
      `${row.family} ${row.key} ${row.value}`
        .toLowerCase()
        .includes(search.toLowerCase().trim())
    ) ?? [];

  return (
    <div
      className={`workspace-page page-width ${styles.scope}`}
      onDragOver={(event) => {
        if (photos.length && event.dataTransfer.types.includes("Files"))
          event.preventDefault();
      }}
      onDrop={(event) => {
        if (photos.length && event.dataTransfer.types.includes("Files")) {
          event.preventDefault();
          void addFiles(Array.from(event.dataTransfer.files));
        }
      }}
    >
      <ToolHeader
        toolSlug="exif-viewer-remover"
        title={c.title}
        icon={<Aperture size={24} />}
      />
      {busy && (
        <Alert
          role="status"
          action={
            <ActionButton size="sm" onClick={() => currentJob.current?.abort()}>
              {c.cancel}
            </ActionButton>
          }
        >
          {work}
        </Alert>
      )}
      {errors.length > 0 && (
        <Alert variant="error">
          <ul>
            {errors.map((message, index) => (
              <li key={index}>{message}</li>
            ))}
          </ul>
        </Alert>
      )}
      {notice && <p role="status">{notice}</p>}
      {!photo || !report ? (
        <div className="drop-stage">
          <DropArea
            variant="stacked"
            iconTone="lime"
            fileKind="image"
            accept={accept}
            multiple
            title={c.dropTitle}
            description={c.dropDescription}
            hint={c.dropHint}
            buttonLabel={c.chooseFile}
            mascotSrc="/mascot/ramu-designer.webp"
            enablePaste={false}
            disabled={busy}
            onFiles={(files) => void addFiles(files)}
            actions={
              <ActionButton variant="secondary" disabled={busy} onClick={readClipboard}>
                <ClipboardPaste size={15} />
                {c.pasteButton}
              </ActionButton>
            }
          />
        </div>
      ) : (
        <div className={styles.workspace}>
          <div className={styles.topBar}>
            <div className={styles.topBarGroup}>
              <ActionButton
                size="sm"
                disabled={busy}
                onClick={() => input.current?.click()}
              >
                {c.addImages}
              </ActionButton>
              <ActionButton size="sm" disabled={busy} onClick={() => clear()}>
                {c.clear}
              </ActionButton>
              <input
                hidden
                ref={input}
                type="file"
                accept={accept}
                multiple
                onChange={(event) => {
                  const files = Array.from(event.currentTarget.files ?? []);
                  event.currentTarget.value = "";
                  void addFiles(files);
                }}
              />
            </div>
            <ActionButton size="sm" onClick={exportReport}>
              {c.json}
            </ActionButton>
          </div>
          {photos.length > 1 && (
            <ul className={styles.queue}>
              {photos.map((item) => (
                <li key={item.id}>
                  <ActionButton
                    size="sm"
                    active={photo.id === item.id}
                    aria-pressed={photo.id === item.id}
                    onClick={() => select(item.id)}
                  >
                    {item.name}
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    iconOnly
                    aria-label={`${c.remove} ${item.name}`}
                    disabled={busy}
                    onClick={() => clear(item.id)}
                  >
                    ×
                  </ActionButton>
                </li>
              ))}
            </ul>
          )}
          <div className={styles.layoutGrid}>
            <section className={styles.card} aria-label={c.preview}>
              <div className={styles.cardHeader}>
                <strong className={styles.filename}>{photo.name}</strong>
                <div className={styles.topBarGroup}>
                  <ActionButton
                    size="sm"
                    iconOnly
                    aria-label={c.zoomOut}
                    onClick={() =>
                      setZoom(Math.max(25, (zoom === "fit" ? 100 : zoom) - 25))
                    }
                  >
                    <Minus size={15} />
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    iconOnly
                    aria-label={c.zoomIn}
                    onClick={() =>
                      setZoom(Math.min(400, (zoom === "fit" ? 100 : zoom) + 25))
                    }
                  >
                    <Plus size={15} />
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    aria-pressed={zoom === "fit"}
                    onClick={() => setZoom("fit")}
                  >
                    {c.fit}
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    aria-label={c.actual}
                    onClick={() => setZoom(100)}
                  >
                    {zoom === "fit" ? "100%" : `${zoom}%`}
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    iconOnly
                    aria-label={c.expand}
                    onClick={() => expanded.current?.showModal()}
                  >
                    <Maximize2 size={15} />
                  </ActionButton>
                </div>
              </div>
              <div className={styles.imageStage} data-alpha={report.alpha}>
                <img
                  src={photo.url}
                  alt={c.preview}
                  style={
                    zoom === "fit"
                      ? undefined
                      : {
                          width:
                            (((report.orientation ?? 1) >= 5
                              ? report.height
                              : report.width) *
                              zoom) /
                            100,
                          maxWidth: "none",
                          maxHeight: "none",
                        }
                  }
                />
              </div>
              <dl className={styles.facts}>
                {[
                  [c.format, report.format.toUpperCase()],
                  [c.dimensions, `${report.width} × ${report.height} px`],
                  [c.fileSize, formatBytes(photo.blob.size)],
                  [c.aspect, `${fmt.format(report.width / report.height)}:1`],
                  [c.megapixels, fmt.format((report.width * report.height) / 1_000_000)],
                  [c.bitDepth, report.bitDepth ?? c.states.notEvaluated],
                  [
                    c.alpha,
                    report.alpha === undefined
                      ? c.states.notEvaluated
                      : report.alpha
                        ? c.states.detected
                        : c.states.notDetected,
                  ],
                  [
                    c.animation,
                    report.animation ? c.states.detected : c.states.notDetected,
                  ],
                  [c.families.icc, state(report, "icc")],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <dialog ref={expanded} className={styles.lightbox} aria-label={c.preview}>
                <ActionButton onClick={() => expanded.current?.close()}>
                  {c.close}
                </ActionButton>
                <img src={photo.url} alt={c.preview} />
              </dialog>
            </section>
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <SegmentedTabs
                  idPrefix="image-metadata"
                  ariaLabel={c.title}
                  className={styles.metadataTabs}
                  size="sm"
                  value={tab}
                  onChange={setTab}
                  options={tabs.map((value) => ({ value, label: c.tabs[value] }))}
                />
              </div>
              <div
                className={styles.tabBody}
                role="tabpanel"
                id={`image-metadata-panel-${tab}`}
                aria-labelledby={`image-metadata-tab-${tab}`}
              >
                {tab === "overview" && (
                  <>
                    <dl className={styles.facts}>
                      {[
                        [c.location, gpsState(report)],
                        [
                          c.device,
                          hasField(report, /\.(Make|Model|LensModel|BodySerialNumber)$/i)
                            ? c.states.detected
                            : report.unreadable.includes("exif")
                              ? c.states.unable
                              : c.states.notDetected,
                        ],
                        [
                          c.copyright,
                          hasField(report, /copyright|creator|artist|rights/i)
                            ? c.states.detected
                            : report.unreadable.length
                              ? c.states.unable
                              : c.states.notDetected,
                        ],
                        [
                          c.software,
                          hasField(report, /software|creatortool|processingsoftware/i)
                            ? c.states.detected
                            : report.unreadable.includes("xmp")
                              ? c.states.unable
                              : c.states.notDetected,
                        ],
                        [
                          c.privateInfo,
                          gpsState(report) === c.states.detected ||
                          report.thumbnail ||
                          hasField(report, /serial|owner|contact|address|email/i)
                            ? c.states.detected
                            : c.states.notEvaluated,
                        ],
                        [
                          c.families.credentials,
                          credential.status === "notEvaluated" &&
                          report.blocks.some((block) => block.family === "credentials")
                            ? c.states.detected
                            : c.states[credential.status],
                        ],
                        [
                          c.ai,
                          credential.ai
                            ? c[credential.ai]
                            : credential.status === "valid" ||
                                credential.status === "trusted" ||
                                credential.status === "notDetected"
                              ? c.states.notDetected
                              : c.states.notEvaluated,
                        ],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <dt>{label}</dt>
                          <dd>{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <h3>{c.inventory}</h3>
                    <dl className={styles.facts}>
                      {families.map((family) => (
                        <div key={family}>
                          <dt>{c.families[family]}</dt>
                          <dd>{state(report, family)}</dd>
                        </div>
                      ))}
                    </dl>
                    {report.unreadable.length > 0 && (
                      <Alert variant="warning">{c.partial}</Alert>
                    )}
                  </>
                )}
                {tab === "metadata" && (
                  <>
                    <TextField
                      variant="basic"
                      label={c.search}
                      value={search}
                      onChange={(event) => setSearch(event.currentTarget.value)}
                    />
                    <div className={styles.topBarGroup}>
                      <ActionButton
                        size="sm"
                        disabled={!report.rows.length}
                        onClick={() => void copy(JSON.stringify(report.rows, null, 2))}
                      >
                        {c.copyAll}
                      </ActionButton>
                    </div>
                    {!rows.length ? (
                      <p>{c.noValues}</p>
                    ) : (
                      metadataGroups.map((group) => {
                        const entries = rows.filter(
                          (row) => metadataGroup(row.key, row.family) === group
                        );
                        return (
                          entries.length > 0 && (
                            <details
                              className={styles.details}
                              key={group}
                              open={search.trim() ? true : undefined}
                            >
                              <summary>
                                {c.groups[group]} ({entries.length})
                              </summary>
                              <dl className={styles.values}>
                                {entries.map((row, index) => (
                                  <div key={index}>
                                    <dt>
                                      {c.families[row.family]} / {row.key}
                                    </dt>
                                    <dd>{row.value}</dd>
                                    <ActionButton
                                      size="sm"
                                      onClick={() => void copy(row.value)}
                                    >
                                      {c.copyValue}
                                    </ActionButton>
                                  </div>
                                ))}
                              </dl>
                            </details>
                          )
                        );
                      })
                    )}
                  </>
                )}
                {tab === "credentials" && (
                  <>
                    <Alert title={c.states[credential.status]}>{c.credentialsHint}</Alert>
                    <ActionButton
                      variant="primary"
                      disabled={busy}
                      onClick={() => void verifyCredentials()}
                    >
                      {c.checkCredentials}
                    </ActionButton>
                    {credential.ai && (
                      <Alert variant="info">
                        {c[credential.ai]} {c.declared}
                      </Alert>
                    )}
                    {credential.active && (
                      <p>
                        <strong>{c.activeManifest}</strong>{" "}
                        <span className={styles.filename}>{credential.active}</span>
                      </p>
                    )}
                    {(credential.generator ||
                      credential.signer ||
                      credential.signedAt) && (
                      <dl className={styles.facts}>
                        {(
                          [
                            [c.generator, credential.generator],
                            [c.signer, credential.signer],
                            [c.signedAt, credential.signedAt],
                          ] as const
                        )
                          .filter(([, value]) => value)
                          .map(([label, value]) => (
                            <div key={label}>
                              <dt>{label}</dt>
                              <dd>{value}</dd>
                            </div>
                          ))}
                      </dl>
                    )}
                    {credential.actions && credential.actions.length > 0 && (
                      <div>
                        <h3>{c.timeline}</h3>
                        <ol className={styles.timeline}>
                          {credential.actions.map((entry, index) => (
                            <li key={index}>
                              <strong>{entry.action}</strong>
                              {entry.when && <span>{entry.when}</span>}
                              {entry.source && <span>{entry.source}</span>}
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                    {credential.manifest && (
                      <details className={styles.details}>
                        <summary>{c.manifestDetails}</summary>
                        <pre>
                          {JSON.stringify(
                            {
                              manifests: credential.manifestLabels,
                              active: credential.manifest,
                              validation: credential.validation,
                            },
                            null,
                            2
                          )}
                        </pre>
                      </details>
                    )}
                    <p>{c.watermarks}</p>
                  </>
                )}
                {tab === "cleanup" && (
                  <>
                    <SegmentedTabs
                      size="sm"
                      ariaLabel={c.cleanupMode}
                      value={preset}
                      onChange={setPreset}
                      options={
                        [
                          { value: "privacy", label: c.privacy },
                          { value: "custom", label: c.custom },
                          { value: "inspect", label: c.inspect },
                        ] as const
                      }
                    />
                    {preset === "inspect" ? (
                      <p>{c.inspectHint}</p>
                    ) : (
                      <>
                        <p>{c.cleanupHint}</p>
                        {choices.includes("icc") && (
                          <Alert variant="warning">{c.colorWarning}</Alert>
                        )}
                        {cleanupBlocked(photo) && (
                          <Alert variant="warning">{c.provenanceLock}</Alert>
                        )}
                        <div className={styles.cleanupOptions}>
                          {cleanupFamilies.map((family) => (
                            <label key={family}>
                              <Checkbox
                                checked={choices.includes(family)}
                                disabled={
                                  preset !== "custom" ||
                                  busy ||
                                  cleanupBlocked(photo) ||
                                  !canClean(report, family)
                                }
                                onChange={(event) =>
                                  setOverrides((prev) => ({
                                    ...prev,
                                    [photo.id]: event.target.checked
                                      ? [...choices, family]
                                      : choices.filter((item) => item !== family),
                                  }))
                                }
                              />
                              {c.families[family]} <small>{state(report, family)}</small>
                            </label>
                          ))}
                        </div>
                        <div className={styles.topBarGroup}>
                          <ActionButton
                            variant="primary"
                            disabled={busy || !choices.length || cleanupBlocked(photo)}
                            onClick={() => void cleanup(false)}
                          >
                            {c.prepare}
                          </ActionButton>
                          {photos.length > 1 && (
                            <ActionButton
                              disabled={
                                busy ||
                                !photos.some(
                                  (item) =>
                                    choiceFor(item).length && !cleanupBlocked(item)
                                )
                              }
                              onClick={() => void cleanup(true)}
                            >
                              {c.zip}
                            </ActionButton>
                          )}
                        </div>
                      </>
                    )}
                    {output && (
                      <div className={styles.verify}>
                        <Alert variant="success" title={c.verified}>
                          {c.lossless} {output.keptOrientation && c.orientationKept}
                        </Alert>
                        <p>
                          {c.removed}{" "}
                          {output.removed.map((family) => c.families[family]).join(", ")}
                        </p>
                        <table>
                          <thead>
                            <tr>
                              <th scope="col">{c.property}</th>
                              <th scope="col">{c.original}</th>
                              <th scope="col">{c.exported}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {metrics.map((key) => (
                              <tr key={key}>
                                <th scope="row">
                                  {key === "gps"
                                    ? c.location
                                    : key === "dimensions" || key === "fileSize"
                                      ? c[key]
                                      : c.families[key]}
                                </th>
                                <td>{metric(report, photo.blob.size, key, false)}</td>
                                <td>
                                  {key === "credentials"
                                    ? c.states.notEvaluated
                                    : metric(
                                        output.after,
                                        output.bytes.length,
                                        key,
                                        true
                                      )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        <ActionButton
                          variant="primary"
                          onClick={() =>
                            downloadBlob(
                              new Blob([new Uint8Array(output.bytes)], {
                                type: photo.blob.type,
                              }),
                              rename(photo)
                            )
                          }
                        >
                          <Download size={15} />
                          {c.download}
                        </ActionButton>
                      </div>
                    )}
                  </>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
