"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import { DropArea } from "@/components/ui/drop-area";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { availableTools, toolCopy } from "@/config/tools";
import { prepareToolFile } from "@/lib/browser/tool-file-handoff";
import { formatBytes } from "@/lib/format/file-size";
import { fileSampleBytes, getFileRoute, type FileSuggestion } from "../lib/file-actions";
import { useI18n } from "@/lib/i18n/context";
import heroStyles from "../hero.module.css";
import styles from "../smart-file-drop.module.css";

const uploadHighlightDuration = 340;

const availableBySlug = new Map(availableTools.map((tool) => [tool.slug, tool]));
const featuredActionCount = 6;

function fileExtension(file: File) {
  return file.name.match(/\.([a-z\d]{1,12})$/i)?.[1].toUpperCase();
}

function fileTypeLabel(
  file: File,
  kind: ReturnType<typeof getFileRoute>["kind"],
  fallback: string,
  detectedMime?: string
) {
  const extension = fileExtension(file);
  if (extension) return extension;
  const mediaSubtype = (detectedMime ?? file.type).match(
    /^(?:image|video|audio)\/(?:x-)?([a-z\d]+)$/i
  )?.[1];
  return mediaSubtype?.toUpperCase() ?? (kind ? kind.toUpperCase() : fallback);
}

