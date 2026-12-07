"use client";

import { ArrowDown, Check } from "lucide-react";
import { ToolSearchTrigger } from "@/components/layout/tool-search-trigger";
import { useI18n } from "@/lib/i18n/context";
import styles from "../hero.module.css";
import { HeroArtwork } from "./hero-artwork";
import { SmartFileDrop } from "./smart-file-drop";

export function HeroSection() {
  const { t } = useI18n();

  return (
    <SmartFileDrop
      intro={
        <>
          <h1 id="home-title">
            {t.home.heroLead}{" "}
            <span className={styles.headlineAccent}>{t.home.heroClosing}</span>
          </h1>
          <p className={styles.summary}>{t.home.heroSummary}</p>
          <div className={styles.heroLinks}>
            <a href="#tools" className="button primary">
              {t.home.browseAllTools} <ArrowDown size={16} aria-hidden="true" />
            </a>
            <ToolSearchTrigger className={styles.searchTrigger} />
          </div>
          <p className={styles.heroNote}>
            <Check size={15} aria-hidden="true" /> {t.home.freeNoAccount}
          </p>
        </>
      }
      artwork={<HeroArtwork />}
    />
  );
}
