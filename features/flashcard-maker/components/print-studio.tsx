"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import React, { useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import {
  CARD_DIMENSIONS_MM,
  DEFAULT_PRINT_CONFIG,
  PAPER_DIMENSIONS_MM,
  computeFlashcardPrintLayout,
  exportPrintableFlashcardsPdf,
  type PrintCardSizeId,
  type PrintFlashcardConfig,
  type PrintLayoutMode,
  type PrintPaperPresetId,
} from "../lib/print-pdf";
import type { Deck, Flashcard } from "../lib/types";
import { downloadBlob } from "@/lib/browser/download";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    needCardError: "Add at least one card before generating a printable PDF.",
    pdfGenerated: "Printable PDF generated.",
    pdfFailed: "Failed to generate PDF.",
    title: "Printable Flashcards & Duplex PDF",
    downloadPdf: (pages: number) =>
      `Download PDF (${pages} ${pages === 1 ? "page" : "pages"})`,
    paperSize: "Paper Size",
    customMm: "Custom (mm)",
    orientation: "Orientation",
    orientations: [
      { value: "portrait", label: "Portrait" },
      { value: "landscape", label: "Landscape" },
    ],
    paperWidth: "Paper Width (mm)",
    paperHeight: "Paper Height (mm)",
    cardSize: "Card Size",
    duplexLayout: "Duplex & Fold Layout",
    layoutOptions: [
      { value: "duplex-long-edge", label: "Duplex (Flip on Long Edge)" },
      { value: "duplex-short-edge", label: "Duplex (Flip on Short Edge)" },
      { value: "same-page", label: "Same-Page Foldable (Front + Back)" },
    ],
    cardWidth: "Card Width (mm)",
    cardHeight: "Card Height (mm)",
    marginMm: "Margin (mm)",
    gapMm: "Gap (mm)",
    fontSizePt: "Font Size (pt)",
    showCutLines: "Show cut guides",
    showDeckTitle: "Show deck title",
    showCardNumbers: "Show card numbers",
    gridSheet: "Grid / Sheet",
    cardsSheet: "Cards / Sheet",
    totalPages: "Total Pages",
    previewTitle: (w: number, h: number) => `Sheet Layout Preview (${w} × ${h} mm)`,
    cardWord: "Card",
    emptySlot: "Empty slot",
    hintSamePage:
      "Same-page mode prints front and back side-by-side so you can cut, fold in half, and glue or tape without a duplex printer.",
    hintLongEdge:
      "Duplex long-edge mirrors columns horizontally on the back page so fronts and backs align cleanly when printed double-sided.",
    hintShortEdge:
      "Duplex short-edge flips rows vertically on the back page for short-edge double-sided printing.",
  },
  id: {
    needCardError: "Tambahkan minimal satu kartu sebelum membuat PDF cetak.",
    pdfGenerated: "PDF siap cetak berhasil dibuat.",
    pdfFailed: "Gagal membuat PDF.",
    title: "Kartu Flashcard Cetak & PDF Bolak-Balik",
    downloadPdf: (pages: number) => `Unduh PDF (${pages} halaman)`,
    paperSize: "Ukuran Kertas",
    customMm: "Kustom (mm)",
    orientation: "Orientasi",
    orientations: [
      { value: "portrait", label: "Potret" },
      { value: "landscape", label: "Lanskap" },
    ],
    paperWidth: "Lebar Kertas (mm)",
    paperHeight: "Tinggi Kertas (mm)",
    cardSize: "Ukuran Kartu",
    duplexLayout: "Tata Letak Bolak-Balik & Lipat",
    layoutOptions: [
      { value: "duplex-long-edge", label: "Bolak-Balik (Balik Tepi Panjang)" },
      { value: "duplex-short-edge", label: "Bolak-Balik (Balik Tepi Pendek)" },
      { value: "same-page", label: "Lipat Satu Halaman (Depan + Belakang)" },
    ],
    cardWidth: "Lebar Kartu (mm)",
    cardHeight: "Tinggi Kartu (mm)",
    marginMm: "Margin (mm)",
    gapMm: "Jarak (mm)",
    fontSizePt: "Ukuran Font (pt)",
    showCutLines: "Tampilkan garis potong",
    showDeckTitle: "Tampilkan judul dek",
    showCardNumbers: "Tampilkan nomor kartu",
    gridSheet: "Kisi / Lembar",
    cardsSheet: "Kartu / Lembar",
    totalPages: "Total Halaman",
    previewTitle: (w: number, h: number) => `Pratinjau Tata Letak Lembar (${w} × ${h} mm)`,
    cardWord: "Kartu",
    emptySlot: "Slot kosong",
    hintSamePage:
      "Mode satu halaman mencetak sisi depan dan belakang berdampingan agar bisa dipotong, dilipat dua, dan direkatkan tanpa printer bolak-balik.",
    hintLongEdge:
      "Bolak-balik tepi panjang mencerminkan kolom secara horizontal di halaman belakang agar depan dan belakang sejajar rapi saat dicetak dua sisi.",
    hintShortEdge:
      "Bolak-balik tepi pendek membalik baris secara vertikal di halaman belakang untuk pencetakan dua sisi tepi pendek.",
  },
} as const;

