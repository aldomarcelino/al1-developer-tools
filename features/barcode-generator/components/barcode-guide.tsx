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
import styles from "../styles.module.css";

interface BarcodeGuideProps {
  activeFormat: BarcodeFormatId;
  onUseFormat: (formatId: BarcodeFormatId) => void;
}

export function BarcodeGuide({ activeFormat, onUseFormat }: BarcodeGuideProps) {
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
    <section className={`${styles.guideSection} ${styles.noPrint}`} aria-label="Barcode Format Guide">
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          <span className={styles.geometricAccent} aria-hidden="true" />
          Barcode Format Guide
        </h2>
        <div className={styles.categoryPills} role="group" aria-label="Filter formats by category">
          <button
            type="button"
            className={`${styles.categoryPill} ${categoryFilter === "all" ? styles.categoryPillActive : ""}`}
            onClick={() => setCategoryFilter("all")}
          >
            All (11)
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
                  <img src={sampleSvgs[fmt.id]} alt={`${fmt.name} example barcode`} />
                </div>
              )}

              <p className={styles.formatInfoDesc}>{fmt.description}</p>

              <div className={styles.formatMetaRow}>
                <span>
                  <strong>Chars:</strong> {fmt.supportedChars}
                </span>
              </div>
              <div className={styles.formatMetaRow}>
                <span>
                  <strong>Length:</strong> {fmt.lengthRule}
                </span>
              </div>
              <div className={styles.formatMetaRow}>
                <span>
                  <strong>Checksum:</strong> {fmt.checksumInfo}
                </span>
              </div>
              <div className={styles.formatMetaRow}>
                <span>
                  <strong>Use cases:</strong> {fmt.useCase}
                </span>
              </div>

              <div style={{ marginTop: "auto", paddingTop: "6px" }}>
                <ActionButton
                  size="sm"
                  variant={isCurrent ? "primary" : "secondary"}
                  onClick={() => onUseFormat(fmt.id)}
                >
                  {isCurrent ? "Currently Selected" : "Use This Format"}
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
          Frequently Asked Questions
        </h2>
      </div>

      <div className={styles.faqGrid}>
        <article className={styles.faqCard}>
          <h3>What is a barcode?</h3>
          <p>
            A barcode is a machine-readable pattern of parallel bars and spaces (1D) that encodes
            letters or numbers so laser or camera scanners can read SKUs, prices, and tracking IDs
            instantly without manual typing.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>How to create a barcode?</h3>
          <p>
            Choose a format (CODE 128 is best for general text and SKUs), type your value, adjust
            size or colors if needed, and download as SVG, PNG, JPEG, or PDF. For multiple items,
            switch to Bulk Generate.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>Which barcode format should I use?</h3>
          <p>
            Use <strong>CODE 128</strong> for internal SKUs, inventory, and shipping labels;{" "}
            <strong>EAN-13</strong> (international) or <strong>UPC-A</strong> (North America) for
            retail products; and <strong>ITF-14</strong> for outer shipping cartons.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>What is the difference between a barcode and a QR code?</h3>
          <p>
            1D barcodes store short IDs like product numbers horizontally. 2D QR codes store URLs,
            Wi-Fi credentials, or paragraphs in a square grid. Need a 2D code? Try our{" "}
            <Link href="/tools/qr-code-generator">QR Code Generator</Link>.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>Can I create barcodes for my products?</h3>
          <p>
            Yes. For internal store inventory, warehouse shelves, or local POS systems, CODE 128 or
            CODE 39 works immediately. You can also generate matching invoices with our{" "}
            <Link href="/tools/invoice-generator">Invoice Generator</Link>.
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>How do I print barcode labels?</h3>
          <p>
            Switch to the <strong>Print Labels</strong> tab, pick A4, US Letter, or a thermal label
            size, enter your product details, and export a PDF or print directly at{" "}
            <strong>100% scale</strong> (disable Fit to Page).
          </p>
        </article>

        <article className={styles.faqCard}>
          <h3>Do I need GS1 registration?</h3>
          <p>
            Generating an EAN-13, UPC-A, or ITF-14 barcode here validates its structure and check
            digit, but it does not register a product with GS1. Official retail marketplaces and
            supermarkets require an officially licensed GS1 GTIN.
          </p>
        </article>
      </div>
    </section>
  );
}
