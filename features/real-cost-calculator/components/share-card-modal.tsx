"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { downloadBlob } from "@/lib/browser/download";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { TextField } from "@/components/ui/text-field";
import {
  exportShareCardPngBlob,
  renderShareCardToCanvas,
  SHARE_CARD_DIMENSIONS,
  type ShareCardPreset,
} from "../lib/export";
import type { CalculationResult, CostScenario } from "../lib/types";
import styles from "../styles.module.css";

export interface ShareCardModalProps {
  open: boolean;
  onClose: () => void;
  scenario: CostScenario;
  result: CalculationResult;
  onNotify: (msg: string, variant?: "success" | "error" | "info") => void;
}

export function ShareCardModal({
  open,
  onClose,
  scenario,
  result,
  onNotify,
}: ShareCardModalProps) {
  const { t } = useI18n();
  const c = t.realCostCalculator.comparison;
  const common = t.common;

  const [cardPreset, setCardPreset] = useState<ShareCardPreset>("1:1");
  const [cardTheme, setCardTheme] = useState<"light" | "dark">("light");
  const [cardTitle, setCardTitle] = useState<string>(c.defaultCardTitle);
  const [includeWorkHours, setIncludeWorkHours] = useState(false);
  const [includeAttribution, setIncludeAttribution] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!open) return;
    const target = previewCanvasRef.current;
    if (!target) return;

    try {
      const rendered = renderShareCardToCanvas(scenario, result, {
        preset: cardPreset,
        theme: cardTheme,
        cardTitle: cardTitle || c.defaultCardTitle,
        includeWorkHours,
        includeAttribution,
      });
      target.width = rendered.width;
      target.height = rendered.height;
      const ctx = target.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(rendered, 0, 0);
      }
    } catch {
      // Canvas unavailable in headless environments
    }
  }, [
    open,
    scenario,
    result,
    cardPreset,
    cardTheme,
    cardTitle,
    includeWorkHours,
    includeAttribution,
    c.defaultCardTitle,
  ]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const blob = await exportShareCardPngBlob(scenario, result, {
        preset: cardPreset,
        theme: cardTheme,
        cardTitle: cardTitle || c.defaultCardTitle,
        includeWorkHours,
        includeAttribution,
      });
      downloadBlob(blob, `real-cost-${cardPreset.replace(":", "x")}.png`);
      onNotify(c.downloadSuccess, "success");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      eyebrow={c.shareCardEyebrow}
      title={c.shareCardTitle}
      maxWidth={820}
      footer={
        <>
          <ActionButton variant="ghost" onClick={onClose}>
            {common.cancel}
          </ActionButton>
          <ActionButton variant="primary" loading={downloading} onClick={handleDownload}>
            <Download size={15} /> {c.downloadBtn}
          </ActionButton>
        </>
      }
    >
      <div className={styles.shareModalGrid}>
        <div className={styles.shareControlsCol}>
          <TextField
            label={c.cardHeadline}
            value={cardTitle}
            onChange={(ev) => setCardTitle(ev.target.value)}
          />

          <CustomSelect
            label={c.aspectRatio}
            layout="stacked"
            value={cardPreset}
            onChange={(v) => setCardPreset(v as ShareCardPreset)}
            options={Object.entries(SHARE_CARD_DIMENSIONS).map(([id, spec]) => ({
              value: id,
              label: spec.label,
            }))}
          />

          <CustomSelect
            label={c.cardTheme}
            layout="stacked"
            value={cardTheme}
            onChange={(v) => setCardTheme(v as "light" | "dark")}
            options={[
              { value: "light", label: c.lightTheme },
              { value: "dark", label: c.darkTheme },
            ]}
          />

          <div className={styles.shareCheckboxGroup}>
            <label className={styles.checkboxLabel}>
              <Checkbox
                checked={includeWorkHours}
                onChange={(ev) => setIncludeWorkHours(ev.target.checked)}
              />
              <span>{c.includeWorkHours}</span>
            </label>
            <label className={styles.checkboxLabel}>
              <Checkbox
                checked={includeAttribution}
                onChange={(ev) => setIncludeAttribution(ev.target.checked)}
              />
              <span>{c.includeAttribution}</span>
            </label>
          </div>
        </div>

        <div className={styles.sharePreviewWell}>
          <span className={styles.sharePreviewLabel}>{c.previewLabel}</span>
          <div className={styles.shareCanvasFrame}>
            <canvas
              ref={previewCanvasRef}
              className={styles.sharePreviewCanvas}
              aria-label={c.shareCardAria}
            />
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
