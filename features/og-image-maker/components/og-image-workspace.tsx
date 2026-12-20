"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Download, ImagePlus, RotateCcw } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { SegmentedTabs, type TabOption } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { downloadBlob } from "@/lib/browser/download";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import s from "../styles.module.css";

type ThemeId = "lime" | "dark" | "orange" | "lilac";
type SizeId = "og" | "twitter" | "square";
type PatternId = "dots" | "grid" | "none";

interface OgTheme {
  id: ThemeId;
  bg: string;
  text: string;
  accent: string;
  card: string;
}

const THEMES: Record<ThemeId, OgTheme> = {
  lime: {
    id: "lime",
    bg: BRAND_COLORS.lime,
    text: BRAND_COLORS.ink,
    accent: BRAND_COLORS.orange,
    card: BRAND_COLORS.surface,
  },
  dark: {
    id: "dark",
    bg: BRAND_COLORS.ink,
    text: BRAND_COLORS.surface,
    accent: BRAND_COLORS.lime,
    card: BRAND_COLORS.ink,
  },
  orange: {
    id: "orange",
    bg: BRAND_COLORS.orange,
    text: BRAND_COLORS.ink,
    accent: BRAND_COLORS.lime,
    card: BRAND_COLORS.orange,
  },
  lilac: {
    id: "lilac",
    bg: BRAND_COLORS.lilac,
    text: BRAND_COLORS.ink,
    accent: BRAND_COLORS.green,
    card: BRAND_COLORS.surface,
  },
};

const CANVAS_SIZES: Record<SizeId, { w: number; h: number; ratio: string }> = {
  og: { w: 1200, h: 630, ratio: "1.91:1" },
  twitter: { w: 1200, h: 675, ratio: "16:9" },
  square: { w: 1080, h: 1080, ratio: "1:1" },
};

const DEFAULT_EYEBROW = "RAMUPOD TOOLS";
const DEFAULT_TITLE = "Big ideas. Small edits. Zero server uploads.";
const DEFAULT_SUBTITLE =
  "Private, browser-native utilities for developers, students, and creators.";
const DEFAULT_FOOTER = "ramupod.com";

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3
): number {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return y;
  let line = "";
  let curY = y;
  let count = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
      count++;
      if (count >= maxLines - 1) break;
    } else {
      line = testLine;
    }
  }
  if (line && count < maxLines) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

