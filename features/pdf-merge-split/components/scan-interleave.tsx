import { ArrowLeftRight, Download, Trash2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import styles from "@/styles/shared/toolkit.module.css";
import { interleaveScanPages, type LoadedPdf, type PdfPageRef } from "../lib/pdf";
import pdfStyles from "../styles.module.css";

export type ScanSettings = { frontId: string; backId: string; reverseBack: boolean };

type Props = {
  sources: readonly LoadedPdf[];
  settings: ScanSettings;
  copy: Dictionary["pdfScanInterleave"];
  busy: boolean;
  onChange: (next: ScanSettings) => void;
  onExport: (pages: PdfPageRef[]) => void;
  onClear: () => void;
};

export function ScanInterleave({
  sources,
  settings,
  copy,
  busy,
  onChange,
  onExport,
  onClear,
}: Props) {
  const front = sources.find((source) => source.id === settings.frontId) ?? sources[0];
  const back =
    sources.find((source) => source.id === settings.backId) ??
    sources.find((source) => source.id !== front?.id);
  const pages =
    front && back ? interleaveScanPages(front, back, settings.reverseBack) : null;
  const pagesCount = (count: number) =>
    (count === 1 ? copy.pagesSingular : copy.pagesPlural).replace("{count}", String(count));
  const options = sources.map((source, index) => ({
    value: source.id,
    label: `${index + 1}. ${source.name} · ${pagesCount(source.document.getPageCount())}`,
  }));
  const previewLimit = 8;

  return (
    <div className={`${styles.panel} ${styles.section} ${pdfStyles.organizer}`}>
      <div className={pdfStyles.heading}>
        <h2>{copy.scans}</h2>
        <ActionButton variant="danger" disabled={busy} onClick={onClear}>
          <Trash2 size={14} aria-hidden="true" /> {copy.clear}
        </ActionButton>
      </div>
      {front && back ? (
        <>
          <div className={styles.layout}>
            <CustomSelect
              label={copy.front}
              layout="stacked"
              value={front.id}
              options={options.map((option) => ({
                ...option,
                disabled: option.value === back.id,
              }))}
              disabled={busy}
              onChange={(frontId) => onChange({ ...settings, frontId, backId: back.id })}
            />
            <CustomSelect
              label={copy.back}
              layout="stacked"
              value={back.id}
              options={options.map((option) => ({
                ...option,
                disabled: option.value === front.id,
              }))}
              disabled={busy}
              onChange={(backId) => onChange({ ...settings, frontId: front.id, backId })}
            />
          </div>
          <div className={styles.row}>
            <ActionButton
              disabled={busy}
              onClick={() =>
                onChange({ ...settings, frontId: back.id, backId: front.id })
              }
            >
              <ArrowLeftRight size={16} aria-hidden="true" /> {copy.swap}
            </ActionButton>
            <label className={pdfStyles.selectAll}>
              <Checkbox
                checked={settings.reverseBack}
                disabled={busy}
                aria-describedby="pdf-scan-reverse-hint"
                onChange={(event) =>
                  onChange({ ...settings, reverseBack: event.target.checked })
                }
              />
              {copy.reverse}
            </label>
          </div>
          <p id="pdf-scan-reverse-hint" className={styles.hint}>
            {copy.reverseHint}
          </p>
          {pages ? (
            <div>
              <h3>
                {copy.order} · {pagesCount(pages.length)}
              </h3>
              <ol className={pdfStyles.scanOrder}>
                {pages.slice(0, previewLimit).map((page) => (
                  <li key={`${page.sourceId}-${page.pageIndex}`}>
                    {page.sourceId === front.id ? copy.front : copy.back} ·{" "}
                    {copy.page.replace("{count}", String(page.pageIndex + 1))}
                  </li>
                ))}
              </ol>
              {pages.length > previewLimit && (
                <p className={styles.hint}>
                  {copy.more.replace("{count}", String(pages.length - previewLimit))}
                </p>
              )}
            </div>
          ) : (
            <p role="status" className={styles.error}>
              {copy.mismatch}
            </p>
          )}
          <div className={styles.row}>
            <ActionButton
              variant="primary"
              disabled={busy || !pages}
              onClick={() => {
                if (pages) onExport(pages);
              }}
            >
              <Download size={16} aria-hidden="true" /> {copy.download}
            </ActionButton>
          </div>
        </>
      ) : (
        <p className={styles.hint}>{copy.oneMore}</p>
      )}
    </div>
  );
}
