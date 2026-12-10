"use client";

import React, { useMemo, useState } from "react";
import { SlidersHorizontal, Copy } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { computeCssClamp } from "../lib/clamp";
import s from "../styles.module.css";

const copyByLocale = {
  en: {
    invalidInputs: "Invalid inputs",
    title: "CSS clamp() & px/rem Calculator",
    minSize: "Min Size (px)",
    maxSize: "Max Size (px)",
    minViewport: "Min Viewport (px)",
    maxViewport: "Max Viewport (px)",
    rootFontSize: "Root font-size (px):",
    outputInRem: "Output in rem (recommended for accessibility)",
    formulaCopied: "clamp() formula copied.",
    copyCss: "Copy CSS",
    livePreview: "Live Fluid Preview (resize browser window to see scaling)",
    previewSample: "Big ideas. Small edits.",
    pxToRemConverter: "px → rem Converter:",
  },
  id: {
    invalidInputs: "Input tidak valid",
    title: "Kalkulator CSS clamp() & px/rem",
    minSize: "Ukuran Min (px)",
    maxSize: "Ukuran Maks (px)",
    minViewport: "Viewport Min (px)",
    maxViewport: "Viewport Maks (px)",
    rootFontSize: "Ukuran font root (px):",
    outputInRem: "Output dalam rem (disarankan untuk aksesibilitas)",
    formulaCopied: "Rumus clamp() berhasil disalin.",
    copyCss: "Salin CSS",
    livePreview: "Pratinjau Responsif Langsung (ubah ukuran jendela browser untuk melihat perubahan)",
    previewSample: "Ide besar. Suntingan ringkas.",
    pxToRemConverter: "Konverter px → rem:",
  },
} as const;

export function CssClampWorkspace() {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  const [minValPx, setMinValPx] = useState(16);
  const [maxValPx, setMaxValPx] = useState(40);
  const [minVpPx, setMinVpPx] = useState(375);
  const [maxVpPx, setMaxVpPx] = useState(1440);
  const [rootFontPx, setRootFontPx] = useState(16);
  const [useRem, setUseRem] = useState(true);
  const [pxInput, setPxInput] = useState(24);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const clampResult = useMemo(() => {
    try {
      return { data: computeCssClamp({ minValPx, maxValPx, minViewportPx: minVpPx, maxViewportPx: maxVpPx, rootFontPx, useRem }), error: null };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : copy.invalidInputs };
    }
  }, [minValPx, maxValPx, minVpPx, maxVpPx, rootFontPx, useRem, copy.invalidInputs]);

  const remValue = Number((pxInput / Math.max(1, rootFontPx)).toFixed(4));

  return (
    <div className={s.shell}>
      <ToolHeader
        title={copy.title}
        toolSlug="css-clamp-calculator"
        icon={<SlidersHorizontal size={22} />}
      />

      <section className={s.card}>
        <div className={s.grid4}>
          <div className={s.field}>
            <label className={s.label}>{copy.minSize}</label>
            <input
              type="number"
              className={s.input}
              value={minValPx}
              onChange={(e) => setMinValPx(Number(e.target.value))}
            />
          </div>
          <div className={s.field}>
            <label className={s.label}>{copy.maxSize}</label>
            <input
              type="number"
              className={s.input}
              value={maxValPx}
              onChange={(e) => setMaxValPx(Number(e.target.value))}
            />
          </div>
          <div className={s.field}>
            <label className={s.label}>{copy.minViewport}</label>
            <input
              type="number"
              className={s.input}
              value={minVpPx}
              onChange={(e) => setMinVpPx(Number(e.target.value))}
            />
          </div>
          <div className={s.field}>
            <label className={s.label}>{copy.maxViewport}</label>
            <input
              type="number"
              className={s.input}
              value={maxVpPx}
              onChange={(e) => setMaxVpPx(Number(e.target.value))}
            />
          </div>
        </div>

        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
          <label style={{ fontSize: "0.84rem", fontWeight: 700 }}>
            {copy.rootFontSize}{" "}
            <input
              type="number"
              min={8}
              max={32}
              className={s.input}
              style={{ width: 80 }}
              value={rootFontPx}
              onChange={(e) => setRootFontPx(Number(e.target.value) || 16)}
            />
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.84rem", fontWeight: 700 }}>
            <input type="checkbox" checked={useRem} onChange={(e) => setUseRem(e.target.checked)} />
            {copy.outputInRem}
          </label>
        </div>

        {clampResult.error ? (
          <p style={{ color: "var(--error)", margin: 0 }}>{clampResult.error}</p>
        ) : (
          clampResult.data && (
            <div className={s.resultBanner}>
              <span className={s.codeVal}>{clampResult.data.css}</span>
              <ActionButton
                variant="secondary"
                onClick={async () => {
                  await navigator.clipboard.writeText(clampResult.data!.css);
                  trackToolUsed("css-clamp-calculator");
                  showSnackbar(copy.formulaCopied, "success");
                }}
              >
                <Copy size={14} /> {copy.copyCss}
              </ActionButton>
            </div>
          )
        )}

        <div
          style={{
            padding: 16,
            borderRadius: 12,
            border: "1px solid var(--border)",
            background: "var(--surface-inset)",
          }}
        >
          <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginBottom: 6 }}>
            {copy.livePreview}
          </div>
          <div style={{ fontSize: clampResult.data?.css ?? "24px", fontWeight: 800, lineHeight: 1.2 }}>
            {copy.previewSample}
          </div>
        </div>
      </section>

      <section className={s.card}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
          <label style={{ fontSize: "0.86rem", fontWeight: 700 }}>
            {copy.pxToRemConverter}{" "}
            <input
              type="number"
              className={s.input}
              style={{ width: 110 }}
              value={pxInput}
              onChange={(e) => setPxInput(Number(e.target.value))}
            />{" "}
            px = <strong>{remValue}rem</strong>
          </label>
        </div>
      </section>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