export function OgImageWorkspace() {
  const { t } = useI18n();
  const copy = t.ogImageMaker;

  const [themeId, setThemeId] = useState<ThemeId>("lime");
  const [sizeId, setSizeId] = useState<SizeId>("og");
  const [pattern, setPattern] = useState<PatternId>("dots");
  const [eyebrow, setEyebrow] = useState(DEFAULT_EYEBROW);
  const [title, setTitle] = useState(DEFAULT_TITLE);
  const [subtitle, setSubtitle] = useState(DEFAULT_SUBTITLE);
  const [footer, setFooter] = useState(DEFAULT_FOOTER);
  const [copiedImg, setCopiedImg] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const theme = THEMES[themeId];
  const dims = CANVAS_SIZES[sizeId];

  const themeOptions: TabOption<ThemeId>[] = useMemo(
    () => [
      { value: "lime", label: copy.themeLabels.lime },
      { value: "dark", label: copy.themeLabels.dark },
      { value: "orange", label: copy.themeLabels.orange },
      { value: "lilac", label: copy.themeLabels.lilac },
    ],
    [copy.themeLabels]
  );

  const sizeOptions: SelectOption[] = useMemo(
    () => [
      { value: "og", label: copy.sizeOptions.og },
      { value: "twitter", label: copy.sizeOptions.twitter },
      { value: "square", label: copy.sizeOptions.square },
    ],
    [copy.sizeOptions]
  );

  const patternOptions: TabOption<PatternId>[] = useMemo(
    () => [
      { value: "dots", label: copy.patternDots },
      { value: "grid", label: copy.patternGrid },
      { value: "none", label: copy.patternNone },
    ],
    [copy.patternDots, copy.patternGrid, copy.patternNone]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = dims.w;
    const H = dims.h;
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);

    // Geometric background pattern
    if (pattern === "dots") {
      ctx.fillStyle = theme.text;
      ctx.globalAlpha = 0.08;
      for (let gx = 40; gx < W; gx += 48) {
        for (let gy = 40; gy < H; gy += 48) {
          ctx.beginPath();
          ctx.arc(gx, gy, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    } else if (pattern === "grid") {
      ctx.strokeStyle = theme.text;
      ctx.globalAlpha = 0.07;
      ctx.lineWidth = 1.5;
      for (let gx = 48; gx < W; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 48; gy < H; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Main rounded card
    const padX = sizeId === "square" ? 64 : 64;
    const padY = sizeId === "square" ? 64 : 56;
    ctx.fillStyle = theme.card;
    ctx.strokeStyle = theme.id === "dark" ? BRAND_COLORS.lime : BRAND_COLORS.ink;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(padX, padY, W - padX * 2, H - padY * 2, 32);
    ctx.fill();
    ctx.stroke();

    const innerX = padX + 52;
    const contentWidth = W - innerX * 2;
    let cursorY = padY + 52;

    // Eyebrow pill
    if (eyebrow.trim()) {
      ctx.font = "800 22px Manrope, sans-serif";
      const badgeW = Math.min(
        contentWidth,
        ctx.measureText(eyebrow.toUpperCase()).width + 44
      );
      ctx.fillStyle = theme.accent;
      ctx.strokeStyle = BRAND_COLORS.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(innerX, cursorY, badgeW, 46, 999);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = BRAND_COLORS.ink;
      ctx.textBaseline = "middle";
      ctx.fillText(eyebrow.toUpperCase(), innerX + 22, cursorY + 24);
      cursorY += 78;
    }

    // Title
    const cardTextColor = theme.id === "dark" ? BRAND_COLORS.surface : BRAND_COLORS.ink;
    ctx.fillStyle = cardTextColor;
    const titleSize = sizeId === "square" ? 64 : 58;
    const titleLineHeight = sizeId === "square" ? 78 : 70;
    ctx.font = `800 ${titleSize}px Manrope, sans-serif`;
    ctx.textBaseline = "top";
    const afterTitleY = wrapText(
      ctx,
      title,
      innerX,
      cursorY,
      contentWidth,
      titleLineHeight,
      sizeId === "square" ? 4 : 3
    );

    // Subtitle
    if (subtitle.trim()) {
      ctx.globalAlpha = 0.78;
      ctx.font = "500 28px Manrope, sans-serif";
      wrapText(ctx, subtitle, innerX, afterTitleY + 18, contentWidth, 38, 3);
      ctx.globalAlpha = 1;
    }

    // Footer domain
    if (footer.trim()) {
      ctx.font = "700 24px JetBrains Mono, monospace";
      ctx.fillStyle = cardTextColor;
      ctx.textBaseline = "bottom";
      ctx.fillText(footer, innerX, H - padY - 42);
    }
  }, [theme, dims, sizeId, pattern, eyebrow, title, subtitle, footer]);

  const handleExport = async (format: "png" | "jpeg" | "webp") => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, `image/${format}`, 0.92)
    );
    if (!blob) return;
    downloadBlob(
      blob,
      `og-image-${dims.w}x${dims.h}.${format === "jpeg" ? "jpg" : format}`
    );
    trackToolUsed("og-image-maker");
    showSnackbar(
      copy.exported
        .replace("{dims}", `${dims.w}×${dims.h}`)
        .replace("{fmt}", format.toUpperCase()),
      "success"
    );
  };

  const handleCopyImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/png", 1)
      );
      if (!blob || typeof ClipboardItem === "undefined") {
        showSnackbar(copy.copyFailed, "error");
        return;
      }
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      trackToolUsed("og-image-maker");
      setCopiedImg(true);
      setTimeout(() => setCopiedImg(false), 1800);
      showSnackbar(copy.imageCopied, "success");
    } catch {
      showSnackbar(copy.copyFailed, "error");
    }
  };

  const handleReset = () => {
    setThemeId("lime");
    setSizeId("og");
    setPattern("dots");
    setEyebrow(DEFAULT_EYEBROW);
    setTitle(DEFAULT_TITLE);
    setSubtitle(DEFAULT_SUBTITLE);
    setFooter(DEFAULT_FOOTER);
    showSnackbar(copy.resetNotice, "info");
  };

  return (
    <div className={`workspace-page page-width ${s.scope}`}>
      <ToolHeader
        title={copy.title}
        toolSlug="og-image-maker"
        icon={<ImagePlus size={24} />}
      />

      <div className={s.topBar}>
        <div className={s.topBarGroup}>
          <SegmentedTabs
            value={themeId}
            onChange={setThemeId}
            options={themeOptions}
            size="sm"
            ariaLabel={copy.theme}
          />
          <CustomSelect
            variant="basic"
            label={copy.sizeLabel}
            ariaLabel={copy.sizeLabel}
            value={sizeId}
            onChange={(val) => setSizeId(val as SizeId)}
            options={sizeOptions}
          />
        </div>

        <div className={s.topBarGroup}>
          <ActionButton variant="primary" onClick={() => void handleExport("png")}>
            <Download size={14} />
            {copy.downloadPng}
          </ActionButton>
          <ActionButton
            variant="secondary"
            success={copiedImg}
            onClick={() => void handleCopyImage()}
          >
            {copiedImg ? <Check size={14} /> : <Copy size={14} />}
            {copy.copyImage}
          </ActionButton>
          <ActionButton variant="danger" onClick={handleReset}>
            <RotateCcw size={14} />
            {copy.reset}
          </ActionButton>
        </div>
      </div>

      <div className={s.mainSplit}>
        {/* Left Column: Content & Style Controls */}
        <section className={s.card}>
          <div className={s.cardHeader}>
            <span className={s.cardTitleGroup}>
              <span className={`${s.partDot} ${s.partDotEditor}`} aria-hidden="true" />
              {copy.contentTitle}
            </span>
          </div>

          <div className={s.cardBody}>
            <TextField
              variant="basic"
              label={copy.eyebrowBadge}
              value={eyebrow}
              onChange={(e) => setEyebrow(e.target.value)}
            />

            <TextAreaField
              variant="basic"
              label={copy.headline}
              rows={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />

            <TextAreaField
              variant="basic"
              label={copy.subtitle}
              rows={2}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
            />

            <TextField
              variant="basic"
              mono
              label={copy.domainAuthor}
              value={footer}
              onChange={(e) => setFooter(e.target.value)}
            />

            <div className={s.patternRow}>
              <span className={s.fieldLabel}>{copy.patternLabel}</span>
              <SegmentedTabs
                value={pattern}
                onChange={setPattern}
                options={patternOptions}
                size="sm"
                ariaLabel={copy.patternLabel}
              />
            </div>
          </div>
        </section>

        {/* Right Column: Live Canvas Preview & Export */}
        <section className={s.card}>
          <div className={s.cardHeader}>
            <span className={s.cardTitleGroup}>
              <span className={`${s.partDot} ${s.partDotPreview}`} aria-hidden="true" />
              {copy.previewTitle}
            </span>
            <div className={s.cardActions}>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => void handleExport("png")}
              >
                <Download size={13} /> PNG
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => void handleExport("webp")}
              >
                <Download size={13} /> WebP
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => void handleExport("jpeg")}
              >
                <Download size={13} /> JPG
              </ActionButton>
            </div>
          </div>

          <div className={s.cardBody}>
            <div className={s.previewStage}>
              <canvas
                ref={canvasRef}
                width={dims.w}
                height={dims.h}
                className={s.canvasPreview}
                style={{ aspectRatio: `${dims.w} / ${dims.h}` }}
              />
            </div>

            <div className={s.statsGrid}>
              <div className={s.statCard}>
                <span className={s.statLabel}>{copy.statDimensions}</span>
                <span className={s.statValue}>
                  {dims.w} × {dims.h}
                </span>
              </div>
              <div className={s.statCard}>
                <span className={s.statLabel}>{copy.statTheme}</span>
                <span className={s.statValue}>{copy.themeLabels[themeId]}</span>
              </div>
              <div className={s.statCard}>
                <span className={s.statLabel}>{copy.statRatio}</span>
                <span className={s.statValue}>{dims.ratio}</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Inline Status Alert below the two-column editor area */}
      <div className={s.statusAlert}>
        {title.trim() ? (
          <Alert variant="info">{copy.statusReady}</Alert>
        ) : (
          <Alert variant="warning">{copy.emptyHeadlineWarn}</Alert>
        )}
      </div>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
