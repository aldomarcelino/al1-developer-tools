"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowRight,
  Download,
  FolderOpen,
  PackageOpen,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { DropArea } from "@/components/ui/drop-area";
import { Snackbar } from "@/components/ui/snackbar";
import { TextField } from "@/components/ui/text-field";
import { ToolHeader } from "@/components/cummon/tool-header";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import { useToolFile } from "@/hooks/use-tool-file";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { formatBytes } from "@/lib/format/file-size";
import {
  initialRename,
  previewNames,
  resolveArchiveEntryNames,
  type RenameOptions,
} from "../lib/filenames";
import { archiveLimits } from "../lib/limits";
import type { ArchiveItem } from "../lib/archive";
import { ArchiveFilename } from "./archive-filename";
import { ArchivePreview } from "./archive-preview";
import styles from "../styles.module.css";

type Mode = "create" | "open";
type OpenZip = { name: string; items: ArchiveItem[] };
type QueuedFile = { id: string; file: File };
type FolderPickerWindow = Window & {
  showDirectoryPicker?: (options: {
    mode: "readwrite";
  }) => Promise<FileSystemDirectoryHandle>;
};

function hasRenameChanges(
  options: RenameOptions,
  overrides: Readonly<Record<number, string>> = {}
) {
  return (
    Boolean(
      options.find ||
      options.replacement ||
      options.prefix ||
      options.suffix ||
      options.numbered
    ) || Object.keys(overrides).length > 0
  );
}

