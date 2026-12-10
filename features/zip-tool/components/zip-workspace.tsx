"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Archive, ArrowRight, Download, FolderOpen, Trash2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import { DropArea } from "@/components/ui/drop-area";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ToolHeader } from "@/components/cummon/tool-header";
import { useI18n } from "@/lib/i18n/context";
import { useToolFile } from "@/hooks/use-tool-file";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { formatBytes } from "@/lib/format/file-size";
import shared from "@/styles/shared/toolkit.module.css";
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
  const names = useMemo(
    () =>
      previewNames(
        queue.map(({ file }) => file.name),
        options
      ),
    [queue, options]
  );
  const validNames = names.every(({ error: issue }) => !issue);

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
      )
        setError(
          cause instanceof Error ? localizeError(cause.message, fallback) : fallback
        );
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

  useToolFile("zip-tool", (file) => {
    setMode("open");
    openFiles([file]);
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
        setError(copy.partial.replace("{name}", () => name));
        return;
      }
      setNotice(
        copy.folderSuccess
          .replace("{count}", String(plan.length))
          .replace("{name}", () => name)
      );
      trackToolUsed("zip-tool");
    }, copy.extractFolderFailed);
  }

  return (
    <div className={"workspace-page page-width " + shared.toolkit}>
      <ToolHeader
        toolSlug="zip-tool"
        title="ZIP, Unzip & Bulk Renamer"
        icon={<Archive size={24} />}
      />
      <div className={shared.stack}>
        <SegmentedTabs
          className={styles.tabs}
          value={mode}
          options={modes}
          ariaLabel={copy.operation}
          onChange={(value) => {
            if (operation.current) return;
            setMode(value);
            setError("");
            setNotice("");
          }}
        />
        {mode === "create" ? (
          <>
            <DropArea
              title={copy.addTitle}
              description={copy.addDescription}
              accept=""
              multiple
              onFiles={addFiles}
              disabled={busy}
            />
            {queue.length ? (
              <section className={shared.panel} aria-labelledby="rename-title">
                <div className={styles.heading}>
                  <div>
                    <h2 id="rename-title">{copy.fileNames}</h2>
                    <p className={shared.hint}>{copy.preview}</p>
                  </div>
                  <ActionButton
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      setQueue([]);
                      setError("");
                      setNotice("");
                    }}
                  >
                    {copy.clearFiles}
                  </ActionButton>
                </div>
                <div className={styles.renameFields}>
                  {fields.map(({ key, label, placeholder }) => (
                    <label className={shared.field} key={key}>
                      {label}
                      <input
                        value={options[key]}
                        placeholder={placeholder}
                        maxLength={120}
                        disabled={busy}
                        onChange={(event) =>
                          setOptions({ ...options, [key]: event.target.value })
                        }
                      />
                    </label>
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
                  {copy.numberFiles}
                </label>
                <ul className={styles.entries}>
                  {queue.map(({ file, id }, index) => (
                    <li key={id}>
                      <span className={styles.name}>
                        {file.name}
                        <span className={styles.proposed}>
                          <ArrowRight size={13} aria-hidden="true" />{" "}
                          {names[index].name || copy.emptyName}
                        </span>
                        {names[index].error && (
                          <span className={shared.error}>
                            {localizeError(names[index].error, copy.emptyName)}
                          </span>
                        )}
                      </span>
                      <span className={styles.size}>{formatBytes(file.size)}</span>
                      <ActionButton
                        variant="ghost"
                        iconOnly
                        title={copy.remove.replace("{name}", () => file.name)}
                        disabled={busy}
                        onClick={() =>
                          setQueue((current) => current.filter((item) => item.id !== id))
                        }
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </ActionButton>
                    </li>
                  ))}
                </ul>
                <div className={styles.actions}>
                  <ActionButton
                    variant="primary"
                    loading={busy}
                    disabled={!validNames}
                    onClick={downloadArchive}
                  >
                    <Download size={15} aria-hidden="true" /> {copy.downloadZip}
                  </ActionButton>
                </div>
              </section>
            ) : null}
          </>
        ) : (
          <>
            <DropArea
              title={copy.openTitle}
              description={copy.openDescription}
              accept=".zip,application/zip,application/x-zip-compressed"
              label={copy.openRegion}
              buttonLabel={copy.choose}
              onFiles={openFiles}
              loading={busy && !archive}
              disabled={busy}
            />
            {archive ? (
              <section className={shared.panel} aria-labelledby="archive-title">
                <div className={styles.heading}>
                  <div>
                    <h2 id="archive-title" className={styles.name}>
                      {archive.name}
                    </h2>
                    <p className={shared.hint}>
                      {copy.entries.replace("{count}", String(archive.items.length))}
                    </p>
                  </div>
                  {archive.items.some(({ issue }) => !issue) && (
                    <ActionButton
                      disabled={busy}
                      onClick={() => downloadFolder(archive.items)}
                    >
                      <FolderOpen size={15} aria-hidden="true" /> {copy.extractFolder}
                    </ActionButton>
                  )}
                </div>
                <ul className={styles.entries}>
                  {archive.items.map((item, index) => (
                    <li key={index}>
                      <span className={styles.name}>
                        {item.entry.filename}
                        {item.issue && (
                          <span className={shared.error}>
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
                          variant="ghost"
                          size="sm"
                          iconOnly
                          title={copy.download.replace(
                            "{name}",
                            () => item.entry.filename
                          )}
                          disabled={busy}
                          onClick={() => downloadEntry(item)}
                        >
                          <Download size={15} aria-hidden="true" />
                        </ActionButton>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        )}
      </div>
      {error && (
        <p className={shared.error} role="alert">
          {error}
        </p>
      )}
      <p className={shared.notice} role="status">
        {notice}
      </p>
    </div>
  );
}
