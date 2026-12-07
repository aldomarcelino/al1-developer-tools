"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { categoryCopy } from "@/config/tools";
import { toolCategories } from "@/config/tool-categories";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { useI18n } from "@/lib/i18n/context";
import styles from "../discovery.module.css";

const toolCount = toolCategories.reduce(
  (total, category) => total + category.tools.length,
  0
);

export function ToolDiscovery() {
  const { locale, t } = useI18n();
  const subtitle = t.home.discovery.subtitleTemplate
    .replace("{count}", String(toolCount))
    .replace("{categories}", String(toolCategories.length));

  return (
    <section
      id="tools"
      tabIndex={-1}
      className={styles.directory}
      aria-labelledby="categories-title"
    >
      <div className="page-width">
        <header className={styles.directoryHeading}>
          <h2 id="categories-title">{t.home.discovery.title}</h2>
          <p>{subtitle}</p>
        </header>
        <ul className={styles.categoryGrid} aria-label={t.categories.allCategories}>
          {toolCategories.map((category) => categoryCopy(category, locale)).map(({ slug, icon, filterLabel, tools }) => (
            <li key={slug}>
              <Link
                href={`/categories/${slug}`}
                prefetch={false}
                className={styles.categoryLink}
              >
                <span className={styles.categoryIcon} aria-hidden="true">
                  <ToolIcon name={icon} size={20} />
                </span>
                <span className={styles.categoryLabel}>{filterLabel}</span>
                <span className={styles.categoryCount} data-empty={tools.length === 0}>
                  <span className="sr-only">, </span>
                  {tools.length}
                  <span className="sr-only">
                    {" "}
                    {tools.length === 1 ? t.common.tool : t.common.tools}
                  </span>
                </span>
                <ChevronRight size={17} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