interface PrintStudioProps {
  deck: Deck;
  cards: Flashcard[];
  onNotify: (msg: string, variant?: "success" | "error" | "info") => void;
}

export function PrintStudio({ deck, cards, onNotify }: PrintStudioProps) {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [config, setConfig] = useState<PrintFlashcardConfig>(DEFAULT_PRINT_CONFIG);
  const [generating, setGenerating] = useState(false);

  const metrics = useMemo(
    () => computeFlashcardPrintLayout(config, cards.length),
    [config, cards.length]
  );

  const handlePaperPresetChange = (paperPreset: PrintPaperPresetId) => {
    if (paperPreset === "custom") {
      setConfig((prev) => ({ ...prev, paperPreset }));
      return;
    }
    const dim = PAPER_DIMENSIONS_MM[paperPreset];
    setConfig((prev) => ({
      ...prev,
      paperPreset,
      paperWidthMm: dim.w,
      paperHeightMm: dim.h,
    }));
  };

  const handleCardSizeChange = (cardSizePreset: PrintCardSizeId) => {
    if (cardSizePreset === "custom") {
      setConfig((prev) => ({ ...prev, cardSizePreset }));
      return;
    }
    const dim = CARD_DIMENSIONS_MM[cardSizePreset];
    setConfig((prev) => ({
      ...prev,
      cardSizePreset,
      cardWidthMm: dim.w,
      cardHeightMm: dim.h,
    }));
  };

  const handleDownloadPdf = async () => {
    if (cards.length === 0) {
      onNotify(c.needCardError, "error");
      return;
    }
    setGenerating(true);
    try {
      const blob = await exportPrintableFlashcardsPdf(deck, cards, config);
      const safeName =
        deck.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "flashcards";
      downloadBlob(blob, `${safeName}-printable.pdf`);
      onNotify(c.pdfGenerated, "success");
    } catch (err) {
      const message = err instanceof Error ? err.message : c.pdfFailed;
      onNotify(message, "error");
    } finally {
      setGenerating(false);
    }
  };

  const previewSlots = Array.from({ length: Math.min(metrics.cardsPerPage, 12) });

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          <span
            className={styles.geoSquare}
            style={{ background: deck.coverStyle.color || BRAND_COLORS.orange }}
          />
          {c.title}
        </h2>
        <div className={styles.toolbarGroup}>
          <ActionButton
            variant="primary"
            onClick={handleDownloadPdf}
            loading={generating}
            disabled={cards.length === 0}
          >
            <Download size={16} />
            {c.downloadPdf(metrics.totalPages)}
          </ActionButton>
        </div>
      </div>

      <div className={styles.grid2}>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
          <div className={styles.grid2}>
            <div className={styles.field}>
              <label className={styles.label}>{c.paperSize}</label>
              <CustomSelect
                value={config.paperPreset}
                onChange={(val) => handlePaperPresetChange(val as PrintPaperPresetId)}
                options={[
                  { value: "a4", label: PAPER_DIMENSIONS_MM.a4.label },
                  { value: "a5", label: PAPER_DIMENSIONS_MM.a5.label },
                  { value: "letter", label: PAPER_DIMENSIONS_MM.letter.label },
                  { value: "custom", label: c.customMm },
                ]}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{c.orientation}</label>
              <SegmentedTabs
                value={config.orientation}
                onChange={(val) =>
                  setConfig((prev) => ({
                    ...prev,
                    orientation: val as "portrait" | "landscape",
                  }))
                }
                options={[...c.orientations]}
              />
            </div>
          </div>

          {config.paperPreset === "custom" && (
            <div className={styles.grid2}>
              <div className={styles.field}>
                <label className={styles.label}>{c.paperWidth}</label>
                <NumberInput
                  value={config.paperWidthMm}
                  min={80}
                  max={450}
                  step={1}
                  onChange={(e) => {
                    const val = Number(e.target.value) || 210;
                    setConfig((prev) => ({ ...prev, paperWidthMm: val }));
                  }}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>{c.paperHeight}</label>
                <NumberInput
                  value={config.paperHeightMm}
                  min={80}
                  max={600}
                  step={1}
                  onChange={(e) => {
                    const val = Number(e.target.value) || 297;
                    setConfig((prev) => ({ ...prev, paperHeightMm: val }));
                  }}
                />
              </div>
            </div>
          )}

          <div className={styles.grid2}>
            <div className={styles.field}>
              <label className={styles.label}>{c.cardSize}</label>
              <CustomSelect
                value={config.cardSizePreset}
                onChange={(val) => handleCardSizeChange(val as PrintCardSizeId)}
                options={[
                  { value: "7x10cm", label: CARD_DIMENSIONS_MM["7x10cm"].label },
                  { value: "5x7cm", label: CARD_DIMENSIONS_MM["5x7cm"].label },
                  { value: "3x5in", label: CARD_DIMENSIONS_MM["3x5in"].label },
                  { value: "4x6in", label: CARD_DIMENSIONS_MM["4x6in"].label },
                  { value: "custom", label: c.customMm },
                ]}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{c.duplexLayout}</label>
              <CustomSelect
                value={config.layoutMode}
                onChange={(val) =>
                  setConfig((prev) => ({
                    ...prev,
                    layoutMode: val as PrintLayoutMode,
                  }))
                }
                options={[...c.layoutOptions]}
              />
            </div>
          </div>

          {config.cardSizePreset === "custom" && (
            <div className={styles.grid2}>
              <div className={styles.field}>
                <label className={styles.label}>{c.cardWidth}</label>
                <NumberInput
                  value={config.cardWidthMm}
                  min={35}
                  max={200}
                  step={1}
                  onChange={(e) => {
                    const val = Number(e.target.value) || 85;
                    setConfig((prev) => ({ ...prev, cardWidthMm: val }));
                  }}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>{c.cardHeight}</label>
                <NumberInput
                  value={config.cardHeightMm}
                  min={30}
                  max={180}
                  step={1}
                  onChange={(e) => {
                    const val = Number(e.target.value) || 55;
                    setConfig((prev) => ({ ...prev, cardHeightMm: val }));
                  }}
                />
              </div>
            </div>
          )}

          <div className={styles.grid3}>
            <div className={styles.field}>
              <label className={styles.label}>{c.marginMm}</label>
              <NumberInput
                value={config.marginMm}
                min={4}
                max={30}
                step={1}
                onChange={(e) => {
                  const val = Number(e.target.value) || 12;
                  setConfig((prev) => ({ ...prev, marginMm: val }));
                }}
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>{c.gapMm}</label>
              <NumberInput
                value={config.gapMm}
                min={0}
                max={20}
                step={1}
                onChange={(e) => {
                  const val = Number(e.target.value) || 0;
                  setConfig((prev) => ({ ...prev, gapMm: val }));
                }}
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>{c.fontSizePt}</label>
              <NumberInput
                value={config.fontSizePt}
                min={8}
                max={18}
                step={1}
                onChange={(e) => {
                  const val = Number(e.target.value) || 11;
                  setConfig((prev) => ({ ...prev, fontSizePt: val }));
                }}
              />
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", marginTop: "0.25rem" }}>
            <label className={styles.checkboxLabel}>
              <Checkbox
                checked={config.showCutLines}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setConfig((prev) => ({ ...prev, showCutLines: checked }));
                }}
              />
              {c.showCutLines}
            </label>
            <label className={styles.checkboxLabel}>
              <Checkbox
                checked={config.showDeckTitle}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setConfig((prev) => ({ ...prev, showDeckTitle: checked }));
                }}
              />
              {c.showDeckTitle}
            </label>
            <label className={styles.checkboxLabel}>
              <Checkbox
                checked={config.showCardNumbers}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setConfig((prev) => ({ ...prev, showCardNumbers: checked }));
                }}
              />
              {c.showCardNumbers}
            </label>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
          <div className={styles.grid3}>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>{c.gridSheet}</span>
              <span className={styles.statValue}>
                {metrics.columns} × {metrics.rows}
              </span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>{c.cardsSheet}</span>
              <span className={styles.statValue}>{metrics.cardsPerPage}</span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>{c.totalPages}</span>
              <span className={styles.statValue}>{metrics.totalPages}</span>
            </div>
          </div>

          <div
            style={{
              border: "2px solid var(--border-strong, #191a15)",
              borderRadius: "16px",
              padding: "1rem",
              background: "var(--surface-1)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "0.75rem",
                fontSize: "0.84rem",
                fontWeight: 700,
              }}
            >
              <span>
                {c.previewTitle(
                  Math.round(metrics.effectivePaperW),
                  Math.round(metrics.effectivePaperH)
                )}
              </span>
              <Printer size={16} />
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(${Math.max(1, metrics.columns)}, minmax(0, 1fr))`,
                gap: "8px",
                padding: "10px",
                border: "1.5px dashed var(--border-strong, #eea6f2)",
                borderRadius: "10px",
                background: "var(--surface-0)",
              }}
            >
              {previewSlots.map((_, idx) => {
                const sampleCard = cards[idx];
                return (
                  <div
                    key={idx}
                    style={{
                      border: "1.5px solid var(--border-strong, #191a15)",
                      borderRadius: "8px",
                      padding: "0.55rem",
                      minHeight: "62px",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      background: "var(--surface-1)",
                      fontSize: "0.75rem",
                    }}
                  >
                    <span style={{ opacity: 0.65, fontWeight: 700 }}>
                      {config.showCardNumbers ? `#${idx + 1}` : c.cardWord}
                    </span>
                    <span
                      style={{
                        fontWeight: 600,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {sampleCard ? sampleCard.front : c.emptySlot}
                    </span>
                  </div>
                );
              })}
            </div>

            <p style={{ margin: "0.75rem 0 0", fontSize: "0.82rem", color: "var(--text-muted)" }}>
              {config.layoutMode === "same-page"
                ? c.hintSamePage
                : config.layoutMode === "duplex-long-edge"
                ? c.hintLongEdge
                : c.hintShortEdge}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
