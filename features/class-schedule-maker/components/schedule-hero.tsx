"use client";

import React from "react";
import { FileUp, LayoutTemplate, Plus, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { ActionButton } from "@/components/ui/action-button";
import styles from "../styles.module.css";

interface ScheduleHeroProps {
  onCreateNew: () => void;
  onUseTemplate: () => void;
  onImport: () => void;
  onTryExample: () => void;
}

export function ScheduleHero({
  onCreateNew,
  onUseTemplate,
  onImport,
  onTryExample,
}: ScheduleHeroProps) {
  const { locale, t } = useI18n();
  const isId = locale === "id";

  return (
    <section className={`${styles.heroCard} ${styles.noPrint}`} aria-label={t.classScheduleMaker.heroAria}>
      <div className={styles.heroCopy}>
        <div className={styles.heroBadgeRow}>
          <span className={styles.heroPill}>
            <Sparkles size={13} aria-hidden="true" />
            {isId ? "Jadwal Kuliah & Sekolah" : "Timetable + Wallpaper Studio"}
          </span>
        </div>

        <h1 className={`tool-page-title ${styles.heroTitle}`}>
          {isId ? "Pembuat Jadwal Kuliah & Sekolah" : "Class Schedule Maker"}
        </h1>

        <p className={styles.heroDesc}>
          {isId
            ? "Buat jadwal kuliah atau sekolah yang rapi, estetik, dan mudah dibawa ke mana saja."
            : "Create a class schedule that looks good, keeps you organized, and fits your everyday life."}
        </p>

        <div className={styles.heroActions}>
          <ActionButton variant="primary" size="sm" onClick={onCreateNew}>
            <Plus size={15} />
            {isId ? "Buat Jadwal Baru" : "Create New Schedule"}
          </ActionButton>
          <ActionButton size="sm" onClick={onUseTemplate}>
            <LayoutTemplate size={15} />
            {isId ? "Pilih Template" : "Use a Template"}
          </ActionButton>
          <ActionButton size="sm" onClick={onImport}>
            <FileUp size={15} />
            {isId ? "Impor Jadwal" : "Import Schedule"}
          </ActionButton>
          <ActionButton size="sm" variant="ghost" onClick={onTryExample}>
            {isId ? "Coba Contoh Jadwal" : "Try Example Schedule"}
          </ActionButton>
        </div>
      </div>

      {/* Expressive Geometric Minimalism Composition */}
      <div className={styles.heroVisual} aria-hidden="true">
        <div className={styles.geoCircleOrange} />
        <div className={styles.geoCircleLilac} />

        <div className={styles.miniBoard}>
          <div className={styles.miniBlock} style={{ background: "var(--palette-orange)" }} />
          <div className={styles.miniBlock} style={{ background: "var(--palette-green)" }} />
          <div className={styles.miniBlock} style={{ background: "var(--palette-lime)" }} />
          <div className={styles.miniBlock} style={{ background: "var(--palette-lilac)", gridColumn: "span 2" }} />
          <div className={styles.miniBlock} style={{ background: "var(--palette-lilac)" }} />
          <div className={styles.miniBlock} style={{ background: "var(--palette-green)" }} />
          <div className={styles.miniBlock} style={{ background: "var(--palette-orange)", gridColumn: "span 2" }} />
        </div>

        <div className={styles.miniPhone}>
          <div className={styles.miniPhoneNotch} />
          <div className={styles.miniPhoneRow} style={{ background: "var(--palette-lime)" }} />
          <div className={styles.miniPhoneRow} style={{ background: "var(--palette-orange)" }} />
          <div className={styles.miniPhoneRow} style={{ background: "var(--palette-green)" }} />
          <div className={styles.miniPhoneRow} style={{ background: "var(--palette-lilac)" }} />
        </div>
      </div>
    </section>
  );
}
