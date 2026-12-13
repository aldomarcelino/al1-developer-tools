"use client";

import { useI18n } from "@/lib/i18n/context";
import { Checkbox } from "@/components/ui/checkbox";
import { useSortable } from "@dnd-kit/sortable";
import { CSS, useCombinedRefs } from "@dnd-kit/utilities";
import { ArrowLeft, ArrowRight, FileText, ExternalLink } from "lucide-react";
import styles from "../styles.module.css";

type PageProps = {
  id: string;
  index: number;
  pageIndex: number;
  name: string;
  url: string;
  selected: boolean;
  busy: boolean;
  count: number;
  onSelect: (selected: boolean) => void;
  onMove: (direction: number) => void;
};

function PdfPagePreview({ name, pageIndex }: { name: string; pageIndex: number }) {
  const copy = useI18n().t.pdfMerge;
  return (
    <div className={styles.preview}>
      <div className={styles.paper}>
        <FileText size={26} strokeWidth={1.3} aria-hidden="true" />
        <strong>{pageIndex + 1}</strong>
        <span>{copy.sourcePage}</span>
      </div>
      <span className={styles.fileName} title={name}>
        {name}
      </span>
    </div>
  );
}

export function SortablePdfPage({
  id,
  index,
  pageIndex,
  name,
  url,
  selected,
  busy,
  count,
  onSelect,
  onMove,
}: PageProps) {
  const copy = useI18n().t.pdfMerge;
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled: busy, attributes: { role: "group" } });
  const cardRef = useCombinedRefs(setNodeRef, setActivatorNodeRef);

  return (
    <article
      ref={cardRef}
      {...attributes}
      aria-label={copy.reorder
        .replace("{order}", String(index + 1))
        .replace("{page}", String(pageIndex + 1))
        .replace("{name}", () => name)}
      onMouseDown={(event) => {
        if (!(event.target as Element).closest("button, input, a"))
          listeners?.onMouseDown?.(event);
      }}
      onTouchStart={(event) => {
        if (!(event.target as Element).closest("button, input, a"))
          listeners?.onTouchStart?.(event);
      }}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget) listeners?.onKeyDown?.(event);
      }}
      className={styles.page}
      data-selected={selected}
      data-dragging={isDragging}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <div className={styles.cardHeader}>
        <span>{copy.order.replace("{order}", String(index + 1))}</span>
        <Checkbox
          checked={selected}
          disabled={busy}
          aria-label={copy.included
            .replace("{page}", String(pageIndex + 1))
            .replace("{name}", () => name)}
          onChange={(event) => onSelect(event.target.checked)}
        />
      </div>
      <PdfPagePreview name={name} pageIndex={pageIndex} />
      <div className={styles.cardFooter}>
        <div className={styles.moveButtons}>
          <button
            type="button"
            className={styles.iconButton}
            disabled={busy || index === 0}
            onClick={() => onMove(-1)}
            aria-label={copy.earlier.replace("{order}", String(index + 1))}
          >
            <ArrowLeft size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.iconButton}
            disabled={busy || index === count - 1}
            onClick={() => onMove(1)}
            aria-label={copy.later.replace("{order}", String(index + 1))}
          >
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
        <a
          href={`${url}#page=${pageIndex + 1}`}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.viewPage}
          aria-label={copy.viewPage
            .replace("{page}", String(pageIndex + 1))
            .replace("{name}", () => name)}
        >
          {copy.view} <ExternalLink size={12} aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}
