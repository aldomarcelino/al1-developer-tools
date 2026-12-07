"use client";

import { useToolFile } from "@/hooks/use-tool-file";

import { trackToolUsed } from "@/lib/browser/analytics";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FileStack, Upload, Download, Trash2, ChevronDown } from "lucide-react";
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
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { DropArea } from "@/components/ui/drop-area";
import { ToolHeader } from "@/components/cummon/tool-header";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import { scanCopy } from "./scan-copy";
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
  const { locale } = useI18n();
  const copy = scanCopy[locale];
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
        throw new Error("Load no more than 10 PDF files at once.");
      if (
        sources.reduce((sum, source) => sum + source.size, 0) +
          files.reduce((sum, file) => sum + file.size, 0) >
        pdfLimits.totalBytes
      )
        throw new Error("Keep the combined source files within 50 MB.");
      const problems: string[] = [];
      let count = pages.length;
      for (const file of files) {
        try {
          if (file.size > pdfLimits.fileBytes)
            throw new Error("Maximum file size is 25 MB.");
          if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name))
            throw new Error("Choose a PDF file.");
          const bytes = await file.arrayBuffer();
          const document = await loadPdf(bytes);
          if (version !== revision.current.value) return;
          if (count + document.getPageCount() > pdfLimits.pages)
            throw new Error("Keep the combined page count within 300.");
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
          problems.push(
            `${file.name}: ${error instanceof Error ? error.message : "Could not read this PDF."}`
          );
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
            ? `Added ${loaded.length} PDF${loaded.length === 1 ? "" : "s"}.`
            : "No PDFs were added.",
          ...problems,
        ].join(" ")
      );
    } catch (error) {
      if (version === revision.current.value)
        setNotice(error instanceof Error ? error.message : "Could not load PDFs.");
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
    setNotice("Page order updated.");
  }
  function handleDragEnd({ active, over }: DragEndEvent) {
    setDraggedId(null);
    if (busy || !over || active.id === over.id) return;
    setPages((previous) => {
      const from = previous.findIndex((page) => page.id === active.id);
      const to = previous.findIndex((page) => page.id === over.id);
      return from < 0 || to < 0 ? previous : arrayMove(previous, from, to);
    });
    setNotice("Page order updated.");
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
          ? copy.downloaded(outputPages.length)
          : split
            ? `Download started for ${outputPages.length} single-page PDFs in a ZIP.`
            : `Download started for a PDF with ${outputPages.length} selected pages.`
      );
    } catch (error) {
      if (version === revision.current.value)
        setNotice(
          kind === "scans"
            ? copy.failed
            : error instanceof Error
              ? error.message
              : "Could not export these pages."
        );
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
      ? `Source page ${page.pageIndex + 1} from ${source.name}`
      : "Page";
  }
  const exportContent = (
    <>
      <div>
        <strong>Ready to export</strong>
        <p className={styles.hint}>
          {selected.length} selected {selected.length === 1 ? "page" : "pages"} · ZIP
          supports up to 100 pages and 100 MB
        </p>
      </div>
      <div className={styles.row}>
        <button
          type="button"
          className="button"
          disabled={busy || !selected.length || selected.length > pdfLimits.splitPages}
          onClick={() => exportPdf("split")}
        >
          <Download size={14} aria-hidden="true" /> Split pages (ZIP)
        </button>
        <button
          type="button"
          className="button primary"
          disabled={busy || !selected.length}
          onClick={() => exportPdf("selection")}
        >
          <Download size={14} aria-hidden="true" />
          {sources.length > 1 ? "Merge selected pages" : "Extract selected pages"}
        </button>
      </div>
    </>
  );
  return (
    <div className={`workspace-page page-width ${styles.toolkit}`}>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
      <ToolHeader toolSlug="pdf-merge-split" title="PDF Merge & Split" icon={<FileStack size={24} />} />
      <div className={pdfStyles.modeBar}>
        <SegmentedTabs<PdfMode>
          idPrefix={modeId}
          ariaLabel={copy.modes}
          value={mode}
          onChange={setMode}
          options={[
            { value: "pages", label: copy.pages },
            { value: "scans", label: copy.scans },
          ]}
        />
      </div>
      <div className={!sources.length ? "drop-stage" : undefined}>
        <DropArea
          variant={!sources.length ? "stacked" : "centered"}
          iconTone="orange"
          label={isScanMode ? copy.choose : "Add PDF files"}
          title={isScanMode ? copy.uploadTitle : "Bring your PDFs together"}
          description={
            isScanMode ? copy.uploadHint : "Drop your files here, or choose them below."
          }
          hint={isScanMode ? copy.limits : "PDF only · 25 MB per file · 50 MB combined"}
          accept="application/pdf,.pdf"
          multiple
          loading={busy}
          buttonLabel={
            isScanMode
              ? busy
                ? copy.busy
                : sources.length
                  ? copy.addMore
                  : copy.add
              : busy
                ? "Processing…"
                : sources.length
                  ? "Add more PDFs"
                  : "Add PDFs"
          }
          buttonIcon={<Upload size={16} />}
          inputLabel={isScanMode ? copy.choose : "Choose PDF files"}
          onFiles={(files) => {
            void add(files);
          }}
        />
      </div>
      <p className={`${styles.hint} ${pdfStyles.compatibility}`}>
        For static, unsigned PDFs. Encrypted files, interactive forms, and signed
        documents are not supported. Bookmarks and other document-level features may not
        be retained.
      </p>
      {!isScanMode && sources.length > 0 ? (
        <section
          className={`${styles.panel} ${styles.section} ${pdfStyles.organizer}`}
          id={`${modeId}-panel-pages`}
          role="tabpanel"
          aria-labelledby={`${modeId}-tab-pages`}
        >
          <div className={pdfStyles.heading}>
            <div>
              <h2>Organize pages</h2>
              <p className={styles.hint}>
                {selected.length} of {pages.length} pages selected · {sources.length} of
                10 files
              </p>
            </div>
            <ActionButton variant="danger" disabled={busy} onClick={clear}>
              <Trash2 size={14} aria-hidden="true" /> Clear all
            </ActionButton>
          </div>
          <details className={pdfStyles.sources}>
            <summary>
              <FileStack size={15} aria-hidden="true" />
              <span>Source files</span>
              <span className={pdfStyles.sourceSummary}>
                {sources.length} {sources.length === 1 ? "PDF" : "PDFs"} · {pages.length}{" "}
                pages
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
                    {source.document.getPageCount()} pages ·{" "}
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
                  setNotice(`Selected ${selection.size} pages.`);
                } catch (error) {
                  setNotice(
                    error instanceof Error ? error.message : "Invalid page range."
                  );
                }
              }}
            >
              <label className={styles.field}>
                Page range
                <input
                  value={range}
                  onChange={(event) => setRange(event.target.value)}
                  placeholder="e.g. 1-3, 5"
                  disabled={busy}
                  maxLength={1200}
                />
              </label>
              <button type="submit" className="button" disabled={busy || !range.trim()}>
                Apply
              </button>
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
              Select all pages
            </label>
          </div>
          <div className={pdfStyles.orderHeading}>
            <h3>Page order</h3>
            <p className={styles.hint}>
              Drag the handle to reorder. Export follows this order.
            </p>
          </div>
          <DndContext
            id={dndId}
            accessibility={{
              screenReaderInstructions: {
                draggable:
                  "Press Space or Enter to pick up a page. Use the arrow keys to change its position, then press Space or Enter to drop it. Press Escape to cancel.",
              },
              announcements: {
                onDragStart: ({ active }) => `${pageDescription(active.id)} picked up.`,
                onDragOver: ({ active, over }) =>
                  over
                    ? `${pageDescription(active.id)} over position ${pages.findIndex((page) => page.id === over.id) + 1} of ${pages.length}.`
                    : "Move over a page to reorder.",
                onDragEnd: ({ active, over }) =>
                  over
                    ? `${pageDescription(active.id)} dropped at position ${pages.findIndex((page) => page.id === over.id) + 1} of ${pages.length}.`
                    : "Page order unchanged.",
                onDragCancel: () => "Reordering cancelled. Page order unchanged.",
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
              <div className={pdfStyles.pageGrid} role="group" aria-label="Page order">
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
            copy={copy}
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
              aria-label="Quick export"
              data-notice={Boolean(snackbar)}
            >
              {exportContent}
            </section>,
            document.body
          )
        : null}
      <p role="status" className={styles.notice}>
        {notice}
      </p>
    </div>
  );
}