export function ZipWorkspace({ defaultMode = "create" }: { defaultMode?: Mode } = {}) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const copy = t.zipTool;
  const errors: Record<string, string> = copy.errors;
  const localizeError = (message: string, fallback: string) =>
    locale === "en" ? message : (errors[message] ?? fallback);

  const fields = [
    { key: "find", label: copy.find, placeholder: "IMG_" },
    { key: "replacement", label: copy.replacement, placeholder: "photo-" },
    { key: "prefix", label: copy.prefix, placeholder: "project-" },
    { key: "suffix", label: copy.suffix, placeholder: "-final" },
  ] as const;

  const mode: Mode = defaultMode;
  const toolSlug = mode === "open" ? "unzip" : "zip-tool";
  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [options, setOptions] = useState<RenameOptions>(initialRename);
  const [archive, setArchive] = useState<OpenZip>();
  const [openOverrides, setOpenOverrides] = useState<Record<number, string>>({});
  const [selectedEntryIndex, setSelectedEntryIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const operation = useRef<AbortController>(null);
  const addInputRef = useRef<HTMLInputElement | null>(null);
  const openInputRef = useRef<HTMLInputElement | null>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  // Redirect legacy `/tools/zip-tool?tab=open` links directly to `/tools/unzip`.
  useEffect(() => {
    if (mode !== "create") return;
    const hasHandoff = new URLSearchParams(window.location.hash.slice(1)).has(
      "file-route"
    );
    if (hasHandoff) return;
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (tabParam === "open") {
      router.replace("/tools/unzip");
    }
  }, [mode, router]);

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

  const openNames = useMemo(
    () =>
      archive
        ? resolveArchiveEntryNames(
            archive.items.map((item) => ({
              path: item.path,
              issue: item.issue,
              directory: item.entry.directory,
            })),
            initialRename,
            openOverrides
          )
        : [],
    [archive, openOverrides]
  );
  const validOpenNames = openNames.every(({ error: issue }) => !issue);
  const hasOpenOverrides = Object.keys(openOverrides).length > 0;
  const createHasChanges = hasRenameChanges(options);
  const selectedEntry =
    archive && selectedEntryIndex !== null
      ? archive.items[selectedEntryIndex]
      : undefined;
  const selectedResolved =
    selectedEntryIndex !== null ? openNames[selectedEntryIndex] : undefined;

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

  function updateEntryName(index: number, name: string | null) {
    setOpenOverrides((current) => {
      const next = { ...current };
      if (name === null) delete next[index];
      else next[index] = name;
      return next;
    });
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
    setOpenOverrides({});
    setSelectedEntryIndex(null);
    void run(async (signal) => {
      const { openArchive } = await import("../lib/archive");
      const items = await openArchive(file);
      signal.throwIfAborted();
      setArchive({ name: file.name, items });
      trackToolUsed(toolSlug);
    }, copy.openFailed);
  }

  useToolFile(toolSlug, (file) => {
    if (mode === "create") {
      addFiles([file]);
    } else {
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

  function downloadEntry(item: ArchiveItem, targetName?: string) {
    void run(async (signal) => {
      const { extractFile } = await import("../lib/archive");
      const blob = await extractFile(item, signal);
      signal.throwIfAborted();
      downloadBlob(blob, targetName || item.path?.at(-1) || "extracted-file");
      setNotice(copy.extracted);
      showSnackbar(copy.extracted, "success");
      trackToolUsed(toolSlug);
    }, copy.extractFailed);
  }

  function downloadFolder(items: ArchiveItem[]) {
    if (!validOpenNames) {
      const msg = localizeError(
        "Resolve invalid or duplicate filenames before creating the ZIP.",
        copy.extractFolderFailed
      );
      setError(msg);
      showSnackbar(msg, "error");
      return;
    }
    const renamedItems: ArchiveItem[] = items.map((item, index) => {
      const resolved = openNames[index];
      if (!resolved?.editable || !resolved.fullPath) return item;
      return { ...item, path: resolved.fullPath };
    });
    void run(async (signal) => {
      const browser = window as FolderPickerWindow;
      if (!browser.showDirectoryPicker) throw new Error(copy.directoryUnsupported);
      const directory = await browser.showDirectoryPicker({ mode: "readwrite" });
      const { planFolderExtraction, extractToFolder } = await import("../lib/archive");
      const plan = planFolderExtraction(renamedItems);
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
      trackToolUsed(toolSlug);
    }, copy.extractFolderFailed);
  }

  function renderRenameCard(
    titleId: string,
    currentOptions: RenameOptions,
    onChange: (next: RenameOptions) => void,
    canReset: boolean,
    onReset: () => void,
    hint: string
  ) {
    return (
      <section className={styles.card} aria-labelledby={titleId}>
        <div className={styles.cardHeader}>
          <span className={styles.cardTitleGroup}>
            <span
              className={`${styles.partDot} ${styles.partDotSettings}`}
              aria-hidden="true"
            />
            <h2 id={titleId}>{copy.renameSettingsTitle}</h2>
          </span>
          {canReset && (
            <ActionButton variant="ghost" size="sm" disabled={busy} onClick={onReset}>
              <RotateCcw size={13} aria-hidden="true" />
              {copy.resetNames}
            </ActionButton>
          )}
        </div>
        <div className={styles.cardBody}>
          <div className={styles.renameFields}>
            {fields.map(({ key, label, placeholder }) => (
              <TextField
                key={key}
                variant="basic"
                mono
                label={label}
                value={currentOptions[key]}
                placeholder={placeholder}
                maxLength={120}
                disabled={busy}
                onChange={(event) =>
                  onChange({ ...currentOptions, [key]: event.target.value })
                }
              />
            ))}
          </div>

          <label className={styles.numberOption}>
            <Checkbox
              checked={currentOptions.numbered}
              disabled={busy}
              onChange={(event) =>
                onChange({ ...currentOptions, numbered: event.target.checked })
              }
            />
            <span>{copy.numberFiles}</span>
          </label>

          <p className={styles.hint}>{hint}</p>
        </div>
      </section>
    );
  }

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        toolSlug={toolSlug}
        title={mode === "open" ? "Unzip & Extract ZIP" : "Create ZIP & Bulk Renamer"}
        icon={mode === "open" ? <PackageOpen size={24} /> : <Archive size={24} />}
      />

      {((mode === "create" && queue.length > 0) || (mode === "open" && archive)) && (
        <div className={styles.topBar}>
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
                  <PackageOpen size={13} />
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
                  disabled={busy || !validOpenNames}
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
                  setOpenOverrides({});
                  setSelectedEntryIndex(null);
                  setError("");
                  setNotice("");
                }}
              >
                <Trash2 size={14} aria-hidden="true" /> {copy.clearZip}
              </ActionButton>
            </div>
          )}
        </div>
      )}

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
                {renderRenameCard(
                  "rename-settings-title",
                  options,
                  setOptions,
                  createHasChanges,
                  () => setOptions(initialRename),
                  copy.preview
                )}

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

          <div className={styles.workspaceBody}>
            <div className={selectedEntry ? styles.openLayout : undefined}>
              <section className={styles.card} aria-labelledby="archive-title">
                <div className={styles.cardHeader}>
                  <span className={styles.cardTitleGroup}>
                    <span
                      className={`${styles.partDot} ${styles.partDotFiles}`}
                      aria-hidden="true"
                    />
                    <h2 id="archive-title">{archive.name}</h2>
                  </span>
                  {hasOpenOverrides && (
                    <ActionButton
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => setOpenOverrides({})}
                    >
                      <RotateCcw size={13} aria-hidden="true" />
                      {copy.resetNames}
                    </ActionButton>
                  )}
                </div>

                <div className={styles.cardBody}>
                  {archive.items.some((item) => !item.issue && !item.entry.directory) && (
                    <p className={styles.hint}>{copy.openRenameHint}</p>
                  )}
                  <ul className={styles.entries}>
                    {archive.items.map((item, index) => {
                      const resolved = openNames[index];
                      const dirLabel = resolved?.dir.length
                        ? `${resolved.dir.join("/")}/`
                        : "";
                      const isPreviewable = !item.entry.directory;
                      const isSelected = selectedEntryIndex === index;
                      return (
                        <li
                          key={index}
                          className={`${isPreviewable ? styles.selectableEntry : ""} ${
                            isSelected ? styles.selectedEntry : ""
                          }`}
                          onClick={(event) => {
                            if (!isPreviewable) return;
                            const target = event.target as HTMLElement;
                            if (target.closest("input")) return;
                            // Allow clicking the filename button (ArchiveFilename) to select for preview,
                            // while ignoring Download/Reset action buttons.
                            const btn = target.closest("button");
                            if (btn && !btn.hasAttribute("aria-keyshortcuts")) return;
                            setSelectedEntryIndex(index);
                          }}
                        >
                          <span className={styles.name}>
                            {resolved?.editable ? (
                              <>
                                {(dirLabel || resolved.changed) && (
                                  <span className={styles.originalMeta}>
                                    {dirLabel && (
                                      <span className={styles.folderPrefix}>
                                        {dirLabel}
                                      </span>
                                    )}
                                    {resolved.changed && (
                                      <span className={styles.originalStrike}>
                                        {resolved.originalBase}
                                      </span>
                                    )}
                                  </span>
                                )}
                                <span className={styles.inlineRenameRow}>
                                  <ArchiveFilename
                                    name={resolved.name}
                                    original={item.entry.filename}
                                    disabled={busy}
                                    invalid={Boolean(resolved.error)}
                                    overridden={resolved.overridden}
                                    onChange={(name) => updateEntryName(index, name)}
                                  />
                                  {resolved.overridden && (
                                    <ActionButton
                                      variant="ghost"
                                      size="sm"
                                      iconOnly
                                      title={copy.resetSingleName}
                                      disabled={busy}
                                      onClick={(event) => {
                                        event.stopPropagation();
                                        updateEntryName(index, null);
                                      }}
                                    >
                                      <RotateCcw size={13} aria-hidden="true" />
                                    </ActionButton>
                                  )}
                                </span>
                                {resolved.error && (
                                  <span className={styles.entryError}>
                                    {localizeError(resolved.error, copy.emptyName)}
                                  </span>
                                )}
                              </>
                            ) : (
                              <>
                                <span>{item.entry.filename}</span>
                                {item.issue && (
                                  <span className={styles.entryError}>
                                    {localizeError(item.issue, copy.extractFailed)}
                                  </span>
                                )}
                              </>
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
                              title={copy.download.replace(
                                "{name}",
                                () => resolved?.name || item.entry.filename
                              )}
                              disabled={busy || Boolean(resolved?.error)}
                              onClick={(event) => {
                                event.stopPropagation();
                                downloadEntry(item, resolved?.name);
                              }}
                            >
                              <Download size={14} aria-hidden="true" />
                            </ActionButton>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </section>

              {selectedEntry && (
                <ArchivePreview
                  item={selectedEntry}
                  outputName={selectedResolved?.name || selectedEntry.entry.filename}
                  nameError={
                    selectedResolved?.error
                      ? localizeError(selectedResolved.error, copy.emptyName)
                      : ""
                  }
                  busy={busy}
                  onDownload={() => downloadEntry(selectedEntry, selectedResolved?.name)}
                  onClose={() => setSelectedEntryIndex(null)}
                />
              )}
            </div>
          </div>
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
