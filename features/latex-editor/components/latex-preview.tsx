"use client";

import {
  PdfPagePreview,
  type PdfPagePreviewCopy,
} from "@/components/ui/pdf-page-preview";
import styles from "./latex-workspace.module.css";

export function LatexPreview({
  pdf,
  copy,
}: {
  pdf: ArrayBuffer;
  copy: PdfPagePreviewCopy;
}) {
  return <PdfPagePreview pdf={pdf} copy={copy} className={styles.preview} />;
}
