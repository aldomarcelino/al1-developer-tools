import { ArrowDown, Check } from "lucide-react";
import { ToolSearchTrigger } from "@/components/layout/tool-search-trigger";
import { brand } from "@/config/brand";
import styles from "../hero.module.css";
import { HeroArtwork } from "./hero-artwork";
import { SmartFileDrop } from "./smart-file-drop";

export function HeroSection() {
  const [lead, ...closing] = brand.tagline.split(/(?<=\.) /);

  return (
    <SmartFileDrop
      intro={
        <>
          <h1 id="home-title">
            {lead} <span className={styles.headlineAccent}>{closing.join(" ")}</span>
          </h1>
          <p className={styles.summary}>
            Edit and merge PDFs, resize and convert images, or format JSON right in your
            browser.
          </p>
          <div className={styles.heroLinks}>
            <a href="#tools" className="button primary">
              Browse All Tools <ArrowDown size={16} aria-hidden="true" />
            </a>
            <ToolSearchTrigger className={styles.searchTrigger} />
          </div>
          <p className={styles.heroNote}>
            <Check size={15} aria-hidden="true" /> Free to use. No account needed.
          </p>
        </>
      }
      artwork={<HeroArtwork />}
    />
  );
}
