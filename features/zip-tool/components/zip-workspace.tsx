"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArrowRight,
  Download,
  FolderOpen,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { DropArea } from "@/components/ui/drop-area";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextField } from "@/components/ui/text-field";
import { ToolHeader } from "@/components/cummon/tool-header";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import { useToolFile } from "@/hooks/use-tool-file";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { formatBytes } from "@/lib/format/file-size";
import { initialRename, previewNames, type RenameOptions } from "../lib/filenames";
import { archiveLimits } from "../lib/limits";
import type { ArchiveItem } from "../lib/archive";
import styles from "../styles.module.css";

type Mode = "create" | "open";
type OpenZip = { name: string; items: ArchiveItem[] };
type QueuedFile = { id: string; file: File };
type FolderPickerWindow = Window & {
  showDirectoryPicker?: (options: {
    mode: "readwrite";
  }) => Promise<FileSystemDirectoryHandle>;
};

export function ZipWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.zipTool;
  const errors: Record<string, string> = copy.errors;
  const localizeError = (message: string, fallback: string) =>
    locale === "en" ? message : (errors[message] ?? fallback);

  const modes = [
    { value: "create", label: copy.create },
    { value: "open", label: copy.open },
  ] as const;

  const fields = [
    { key: "find", label: copy.find, placeholder: "IMG_" },
    { key: "replacement", label: copy.replacement, placeholder: "photo-" },
    { key: "prefix", label: copy.prefix, placeholder: "project-" },
    { key: "suffix", label: copy.suffix, placeholder: "-final" },
  ] as const;

  const [mode, setMode] = useState<Mode>("create");
  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [options, setOptions] = useState<RenameOptions>(initialRename);
  const [archive, setArchive] = useState<OpenZip>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const operation = useRef<AbortController>(null);
  const addInputRef = useRef<HTMLInputElement | null>(null);
  const openInputRef = useRef<HTMLInputElement | null>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const names = useMemo(
    () =>
      previewNames(
        queue.map(({ file }) => file.name),
        options
      ),
    [queue, options]
  );
  const validNames = names.every(({ error: issue }) => !issue);
  const totalBytes = useMemo(
    () => queue.reduce((sum, { file }) => sum + file.size, 0),
    [queue]
  );

  useEffect(() => () => operation.current?.abort(), []);

  async function run(work: (signal: AbortSignal) => Promise<void>, fallback: string) {
    if (operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await work(controller.signal);
    } catch (cause) {
      if (
        !controller.signal.aborted &&
        !(cause instanceof DOMException && cause.name === "AbortError")
      ) {
        const msg =
          cause instanceof Error ? localizeError(cause.message, fallback) : fallback;
        setError(msg);
        showSnackbar(msg, "error");
      }
    } finally {
      operation.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function addFiles(files: File[]) {
    if (operation.current || !files.length) return;
    const bytes =
      queue.reduce((total, { file }) => total + file.size, 0) +
      files.reduce((total, file) => total + file.size, 0);
    if (
      queue.length + files.length > archiveLimits.files ||
      bytes > archiveLimits.inputBytes
    ) {
      setError(copy.limit);
      showSnackbar(copy.limit, "error");
      return;
    }
    const added = files.map((file) => ({ id: crypto.randomUUID(), file }));
    setQueue((current) => [...current, ...added]);
    setError("");
    setNotice("");
  }

  function openFiles(files: File[]) {
    if (operation.current || !files.length) return;
    if (files.length !== 1) {
      setError(copy.single);
      showSnackbar(copy.single, "error");
      return;
    }
    const [file] = files;
    setArchive(undefined);
    void run(async (signal) => {
      const { openArchive } = await import("../lib/archive");
      const items = await openArchive(file);
      signal.throwIfAborted();
      setArchive({ name: file.name, items });
      trackToolUsed("zip-tool");
    }, copy.openFailed);
  }

  useToolFile("zip-tool", (file, routeMode) => {
    if (routeMode === "create") {
      setMode("create");
      addFiles([file]);
    } else {
      setMode("open");
      openFiles([file]);
    }
  });

  function downloadArchive() {
    void run(async (signal) => {
      const { createArchive } = await import("../lib/archive");
      const blob = await createArchive(
        queue.map(({ file }, index) => ({ file, name: names[index].name })),
        signal
      );
      signal.throwIfAborted();
      downloadBlob(blob, "ramupod-files.zip");
      setNotice(copy.created);
      showSnackbar(copy.created, "success");
      trackToolUsed("zip-tool");
    }, copy.createFailed);
  }

  function downloadEntry(item: ArchiveItem) {
    void run(async (signal) => {
      const { extractFile } = await import("../lib/archive");
      const blob = await extractFile(item, signal);
      signal.throwIfAborted();
      downloadBlob(blob, item.path?.at(-1) ?? "extracted-file");
      setNotice(copy.extracted);
      showSnackbar(copy.extracted, "success");
      trackToolUsed("zip-tool");
    }, copy.extractFailed);
  }

  function downloadFolder(items: ArchiveItem[]) {
    void run(async (signal) => {
      const browser = window as FolderPickerWindow;
      if (!browser.showDirectoryPicker) throw new Error(copy.directoryUnsupported);
      const directory = await browser.showDirectoryPicker({ mode: "readwrite" });
      const { planFolderExtraction, extractToFolder } = await import("../lib/archive");
      const plan = planFolderExtraction(items);
      const name = "ramupod-extracted-" + crypto.randomUUID().slice(0, 8);
      signal.throwIfAborted();
      const folder = await directory.getDirectoryHandle(name, { create: true });
      try {
        await extractToFolder(plan, folder, signal);
      } catch (cause) {
        if (
          signal.aborted ||
          (cause instanceof DOMException && cause.name === "AbortError")
        )
          return;
        const msg = copy.partial.replace("{name}", () => name);
        setError(msg);
        showSnackbar(msg, "error");
        return;
      }
      const okMsg = copy.folderSuccess
        .replace("{count}", String(plan.length))
        .replace("{name}", () => name);
      setNotice(okMsg);
      showSnackbar(okMsg, "success");
      trackToolUsed("zip-tool");
    }, copy.extractFolderFailed);
  }

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        toolSlug="zip-tool"
        title="ZIP, Unzip & Bulk Renamer"
        icon={<Archive size={24} />}
      />

      <div className={styles.topBar}>
        <SegmentedTabs
          value={mode}
          options={modes}
          size="sm"
          ariaLabel={copy.operation}
          onChange={(value) => {
            if (operation.current) return;
            setMode(value);
            setError("");
            setNotice("");
          }}
        />

        {mode === "create" && queue.length > 0 && (
          <div className={styles.topBarGroup}>
            <span className={styles.fileBadge}>
              <span className={styles.fileBadgeIcon} aria-hidden="true">
                <Archive size={13} />
              </span>
              {queue.length} file · {formatBytes(totalBytes)}
            </span>
            <ActionButton
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => addInputRef.current?.click()}
            >
              <Plus size={14} aria-hidden="true" /> {copy.addMoreFiles}
            </ActionButton>
            <ActionButton
              variant="danger"
              size="sm"
              disabled={busy}
              onClick={() => {
                setQueue([]);
                setError("");
                setNotice("");
              }}
            >
              <Trash2 size={14} aria-hidden="true" /> {copy.clearFiles}
            </ActionButton>
          </div>
        )}

        {mode === "open" && archive && (
          <div className={styles.topBarGroup}>
            <span className={styles.fileBadge}>
              <span className={styles.fileBadgeIcon} aria-hidden="true">
                <Archive size={13} />
              </span>
              {archive.name} ·{" "}
              {copy.entries.replace("{count}", String(archive.items.length))}
            </span>
            <ActionButton
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => openInputRef.current?.click()}
            >
              <Upload size={14} aria-hidden="true" /> {copy.replaceZip}
            </ActionButton>
            {archive.items.some(({ issue }) => !issue) && (
              <ActionButton
                variant="primary"
                size="sm"
                disabled={busy}
                onClick={() => downloadFolder(archive.items)}
              >
                <FolderOpen size={14} aria-hidden="true" /> {copy.extractFolder}
              </ActionButton>
            )}
            <ActionButton
              variant="danger"
              size="sm"
              disabled={busy}
              onClick={() => {
                setArchive(undefined);
                setError("");
                setNotice("");
              }}
            >
              <Trash2 size={14} aria-hidden="true" /> {copy.clearZip}
            </ActionButton>
          </div>
        )}
      </div>

      {mode === "create" ? (
        !queue.length ? (
          <div className="drop-stage">
            <DropArea
              variant="stacked"
              iconTone="lime"
              fileKind="archive"
              title={copy.addTitle}
              description={copy.addDescription}
              accept=""
              multiple
              inputRef={addInputRef}
              onFiles={addFiles}
              disabled={busy}
            />
          </div>
        ) : (
          <>
            <DropArea
              hidden
              title={copy.addTitle}
              accept=""
              multiple
              inputRef={addInputRef}
              onFiles={addFiles}
              disabled={busy}
            />

            <div className={styles.workspaceBody}>
              <div className={styles.layout}>
                <section className={styles.card} aria-labelledby="rename-settings-title">
                  <div className={styles.cardHeader}>
                    <span className={styles.cardTitleGroup}>
                      <span
                        className={`${styles.partDot} ${styles.partDotSettings}`}
                        aria-hidden="true"
                      />
                      <h2 id="rename-settings-title">{copy.renameSettingsTitle}</h2>
                    </span>
                  </div>
                  <div className={styles.cardBody}>
                    <div className={styles.renameFields}>
                      {fields.map(({ key, label, placeholder }) => (
                        <TextField
                          key={key}
                          variant="basic"
                          mono
                          label={label}
                          value={options[key]}
                          placeholder={placeholder}
                          maxLength={120}
                          disabled={busy}
                          onChange={(event) =>
                            setOptions({ ...options, [key]: event.target.value })
                          }
                        />
                      ))}
                    </div>

                    <label className={styles.numberOption}>
                      <Checkbox
                        checked={options.numbered}
                        disabled={busy}
                        onChange={(event) =>
                          setOptions({ ...options, numbered: event.target.checked })
                        }
                      />
                      <span>{copy.numberFiles}</span>
                    </label>

                    <p className={styles.hint}>{copy.preview}</p>
                  </div>
                </section>

                <section className={styles.card} aria-labelledby="rename-title">
                  <div className={styles.cardHeader}>
                    <span className={styles.cardTitleGroup}>
                      <span
                        className={`${styles.partDot} ${styles.partDotFiles}`}
                        aria-hidden="true"
                      />
                      <h2 id="rename-title">{copy.fileNames}</h2>
                    </span>
                    <ActionButton
                      variant="primary"
                      size="sm"
                      loading={busy}
                      disabled={!validNames}
                      onClick={downloadArchive}
                    >
                      <Download size={14} aria-hidden="true" /> {copy.downloadZip}
                    </ActionButton>
                  </div>

                  <div className={styles.cardBody}>
                    <ul className={styles.entries}>
                      {queue.map(({ file, id }, index) => (
                        <li key={id}>
                          <span className={styles.name}>
                            <span>{file.name}</span>
                            <span className={styles.proposed}>
                              <ArrowRight size={13} aria-hidden="true" />
                              {names[index].name || copy.emptyName}
                            </span>
                            {names[index].error && (
                              <span className={styles.entryError}>
                                {localizeError(names[index].error, copy.emptyName)}
                              </span>
                            )}
                          </span>
                          <span className={styles.size}>{formatBytes(file.size)}</span>
                          <ActionButton
                            variant="danger"
                            size="sm"
                            iconOnly
                            title={copy.remove.replace("{name}", () => file.name)}
                            disabled={busy}
                            onClick={() =>
                              setQueue((current) =>
                                current.filter((item) => item.id !== id)
                              )
                            }
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </ActionButton>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              </div>
            </div>
          </>
        )
      ) : !archive ? (
        <div className="drop-stage">
          <DropArea
            variant="stacked"
            iconTone="lilac"
            fileKind="archive"
            title={copy.openTitle}
            description={copy.openDescription}
            accept=".zip,application/zip,application/x-zip-compressed"
            label={copy.openRegion}
            buttonLabel={copy.choose}
            inputRef={openInputRef}
            onFiles={openFiles}
            loading={busy && !archive}
            disabled={busy}
          />
        </div>
      ) : (
        <>
          <DropArea
            hidden
            title={copy.openTitle}
            accept=".zip,application/zip,application/x-zip-compressed"
            inputRef={openInputRef}
            onFiles={openFiles}
            disabled={busy}
          />

          <section className={styles.card} aria-labelledby="archive-title">
            <div className={styles.cardHeader}>
              <span className={styles.cardTitleGroup}>
                <span
                  className={`${styles.partDot} ${styles.partDotFiles}`}
                  aria-hidden="true"
                />
                <h2 id="archive-title">{archive.name}</h2>
              </span>
            </div>

            <div className={styles.cardBody}>
              <ul className={styles.entries}>
                {archive.items.map((item, index) => (
                  <li key={index}>
                    <span className={styles.name}>
                      <span>{item.entry.filename}</span>
                      {item.issue && (
                        <span className={styles.entryError}>
                          {localizeError(item.issue, copy.extractFailed)}
                        </span>
                      )}
                    </span>
                    <span className={styles.size}>
                      {item.entry.directory
                        ? copy.folder
                        : formatBytes(item.entry.uncompressedSize)}
                    </span>
                    {!item.entry.directory && !item.issue && (
                      <ActionButton
                        variant="secondary"
                        size="sm"
                        iconOnly
                        title={copy.download.replace("{name}", () => item.entry.filename)}
                        disabled={busy}
                        onClick={() => downloadEntry(item)}
                      >
                        <Download size={14} aria-hidden="true" />
                      </ActionButton>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </>
      )}

      <div className={styles.statusAlert}>
        {error ? (
          <Alert variant="error">{error}</Alert>
        ) : notice ? (
          <Alert variant="success">{notice}</Alert>
        ) : (
          <Alert variant="info">{copy.localNote}</Alert>
        )}
      </div>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
