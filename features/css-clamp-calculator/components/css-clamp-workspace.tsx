"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy, RotateCcw, SlidersHorizontal } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { RangeInput } from "@/components/ui/range-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { computeCssClamp } from "../lib/clamp";
import shared from "@/styles/shared/toolkit.module.css";
import s from "../styles.module.css";

const PRESETS = [
  { key: "display", minValPx: 28, maxValPx: 56, minVpPx: 375, maxVpPx: 1440 },
  { key: "heading", minValPx: 20, maxValPx: 36, minVpPx: 375, maxVpPx: 1440 },
  { key: "body", minValPx: 15, maxValPx: 18, minVpPx: 375, maxVpPx: 1440 },
  { key: "spacing", minValPx: 24, maxValPx: 72, minVpPx: 375, maxVpPx: 1440 },
] as const;

export function CssClampWorkspace() {
  const { t } = useI18n();
  const copy = t.cssClampCalculator;
  const [minValPx, setMinValPx] = useState(16);
  const [maxValPx, setMaxValPx] = useState(40);
  const [minVpPx, setMinVpPx] = useState(375);
  const [maxVpPx, setMaxVpPx] = useState(1440);
  const [rootFontPx, setRootFontPx] = useState(16);
  const [useRem, setUseRem] = useState(true);
  const [simViewportPx, setSimViewportPx] = useState(900);
  const [pxInput, setPxInput] = useState(24);
  const [copiedKey, setCopiedKey] = useState<"" | "css" | "rem">("");
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const clampResult = useMemo(() => {
    try {
      return {
        data: computeCssClamp({
          minValPx,
          maxValPx,
          minViewportPx: minVpPx,
          maxViewportPx: maxVpPx,
          rootFontPx,
          useRem,
        }),
        error: null,
      };
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err.message : copy.invalidInputs,
      };
    }
  }, [minValPx, maxValPx, minVpPx, maxVpPx, rootFontPx, useRem, copy.invalidInputs]);

  const simulatedPx = useMemo(() => {
    const low = Math.min(minValPx, maxValPx);
    const high = Math.max(minValPx, maxValPx);
    if (maxVpPx === minVpPx) return low;
    const slope = (maxValPx - minValPx) / (maxVpPx - minVpPx);
    const raw = minValPx + (simViewportPx - minVpPx) * slope;
    return Number(Math.max(low, Math.min(high, raw)).toFixed(2));
  }, [minValPx, maxValPx, minVpPx, maxVpPx, simViewportPx]);

  const remValue = Number((pxInput / Math.max(1, rootFontPx)).toFixed(4));

  const presetLabels: Record<(typeof PRESETS)[number]["key"], string> = {
    display: copy.presetDisplay,
    heading: copy.presetHeading,
    body: copy.presetBody,
    spacing: copy.presetSpacing,
  };

  async function copyText(text: string, key: "css" | "rem", message: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      trackToolUsed("css-clamp-calculator");
      showSnackbar(message, "success");
    } catch {
      showSnackbar(copy.copyFailed, "error");
    }
  }

  function handleReset() {
    setMinValPx(16);
    setMaxValPx(40);
    setMinVpPx(375);
    setMaxVpPx(1440);
    setRootFontPx(16);
    setUseRem(true);
    setSimViewportPx(900);
    setPxInput(24);
    setCopiedKey("");
    showSnackbar(copy.resetDone, "info");
  }

  return (
    <div className={`workspace-page page-width ${shared.toolkit} ${s.shell}`}>
      <ToolHeader
        title={copy.title}
        toolSlug="css-clamp-calculator"
        icon={<SlidersHorizontal size={22} />}
      />

      <div className={`workspace-toolbar ${s.toolbar}`}>
        <div className="toolbar-group">
          <SegmentedTabs
            size="sm"
            ariaLabel={copy.unitLabel}
            value={useRem ? "rem" : "px"}
            onChange={(val) => setUseRem(val === "rem")}
            options={[
              { value: "rem", label: copy.unitRem },
              { value: "px", label: copy.unitPx },
            ]}
          />
        </div>

        <div className="toolbar-group">
          <span className={s.presetLabel}>{copy.presets}</span>
          {PRESETS.map((preset) => (
            <ActionButton
              key={preset.key}
              size="sm"
              active={
                minValPx === preset.minValPx &&
                maxValPx === preset.maxValPx &&
                minVpPx === preset.minVpPx &&
                maxVpPx === preset.maxVpPx
              }
              onClick={() => {
                setMinValPx(preset.minValPx);
                setMaxValPx(preset.maxValPx);
                setMinVpPx(preset.minVpPx);
                setMaxVpPx(preset.maxVpPx);
                setCopiedKey("");
              }}
            >
              {presetLabels[preset.key]}
            </ActionButton>
          ))}
          <ActionButton size="sm" variant="ghost" onClick={handleReset}>
            <RotateCcw size={14} aria-hidden="true" />
            {copy.reset}
          </ActionButton>
        </div>
      </div>

      <div className={s.grid2}>
        <section className={s.card} aria-label={copy.parametersSection}>
          <div className={s.cardHeader}>
            <span className={s.sectionPill}>{copy.parametersSection}</span>
          </div>

          <div className={s.grid4}>
            <TextField
              variant="basic"
              mono
              type="number"
              label={copy.minSize}
              value={minValPx}
              onChange={(e) => setMinValPx(Number(e.target.value))}
            />
            <TextField
              variant="basic"
              mono
              type="number"
              label={copy.maxSize}
              value={maxValPx}
              onChange={(e) => setMaxValPx(Number(e.target.value))}
            />
            <TextField
              variant="basic"
              mono
              type="number"
              label={copy.minViewport}
              value={minVpPx}
              onChange={(e) => setMinVpPx(Number(e.target.value))}
            />
            <TextField
              variant="basic"
              mono
              type="number"
              label={copy.maxViewport}
              value={maxVpPx}
              onChange={(e) => setMaxVpPx(Number(e.target.value))}
            />
          </div>

          <div className={s.rootRow}>
            <TextField
              variant="basic"
              mono
              type="number"
              min={8}
              max={32}
              label={copy.rootFontSize}
              value={rootFontPx}
              onChange={(e) => setRootFontPx(Number(e.target.value) || 16)}
            />
          </div>

          {clampResult.data && (
            <div className={s.resultBanner}>
              <span className={s.codeVal}>{clampResult.data.css}</span>
              <ActionButton
                variant="secondary"
                size="sm"
                success={copiedKey === "css" && !!snackbar}
                onClick={() =>
                  void copyText(clampResult.data!.css, "css", copy.formulaCopied)
                }
              >
                {copiedKey === "css" && snackbar ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                {copiedKey === "css" && snackbar ? copy.copied : copy.copyCss}
              </ActionButton>
            </div>
          )}
        </section>

        <section className={s.card} aria-label={copy.previewSection}>
          <div className={s.cardHeader}>
            <span className={`${s.sectionPill} ${s.sectionPillLilac}`}>
              {copy.previewSection}
            </span>
            <span className={s.simBadge}>
              {copy.computedAtViewport}: {simulatedPx}px
            </span>
          </div>

          <div>
            <div className={s.simHeader}>
              <span className={s.fieldLabel}>{copy.simulatedViewport}</span>
              <span className={s.simBadge}>{simViewportPx}px</span>
            </div>
            <RangeInput
              min={320}
              max={1920}
              step={1}
              value={simViewportPx}
              aria-label={copy.simulatedViewport}
              onChange={(e) => setSimViewportPx(Number(e.target.value))}
            />
          </div>

          <div className={s.previewBox}>
            <span className={s.previewLabel}>{copy.livePreview}</span>
            <div
              className={s.previewText}
              style={{ fontSize: `${simulatedPx}px` }}
            >
              {copy.previewSample}
            </div>
          </div>

          <div className={s.converterCard}>
            <span className={s.fieldLabel}>{copy.pxToRemConverter}</span>
            <div className={s.converterRow}>
              <TextField
                variant="basic"
                mono
                type="number"
                label={copy.pxLabel}
                fieldClassName={s.converterInput}
                value={pxInput}
                onChange={(e) => setPxInput(Number(e.target.value))}
              />
              <div className={s.converterResult}>
                <span className={s.remVal}>{remValue}rem</span>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  success={copiedKey === "rem" && !!snackbar}
                  title={copy.copyCss}
                  onClick={() =>
                    void copyText(`${remValue}rem`, "rem", copy.remCopied)
                  }
                >
                  {copiedKey === "rem" && snackbar ? (
                    <Check size={14} aria-hidden="true" />
                  ) : (
                    <Copy size={14} aria-hidden="true" />
                  )}
                </ActionButton>
              </div>
            </div>
          </div>
        </section>
      </div>

      <Alert
        variant={clampResult.error ? "error" : "info"}
        className={s.statusAlert}
      >
        {clampResult.error ||
          copy.slopeInfo
            .replace("{slope}", String(clampResult.data?.slopeVw ?? 0))
            .replace("{root}", String(Math.max(1, rootFontPx || 16)))}
      </Alert>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
