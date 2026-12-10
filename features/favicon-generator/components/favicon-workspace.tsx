"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import React, { useEffect, useRef, useState } from "react";
import { Shapes, Upload, Download, Copy } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { downloadBlob } from "@/lib/browser/download";
import { createZip } from "@/lib/browser/zip";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { buildIcoFromPngs } from "../lib/ico";
import s from "../styles.module.css";

const copyByLocale = {
  en: {
    imageLoadFailed: "Image load failed.",
    zipDownloaded: "Favicon package downloaded as ZIP.",
    zipFailed: "Failed to generate favicons.",
    title: "Favicon & App Icon Generator",
    uploadLogo: "Upload Logo (optional)",
    useTextInstead: "Use Text / Emoji Instead",
    monogramLabel: "Monogram / Emoji (1–2 chars)",
    bgColor: "Background Color",
    textColor: "Text Color",
    cornerRadius: (pct: number) => `Corner Radius (${pct}%)`,
    htmlHeadTags: "HTML Head Tags",
    htmlCopied: "HTML tags copied.",
    copy: "Copy",
    livePreviews: "Live Previews",
    downloadZip: "Download Favicon ZIP",
  },
  id: {
    imageLoadFailed: "Gagal memuat gambar.",
    zipDownloaded: "Paket favicon berhasil diunduh sebagai ZIP.",
    zipFailed: "Gagal membuat file favicon.",
    title: "Generator Favicon & Ikon Aplikasi",
    uploadLogo: "Unggah Logo (opsional)",
    useTextInstead: "Gunakan Teks / Emoji",
    monogramLabel: "Monogram / Emoji (1–2 karakter)",
    bgColor: "Warna Latar",
    textColor: "Warna Teks",
    cornerRadius: (pct: number) => `Kelengkungan Sudut (${pct}%)`,
    htmlHeadTags: "Tag HTML Head",
    htmlCopied: "Tag HTML berhasil disalin.",
    copy: "Salin",
    livePreviews: "Pratinjau Langsung",
    downloadZip: "Unduh Favicon ZIP",
  },
} as const;

const EXPORT_SIZES = [
  { size: 16, name: "favicon-16x16.png" },
  { size: 32, name: "favicon-32x32.png" },
  { size: 48, name: "favicon-48x48.png" },
  { size: 180, name: "apple-touch-icon.png" },
  { size: 192, name: "android-chrome-192x192.png" },
  { size: 512, name: "android-chrome-512x512.png" },
];

const HTML_SNIPPET = `<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">`;

