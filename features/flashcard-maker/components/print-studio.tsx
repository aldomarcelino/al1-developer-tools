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
import { Alert } from "@/components/ui/alert";
import { ActionButton } from "@/components/ui/action-button";
import { TextField } from "@/components/ui/text-field";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

interface PrintStudioProps {
  deck: Deck;
  cards: Flashcard[];
  onNotify: (msg: string, variant?: "success" | "error" | "info") => void;
}

export function PrintStudio({ deck, cards, onNotify }: PrintStudioProps) {
  const { t } = useI18n();
  const c = t.flashcardMaker.printStudio;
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
    if (metrics.overflowWarning) return;
    setGenerating(true);
    try {
      const blob = await exportPrintableFlashcardsPdf(deck, cards, config, {
        front: c.front,
        back: c.back,
      });
      const safeName =
        deck.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "flashcards";
      downloadBlob(blob, `${safeName}-printable.pdf`);
      onNotify(c.pdfGenerated, "success");
    } catch {
      onNotify(c.pdfFailed, "error");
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
            disabled={cards.length === 0 || Boolean(metrics.overflowWarning)}
          >
            <Download size={16} />
            {(metrics.totalPages === 1 ? c.downloadPdfOne : c.downloadPdfOther).replace(
              "{pages}",
              String(metrics.totalPages)
            )}
          </ActionButton>
        </div>
      </div>

      <div className={styles.grid2}>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
          <div className={styles.grid2}>
            <div className={styles.field}>
              <CustomSelect
                variant="basic"
                label={c.paperSize}
                layout="stacked"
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
                <TextField
                  variant="basic"
                  type="number"
                  label={c.paperWidth}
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
                <TextField
                  variant="basic"
                  type="number"
                  label={c.paperHeight}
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
              <CustomSelect
                variant="basic"
                label={c.cardSize}
                layout="stacked"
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
              <CustomSelect
                variant="basic"
                label={c.duplexLayout}
                layout="stacked"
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
                <TextField
                  variant="basic"
                  type="number"
                  label={c.cardWidth}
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
                <TextField
                  variant="basic"
                  type="number"
                  label={c.cardHeight}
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
              <TextField
                variant="basic"
                type="number"
                label={c.marginMm}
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
              <TextField
                variant="basic"
                type="number"
                label={c.gapMm}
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
              <TextField
                variant="basic"
                type="number"
                label={c.fontSizePt}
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

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "1rem",
              marginTop: "0.25rem",
            }}
          >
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
              border: "1px solid var(--outline)",
              borderRadius: "16px",
              padding: "1rem",
              background: "var(--surface-inset)",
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
                {c.previewTitle
                  .replace("{w}", String(Math.round(metrics.effectivePaperW)))
                  .replace("{h}", String(Math.round(metrics.effectivePaperH)))}
              </span>
              <Printer size={16} />
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(${Math.max(1, metrics.columns)}, minmax(0, 1fr))`,
                gap: "8px",
                padding: "10px",
                border: "1px dashed var(--outline)",
                borderRadius: "10px",
                background: "var(--surface)",
              }}
            >
              {previewSlots.map((_, idx) => {
                const sampleCard = cards[idx];
                return (
                  <div
                    key={idx}
                    style={{
                      border: "1px solid var(--outline)",
                      borderRadius: "8px",
                      padding: "0.55rem",
                      minHeight: "62px",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      background: "var(--surface-inset)",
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

            <p
              style={{
                margin: "0.75rem 0 0",
                fontSize: "0.82rem",
                color: "var(--muted)",
              }}
            >
              {config.layoutMode === "same-page"
                ? c.hintSamePage
                : config.layoutMode === "duplex-long-edge"
                  ? c.hintLongEdge
                  : c.hintShortEdge}
            </p>
          </div>
        </div>
      </div>
      {metrics.overflowWarning && <Alert variant="warning">{c.layoutDoesNotFit}</Alert>}
    </div>
  );
}
