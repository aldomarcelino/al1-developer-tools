import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { toolCategories } from "@/config/tool-categories";
import { ToolIcon } from "@/components/cummon/tool-icon";
import styles from "../categories.module.css";

export function ToolDiscovery() {
  const toolCount = toolCategories.reduce(
    (count, category) => count + category.tools.length,
    0
  );
  return (
    <section id="tools" className="tool-discovery" aria-labelledby="categories-title">
      <div className="page-width">
        <div className="section-top">
          <div>
            <h2 id="categories-title">Good tools. Clear head.</h2>
            <p>Choose a category. Find the right tool for your task.</p>
          </div>
          <span className="tool-total">
            {toolCount} tools · {toolCategories.length} categories
          </span>
        </div>
        <div className={styles.categoryGrid}>
          {toolCategories.map((category) => (
            <Link
              key={category.slug}
              href={`/categories/${category.slug}`}
              className={styles.categoryCard}
            >
              <span className={styles.icon} aria-hidden="true">
                <ToolIcon name={category.icon} size={25} />
              </span>
              <div className={styles.cardContent}>
                <h3>{category.cardTitle}</h3>
                <p>{category.description}</p>
                <div className={styles.cardBottom}>
                  <span className={styles.toolCount}>
                    {category.tools.length} {category.tools.length === 1 ? "tool" : "tools"}
                  </span>
                  <span className={styles.cardAction}>
                    Explore <ArrowUpRight size={15} aria-hidden="true" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