export function FaviconWorkspace() {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  const [text, setText] = useState("R");
  const [bgColor, setBgColor] = useState(BRAND_COLORS.lime);
  const [fgColor, setFgColor] = useState(BRAND_COLORS.ink);
  const [radiusPct, setRadiusPct] = useState(24);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const fileRef = useRef<HTMLInputElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const renderIconToCanvas = async (size: number): Promise<HTMLCanvasElement> => {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;

    const r = (radiusPct / 100) * (size / 2);
    ctx.beginPath();
    ctx.roundRect(0, 0, size, size, r);
    ctx.clip();

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, size, size);

    if (imageUrl) {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error(copy.imageLoadFailed));
        el.src = imageUrl;
      });
      const pad = size * 0.1;
      ctx.drawImage(img, pad, pad, size - pad * 2, size - pad * 2);
    } else {
      ctx.fillStyle = fgColor;
      ctx.font = `800 ${Math.round(size * 0.56)}px Manrope, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text.slice(0, 2) || "R", size / 2, size / 2 + size * 0.03);
    }
    return canvas;
  };

  useEffect(() => {
    let active = true;
    void renderIconToCanvas(128).then((canvas) => {
      if (active) setPreviewUrl(canvas.toDataURL("image/png"));
    });
    return () => {
      active = false;
    };
  });

  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  const handleDownloadZip = async () => {
    try {
      const files: { name: string; bytes: Uint8Array }[] = [];
      const icoEntries: { width: number; height: number; pngBytes: Uint8Array }[] = [];

      for (const spec of EXPORT_SIZES) {
        const canvas = await renderIconToCanvas(spec.size);
        const blob = await new Promise<Blob>((resolve) =>
          canvas.toBlob((b) => resolve(b!), "image/png")
        );
        const bytes = new Uint8Array(await blob.arrayBuffer());
        files.push({ name: spec.name, bytes });
        if (spec.size <= 48) {
          icoEntries.push({ width: spec.size, height: spec.size, pngBytes: bytes });
        }
      }

      files.push({ name: "favicon.ico", bytes: buildIcoFromPngs(icoEntries) });
      const manifest = JSON.stringify(
        {
          name: "App",
          short_name: "App",
          icons: [
            { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
            { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
          ],
          theme_color: bgColor,
          background_color: bgColor,
          display: "standalone",
        },
        null,
        2
      );
      files.push({ name: "site.webmanifest", bytes: new TextEncoder().encode(manifest) });

      const zip = createZip(files);
      downloadBlob(new Blob([zip], { type: "application/zip" }), "ramupod-favicons.zip");
      trackToolUsed("favicon-generator");
      showSnackbar(copy.zipDownloaded, "success");
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : copy.zipFailed, "error");
    }
  };

  return (
    <div className={s.shell}>
      <ToolHeader
        title={copy.title}
        toolSlug="favicon-generator"
        icon={<Shapes size={22} />}
      />

      <div className={s.grid}>
        <section className={s.card}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <ActionButton variant="secondary" onClick={() => fileRef.current?.click()}>
              <Upload size={14} /> {copy.uploadLogo}
            </ActionButton>
            {imageUrl && (
              <ActionButton
                variant="secondary"
                onClick={() => {
                  URL.revokeObjectURL(imageUrl);
                  setImageUrl(null);
                }}
              >
                {copy.useTextInstead}
              </ActionButton>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                if (imageUrl) URL.revokeObjectURL(imageUrl);
                setImageUrl(URL.createObjectURL(f));
              }
              e.target.value = "";
            }}
          />

          {!imageUrl && (
            <div className={s.field}>
              <label className={s.label}>{copy.monogramLabel}</label>
              <input
                className={s.input}
                maxLength={2}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div className={s.field}>
              <label className={s.label}>{copy.bgColor}</label>
              <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} />
            </div>
            {!imageUrl && (
              <div className={s.field}>
                <label className={s.label}>{copy.textColor}</label>
                <input type="color" value={fgColor} onChange={(e) => setFgColor(e.target.value)} />
              </div>
            )}
          </div>

          <div className={s.field}>
            <label className={s.label}>{copy.cornerRadius(radiusPct)}</label>
            <input
              type="range"
              min={0}
              max={100}
              value={radiusPct}
              onChange={(e) => setRadiusPct(Number(e.target.value))}
            />
          </div>

          <div className={s.field}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className={s.label}>{copy.htmlHeadTags}</span>
              <button
                type="button"
                className={s.input}
                style={{ width: "auto", padding: "4px 10px", cursor: "pointer" }}
                onClick={async () => {
                  await navigator.clipboard.writeText(HTML_SNIPPET);
                  showSnackbar(copy.htmlCopied, "success");
                }}
              >
                <Copy size={12} /> {copy.copy}
              </button>
            </div>
            <pre className={s.codeBox}>{HTML_SNIPPET}</pre>
          </div>
        </section>

        <section className={s.card}>
          <span className={s.label}>{copy.livePreviews}</span>
          <div className={s.previewGrid}>
            {previewUrl &&
              [16, 32, 48, 96].map((sz) => (
                <div key={sz} style={{ textAlign: "center" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt={`${sz}px`} width={sz} height={sz} />
                  <div style={{ fontSize: "0.7rem", color: "var(--muted)", marginTop: 4 }}>
                    {sz}px
                  </div>
                </div>
              ))}
          </div>

          <ActionButton variant="primary" onClick={() => void handleDownloadZip()}>
            <Download size={15} /> {copy.downloadZip}
          </ActionButton>
        </section>
      </div>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
