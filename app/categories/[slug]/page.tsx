import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { toolCategories, findToolCategory } from "@/config/tool-categories";
import { pageMetadata } from "@/lib/seo/metadata";
import { CategoryStructuredData } from "@/components/cummon/structured-data";
import { ToolCard } from "@/features/home/components/tool-card";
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
    `/categories/${category.slug}`
  );
}
export default async function CategoryPage({ params }: Props) {
  const category = findToolCategory((await params).slug);
  if (!category) notFound();
  return (
    <div className={`${homeStyles.scope} ${styles.page}`}>
      <CategoryStructuredData category={category} />
      <header className={`page-width ${styles.intro}`}>
        <Link href="/#tools" className={styles.back}>
          <ArrowLeft size={15} /> All categories
        </Link>
        <p className={styles.eyebrow}>
          {category.name} · {category.tools.length}{" "}
          {category.tools.length === 1 ? "tool" : "tools"}
        </p>
        <h1>{category.title}</h1>
        <p className={styles.description}>{category.description}</p>
      </header>
      <section className="tool-discovery" aria-labelledby="category-tools-title">
        <div className="page-width">
          <div className="section-top">
            <div>
              <h2 id="category-tools-title">Choose your tool</h2>
              <p>Choose a tool to get started. No account needed.</p>
            </div>
          </div>
          <div className={`tool-grid ${styles.toolGrid}`}>
            {category.tools.map((tool) => (
              <ToolCard key={tool.slug} tool={tool} />
            ))}
          </div>
          {category.slug === "network" && (
            <p className={styles.planned}>
              Coming next: <Link href="/tools/webhook-inspector">Webhook Inspector</Link>.
              Explore the offline preview.
            </p>
          )}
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
