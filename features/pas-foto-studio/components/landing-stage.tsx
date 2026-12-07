"use client";

import { Camera, CheckCircle2, Printer, ShieldCheck, Sparkles, Upload } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { DropArea } from "@/components/ui/drop-area";
import styles from "../studio.module.css";

interface LandingStageProps {
  onFiles: (files: File[]) => void;
  onOpenCamera: () => void;
  onTrySample: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}

const TRUST_BADGES = [
  "Diproses di perangkatmu",
  "Tanpa registrasi",
  "Gratis digunakan",
  "Siap cetak",
];

const FAQS = [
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
];

function StudioHeroIllustration() {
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
        fill="#CBD5E1"
        stroke="#191A15"
        strokeWidth="2.2"
      />
      <circle cx="56" cy="74" r="20" fill="#E4AA82" stroke="#191A15" strokeWidth="2" />
      <path d="M26 140 C26 112, 86 112, 86 140" fill="#475569" stroke="#191A15" strokeWidth="2" />
      <text x="56" y="172" textAnchor="middle" fill="currentColor" fontSize="11" fontWeight="700">
        Foto Biasa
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
        fill="#DB1514"
        stroke="#191A15"
        strokeWidth="2.4"
      />
      <circle cx="192" cy="70" r="22" fill="#E4AA82" stroke="#191A15" strokeWidth="2" />
      <path d="M160 140 C160 108, 224 108, 224 140" fill="#1E293B" stroke="#191A15" strokeWidth="2" />
      <text x="192" y="172" textAnchor="middle" fill="currentColor" fontSize="11" fontWeight="700">
        Ganti Background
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
        fill="#FFFFFF"
        stroke="#191A15"
        strokeWidth="2.2"
      />
      <rect x="292" y="34" width="30" height="42" rx="4" fill="#0090FF" stroke="#191A15" strokeWidth="1.5" />
      <rect x="330" y="34" width="30" height="42" rx="4" fill="#0090FF" stroke="#191A15" strokeWidth="1.5" />
      <rect x="292" y="84" width="30" height="42" rx="4" fill="#0090FF" stroke="#191A15" strokeWidth="1.5" />
      <rect x="330" y="84" width="30" height="42" rx="4" fill="#0090FF" stroke="#191A15" strokeWidth="1.5" />
      <text x="326" y="172" textAnchor="middle" fill="currentColor" fontSize="11" fontWeight="700">
        Lembar Siap Cetak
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
  return (
    <>
      <div className={styles.landingGrid}>
        <DropArea
          variant="stacked"
          iconTone="lime"
          icon={<Upload size={24} />}
          title="Upload foto potret untuk dibuat pas foto"
          description="Mendukung JPG, PNG, WebP, dan HEIC/HEIF dari galeri atau kamera."
          hint="Semua foto diproses lokal di browser — maksimal 30 MB per foto."
          accept=".jpg,.jpeg,.png,.webp,.heic,.heif,image/*"
          fileKind="image"
          multiple
          inputRef={fileInputRef}
          buttonLabel="Upload Foto"
          buttonVariant="primary"
          onFiles={onFiles}
          actions={
            <>
              <ActionButton variant="secondary" onClick={onOpenCamera}>
                <Camera size={15} /> Ambil Foto
              </ActionButton>
              <ActionButton variant="secondary" onClick={onTrySample}>
                <Sparkles size={15} /> Coba Foto Contoh
              </ActionButton>
            </>
          }
        />

        <section className={styles.heroCard} aria-label="Ringkasan alur Pas Foto Studio">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <p className={styles.heroLead}>
              Ubah foto biasa menjadi pas foto profesional, ganti warna background, atur
              ukuran, dan cetak dalam hitungan menit.
            </p>
            <StudioHeroIllustration />
          </div>

          <div className={styles.trustRow}>
            {TRUST_BADGES.map((label) => (
              <span key={label} className={styles.trustPill}>
                {label === "Siap cetak" ? (
                  <Printer size={13} />
                ) : label === "Diproses di perangkatmu" ? (
                  <ShieldCheck size={13} />
                ) : (
                  <CheckCircle2 size={13} />
                )}
                {label}
              </span>
            ))}
          </div>
        </section>
      </div>

      <section style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
          Panduan Singkat Pas Foto Studio
        </h2>
        <div className={styles.faqGrid}>
          {FAQS.map((item) => (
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
