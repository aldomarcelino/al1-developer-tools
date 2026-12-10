"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { Camera, CheckCircle2, Printer, ShieldCheck, Sparkles, Upload } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { DropArea } from "@/components/ui/drop-area";
import { useI18n } from "@/lib/i18n/context";
import styles from "../studio.module.css";

interface LandingStageProps {
  onFiles: (files: File[]) => void;
  onOpenCamera: () => void;
  onTrySample: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}

const copyByLocale = {
  en: {
    illusFrame1: "Regular Photo",
    illusFrame2: "Change Background",
    illusFrame3: "Print-Ready Sheet",
    dropTitle: "Upload a portrait photo for your ID photo",
    dropDesc: "Supports JPG, PNG, WebP, and HEIC/HEIF from your gallery or camera.",
    dropHint: "All photos are processed locally in your browser — up to 30 MB per photo.",
    uploadBtn: "Upload Photo",
    takePhotoBtn: "Take Photo",
    trySampleBtn: "Try Sample Photo",
    heroAria: "Pas Foto Studio workflow overview",
    heroLead:
      "Turn ordinary portraits into official ID photos, swap background colors, adjust sizes, and print in minutes.",
    trustBadges: [
      { key: "device", label: "Processed on your device" },
      { key: "noreg", label: "No registration" },
      { key: "free", label: "Free to use" },
      { key: "print", label: "Print-ready" },
    ] as const,
    faqTitle: "Quick Guide to Pas Foto Studio",
    faqs: [
      {
        q: "How do I create an ID photo online here?",
        a: "Upload a portrait or take one with your camera, pick a size (such as 2x3, 3x4, or 4x6 cm), remove and replace the background color, then download a digital file or print-ready sheet.",
      },
      {
        q: "What is the difference between 4×6 cm and 4R paper?",
        a: "4×6 cm is the ID photo size (40×60 mm), while 4R is a photo print paper size (4×6 inches or ~10.16×15.24 cm) that can fit multiple ID photos on one sheet.",
      },
      {
        q: "Are my photos sent to a server?",
        a: "No. All image processing, background removal, color adjustments, and PDF generation run 100% in temporary browser memory without uploading photos anywhere.",
      },
      {
        q: "Are the photos guaranteed to pass CPNS or passport checks?",
        a: "Every institution has its own detailed rules (background color, face proportion, or lighting). Always verify official requirements before submitting or printing.",
      },
    ],
  },
  id: {
    illusFrame1: "Foto Biasa",
    illusFrame2: "Ganti Background",
    illusFrame3: "Lembar Siap Cetak",
    dropTitle: "Upload foto potret untuk dibuat pas foto",
    dropDesc: "Mendukung JPG, PNG, WebP, dan HEIC/HEIF dari galeri atau kamera.",
    dropHint: "Semua foto diproses lokal di browser — maksimal 30 MB per foto.",
    uploadBtn: "Upload Foto",
    takePhotoBtn: "Ambil Foto",
    trySampleBtn: "Coba Foto Contoh",
    heroAria: "Ringkasan alur Pas Foto Studio",
    heroLead:
      "Ubah foto biasa menjadi pas foto profesional, ganti warna background, atur ukuran, dan cetak dalam hitungan menit.",
    trustBadges: [
      { key: "device", label: "Diproses di perangkatmu" },
      { key: "noreg", label: "Tanpa registrasi" },
      { key: "free", label: "Gratis digunakan" },
      { key: "print", label: "Siap cetak" },
    ] as const,
    faqTitle: "Panduan Singkat Pas Foto Studio",
    faqs: [
      {
        q: "Bagaimana cara membuat pas foto online di sini?",
        a: "Unggah foto potret atau ambil lewat kamera, pilih ukuran (misalnya 2x3, 3x4, atau 4x6 cm), hapus lalu ganti warna background, dan unduh file digital atau lembar siap cetak.",
      },
      {
        q: "Apa perbedaan ukuran 4×6 cm dan kertas 4R?",
        a: "4×6 cm adalah ukuran pas foto (40×60 mm), sedangkan 4R adalah ukuran kertas cetak foto (4×6 inci atau sekitar 10,16×15,24 cm) yang dapat menampung beberapa pas foto sekaligus.",
      },
      {
        q: "Apakah foto saya dikirim ke server?",
        a: "Tidak. Seluruh pemrosesan gambar, penghapusan background, penyesuaian warna, hingga pembuatan PDF berjalan 100% di memori sementara browser tanpa mengunggah foto ke server.",
      },
      {
        q: "Apakah hasil foto dijamin diterima untuk CPNS atau paspor?",
        a: "Setiap instansi memiliki aturan detail tersendiri (warna background, proporsi wajah, atau ketentuan pencahayaan). Selalu periksa syarat resmi instansi tujuan sebelum mengirim atau mencetak.",
      },
    ],
  },
} as const;

