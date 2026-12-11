"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, LoaderCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { type PageSettings, renderDocxToElement } from "../lib/word-to-pdf";
import styles from "../word-to-pdf.module.css";

interface DocumentPreviewProps {
  arrayBuffer: ArrayBuffer | null;
  settings: PageSettings;
  containerRef: React.RefObject<HTMLDivElement | null>;
  onReady?: (pageCount: number) => void;
  onError?: (error: string) => void;
}

export function DocumentPreview({
  arrayBuffer,
  settings,
  containerRef,
  onReady,
  onError,
}: DocumentPreviewProps) {
  const { t } = useI18n();
  const c = t.wordToPdf.preview;
  const [loading, setLoading] = useState(false);
  const [pageCount, setPageCount] = useState(0);
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!arrayBuffer) return;

    let canceled = false;
    setLoading(true);

    async function parseAndRender() {
      try {
        if (!mountRef.current || !arrayBuffer) return;
        await renderDocxToElement(arrayBuffer, mountRef.current);
        if (canceled) return;

        const sections = mountRef.current.querySelectorAll("section.docx");
        const count = Math.max(1, sections.length);
        setPageCount(count);
        onReady?.(count);
      } catch (cause) {
        if (canceled) return;
        const msg = cause instanceof Error ? cause.message : c.parseError;
        onError?.(msg);
      } finally {
        if (!canceled) {
          setLoading(false);
        }
      }
    }

    void parseAndRender();

    return () => {
      canceled = true;
    };
  }, [arrayBuffer, onReady, onError, c.parseError]);

  return (
    <section className={styles.panel} aria-label={c.documentPreview}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          <span className={`${styles.geoAccent} ${styles.accentGreen}`} />
          <FileText size={16} />
          <span>{c.documentPreview}</span>
          {pageCount > 0 && (
            <span className={styles.previewBadge}>
              {pageCount} {pageCount === 1 ? c.sectionSingular : c.sectionPlural}
            </span>
          )}
        </h2>
      </div>

      <div className={styles.previewViewport}>
        {loading && (
          <div className={styles.previewLoading}>
            <LoaderCircle size={18} className="animate-spin" />
            <span>{c.parsingDoc}</span>
          </div>
        )}

        <div
          ref={(node) => {
            mountRef.current = node;
            if (containerRef) {
              containerRef.current = node;
            }
          }}
          className={styles.previewPaper}
          data-page-size={settings.pageSize}
          data-orientation={settings.orientation}
          data-margin={settings.margin}
          style={{ display: loading ? "none" : "flex" }}
        />
      </div>
    </section>
  );
}
