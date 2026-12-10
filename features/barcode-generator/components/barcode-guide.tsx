/* eslint-disable @next/next/no-img-element -- Local SVG data URLs stay in browser. */
"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  BARCODE_CATEGORY_LABELS,
  BARCODE_FORMATS,
  type BarcodeCategory,
  type BarcodeFormatId,
} from "../lib/formats";
import { DEFAULT_BARCODE_APPEARANCE, renderBarcodeSvg } from "../lib/render";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    guideAria: "Barcode Format Guide",
    guideTitle: "Barcode Format Guide",
    filterAria: "Filter formats by category",
    allCount: "All (11)",
    exampleAlt: (name: string) => `${name} example barcode`,
    charsLabel: "Chars:",
    lengthLabel: "Length:",
    checksumLabel: "Checksum:",
    useCasesLabel: "Use cases:",
    currentlySelected: "Currently Selected",
    useThisFormat: "Use This Format",
    faqTitle: "Frequently Asked Questions",
    faq1Q: "What is a barcode?",
    faq1A:
      "A barcode is a machine-readable pattern of parallel bars and spaces (1D) that encodes letters or numbers so laser or camera scanners can read SKUs, prices, and tracking IDs instantly without manual typing.",
    faq2Q: "How to create a barcode?",
    faq2A:
      "Choose a format (CODE 128 is best for general text and SKUs), type your value, adjust size or colors if needed, and download as SVG, PNG, JPEG, or PDF. For multiple items, switch to Bulk Generate.",
    faq3Q: "Which barcode format should I use?",
    faq3A_1: "Use ",
    faq3A_2: " for internal SKUs, inventory, and shipping labels; ",
    faq3A_3: " (international) or ",
    faq3A_4: " (North America) for retail products; and ",
    faq3A_5: " for outer shipping cartons.",
    faq4Q: "What is the difference between a barcode and a QR code?",
    faq4A_1:
      "1D barcodes store short IDs like product numbers horizontally. 2D QR codes store URLs, Wi-Fi credentials, or paragraphs in a square grid. Need a 2D code? Try our ",
    faq4A_link: "QR Code Generator",
    faq5Q: "Can I create barcodes for my products?",
    faq5A_1:
      "Yes. For internal store inventory, warehouse shelves, or local POS systems, CODE 128 or CODE 39 works immediately. You can also generate matching invoices with our ",
    faq5A_link: "Invoice Generator",
    faq6Q: "How do I print barcode labels?",
    faq6A_1: "Switch to the ",
    faq6A_bold1: "Print Labels",
    faq6A_2:
      " tab, pick A4, US Letter, or a thermal label size, enter your product details, and export a PDF or print directly at ",
    faq6A_bold2: "100% scale",
    faq6A_3: " (disable Fit to Page).",
    faq7Q: "Do I need GS1 registration?",
    faq7A:
      "Generating an EAN-13, UPC-A, or ITF-14 barcode here validates its structure and check digit, but it does not register a product with GS1. Official retail marketplaces and supermarkets require an officially licensed GS1 GTIN.",
  },
  id: {
    guideAria: "Panduan Format Barcode",
    guideTitle: "Panduan Format Barcode",
    filterAria: "Filter format berdasarkan kategori",
    allCount: "Semua (11)",
    exampleAlt: (name: string) => `Contoh barcode ${name}`,
    charsLabel: "Karakter:",
    lengthLabel: "Panjang:",
    checksumLabel: "Checksum:",
    useCasesLabel: "Kegunaan:",
    currentlySelected: "Sedang Dipilih",
    useThisFormat: "Gunakan Format Ini",
    faqTitle: "Pertanyaan yang Sering Diajukan",
    faq1Q: "Apa itu barcode?",
    faq1A:
      "Barcode adalah pola garis dan spasi sejajar (1D) yang dapat dibaca mesin untuk menyandikan huruf atau angka, sehingga pemindai laser maupun kamera bisa membaca SKU, harga, dan ID pelacakan secara instan tanpa mengetik manual.",
    faq2Q: "Bagaimana cara membuat barcode?",
    faq2A:
      "Pilih format (CODE 128 paling cocok untuk teks umum dan SKU), ketik nilainya, sesuaikan ukuran atau warna bila perlu, lalu unduh sebagai SVG, PNG, JPEG, atau PDF. Untuk banyak item sekaligus, pindah ke tab Buat Massal.",
    faq3Q: "Format barcode mana yang harus saya pilih?",
    faq3A_1: "Gunakan ",
    faq3A_2: " untuk SKU internal, inventaris, dan label pengiriman; ",
    faq3A_3: " (internasional) atau ",
    faq3A_4: " (Amerika Utara) untuk produk ritel; dan ",
    faq3A_5: " untuk kardus pengiriman luar.",
    faq4Q: "Apa perbedaan barcode dan kode QR?",
    faq4A_1:
      "Barcode 1D menyimpan ID pendek seperti nomor produk secara horizontal. Kode QR 2D menyimpan URL, kredensial Wi-Fi, atau paragraf dalam kisi persegi. Butuh kode 2D? Coba ",
    faq4A_link: "Generator Kode QR",
    faq5Q: "Bisakah saya membuat barcode untuk produk saya sendiri?",
    faq5A_1:
      "Ya. Untuk inventaris toko, rak gudang, atau sistem kasir (POS) lokal, CODE 128 atau CODE 39 langsung siap pakai. Anda juga bisa membuat invoice yang sesuai dengan ",
    faq5A_link: "Generator Invoice",
    faq6Q: "Bagaimana cara mencetak label barcode?",
    faq6A_1: "Buka tab ",
    faq6A_bold1: "Cetak Label",
    faq6A_2:
      ", pilih ukuran A4, US Letter, atau label termal, isi detail produk, lalu ekspor ke PDF atau cetak langsung pada ",
    faq6A_bold2: "skala 100%",
    faq6A_3: " (matikan opsi Fit to Page).",
    faq7Q: "Apakah saya perlu registrasi GS1?",
    faq7A:
      "Membuat barcode EAN-13, UPC-A, atau ITF-14 di sini memvalidasi struktur serta digit pemeriksanya, tetapi tidak mendaftarkan produk ke GS1. Marketplace ritel resmi dan supermarket umumnya mewajibkan GTIN berlisensi resmi dari GS1.",
  },
} as const;

