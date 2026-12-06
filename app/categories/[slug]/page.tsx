import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { toolCategories, findToolCategory } from "@/config/tool-categories";
import { pageMetadata } from "@/lib/seo/metadata";
import { CategoryStructuredData } from "@/components/cummon/structured-data";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { ToolCard } from "@/features/home/components/tool-card";
import { WebhookPreviewCard } from "@/features/home/components/webhook-preview-card";
import homeStyles from "@/features/home/styles.module.css";
import styles from "@/features/home/categories.module.css";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return toolCategories.map(({ slug }) => ({ slug }));
}
export async function generateMetadata({ params }: Props) {
  const category = findToolCategory((await params).slug);
  if (!category) notFound();
  return pageMetadata(
    category.title,
    category.description,
    `/categories/${category.slug}`,
    category.tools.length > 0
  );
}
export default async function CategoryPage({ params }: Props) {
  const category = findToolCategory((await params).slug);
  if (!category) notFound();
  const count = category.tools.length;
  return (
    <div className={`${homeStyles.scope} ${styles.page}`}>
      {count > 0 && <CategoryStructuredData category={category} />}
      <header className={`page-width ${styles.intro}`}>
        <Link href="/#tools" className={styles.back}>
          <ArrowLeft size={15} /> All categories
        </Link>
        <div className={styles.heroCard}>
          <div className={styles.badgeRow}>
            <span className={styles.badge}>
              <ToolIcon name={category.icon} size={14} />
              {category.filterLabel}
            </span>
            <span className={styles.countPill}>
              {count} {count === 1 ? "tool" : "tools"}
            </span>
          </div>
          <h1>{category.title}</h1>
          <p className={styles.description}>{category.description}</p>
          <nav className={styles.switcher} aria-label="Browse other categories">
            {toolCategories.map((item) => {
              const active = item.slug === category.slug;
              return (
                <Link
                  key={item.slug}
                  href={`/categories/${item.slug}`}
                  prefetch={false}
                  aria-current={active ? "page" : undefined}
                  className={`${styles.switcherPill} ${active ? styles.switcherPillActive : ""}`}
                >
                  {item.filterLabel}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      <section className="tool-discovery" aria-labelledby="category-tools-title">
        <div className="page-width">
          <div className="section-top">
            <div>
              <h2 id="category-tools-title">
                {count > 0 ? "Choose your tool" : "Coming soon"}
              </h2>
              <p>
                {count > 0
                  ? "Choose a tool to get started. No account needed."
                  : "There are no tools in this category yet."}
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
          <ArrowLeft size={15} /> Browse all categories
        </Link>
      </div>
    </div>
  );
}
