"use client";
/* eslint-disable @next/next/no-img-element -- Local object URLs are never uploaded. */
import { useLayoutEffect, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { formatBytes } from "@/lib/format/file-size";
import { useI18n } from "@/lib/i18n/context";
import type { QueuedImage } from "../hooks/use-pdf-images";
import styles from "../styles.module.css";

export function PdfImageList({
  images,
  disabled,
  reorder,
  remove,
}: {
  images: QueuedImage[];
  disabled: boolean;
  reorder: (fromIndex: number, toIndex: number) => void;
  remove: (id: string, name: string) => void;
}) {
  const { t } = useI18n();
  const copy = t.imagePdf;
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const cardRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const prevRects = useRef<Map<string, DOMRect>>(new Map());
  const lastSwapAt = useRef(0);

  // Smooth FLIP animation whenever card positions change
  useLayoutEffect(() => {
    const nextRects = new Map<string, DOMRect>();
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    for (const img of images) {
      const el = cardRefs.current.get(img.id);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      nextRects.set(img.id, rect);

      if (reduceMotion) continue;
      const prev = prevRects.current.get(img.id);
      if (!prev) continue;

      const dx = prev.left - rect.left;
      const dy = prev.top - rect.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;

      el.style.transition = "none";
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      void el.offsetWidth;
      requestAnimationFrame(() => {
        el.style.transition = "transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)";
        el.style.transform = "";
      });
    }

    prevRects.current = nextRects;
  }, [images]);

  return (
    <ol className={styles.queue} aria-label={copy.order}>
      {images.map((image, index) => {
        const isDragging = draggingId === image.id;

        return (
          <li
            key={image.id}
            ref={(el) => {
              if (el) {
                cardRefs.current.set(image.id, el);
              } else {
                cardRefs.current.delete(image.id);
              }
            }}
            draggable={!disabled && images.length > 1}
            onDragStart={(e) => {
              if (disabled || images.length <= 1) return;
              setDraggingId(image.id);
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", image.id);
            }}
            onDragOver={(e) => {
              if (disabled || !draggingId) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
            }}
            onDragEnter={(e) => {
              if (disabled || !draggingId || draggingId === image.id) return;
              e.preventDefault();
              const now = performance.now();
              if (now - lastSwapAt.current < 140) return;
              const fromIndex = images.findIndex((item) => item.id === draggingId);
              if (fromIndex !== -1 && fromIndex !== index) {
                lastSwapAt.current = now;
                reorder(fromIndex, index);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDraggingId(null);
            }}
            onDragEnd={() => {
              setDraggingId(null);
            }}
            className={[
              styles.card,
              !disabled && images.length > 1 ? styles.cardDraggable : "",
              isDragging ? styles.cardDragging : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <div className={styles.cardTop}>
              <span className={styles.pagePill}>
                {copy.page.replace("{number}", String(index + 1))}
              </span>
              <ActionButton
                size="sm"
                iconOnly
                dangerHover
                title={copy.remove.replace("{name}", () => image.name)}
                disabled={disabled}
                onClick={() => remove(image.id, image.name)}
              >
                <Trash2 size={14} />
              </ActionButton>
            </div>

            <div className={styles.thumbWrap}>
              <img
                src={image.url}
                alt={image.name}
                width={image.width}
                height={image.height}
                className={styles.thumbnail}
                draggable={false}
              />
            </div>

            <div className={styles.cardMeta}>
              <strong className={styles.name} title={image.name}>
                {image.name}
              </strong>
              <span className={styles.dims}>
                {image.width} × {image.height} px · {formatBytes(image.sourceBytes)}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
