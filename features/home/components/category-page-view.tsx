"use client";

import Link from "next/link";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { categoryCopy } from "@/config/tools";
import { toolCategories } from "@/config/tool-categories";

type ToolCategoryGroup = (typeof toolCategories)[number];
import { ToolIcon } from "@/components/cummon/tool-icon";
import { ToolCard } from "@/features/home/components/tool-card";
import { WebhookPreviewCard } from "@/features/home/components/webhook-preview-card";
import { useI18n } from "@/lib/i18n/context";
import homeStyles from "@/features/home/styles.module.css";
import styles from "@/features/home/categories.module.css";

export function CategoryPageView({ category }: { category: ToolCategoryGroup }) {
  const { locale, t } = useI18n();
  const copy = categoryCopy(category, locale);
  const count = category.tools.length;

  return (
    <div className={`${homeStyles.scope} ${styles.page}`}>
      <header className={`page-width ${styles.intro}`}>
        <Link href="/#tools" className={styles.back}>
          <ArrowLeft size={15} aria-hidden="true" /> {t.categories.allCategories}
        </Link>
        <div className={styles.heroCard}>
          <div className={styles.badgeRow}>
            <span className={styles.badge}>
              <span className={styles.badgeIcon} aria-hidden="true">
                <ToolIcon name={category.icon} size={14} />
              </span>
              {copy.filterLabel}
            </span>
            <span className={styles.countPill}>
              {count} {count === 1 ? t.common.tool : t.common.tools}
            </span>
          </div>
          <h1>{copy.title}</h1>
          <p className={styles.description}>{copy.description}</p>
          <details key={category.slug} className={styles.categoryMenu}>
            <summary className={styles.categoryToggle}>
              {t.categories.browseOther} <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <nav className={styles.switcher} aria-label={t.categories.browseOther}>
              {toolCategories.map((item) => {
                const active = item.slug === category.slug;
                return (
                  <Link
                    key={item.slug}
                    href={`/categories/${item.slug}`}
                    prefetch={false}
                    aria-current={active ? "page" : undefined}
                    className={styles.switcherPill}
                  >
                    {categoryCopy(item, locale).filterLabel}
                  </Link>
                );
              })}
            </nav>
          </details>
        </div>
      </header>
      <section
        className={`tool-discovery ${styles.results}`}
        aria-labelledby="category-tools-title"
      >
        <div className="page-width">
          <div className="section-top">
            <div>
              <h2 id="category-tools-title">
                {count > 0 ? t.categories.chooseTool : t.categories.comingSoon}
              </h2>
              <p>
                {count > 0 ? t.categories.chooseToolDesc : t.categories.emptyCategoryDesc}
              </p>
            </div>
          </div>
          <div className={`tool-grid ${styles.toolGrid}`}>
            {category.tools.map((tool) => (
              <ToolCard key={tool.slug} tool={tool} />
            ))}
          </div>
          {category.slug === "developer" && <WebhookPreviewCard />}
        </div>
      </section>
      <div className={`page-width ${styles.footer}`}>
        <Link href="/#tools" className={styles.back}>
          <ArrowLeft size={15} aria-hidden="true" /> {t.categories.browseAllCategories}
        </Link>
      </div>
    </div>
  );
}
