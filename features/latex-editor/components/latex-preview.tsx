"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import styles from "@/styles/shared/toolkit.module.css";
import local from "./latex-workspace.module.css";

type PreviewCopy = {
  loadingPreview: string;
  failedPreview: string;
  previous: string;
  next: string;
  page: string;
};

export function LatexPreview({ pdf, copy }: { pdf: ArrayBuffer; copy: PreviewCopy }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [document, setDocument] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(1);
  const [renderedPage, setRenderedPage] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let destroy: (() => void) | undefined;

    async function load() {
      const pdfjs = await import("pdfjs-dist");
      if (!active) return;
      pdfjs.GlobalWorkerOptions.workerSrc ||= "/pdf.worker.min.mjs";
      const task = pdfjs.getDocument({
        data: new Uint8Array(pdf.slice(0)),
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
    let active = true;
    let render: RenderTask | undefined;

    async function draw() {
      const sheet = await document!.getPage(page);
      if (!active) return;
      const bounds = sheet.getViewport({ scale: 1 });
      const scale = Math.min(1.5, 1600 / Math.max(bounds.width, bounds.height));
      const viewport = sheet.getViewport({ scale });
      target!.width = Math.ceil(viewport.width);
      target!.height = Math.ceil(viewport.height);
      render = sheet.render({ canvas: target!, viewport });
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
    ? copy.page.replace("{number}", String(page)).replace("{total}", String(document.numPages))
    : undefined;

  return (
    <div className={styles.stack}>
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
          <span className={styles.hint}>{pageLabel}</span>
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
        className={local.preview}
        ref={canvas}
        hidden={renderedPage !== page}
        aria-label={pageLabel}
      />
    </div>
  );
}
