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

const copyByLocale = {
  en: {
    editLabel: "Edit in Screenshot Studio",
    reviewFirstNotify: "Review this screenshot before downloading it.",
    galleryAria: "Screenshot evidence",
    heading: "Screenshots",
    emptyTitle: "No screenshots in this capture.",
    emptyHint:
      "Images saved during testing appear here. Standalone screenshots download directly from the extension.",
    openAria: (index: number, name: string) => `Open screenshot ${index + 1}: ${name}`,
    altCaptured: (name: string) => `Captured evidence: ${name}`,
    openPreview: "Open preview",
    reviewed: "Visually reviewed",
    needsReview: "Needs visual review",
    downloadAria: (name: string) => `Download screenshot ${name}`,
    downloadTooltip: "Download screenshot",
    reviewFirstTooltip: "Review this screenshot first",
    redactionHint: "Text redaction does not change image pixels.",
    previewAria: "Screenshot preview",
    eyebrow: "SCREENSHOT EVIDENCE",
    closeAria: "Close screenshot preview",
    altFull: (name: string) => `Full preview: ${name}`,
    reviewedCheckbox: "I reviewed this screenshot for private information",
    downloadImage: "Download image",
    dialogHint:
      "Text redaction does not censor this image. Review or edit sensitive pixels before sharing.",
  },
  id: {
    editLabel: "Edit di Screenshot Studio",
    reviewFirstNotify: "Tinjau screenshot ini sebelum mengunduhnya.",
    galleryAria: "Bukti screenshot",
    heading: "Screenshot",
    emptyTitle: "Tidak ada screenshot dalam tangkapan ini.",
    emptyHint:
      "Gambar yang disimpan selama pengujian muncul di sini. Screenshot terpisah diunduh langsung dari ekstensi.",
    openAria: (index: number, name: string) => `Buka screenshot ${index + 1}: ${name}`,
    altCaptured: (name: string) => `Bukti tangkapan: ${name}`,
    openPreview: "Buka pratinjau",
    reviewed: "Sudah ditinjau secara visual",
    needsReview: "Perlu tinjauan visual",
    downloadAria: (name: string) => `Unduh screenshot ${name}`,
    downloadTooltip: "Unduh screenshot",
    reviewFirstTooltip: "Tinjau screenshot ini terlebih dahulu",
    redactionHint: "Penyensoran teks tidak mengubah piksel gambar.",
    previewAria: "Pratinjau screenshot",
    eyebrow: "BUKTI SCREENSHOT",
    closeAria: "Tutup pratinjau screenshot",
    altFull: (name: string) => `Pratinjau penuh: ${name}`,
    reviewedCheckbox: "Saya sudah meninjau screenshot ini dari informasi pribadi",
    downloadImage: "Unduh gambar",
    dialogHint:
      "Penyensoran teks tidak menyensor gambar ini. Tinjau atau edit piksel sensitif sebelum dibagikan.",
  },
} as const;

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
  const { locale } = useI18n();
  const c = copyByLocale[locale];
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
              aria-label={c.openAria(index, a.name)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- Evidence is a validated local raster; never request remote image optimization. */}
              <img
                src={`data:${a.mimeType};base64,${a.base64}`}
                alt={c.altCaptured(a.name)}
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
                  aria-label={c.downloadAria(a.name)}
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
                alt={c.altFull(image.name)}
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
