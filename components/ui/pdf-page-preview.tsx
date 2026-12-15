"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import styles from "@/styles/shared/toolkit.module.css";

export type PdfPagePreviewCopy = {
  loadingPreview: string;
  failedPreview: string;
  previous: string;
  next: string;
  page: string;
};

export function PdfPagePreview({
  pdf,
  copy,
  className,
  label,
}: {
  pdf: ArrayBuffer | Blob;
  copy: PdfPagePreviewCopy;
  className?: string;
  label?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [document, setDocument] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(1);
  const [renderedPage, setRenderedPage] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let destroy: (() => void) | undefined;

    async function load() {
      const [pdfjs, bytes] = await Promise.all([
        import("pdfjs-dist"),
        pdf instanceof Blob ? pdf.arrayBuffer() : pdf.slice(0),
      ]);
      if (!active) return;
      pdfjs.GlobalWorkerOptions.workerSrc ||= "/pdf.worker.min.mjs";
      const task = pdfjs.getDocument({
        data: new Uint8Array(bytes),
      });
      destroy = () => void task.destroy().catch(() => {});
      const result = await task.promise;
      if (active) setDocument(result);
    }

    void load().catch(() => {
      if (active) setFailed(true);
    });
    return () => {
      active = false;
      destroy?.();
    };
  }, [pdf]);

  useEffect(() => {
    const target = canvas.current;
    if (!document || !target) return;
    const loaded = document;
    const pageCanvas = target;
    let active = true;
    let render: RenderTask | undefined;

    async function draw() {
      const sheet = await loaded.getPage(page);
      if (!active) return;
      const bounds = sheet.getViewport({ scale: 1 });
      const scale = Math.min(1.5, 1600 / Math.max(bounds.width, bounds.height));
      const viewport = sheet.getViewport({ scale });
      pageCanvas.width = Math.ceil(viewport.width);
      pageCanvas.height = Math.ceil(viewport.height);
      render = sheet.render({ canvas: pageCanvas, viewport });
      await render.promise;
      if (active) setRenderedPage(page);
    }

    void draw().catch(() => {
      if (active) setFailed(true);
    });
    return () => {
      active = false;
      render?.cancel();
    };
  }, [document, page]);

  if (failed)
    return (
      <p role="status" className={styles.error}>
        {copy.failedPreview}
      </p>
    );

  const pageLabel = document
    ? copy.page
        .replace("{number}", String(page))
        .replace("{total}", String(document.numPages))
    : undefined;

  return (
    <div className={styles.stack} role={label ? "region" : undefined} aria-label={label}>
      {document && (
        <div className={styles.row}>
          <ActionButton
            iconOnly
            aria-label={copy.previous}
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft size={17} aria-hidden="true" />
          </ActionButton>
          <span className={styles.hint} aria-live="polite">
            {pageLabel}
          </span>
          <ActionButton
            iconOnly
            aria-label={copy.next}
            disabled={page >= document.numPages}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight size={17} aria-hidden="true" />
          </ActionButton>
        </div>
      )}
      {renderedPage !== page && (
        <p role="status" className={styles.hint}>
          {copy.loadingPreview}
        </p>
      )}
      <canvas
        className={className}
        ref={canvas}
        hidden={renderedPage !== page}
        role="img"
        aria-label={pageLabel}
      />
    </div>
  );
}
