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
        <div className={styles.heroContent}>
          <h1 id="home-title">
            <span data-mascot-zone="hero-title-line1">{t.home.heroLead}</span>{" "}
            <span className={styles.headlineAccent} data-mascot-zone="hero-title-line2">
              {t.home.heroClosing}
            </span>
          </h1>
          <p className={styles.summary} data-mascot-zone="hero-summary">
            {t.home.heroSummary}
          </p>
          <div className={styles.heroLinks}>
            <a
              href="#tools"
              className="button primary button-sweep button-sweep-green"
              data-mascot-zone="hero-cta"
            >
              {t.home.browseAllTools} <ArrowDown size={16} aria-hidden="true" />
            </a>
            <ToolSearchTrigger className={styles.searchTrigger} />
          </div>
          <p className={styles.heroNote} data-mascot-zone="hero-note">
            <Check size={15} aria-hidden="true" /> {t.home.freeNoAccount}
          </p>
        </div>
      }
      artwork={<HeroArtwork />}
    />
  );
}
