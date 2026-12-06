import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { toolCategories } from "@/config/tool-categories";
import { ToolIcon } from "@/components/cummon/tool-icon";
import styles from "../discovery.module.css";

const toolCount = toolCategories.reduce(
  (total, category) => total + category.tools.length,
  0
);

export function ToolDiscovery() {
  return (
    <section
      id="tools"
      tabIndex={-1}
      className={styles.directory}
      aria-labelledby="categories-title"
    >
      <div className="page-width">
        <header className={styles.directoryHeading}>
          <h2 id="categories-title">All Tools</h2>
          <p>
            {toolCount} tools across {toolCategories.length} categories
          </p>
        </header>
        <ul className={styles.categoryGrid} aria-label="Tool categories">
          {toolCategories.map(({ slug, icon, filterLabel, tools }) => (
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
                    {tools.length === 1 ? "tool" : "tools"}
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