function FilePreview({
  file,
  name,
  typeLabel,
}: {
  file: File;
  name: string;
  typeLabel: string;
}) {
  const [loadedFile, setLoadedFile] = useState<File>();
  const hasPreview = loadedFile === file;
  const canPreview =
    file.type.startsWith("image/") ||
    /^(?:AVIF|BMP|GIF|HEIC|HEIF|ICO|JPE?G|PNG|SVG|WEBP)$/.test(fileExtension(file) ?? "");
  const setPreviewImage = useCallback(
    (image: HTMLImageElement | null) => {
      if (!image) return;
      const url = URL.createObjectURL(file);
      image.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [file]
  );

  return (
    <figure className={styles.filePreview}>
      <div className={styles.previewStage} data-has-preview={hasPreview}>
        <span className={styles.previewType} aria-hidden="true">
          {typeLabel}
        </span>
        {canPreview && (
          // The preview uses a local Blob URL and never passes the file to an image loader.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            ref={setPreviewImage}
            className={styles.previewImage}
            alt=""
            onLoad={() => setLoadedFile(file)}
            onError={() => setLoadedFile(undefined)}
          />
        )}
      </div>
      <figcaption className={styles.fileDetails}>
        <strong>{name}</strong>
        <span>
          {typeLabel} · {formatBytes(file.size)}
        </span>
      </figcaption>
    </figure>
  );
}

export function SmartFileDrop({
  intro,
  artwork,
}: {
  intro: ReactNode;
  artwork: ReactNode;
}) {
  const { locale, t } = useI18n();
  const copy = t.home.smartDrop;
  const router = useRouter();
  const [selection, setSelection] = useState<{ files: File[]; index: number }>();
  const [closing, setClosing] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [highlightRun, setHighlightRun] = useState<number | null>(null);
  const results = useRef<HTMLHeadingElement>(null);
  const hero = useRef<HTMLElement>(null);
  const pickerInput = useRef<HTMLInputElement>(null);
  const dropInstructions = useId();
  const restoreDropFocus = useRef(false);
  const file = selection?.files[selection.index];
  const [sample, setSample] = useState<{ file: File; bytes: Uint8Array }>();
  const route = file
    ? getFileRoute(file, locale, sample?.file === file ? sample?.bytes : undefined)
    : undefined;
  const actions = route?.actions.filter(({ tool }) => availableBySlug.has(tool)) ?? [];
  const files = selection?.files;

  const highlightUploadButton = useCallback(() => {
    setHighlightRun((run) => (run ?? 0) + 1);
  }, []);

  const selectFiles = useCallback(
    (next: File[]) => {
      if (!next.length) return;
      highlightUploadButton();
      setClosing(false);
      setSelection({ files: next, index: 0 });
    },
    [highlightUploadButton]
  );

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!file) return;
    let active = true;
    void file
      .slice(0, fileSampleBytes)
      .arrayBuffer()
      .then(
        (buffer) => {
          if (active) setSample({ file, bytes: new Uint8Array(buffer) });
        },
        () => {}
      );
    return () => {
      active = false;
    };
  }, [file]);

  useEffect(() => {
    function allowFileDrop(event: DragEvent) {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    }

    function dropOnPage(event: DragEvent) {
      if (!event.dataTransfer?.files.length || event.defaultPrevented) return;
      event.preventDefault();
      selectFiles(Array.from(event.dataTransfer.files));
    }

    function pasteInHero(event: ClipboardEvent) {
      const section = hero.current;
      const target = event.target;
      if (
        event.defaultPrevented ||
        !section ||
        !(target instanceof Element) ||
        target.closest(
          "input, textarea, [contenteditable]:not([contenteditable='false'])"
        ) ||
        (!section.contains(target) && !section.matches(":hover"))
      ) {
        return;
      }

      const clipboard = event.clipboardData;
      if (!clipboard) return;
      const pastedFiles = clipboard.files.length
        ? Array.from(clipboard.files)
        : Array.from(clipboard.items).flatMap((item) => {
            const file = item.kind === "file" ? item.getAsFile() : null;
            return file ? [file] : [];
          });
      if (!pastedFiles.length) return;

      event.preventDefault();
      selectFiles(pastedFiles);
    }

    const input = pickerInput.current;
    input?.addEventListener("cancel", highlightUploadButton);
    window.addEventListener("dragover", allowFileDrop);
    window.addEventListener("drop", dropOnPage);
    window.addEventListener("paste", pasteInHero);
    return () => {
      input?.removeEventListener("cancel", highlightUploadButton);
      window.removeEventListener("dragover", allowFileDrop);
      window.removeEventListener("drop", dropOnPage);
      window.removeEventListener("paste", pasteInHero);
    };
  }, [highlightUploadButton, selectFiles]);

  useEffect(() => {
    if (highlightRun === null) return;
    const timer = window.setTimeout(() => setHighlightRun(null), uploadHighlightDuration);
    return () => window.clearTimeout(timer);
  }, [highlightRun]);

  useEffect(() => {
    if (files?.length) {
      results.current?.focus({ preventScroll: true });
      results.current?.scrollIntoView({ block: "nearest" });
      return;
    }

    if (restoreDropFocus.current) {
      restoreDropFocus.current = false;
      const chooseFiles =
        hero.current?.querySelector<HTMLButtonElement>("[data-drop-picker]");
      chooseFiles?.focus({ preventScroll: true });
      chooseFiles?.scrollIntoView({ block: "nearest" });
    }
  }, [files]);

  useEffect(() => {
    if (!closing) return;
    // Release the file even if the animation is canceled by a motion setting change.
    const timer = window.setTimeout(finishClosing, 350);
    return () => window.clearTimeout(timer);
  }, [closing]);

  function removeSelectedFile() {
    if (!selection) return;
    const remaining = selection.files.filter((_, index) => index !== selection.index);
    if (remaining.length) {
      setSelection({
        files: remaining,
        index: Math.min(selection.index, remaining.length - 1),
      });
    } else if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finishClosing();
    } else {
      setClosing(true);
    }
  }

  function finishClosing() {
    restoreDropFocus.current = true;
    setSelection(undefined);
    setClosing(false);
  }

  function openTool(suggestion: FileSuggestion, source: File) {
    const preserveFile =
      suggestion.tool === "zip-tool" ||
      suggestion.tool === "unzip" ||
      suggestion.tool === "hash-generator";
    const ready =
      !preserveFile && (route?.detectedMime || route?.handoffName)
        ? new File([source], route.handoffName ?? source.name, {
            type: route.detectedMime ?? source.type,
            lastModified: source.lastModified,
          })
        : source;
    router.push(prepareToolFile(suggestion.action, ready));
  }

  function actionList(list: readonly FileSuggestion[], source: File) {
    return (
      <ul className={styles.actions} aria-label={copy.availableActions}>
        {list.map((suggestion) => {
          const tool = availableBySlug.get(suggestion.tool);
          if (!tool) return null;
          return (
            <li key={suggestion.tool}>
              <ActionButton
                className={styles.toolAction}
                variant="secondary"
                onClick={() => openTool(suggestion, source)}
              >
                <span className={styles.toolIcon} aria-hidden="true">
                  <ToolIcon name={tool.icon} size={18} />
                </span>
                <span className={styles.actionLabel}>
                  <span>{suggestion.label}</span>
                  {suggestion.showToolName && (
                    <small>{toolCopy(tool, locale).name}</small>
                  )}
                </span>
                <ArrowUpRight className={styles.toolArrow} size={16} aria-hidden="true" />
              </ActionButton>
            </li>
          );
        })}
      </ul>
    );
  }

  const resultsInner =
    file && route ? (
      <>
        {selection && selection.files.length > 1 ? (
          <ul className={styles.files} aria-label={copy.droppedFiles}>
            {selection.files.map((item, index) => (
              <li key={index}>
                <ActionButton
                  size="sm"
                  variant="secondary"
                  aria-pressed={selection.index === index}
                  onClick={() => setSelection({ files: selection.files, index })}
                >
                  {item.name || copy.unnamedFile}
                </ActionButton>
              </li>
            ))}
          </ul>
        ) : null}
        <div className={styles.resultsBody}>
          <FilePreview
            file={file}
            name={file.name || copy.unnamedFile}
            typeLabel={fileTypeLabel(
              file,
              route.kind,
              copy.genericFileType,
              route.detectedMime
            )}
          />
          <div className={styles.recommendations}>
            {actions.length > 0 &&
              actionList(actions.slice(0, featuredActionCount), file)}
            {actions.length > featuredActionCount && (
              <Accordion
                key={`${file.name}:${selection?.index}`}
                variant="inline"
                title={`${copy.moreActions} (${actions.length - featuredActionCount})`}
              >
                {actionList(actions.slice(featuredActionCount), file)}
              </Accordion>
            )}
            {actions.length === 0 && (
              <p className={styles.note}>{copy.noCompatibleTools}</p>
            )}
            {actions.length > 0 && !route.kind && (
              <p className={styles.note}>{copy.genericActionsNote}</p>
            )}
          </div>
        </div>
      </>
    ) : null;

  return (
    <>
      <section
        className={`page-width ${heroStyles.hero}`}
        aria-labelledby="home-title"
        ref={hero}
      >
        <DropArea
          title={t.home.smartDrop.title}
          label={t.home.smartDrop.label}
          variant="embedded"
          className={heroStyles.intro}
          accept=""
          multiple
          onFiles={selectFiles}
          inputRef={pickerInput}
          actions={
            <div className={heroStyles.dropCue}>
              <div
                className={heroStyles.dropMessage}
                data-mascot-zone="drop-message"
                aria-hidden="true"
              >
                <strong>{t.home.smartDrop.title}</strong>
                <span id={dropInstructions} className={heroStyles.dropInstruction}>
                  {t.home.smartDrop.description}
                </span>
                <span className={heroStyles.dropRelease}>{t.home.smartDrop.release}</span>
              </div>
              <ActionButton
                className={`${heroStyles.dropPicker} button-sweep`}
                variant="ghost"
                iconOnly
                tooltip={false}
                aria-label={t.fileDrop.choose}
                aria-describedby={dropInstructions}
                onClick={() => {
                  highlightUploadButton();
                  pickerInput.current?.click();
                }}
                data-drop-picker=""
                data-upload-highlighted={highlightRun !== null ? "true" : undefined}
              >
                <Upload size={19} aria-hidden="true" />
              </ActionButton>
              <button
                type="button"
                className={heroStyles.mobileUploadBar}
                onClick={() => {
                  highlightUploadButton();
                  pickerInput.current?.click();
                }}
              >
                <span className={heroStyles.mobileUploadIcon} aria-hidden="true">
                  <Upload size={16} />
                </span>
                <span className={heroStyles.mobileUploadCopy}>
                  <strong>
                    {locale === "id" ? "Pilih file atau foto" : "Pick a file or photo"}
                  </strong>
                  <small>
                    {locale === "id"
                      ? "Deteksi otomatis alat yang cocok"
                      : "Auto-match the right tool"}
                  </small>
                </span>
                <ArrowUpRight
                  size={16}
                  className={heroStyles.mobileUploadArrow}
                  aria-hidden="true"
                />
              </button>
            </div>
          }
        >
          {intro}
        </DropArea>
        {artwork}
      </section>
      {file && route && isMobileViewport ? (
        <ModalDialog
          open
          onClose={finishClosing}
          title={copy.chooseAction}
          eyebrow={
            selection && selection.files.length > 1
              ? `${selection.files.length} ${locale === "id" ? "file" : "files"}`
              : fileTypeLabel(file, route.kind, copy.genericFileType, route.detectedMime)
          }
        >
          {resultsInner}
        </ModalDialog>
      ) : null}
      {file && route && !isMobileViewport ? (
        <div
          className={`page-width ${styles.resultsWrapper}`}
          data-closing={closing}
          inert={closing}
          onAnimationEnd={(event) => {
            if (closing && event.target === event.currentTarget) finishClosing();
          }}
        >
          <div className={styles.clip}>
            <section className={styles.results} aria-labelledby="file-actions-title">
              <div className={styles.resultsHeader}>
                <h2 id="file-actions-title" ref={results} tabIndex={-1}>
                  {copy.chooseAction}
                </h2>
                <ActionButton
                  variant="ghost"
                  iconOnly
                  aria-label={copy.removeFile}
                  onClick={removeSelectedFile}
                >
                  <X size={18} aria-hidden="true" />
                </ActionButton>
              </div>
              {resultsInner}
            </section>
          </div>
        </div>
      ) : null}
    </>
  );
}
