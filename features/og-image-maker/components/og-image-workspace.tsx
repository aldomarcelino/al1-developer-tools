"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import React, { useEffect, useRef, useState } from "react";
import { ImagePlus, Download } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { downloadBlob } from "@/lib/browser/download";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import s from "../styles.module.css";

const copyByLocale = {
  en: {
    exported: (fmt: string) => `Exported 1200×630 ${fmt}.`,
    title: "Open Graph (OG) Image Maker",
    theme: "Theme",
    themeLabels: {
      lime: "Electric Lime",
      dark: "Near Black",
      orange: "Vibrant Orange",
      lilac: "Soft Lilac",
    },
    eyebrowBadge: "Eyebrow Badge",
    headline: "Headline",
    subtitle: "Subtitle",
    domainAuthor: "Domain / Author",
    downloadPng: "Download PNG",
  },
  id: {
    exported: (fmt: string) => `Berhasil mengekspor ${fmt} 1200×630.`,
    title: "Pembuat Gambar Open Graph (OG)",
    theme: "Tema",
    themeLabels: {
      lime: "Hijau Lime",
      dark: "Hitam Pekat",
      orange: "Oranye Cerah",
      lilac: "Lilac Lembut",
    },
    eyebrowBadge: "Badge Atas",
    headline: "Judul Utama",
    subtitle: "Subjudul",
    domainAuthor: "Domain / Penulis",
    downloadPng: "Unduh PNG",
  },
} as const;

interface OgTheme {
  id: string;
  label: string;
  bg: string;
  text: string;
  accent: string;
  card: string;
}

const THEMES: OgTheme[] = [
  { id: "lime", label: "Electric Lime", bg: BRAND_COLORS.lime, text: BRAND_COLORS.ink, accent: BRAND_COLORS.orange, card: BRAND_COLORS.surface },
  { id: "dark", label: "Near Black", bg: BRAND_COLORS.ink, text: BRAND_COLORS.surface, accent: BRAND_COLORS.lime, card: BRAND_COLORS.ink },
  { id: "orange", label: "Vibrant Orange", bg: BRAND_COLORS.orange, text: BRAND_COLORS.ink, accent: BRAND_COLORS.lime, card: BRAND_COLORS.orange },
  { id: "lilac", label: "Soft Lilac", bg: BRAND_COLORS.lilac, text: BRAND_COLORS.ink, accent: BRAND_COLORS.green, card: BRAND_COLORS.surface },
];

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3
): number {
  const words = text.split(/\s+/);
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
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  const [theme, setTheme] = useState<OgTheme>(THEMES[0]);
  const [eyebrow, setEyebrow] = useState("RAMUPOD TOOLS");
  const [title, setTitle] = useState("Big ideas. Small edits. Zero server uploads.");
  const [subtitle, setSubtitle] = useState("Private, browser-native utilities for developers, students, and creators.");
  const [footer, setFooter] = useState("ramupod.com");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1200;
    const H = 630;
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);

    // Geometric background grid dots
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

    // Main rounded card
    ctx.fillStyle = theme.card;
    ctx.strokeStyle = BRAND_COLORS.ink;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(64, 56, W - 128, H - 112, 32);
    ctx.fill();
    ctx.stroke();

    // Eyebrow pill
    if (eyebrow.trim()) {
      ctx.font = "800 22px Manrope, sans-serif";
      const badgeW = Math.min(500, ctx.measureText(eyebrow.toUpperCase()).width + 44);
      ctx.fillStyle = theme.accent;
      ctx.strokeStyle = BRAND_COLORS.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(116, 108, badgeW, 46, 999);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = BRAND_COLORS.ink;
      ctx.textBaseline = "middle";
      ctx.fillText(eyebrow.toUpperCase(), 138, 132);
    }

    // Title
    const cardTextColor = theme.id === "dark" ? BRAND_COLORS.surface : BRAND_COLORS.ink;
    ctx.fillStyle = cardTextColor;
    ctx.font = "800 58px Manrope, sans-serif";
    ctx.textBaseline = "top";
    const afterTitleY = wrapText(ctx, title, 116, 186, W - 240, 70, 3);

    // Subtitle
    ctx.globalAlpha = 0.78;
    ctx.font = "500 28px Manrope, sans-serif";
    wrapText(ctx, subtitle, 116, afterTitleY + 18, W - 240, 38, 2);
    ctx.globalAlpha = 1;

    // Footer domain
    ctx.font = "700 24px JetBrains Mono, monospace";
    ctx.fillStyle = cardTextColor;
    ctx.fillText(footer, 116, H - 124);
  }, [theme, eyebrow, title, subtitle, footer]);

  const handleExport = async (format: "png" | "jpeg" | "webp") => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, `image/${format}`, 0.92)
    );
    if (!blob) return;
    downloadBlob(blob, `og-image-1200x630.${format === "jpeg" ? "jpg" : format}`);
    trackToolUsed("og-image-maker");
    showSnackbar(copy.exported(format.toUpperCase()), "success");
  };

  return (
    <div className={s.shell}>
      <ToolHeader
        title={copy.title}
        toolSlug="og-image-maker"
        icon={<ImagePlus size={22} />}
      />

      <div className={s.grid}>
        <section className={s.card}>
          <div className={s.field}>
            <span className={s.label}>{copy.theme}</span>
            <div className={s.chips}>
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`${s.chip} ${theme.id === t.id ? s.chipActive : ""}`}
                  onClick={() => setTheme(t)}
                >
                  {copy.themeLabels[t.id as keyof typeof copy.themeLabels] ?? t.label}
                </button>
              ))}
            </div>
          </div>

          <div className={s.field}>
            <label className={s.label}>{copy.eyebrowBadge}</label>
            <input className={s.input} value={eyebrow} onChange={(e) => setEyebrow(e.target.value)} />
          </div>

          <div className={s.field}>
            <label className={s.label}>{copy.headline}</label>
            <textarea
              rows={3}
              className={s.textarea}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className={s.field}>
            <label className={s.label}>{copy.subtitle}</label>
            <textarea
              rows={2}
              className={s.textarea}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
            />
          </div>

          <div className={s.field}>
            <label className={s.label}>{copy.domainAuthor}</label>
            <input className={s.input} value={footer} onChange={(e) => setFooter(e.target.value)} />
          </div>
        </section>

        <section className={s.card}>
          <canvas ref={canvasRef} width={1200} height={630} className={s.canvasPreview} />
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <ActionButton variant="primary" onClick={() => void handleExport("png")}>
              <Download size={14} /> {copy.downloadPng}
            </ActionButton>
            <ActionButton variant="secondary" onClick={() => void handleExport("webp")}>
              <Download size={14} /> WebP
            </ActionButton>
            <ActionButton variant="secondary" onClick={() => void handleExport("jpeg")}>
              <Download size={14} /> JPG
            </ActionButton>
          </div>
        </section>
      </div>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
