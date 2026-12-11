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

interface BarcodeGuideProps {
  activeFormat: BarcodeFormatId;
  onUseFormat: (formatId: BarcodeFormatId) => void;
}

export function BarcodeGuide({ activeFormat, onUseFormat }: BarcodeGuideProps) {
  const { t } = useI18n();
  const c = t.barcodeGenerator.guide;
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
                  <img src={sampleSvgs[fmt.id]} alt={c.exampleAlt.replace("{name}", fmt.name)} />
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
