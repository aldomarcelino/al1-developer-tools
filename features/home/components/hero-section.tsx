import { ArrowDown, Check } from "lucide-react";
import { ToolSearchTrigger } from "@/components/layout/tool-search-trigger";
import { brand } from "@/config/brand";
import styles from "../hero.module.css";

export function HeroSection() {
  const [lead, ...closing] = brand.tagline.split(/(?<=\.) /);

  return (
    <section className={`page-width ${styles.hero}`} aria-labelledby="home-title">
      <h1 id="home-title">
        {lead} <span className={styles.headlineAccent}>{closing.join(" ")}</span>
      </h1>
      <p className={styles.summary}>
        Edit and merge PDFs, resize and convert images, or format JSON right in your
        browser.
      </p>
      <div className={styles.heroLinks}>
        <ToolSearchTrigger className={styles.searchTrigger} />
        <a href="#tools" className="button primary brand-primary">
          Browse All Tools <ArrowDown size={16} aria-hidden="true" />
        </a>
      </div>
      <p className={styles.heroNote}>
        <Check size={15} aria-hidden="true" /> Free to use. No account needed.
      </p>
    </section>
  );
}
