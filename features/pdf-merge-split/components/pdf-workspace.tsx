"use client";

import { useToolFile } from "@/hooks/use-tool-file";

import { trackToolUsed } from "@/lib/browser/analytics";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FileStack, Plus, Upload, Download, Trash2, ChevronDown } from "lucide-react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { SortablePdfPage, PdfPagePreview } from "./sortable-pdf-page";
import pdfStyles from "../styles.module.css";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { DropArea } from "@/components/ui/drop-area";
import { ToolHeader } from "@/components/cummon/tool-header";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import { ScanInterleave, type ScanSettings } from "./scan-interleave";
import {
  pdfLimits,
  pdfExportFilename,
  parsePageRange,
  loadPdf,
  combinePages,
  splitPages,
  type LoadedPdf,
  type PdfPageRef,
} from "../lib/pdf";
import styles from "@/styles/shared/toolkit.module.css";
interface Source extends LoadedPdf {
  url: string;
  size: number;
}
interface Page extends PdfPageRef {
  id: string;
  selected: boolean;
}
const defaultScanSettings: ScanSettings = { frontId: "", backId: "", reverseBack: false };
type PdfMode = "pages" | "scans";

export function PdfWorkspace() {
  const { locale, t } = useI18n();
  const scan = t.pdfScanInterleave;
  const copy = t.pdfMerge;
  const pagesCount = (count: number) =>
    (count === 1 ? scan.pagesSingular : scan.pagesPlural).replace("{count}", String(count));
  const errors: Record<string, string> = copy.errors;
  const localFileErrors = new Set([
    copy.fileCountLimit,
    copy.totalFileLimit,
    copy.fileLimit,
    copy.choosePdf,
    copy.totalPageLimit,
  ]);

  function pdfError(cause: unknown, fallback: string) {
    if (!(cause instanceof Error)) return fallback;
    if (locale === "en") return cause.message;
    const bounds = /^Page ranges must run from 1 to (\d+), in ascending order\.$/.exec(
      cause.message
    );
    return bounds
      ? copy.badRangeBounds.replace("{count}", bounds[1])
      : (errors[cause.message] ??
          (localFileErrors.has(cause.message) ? cause.message : fallback));
  }
  const [mode, setMode] = useState<PdfMode>("pages");
  const [scanSettings, setScanSettings] = useState(defaultScanSettings);
  const modeId = useId();
  const isScanMode = mode === "scans";
  const [sources, setSources] = useState<Source[]>([]);
  const [pages, setPages] = useState<Page[]>([]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const dndId = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const [busy, setBusy] = useState(false);
  const [range, setRange] = useState("");
  const [notice, setNotice] = useState("");
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const exportBarRef = useRef<HTMLDivElement>(null);
  const addInputRef = useRef<HTMLInputElement | null>(null);
  const [showFloatingExport, setShowFloatingExport] = useState(false);
  const urls = useRef(new Set<string>());
  const revision = useRef({ value: 0 });
  useEffect(() => {
    const activeUrls = urls.current;
    const activeOperation = revision.current;
    return () => {
      activeOperation.value++;
      for (const url of activeUrls) URL.revokeObjectURL(url);
    };
  }, []);
  const selected = pages.filter((page) => page.selected);
  const canExport = !isScanMode && selected.length > 0;
  useEffect(() => {
    const element = exportBarRef.current;
    if (!canExport || !element) return;
    const headerHeight =
      document.querySelector("header")?.getBoundingClientRect().height ?? 0;
    const observer = new IntersectionObserver(
      ([entry]) => setShowFloatingExport(entry.intersectionRatio < 0.99),
      { threshold: [0, 0.99, 1], rootMargin: `-${headerHeight}px 0px -16px 0px` }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [canExport]);

  async function add(files: File[]) {
    if (!files.length || busy) return;
    const version = ++revision.current.value;
    setBusy(true);
    setNotice("");
    const loaded: Source[] = [];
    try {
      if (sources.length + files.length > pdfLimits.files)
        throw new Error(copy.fileCountLimit);
      if (
        sources.reduce((sum, source) => sum + source.size, 0) +
          files.reduce((sum, file) => sum + file.size, 0) >
        pdfLimits.totalBytes
      )
        throw new Error(copy.totalFileLimit);
      const problems: string[] = [];
      let count = pages.length;
      for (const file of files) {
        try {
          if (file.size > pdfLimits.fileBytes) throw new Error(copy.fileLimit);
          if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name))
            throw new Error(copy.choosePdf);
          const bytes = await file.arrayBuffer();
          const document = await loadPdf(bytes);
          if (version !== revision.current.value) return;
          if (count + document.getPageCount() > pdfLimits.pages)
            throw new Error(copy.totalPageLimit);
          const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
          urls.current.add(url);
          loaded.push({
            id: crypto.randomUUID(),
            name: file.name,
            document,
            url,
            size: file.size,
          });
          count += document.getPageCount();
        } catch (error) {
          problems.push(`${file.name}: ${pdfError(error, copy.readFailed)}`);
        }
      }
      if (version !== revision.current.value) return;
      setSources((previous) => [...previous, ...loaded]);
      setPages((previous) => [
        ...previous,
        ...loaded.flatMap((source) =>
          Array.from({ length: source.document.getPageCount() }, (_, pageIndex) => ({
            id: `${source.id}-${pageIndex}`,
            sourceId: source.id,
            pageIndex,
            selected: true,
          }))
        ),
      ]);
      setNotice(
        [
          loaded.length
            ? (loaded.length === 1 ? copy.addedOne : copy.addedMany).replace(
                "{count}",
                String(loaded.length)
              )
            : copy.noPdfAdded,
          ...problems,
        ].join(" ")
      );
    } catch (error) {
      if (version === revision.current.value) setNotice(pdfError(error, copy.loadFailed));
    } finally {
      if (version === revision.current.value) setBusy(false);
    }
  }
  useToolFile("pdf-merge-split", (source) => void add([source]));

  function clear() {
    revision.current.value++;
    for (const url of urls.current) URL.revokeObjectURL(url);
    urls.current.clear();
    setDraggedId(null);
    setSources([]);
    setPages([]);
    setScanSettings(defaultScanSettings);
    setRange("");
    setNotice("");
    setBusy(false);
  }
  function move(index: number, direction: number) {
    if (busy || index + direction < 0 || index + direction >= pages.length) return;
    setPages((previous) => arrayMove(previous, index, index + direction));
    setNotice(copy.reordered);
  }
  function handleDragEnd({ active, over }: DragEndEvent) {
    setDraggedId(null);
    if (busy || !over || active.id === over.id) return;
    setPages((previous) => {
      const from = previous.findIndex((page) => page.id === active.id);
      const to = previous.findIndex((page) => page.id === over.id);
      return from < 0 || to < 0 ? previous : arrayMove(previous, from, to);
    });
    setNotice(copy.reordered);
  }
  async function exportPdf(
    kind: "split" | "selection" | "scans",
    outputPages: PdfPageRef[] = selected
  ) {
    if (busy || !outputPages.length) return;
    const split = kind === "split";
    const version = ++revision.current.value;
    setBusy(true);
    setNotice("");
    try {
      const sourceName =
        sources.find((source) => source.id === outputPages[0].sourceId)?.name ??
        "document.pdf";
      if (split) {
        const files = await splitPages(sources, outputPages);
        const { createZip } = await import("@/lib/browser/zip");
        if (version !== revision.current.value) return;
        downloadBlob(
          new Blob([createZip(files).buffer], { type: "application/zip" }),
          pdfExportFilename(sourceName, "split", "zip")
        );
      } else {
        const bytes = await combinePages(sources, outputPages);
        if (version !== revision.current.value) return;
        downloadBlob(
          new Blob([bytes.buffer], { type: "application/pdf" }),
          pdfExportFilename(
            sourceName,
            kind === "scans" ? "duplex" : sources.length > 1 ? "merged" : "extracted"
          )
        );
      }
      trackToolUsed("pdf-merge-split");
      showSnackbar(
        kind === "scans"
          ? scan.downloaded.replace("{count}", String(outputPages.length))
          : split
            ? copy.zipStarted.replace("{count}", String(outputPages.length))
            : copy.pdfStarted.replace("{count}", String(outputPages.length))
      );
    } catch (error) {
      if (version === revision.current.value)
        setNotice(kind === "scans" ? scan.failed : pdfError(error, copy.exportFailed));
    } finally {
      if (version === revision.current.value) setBusy(false);
    }
  }
  const draggedPage = pages.find((page) => page.id === draggedId);
  const draggedSource = sources.find((source) => source.id === draggedPage?.sourceId);
  function pageDescription(id: string | number) {
    const page = pages.find((page) => page.id === id);
    const source = sources.find((source) => source.id === page?.sourceId);
    return page && source
      ? copy.describe
          .replace("{page}", String(page.pageIndex + 1))
          .replace("{name}", () => source.name)
      : copy.page;
  }
  const exportContent = (
    <>
      <div>
        <strong>{copy.ready}</strong>
        <p className={styles.hint}>
          {copy.selectedForExport.replace("{pages}", pagesCount(selected.length))} ·{" "}
          {copy.zipLimit}
        </p>
      </div>
      <div className={styles.row}>
        <ActionButton
          variant="secondary"
          disabled={busy || !selected.length || selected.length > pdfLimits.splitPages}
          onClick={() => exportPdf("split")}
        >
          <Download size={14} aria-hidden="true" /> {copy.split}
        </ActionButton>
        <ActionButton
          variant="primary"
          disabled={busy || !selected.length}
          onClick={() => exportPdf("selection")}
        >
          <Download size={14} aria-hidden="true" />
          {sources.length > 1 ? copy.merge : copy.extract}
        </ActionButton>
      </div>
    </>
  );
  return (
    <div className={`workspace-page page-width ${styles.toolkit} ${pdfStyles.scope}`}>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
      <ToolHeader
        toolSlug="pdf-merge-split"
        title="PDF Merge & Split"
        icon={<FileStack size={24} />}
      />
      <div className={pdfStyles.modeBar}>
        <SegmentedTabs<PdfMode>
          idPrefix={modeId}
          ariaLabel={scan.modes}
          value={mode}
          onChange={setMode}
          options={[
            { value: "pages", label: scan.pages },
            { value: "scans", label: scan.scans },
          ]}
        />
        {sources.length > 0 && (
          <div className={pdfStyles.modeBarActions}>
            <ActionButton
              variant="secondary"
              size="sm"
              loading={busy}
              onClick={() => addInputRef.current?.click()}
            >
              <Plus size={14} aria-hidden="true" /> {scan.addMore}
            </ActionButton>
            <ActionButton variant="danger" size="sm" disabled={busy} onClick={clear}>
              <Trash2 size={14} aria-hidden="true" /> {copy.clearAll}
            </ActionButton>
          </div>
        )}
      </div>

      {!sources.length ? (
        <>
          <div className="drop-stage">
            <DropArea
              variant="stacked"
              iconTone="orange"
              label={isScanMode ? scan.choose : copy.addFiles}
              title={isScanMode ? scan.uploadTitle : copy.dropTitle}
              description={isScanMode ? scan.uploadHint : copy.dropHint}
              hint={scan.limits}
              accept="application/pdf,.pdf"
              multiple
              loading={busy}
              buttonLabel={busy ? scan.busy : scan.add}
              buttonIcon={<Upload size={16} />}
              inputLabel={scan.choose}
              inputRef={addInputRef}
              onFiles={(files) => {
                void add(files);
              }}
            />
          </div>
          <p className={`${styles.hint} ${pdfStyles.compatibility}`}>{copy.compatibility}</p>
        </>
      ) : (
        <DropArea
          hidden
          title={isScanMode ? scan.uploadTitle : copy.dropTitle}
          accept="application/pdf,.pdf"
          multiple
          inputLabel={scan.choose}
          inputRef={addInputRef}
          onFiles={(files) => {
            void add(files);
          }}
        />
      )}
      {!isScanMode && sources.length > 0 ? (
        <section
          className={`${styles.panel} ${styles.section} ${pdfStyles.organizer}`}
          id={`${modeId}-panel-pages`}
          role="tabpanel"
          aria-labelledby={`${modeId}-tab-pages`}
        >
          <div className={pdfStyles.heading}>
            <div>
              <h2>{copy.organize}</h2>
              <p className={styles.hint}>
                {copy.selected
                  .replace("{selected}", String(selected.length))
                  .replace("{total}", String(pages.length))
                  .replace("{files}", String(sources.length))}
              </p>
            </div>
            <ActionButton variant="danger" disabled={busy} onClick={clear}>
              <Trash2 size={14} aria-hidden="true" /> {copy.clearAll}
            </ActionButton>
          </div>
          <details className={pdfStyles.sources}>
            <summary>
              <FileStack size={15} aria-hidden="true" />
              <span>{copy.sourceFiles}</span>
              <span className={pdfStyles.sourceSummary}>
                {copy.sources
                  .replace("{files}", `${sources.length} PDF`)
                  .replace("{pages}", pagesCount(pages.length))}
              </span>
              <ChevronDown size={14} className={pdfStyles.chevron} aria-hidden="true" />
            </summary>
            <div className={pdfStyles.sourceList}>
              {sources.map((source) => (
                <a
                  className={pdfStyles.sourceFile}
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  key={source.id}
                >
                  <span title={source.name}>{source.name}</span>
                  <small>
                    {pagesCount(source.document.getPageCount())} ·{" "}
                    {source.size < 1024 * 1024
                      ? `${(source.size / 1024).toFixed(1)} KB`
                      : `${(source.size / 1024 / 1024).toFixed(2)} MB`}
                  </small>
                </a>
              ))}
            </div>
          </details>
          <div className={pdfStyles.selectionBar}>
            <form
              className={pdfStyles.range}
              onSubmit={(event) => {
                event.preventDefault();
                if (busy) return;
                try {
                  const selection = parsePageRange(range, pages.length);
                  setPages((previous) =>
                    previous.map((page, index) => ({
                      ...page,
                      selected: selection.has(index),
                    }))
                  );
                  setNotice(
                    copy.selectedRange.replace("{count}", String(selection.size))
                  );
                } catch (error) {
                  setNotice(pdfError(error, copy.invalidRange));
                }
              }}
            >
              <TextField
                variant="basic"
                mono
                label={copy.range}
                value={range}
                onChange={(event) => setRange(event.target.value)}
                placeholder={copy.rangeExample}
                disabled={busy}
                maxLength={1200}
              />
              <ActionButton type="submit" variant="secondary" disabled={busy || !range.trim()}>
                {copy.apply}
              </ActionButton>
            </form>
            <label className={pdfStyles.selectAll}>
              <Checkbox
                checked={selected.length === pages.length}
                indeterminate={selected.length > 0 && selected.length < pages.length}
                disabled={busy}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setPages((previous) =>
                    previous.map((page) => ({ ...page, selected: checked }))
                  );
                }}
              />
              {copy.selectAll}
            </label>
          </div>
          <div className={pdfStyles.orderHeading}>
            <h3>{copy.pageOrder}</h3>
            <p className={styles.hint}>{copy.dragHint}</p>
          </div>
          <DndContext
            id={dndId}
            accessibility={{
              screenReaderInstructions: {
                draggable: copy.dragInstructions,
              },
              announcements: {
                onDragStart: ({ active }) =>
                  copy.pickedUp.replace("{page}", () => pageDescription(active.id)),
                onDragOver: ({ active, over }) =>
                  over
                    ? copy.overPosition
                        .replace(
                          "{position}",
                          String(pages.findIndex((page) => page.id === over.id) + 1)
                        )
                        .replace("{total}", String(pages.length))
                        .replace("{page}", () => pageDescription(active.id))
                    : copy.moveOver,
                onDragEnd: ({ active, over }) =>
                  over
                    ? copy.dropped
                        .replace(
                          "{position}",
                          String(pages.findIndex((page) => page.id === over.id) + 1)
                        )
                        .replace("{total}", String(pages.length))
                        .replace("{page}", () => pageDescription(active.id))
                    : copy.orderUnchanged,
                onDragCancel: () => copy.cancelled,
              },
            }}
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={({ active }) => setDraggedId(String(active.id))}
            onDragEnd={handleDragEnd}
            onDragCancel={() => setDraggedId(null)}
          >
            <SortableContext
              items={pages.map((page) => page.id)}
              strategy={rectSortingStrategy}
            >
              <div
                className={pdfStyles.pageGrid}
                role="group"
                aria-label={copy.pageOrder}
              >
                {pages.map((page, index) => {
                  const source = sources.find((source) => source.id === page.sourceId)!;
                  return (
                    <SortablePdfPage
                      key={page.id}
                      id={page.id}
                      index={index}
                      pageIndex={page.pageIndex}
                      name={source.name}
                      url={source.url}
                      selected={page.selected}
                      busy={busy}
                      count={pages.length}
                      onMove={(direction) => move(index, direction)}
                      onSelect={(checked) =>
                        setPages((previous) =>
                          previous.map((item) =>
                            item.id === page.id ? { ...item, selected: checked } : item
                          )
                        )
                      }
                    />
                  );
                })}
              </div>
            </SortableContext>
            <DragOverlay dropAnimation={null}>
              {draggedPage && draggedSource ? (
                <PdfPagePreview
                  name={draggedSource.name}
                  pageIndex={draggedPage.pageIndex}
                />
              ) : null}
            </DragOverlay>
          </DndContext>
          <div ref={exportBarRef} className={pdfStyles.exportBar}>
            {exportContent}
          </div>
        </section>
      ) : (
        <div
          id={`${modeId}-panel-pages`}
          role="tabpanel"
          aria-labelledby={`${modeId}-tab-pages`}
          hidden={isScanMode}
        />
      )}
      <div
        id={`${modeId}-panel-scans`}
        role="tabpanel"
        aria-labelledby={`${modeId}-tab-scans`}
        hidden={!isScanMode}
      >
        {isScanMode && sources.length > 0 && (
          <ScanInterleave
            sources={sources}
            settings={scanSettings}
            copy={scan}
            busy={busy}
            onChange={setScanSettings}
            onClear={clear}
            onExport={(scanPages) => void exportPdf("scans", scanPages)}
          />
        )}
      </div>
      {canExport && showFloatingExport
        ? createPortal(
            <section
              className={`${pdfStyles.exportBar} ${pdfStyles.floatingExport}`}
              aria-label={copy.quickExport}
              data-notice={Boolean(snackbar)}
            >
              {exportContent}
            </section>,
            document.body
          )
        : null}
      {notice ? (
        <div className={pdfStyles.noticeAlert}>
          <Alert variant="info" onDismiss={() => setNotice("")}>
            {notice}
          </Alert>
        </div>
      ) : null}
    </div>
  );
}
