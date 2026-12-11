"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Download, Expand, PenSquare, ShieldCheck, X } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import { downloadBlob } from "@/lib/browser/download";
import { prepareToolFile } from "@/lib/browser/tool-file-handoff";
import { useI18n } from "@/lib/i18n/context";
import type { Attachment } from "../lib/model";
import styles from "../styles.module.css";

export function ScreenshotGallery({
  images,
  onReview,
  notify,
}: {
  images: Attachment[];
  onReview: (id: string, reviewed: boolean) => void;
  notify: (message: string) => void;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const c = t.qaBugReport.screenshotGallery;
  const [active, setActive] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const image = images.find((a) => a.id === active);
  const activeImageId = image?.id;
  useEffect(() => {
    const node = dialog.current;
    if (activeImageId && !node?.open) node?.showModal();
    if (!activeImageId) node?.close();
    return () => node?.close();
  }, [activeImageId]);
  function editInStudio(a: Attachment) {
    const bytes = Uint8Array.from(atob(a.base64), (c) => c.charCodeAt(0));
    const file = new File([bytes], a.name, { type: a.mimeType });
    const href = prepareToolFile({ tool: "screenshot-studio", label: c.editLabel }, file);
    setActive("");
    router.push(href);
  }
  function download(a: Attachment) {
    if (!a.reviewed) {
      notify(c.reviewFirstNotify);
      return;
    }
    downloadBlob(
      new Blob([Uint8Array.from(atob(a.base64), (c) => c.charCodeAt(0))], {
        type: a.mimeType,
      }),
      a.name
    );
  }
  return (
    <section className={styles.gallery} aria-label={c.galleryAria}>
      <div className={styles.sectionLabel}>
        <span>
          <Camera size={16} />
          {c.heading}
        </span>
        <span className={styles.badge}>{images.length}</span>
      </div>
      {!images.length ? (
        <div className={styles.noScreenshots}>
          <Camera size={24} />
          <p>{c.emptyTitle}</p>
          <span>{c.emptyHint}</span>
        </div>
      ) : (
        images.map((a, index) => (
          <figure className={styles.galleryCard} key={a.id}>
            <button
              className={styles.imageOpen}
              onClick={() => setActive(a.id)}
              aria-label={c.openAria
                .replace("{number}", String(index + 1))
                .replace("{name}", a.name)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- Evidence is a validated local raster; never request remote image optimization. */}
              <img
                src={`data:${a.mimeType};base64,${a.base64}`}
                alt={c.altCaptured.replace("{name}", a.name)}
              />
              <span>
                <Expand size={14} />
                {c.openPreview}
              </span>
            </button>
            <figcaption>
              <div>
                <strong>{a.name}</strong>
                <span>{a.reviewed ? c.reviewed : c.needsReview}</span>
              </div>
              <div className={styles.cardActions}>
                <ActionButton
                  iconOnly
                  aria-label={`${c.editLabel}: ${a.name}`}
                  tooltip={c.editLabel}
                  onClick={() => editInStudio(a)}
                >
                  <PenSquare size={15} />
                </ActionButton>
                <ActionButton
                  iconOnly
                  aria-label={c.downloadAria.replace("{name}", a.name)}
                  tooltip={a.reviewed ? c.downloadTooltip : c.reviewFirstTooltip}
                  disabled={!a.reviewed}
                  onClick={() => download(a)}
                >
                  <Download size={15} />
                </ActionButton>
              </div>
            </figcaption>
          </figure>
        ))
      )}
      {!!images.length && (
        <p className={styles.hint}>
          <ShieldCheck size={13} /> {c.redactionHint}
        </p>
      )}
      <dialog
        ref={dialog}
        className={styles.imageDialog}
        aria-label={c.previewAria}
        onCancel={() => setActive("")}
        onClose={() => setActive("")}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            const rect = event.currentTarget.getBoundingClientRect();
            if (
              event.clientX < rect.left ||
              event.clientX > rect.right ||
              event.clientY < rect.top ||
              event.clientY > rect.bottom
            )
              setActive("");
          }
        }}
      >
        {image && (
          <>
            <header>
              <div>
                <span className={styles.eyebrow}>{c.eyebrow}</span>
                <h2>{image.name}</h2>
              </div>
              <ActionButton
                iconOnly
                aria-label={c.closeAria}
                tooltip={false}
                className={styles.dialogClose}
                onClick={() => setActive("")}
              >
                <X size={18} />
              </ActionButton>
            </header>
            <div className={styles.imageStage}>
              {/* eslint-disable-next-line @next/next/no-img-element -- Local raster evidence stays on-device. */}
              <img
                src={`data:${image.mimeType};base64,${image.base64}`}
                alt={c.altFull.replace("{name}", image.name)}
              />
            </div>
            <footer>
              <label>
                <Checkbox
                  checked={image.reviewed}
                  onChange={(event) => onReview(image.id, event.target.checked)}
                />
                {c.reviewedCheckbox}
              </label>
              <div className={styles.dialogActions}>
                <ActionButton variant="secondary" onClick={() => editInStudio(image)}>
                  <PenSquare size={15} />
                  {c.editLabel}
                </ActionButton>
                <ActionButton
                  variant="primary"
                  disabled={!image.reviewed}
                  onClick={() => download(image)}
                >
                  <Download size={15} />
                  {c.downloadImage}
                </ActionButton>
              </div>
            </footer>
            <p className={styles.hint}>{c.dialogHint}</p>
          </>
        )}
      </dialog>
    </section>
  );
}
