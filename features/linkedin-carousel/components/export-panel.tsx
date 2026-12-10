"use client";

import { useEffect, useRef, useState } from "react";
import { Copy, Download, X } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { downloadBlob } from "@/lib/browser/download";
import { trackToolUsed } from "@/lib/browser/analytics";
import { captionText, type Project } from "../lib/project";
import { selectPages } from "../lib/quality";
import type { ExportFormat } from "../lib/export";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { Choice, Entry, Slider } from "./fields";
import styles from "../studio.module.css";

type Labels = Dictionary["linkedinCarousel"];

export function ExportPanel({
  project,
  active,
  selected,
  labels,
  onProject,
  onNotice,
}: {
  project: Project;
  active: string;
  selected: Set<string>;
  labels: Labels;
  onProject: (patch: Partial<Project>, key?: string) => void;
  onNotice: (value: string) => void;
}) {
  const [format, setFormat] = useState<ExportFormat>("pdf");
  const [range, setRange] = useState<"all" | "current" | "selected" | "range">("all");
  const [manual, setManual] = useState("");
  const [quality, setQuality] = useState(92);
  const [scale, setScale] = useState("1");
  const [customName, setCustomName] = useState("");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const controller = useRef<AbortController | null>(null);
  const slides = selectPages(project, range, active, selected, manual);
  const caption = captionText(project);
  const documentTitle = project.documentTitle || project.title || project.name;

  useEffect(() => () => controller.current?.abort(), []);
  async function run() {
    if (controller.current || !slides.length) return;
    const job = new AbortController();
    controller.current = job;
    setProgress({ done: 0, total: slides.length });
    try {
      const { exportCarousel, filename, ExportIssue } = await import("../lib/export");
      try {
        const result = await exportCarousel(project, slides, {
          format,
          scale: Number(scale),
          quality: quality / 100,
          signal: job.signal,
          progress: (done, total) => setProgress({ done, total }),
        });
        if (job.signal.aborted) return;
        downloadBlob(
          result.blob,
          `${filename(customName || documentTitle)}.${result.extension}`
        );
        trackToolUsed("linkedin-carousel-maker");
        onNotice(labels.exportReady);
      } catch (error) {
        if (job.signal.aborted) onNotice(labels.exportCancelled);
        else if (error instanceof ExportIssue && error.reason === "overflow")
          onNotice(`${labels.exportOverflow} ${error.slide}. ${labels.overflow}`);
        else onNotice(labels.exportFailed);
      }
    } catch {
      onNotice(labels.exportFailed);
    } finally {
      controller.current = null;
      setProgress(null);
    }
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      onNotice(labels.copied);
    } catch {
      onNotice(labels.copyFailed);
    }
  }
  return (
    <div className={styles.stack}>
      <h2>{labels.exportOptions}</h2>
      <Choice
        label={labels.format}
        value={format}
        options={[
          { value: "pdf", label: "PDF" },
          { value: "png", label: "PNG" },
          { value: "jpg", label: "JPG" },
          { value: "webp", label: "WebP" },
        ]}
        onChange={setFormat}
      />
      <Entry
        label={labels.filename}
        value={customName}
        maxLength={120}
        onChange={setCustomName}
      />
      <Choice
        label={labels.range}
        value={range}
        options={[
          { value: "all", label: labels.exportAll },
          { value: "current", label: labels.exportCurrent },
          { value: "selected", label: labels.exportSelected },
          { value: "range", label: labels.exportRange },
        ]}
        onChange={setRange}
      />
      {range === "range" && (
        <Entry
          label={labels.rangeHint}
          value={manual}
          maxLength={500}
          onChange={setManual}
        />
      )}
      {format !== "png" && (
        <Slider
          label={labels.qualityLabel}
          value={quality}
          min={45}
          max={100}
          onChange={setQuality}
        />
      )}
      <Choice
        label={labels.resolution}
        value={scale}
        options={["0.75", "1", "1.5", "2"].map((value) => ({
          value,
          label: `${value}×`,
        }))}
        onChange={setScale}
      />
      <p className={styles.hint}>
        {Math.round(project.width * Number(scale))} ×{" "}
        {Math.round(project.height * Number(scale))} px · {slides.length}{" "}
        {labels.slide.toLowerCase()}
      </p>
      <div className={styles.miniActions}>
        <ActionButton
          variant="primary"
          loading={Boolean(progress)}
          disabled={!slides.length}
          onClick={() => void run()}
        >
          <Download size={17} aria-hidden="true" />
          {labels.export} {format.toUpperCase()}
          {format !== "pdf" && slides.length > 1 ? " ZIP" : ""}
        </ActionButton>
        {progress && (
          <ActionButton onClick={() => controller.current?.abort()}>
            <X size={16} aria-hidden="true" />
            {labels.cancel}
          </ActionButton>
        )}
      </div>
      {progress && (
        <div role="status" className={styles.stackTight}>
          <progress value={progress.done} max={progress.total} />
          <span>
            {labels.rendering} {progress.done}/{progress.total}
          </span>
        </div>
      )}
      {!slides.length && (
        <p role="status" className={styles.hint}>
          {labels.exportEmpty}
        </p>
      )}
      <p className={styles.hint}>{labels.exportHelp}</p>
      <p className={styles.hint}>{labels.exportLimits}</p>
      <details className={styles.disclosure} open>
        <summary>{labels.publishing}</summary>
        <div className={styles.stack}>
          <Entry
            label={labels.documentTitle}
            value={project.documentTitle}
            onChange={(documentTitle) => onProject({ documentTitle }, "documentTitle")}
          />
          <Entry
            label={labels.hook}
            value={project.hook}
            onChange={(hook) => onProject({ hook }, "hook")}
          />
          <Entry
            label={labels.caption}
            value={project.caption}
            onChange={(caption) => onProject({ caption }, "caption")}
            multiline
          />
          <Entry
            label={labels.postCta}
            value={project.postCta}
            onChange={(postCta) => onProject({ postCta }, "postCta")}
          />
          <Entry
            label={labels.hashtags}
            value={project.hashtags}
            onChange={(hashtags) => onProject({ hashtags }, "hashtags")}
          />
          <p className={styles.hint}>
            {[...caption].length} {labels.characters}
          </p>
          <div className={styles.miniActions}>
            <ActionButton
              size="sm"
              disabled={!caption}
              onClick={() => void copy(caption)}
            >
              <Copy size={15} aria-hidden="true" />
              {labels.copyCaption}
            </ActionButton>
            <ActionButton size="sm" onClick={() => void copy(documentTitle)}>
              <Copy size={15} aria-hidden="true" />
              {labels.copyTitle}
            </ActionButton>
          </div>
          <p className={styles.hint}>{labels.linkedInHelp}</p>
          <a
            href="https://www.linkedin.com/help/linkedin/answer/a519831"
            target="_blank"
            rel="noreferrer"
          >
            {labels.helpLink}
          </a>
        </div>
      </details>
    </div>
  );
}