interface BarcodeGuideProps {
  activeFormat: BarcodeFormatId;
  onUseFormat: (formatId: BarcodeFormatId) => void;
}

export function BarcodeGuide({ activeFormat, onUseFormat }: BarcodeGuideProps) {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [categoryFilter, setCategoryFilter] = useState<BarcodeCategory | "all">("all");

  const visibleFormats = useMemo(
    () =>
      categoryFilter === "all"
        ? BARCODE_FORMATS
        : BARCODE_FORMATS.filter((f) => f.category === categoryFilter),
    [categoryFilter]
  );

  const sampleSvgs = useMemo(() => {
    const map: Record<string, string> = {};
    for (const fmt of BARCODE_FORMATS) {
      const rendered = renderBarcodeSvg(fmt.id, fmt.example, {
        ...DEFAULT_BARCODE_APPEARANCE,
        barWidth: 1,
        height: 8,
        quietZone: 4,
        fontSize: 8,
      });
      if (!("error" in rendered)) {
        map[fmt.id] = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(rendered.svg)}`;
      }
    }
    return map;
  }, []);

  return (
    <section className={`${styles.guideSection} ${styles.noPrint}`} aria-label={c.guideAria}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          <span className={styles.geometricAccent} aria-hidden="true" />
          {c.guideTitle}
        </h2>
        <div className={styles.categoryPills} role="group" aria-label={c.filterAria}>
          <button
            type="button"
            className={`${styles.categoryPill} ${categoryFilter === "all" ? styles.categoryPillActive : ""}`}
            onClick={() => setCategoryFilter("all")}
          >
            {c.allCount}
          </button>
          {(Object.keys(BARCODE_CATEGORY_LABELS) as BarcodeCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              className={`${styles.categoryPill} ${categoryFilter === cat ? styles.categoryPillActive : ""}`}
              onClick={() => setCategoryFilter(cat)}
            >
              {BARCODE_CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.guideGrid}>
        {visibleFormats.map((fmt) => {
          const isCurrent = fmt.id === activeFormat;
          return (
            <article key={fmt.id} className={styles.guideCard}>
              <div className={styles.formatInfoTitle}>
                <span>{fmt.name}</span>
                <span className={styles.formatBadge}>{BARCODE_CATEGORY_LABELS[fmt.category]}</span>
              </div>

              {sampleSvgs[fmt.id] && (
                <div className={styles.guideBarcodeBox}>
                  <img src={sampleSvgs[fmt.id]} alt={c.exampleAlt(fmt.name)} />
                </div>
              )}

              <p className={styles.formatInfoDesc}>{fmt.description}</p>

              <div className={styles.formatMetaRow}>
                <span>
                  <strong>{c.charsLabel}</strong> {fmt.supportedChars}
                </span>
              </div>
              <div className={styles.formatMetaRow}>
                <span>
                  <strong>{c.lengthLabel}</strong> {fmt.lengthRule}
                </span>
              </div>
              <div className={styles.formatMetaRow}>
                <span>
                  <strong>{c.checksumLabel}</strong> {fmt.checksumInfo}
                </span>
              </div>
              <div className={styles.formatMetaRow}>
                <span>
                  <strong>{c.useCasesLabel}</strong> {fmt.useCase}
                </span>
              </div>

              <div style={{ marginTop: "auto", paddingTop: "6px" }}>
                <ActionButton
                  size="sm"
                  variant={isCurrent ? "primary" : "secondary"}
                  onClick={() => onUseFormat(fmt.id)}
                >
                  {isCurrent ? c.currentlySelected : c.useThisFormat}
                  <ArrowUpRight size={14} />
                </ActionButton>
              </div>
            </article>
          );
        })}
      </div>

      {/* Educational Content / FAQ */}
      <div className={styles.panelHeader} style={{ marginTop: "12px" }}>
        <h2 className={styles.panelTitle}>
          <span className={styles.geometricAccent} aria-hidden="true" />
          {c.faqTitle}
        </h2>
      </div>

      <div className={styles.faqGrid}>
        <article className={styles.faqCard}>
          <h3>{c.faq1Q}</h3>
          <p>{c.faq1A}</p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.faq2Q}</h3>
          <p>{c.faq2A}</p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.faq3Q}</h3>
          <p>
            {c.faq3A_1}
            <strong>CODE 128</strong>
            {c.faq3A_2}
            <strong>EAN-13</strong>
            {c.faq3A_3}
            <strong>UPC-A</strong>
            {c.faq3A_4}
            <strong>ITF-14</strong>
            {c.faq3A_5}
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.faq4Q}</h3>
          <p>
            {c.faq4A_1}
            <Link href="/tools/qr-code-generator">{c.faq4A_link}</Link>.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.faq5Q}</h3>
          <p>
            {c.faq5A_1}
            <Link href="/tools/invoice-generator">{c.faq5A_link}</Link>.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.faq6Q}</h3>
          <p>
            {c.faq6A_1}
            <strong>{c.faq6A_bold1}</strong>
            {c.faq6A_2}
            <strong>{c.faq6A_bold2}</strong>
            {c.faq6A_3}
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>{c.faq7Q}</h3>
          <p>{c.faq7A}</p>
        </article>
      </div>
    </section>
  );
}
