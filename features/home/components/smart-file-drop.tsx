"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowUpRight, File, Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { ActionButton } from "@/components/ui/action-button";
import { DropArea } from "@/components/ui/drop-area";
import { prepareToolFile, type FileRouteAction } from "@/lib/browser/tool-file-handoff";
import { formatBytes } from "@/lib/format/file-size";
import { getFileRoute } from "../lib/file-actions";
import { useI18n } from "@/lib/i18n/context";
import heroStyles from "../hero.module.css";
import styles from "../smart-file-drop.module.css";

const fileKinds = {
  pdf: "PDF",
  heic: "HEIC / HEIF",
  json: "JSON",
  csv: "CSV",
  tsv: "TSV",
  video: "Video",
  zip: "ZIP",
  env: ".env",
  jpeg: "JPEG",
  image: "Image",
  yaml: "YAML",
};

export function SmartFileDrop({
  intro,
  artwork,
}: {
  intro: ReactNode;
  artwork: ReactNode;
}) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [selection, setSelection] = useState<{ files: File[]; index: number }>();
  const [closing, setClosing] = useState(false);
  const results = useRef<HTMLHeadingElement>(null);
  const dropZone = useRef<HTMLDivElement>(null);
  const restoreDropFocus = useRef(false);
  const file = selection?.files[selection.index];
  const route = file ? getFileRoute(file, locale) : undefined;
  const files = selection?.files;
  const showDropZone = !file || closing;

  function selectFiles(next: File[]) {
    if (!next.length) return;
    setClosing(false);
    setSelection({ files: next, index: 0 });
  }

  useEffect(() => {
    function allowFileDrop(event: DragEvent) {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    }

    function dropOnPage(event: DragEvent) {
      if (!event.dataTransfer?.files.length || event.defaultPrevented) return;
      event.preventDefault();
      selectFiles(Array.from(event.dataTransfer.files));
    }

    window.addEventListener("dragover", allowFileDrop);
    window.addEventListener("drop", dropOnPage);
    return () => {
      window.removeEventListener("dragover", allowFileDrop);
      window.removeEventListener("drop", dropOnPage);
    };
  }, []);

  useEffect(() => {
    if (files?.length) {
      results.current?.focus({ preventScroll: true });
      results.current?.scrollIntoView({ block: "nearest" });
    } else if (restoreDropFocus.current) {
      restoreDropFocus.current = false;
      const chooseFiles = dropZone.current?.querySelector("button");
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

  function openTool(action: FileRouteAction, source: File) {
    router.push(prepareToolFile(action, source));
  }

  return (
    <>
      <section className={`page-width ${heroStyles.hero}`} aria-labelledby="home-title">
        <div className={heroStyles.intro}>
          {intro}
          <div
            className={styles.section}
            data-visible={showDropZone}
            inert={!showDropZone}
            ref={dropZone}
          >
            <div className={styles.clip}>
              <DropArea
                title={t.home.smartDrop.title}
                description={t.home.smartDrop.description}
                label={t.home.smartDrop.label}
                buttonLabel={t.home.smartDrop.buttonLabel}
                buttonVariant="secondary"
                buttonIcon={null}
                variant="compact"
                showBackgroundShapes={false}
                className={styles.dropArea}
                accept=""
                multiple
                icon={<Upload size={22} />}
                onFiles={selectFiles}
              />
            </div>
          </div>
        </div>
        {artwork}
      </section>
      {file && route ? (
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
                  {t.home.smartDrop.chooseAction}
                </h2>
                <ActionButton
                  variant="ghost"
                  iconOnly
                  aria-label={t.home.smartDrop.removeFile}
                  onClick={removeSelectedFile}
                >
                  <X size={18} aria-hidden="true" />
                </ActionButton>
              </div>
              {selection && selection.files.length > 1 ? (
                <ul className={styles.files} aria-label={t.home.smartDrop.droppedFiles}>
                  {selection.files.map((item, index) => (
                    <li key={index}>
                      <button
                        type="button"
                        className="button"
                        aria-pressed={selection.index === index}
                        onClick={() => setSelection({ files: selection.files, index })}
                      >
                        {item.name}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className={styles.file}>
                <span className={styles.fileIcon} aria-hidden="true">
                  <File size={20} />
                </span>
                <div>
                  <strong>{file.name || t.home.smartDrop.unnamedFile}</strong>
                  <p className={styles.fileMeta}>
                    {route.kind ? `${fileKinds[route.kind]} · ` : ""}
                    {formatBytes(file.size)}
                  </p>
                </div>
              </div>
              {!route.kind && (
                <p className={styles.note}>{t.home.smartDrop.checksumNote}</p>
              )}
              <ul className={styles.actions} aria-label={t.home.smartDrop.availableActions}>
                {route.actions.map((action, index) => (
                  <li
                    key={action.tool}
                    style={{ "--action-index": index } as CSSProperties}
                  >
                    <button
                      type="button"
                      className="button"
                      onClick={() => openTool(action, file)}
                    >
                      {action.label} <ArrowUpRight size={15} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      ) : null}
    </>
  );
}