function StudioHeroIllustration({
  frame1,
  frame2,
  frame3,
}: {
  frame1: string;
  frame2: string;
  frame3: string;
}) {
  return (
    <svg
      viewBox="0 0 380 210"
      style={{ width: "100%", height: "auto", display: "block" }}
      fill="none"
      aria-hidden="true"
    >
      {/* Frame 1: Ordinary Portrait */}
      <rect
        x="10"
        y="26"
        width="92"
        height="124"
        rx="14"
        fill="var(--palette-lilac)"
        stroke="var(--ink)"
        strokeWidth="2.2"
      />
      <circle cx="56" cy="74" r="20" fill="var(--palette-orange)" stroke="var(--ink)" strokeWidth="2" />
      <path d="M26 140 C26 112, 86 112, 86 140" fill="var(--palette-lilac)" stroke="var(--ink)" strokeWidth="2" />
      <text x="56" y="172" textAnchor="middle" fill="currentColor" fontSize="11" fontWeight="700">
        {frame1}
      </text>

      {/* Arrow 1 */}
      <path d="M110 88 H134" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M128 82 L135 88 L128 94" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

      {/* Frame 2: Solid Red ID Portrait */}
      <rect
        x="144"
        y="18"
        width="96"
        height="132"
        rx="14"
        fill="var(--error)"
        stroke="var(--ink)"
        strokeWidth="2.4"
      />
      <circle cx="192" cy="70" r="22" fill="var(--palette-orange)" stroke="var(--ink)" strokeWidth="2" />
      <path d="M160 140 C160 108, 224 108, 224 140" fill="var(--ink)" stroke="var(--ink)" strokeWidth="2" />
      <text x="192" y="172" textAnchor="middle" fill="currentColor" fontSize="11" fontWeight="700">
        {frame2}
      </text>

      {/* Arrow 2 */}
      <path d="M248 88 H272" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M266 82 L273 88 L266 94" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

      {/* Frame 3: Print Sheet 4R */}
      <rect
        x="282"
        y="22"
        width="88"
        height="128"
        rx="12"
        fill={BRAND_COLORS.surface}
        stroke="var(--ink)"
        strokeWidth="2.2"
      />
      <rect x="292" y="34" width="30" height="42" rx="4" fill="var(--palette-lilac)" stroke="var(--ink)" strokeWidth="1.5" />
      <rect x="330" y="34" width="30" height="42" rx="4" fill="var(--palette-lilac)" stroke="var(--ink)" strokeWidth="1.5" />
      <rect x="292" y="84" width="30" height="42" rx="4" fill="var(--palette-lilac)" stroke="var(--ink)" strokeWidth="1.5" />
      <rect x="330" y="84" width="30" height="42" rx="4" fill="var(--palette-lilac)" stroke="var(--ink)" strokeWidth="1.5" />
      <text x="326" y="172" textAnchor="middle" fill="currentColor" fontSize="11" fontWeight="700">
        {frame3}
      </text>
    </svg>
  );
}

export function LandingStage({
  onFiles,
  onOpenCamera,
  onTrySample,
  fileInputRef,
}: LandingStageProps) {
  const { locale } = useI18n();
  const c = copyByLocale[locale];

  return (
    <>
      <div className={styles.landingGrid}>
        <DropArea
          variant="stacked"
          iconTone="lime"
          icon={<Upload size={24} />}
          title={c.dropTitle}
          description={c.dropDesc}
          hint={c.dropHint}
          accept=".jpg,.jpeg,.png,.webp,.heic,.heif,image/*"
          fileKind="image"
          multiple
          inputRef={fileInputRef}
          buttonLabel={c.uploadBtn}
          buttonVariant="primary"
          onFiles={onFiles}
          actions={
            <>
              <ActionButton variant="secondary" onClick={onOpenCamera}>
                <Camera size={15} /> {c.takePhotoBtn}
              </ActionButton>
              <ActionButton variant="secondary" onClick={onTrySample}>
                <Sparkles size={15} /> {c.trySampleBtn}
              </ActionButton>
            </>
          }
        />

        <section className={styles.heroCard} aria-label={c.heroAria}>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <p className={styles.heroLead}>{c.heroLead}</p>
            <StudioHeroIllustration
              frame1={c.illusFrame1}
              frame2={c.illusFrame2}
              frame3={c.illusFrame3}
            />
          </div>

          <div className={styles.trustRow}>
            {c.trustBadges.map((badge) => (
              <span key={badge.key} className={styles.trustPill}>
                {badge.key === "print" ? (
                  <Printer size={13} />
                ) : badge.key === "device" ? (
                  <ShieldCheck size={13} />
                ) : (
                  <CheckCircle2 size={13} />
                )}
                {badge.label}
              </span>
            ))}
          </div>
        </section>
      </div>

      <section style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
          {c.faqTitle}
        </h2>
        <div className={styles.faqGrid}>
          {c.faqs.map((item) => (
            <article key={item.q} className={styles.faqCard}>
              <h3 style={{ margin: "0 0 6px", fontSize: 14, fontWeight: 800 }}>{item.q}</h3>
              <p className={styles.hintText}>{item.a}</p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
