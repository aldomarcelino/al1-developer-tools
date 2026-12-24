"use client";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { ActionButton } from "@/components/ui/action-button";
import styles from "../styles.module.css";

export function PdfPreview({ bytes }: { bytes: Uint8Array }) {
  const {
    t: { invoiceGenerator: c },
  } = useI18n();
  const [pdf, setPdf] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let disposed = false;
    let task: import("pdfjs-dist").PDFDocumentLoadingTask | undefined;
    async function open() {
      const lib = await import("pdfjs-dist");
      if (disposed) return;
      lib.GlobalWorkerOptions.workerSrc ||= "/pdf.worker.min.mjs";
      task = lib.getDocument({ data: bytes.slice() });
      const document = await task.promise;
      if (!disposed) setPdf(document);
    }
    void open().catch(() => {
      if (!disposed) setFailed(true);
    });
    return () => {
      disposed = true;
      void task?.destroy();
    };
  }, [bytes]);
  useEffect(() => {
    if (!pdf) return;
    let disposed = false;
    let render: RenderTask | undefined;
    void pdf
      .getPage(page)
      .then((sheet) => {
        const target = canvas.current;
        if (disposed || !target) return;
        const viewport = sheet.getViewport({ scale: 2 });
        target.width = Math.ceil(viewport.width);
        target.height = Math.ceil(viewport.height);
        render = sheet.render({ canvas: target, viewport });
        return render.promise;
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      });
    return () => {
      disposed = true;
      render?.cancel();
    };
  }, [page, pdf]);
  if (failed) return <p role="alert">{c.previewError}</p>;
  return (
    <div className={styles.preview}>
      {pdf && pdf.numPages > 1 && (
        <div className={styles.pager}>
          <ActionButton
            iconOnly
            size="sm"
            title={c.previous}
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft size={16} />
          </ActionButton>
          <span aria-live="polite">
            {page} / {pdf.numPages}
          </span>
          <ActionButton
            iconOnly
            size="sm"
            title={c.next}
            disabled={page === pdf.numPages}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight size={16} />
          </ActionButton>
        </div>
      )}
      <canvas key={page} ref={canvas} aria-label={c.preview} aria-busy={!pdf} />
    </div>
  );
}
