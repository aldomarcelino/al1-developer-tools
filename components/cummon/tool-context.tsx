import styles from "./tool-context.module.css";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { availableTool } from "@/lib/seo/metadata";
import { toolSeo, type ToolSlug } from "@/lib/seo/tool-metadata";
import { toolGuides, type ToolGuide } from "@/lib/seo/tool-guides";
import { getRequestMessages } from "@/lib/i18n/request";
import localizedGuides from "@/lib/seo/tool-guides-id.json";
import { toolCategoriesList, toolCopy, toolHasCategory, tools } from "@/config/tools";

export async function ToolContext({ slug }: { slug: ToolSlug }) {
  const tool = availableTool(slug);
  const guide: ToolGuide = toolGuides[slug];
  const seo = toolSeo[slug];
  if (!tool || !guide || !seo) return null;
  const { locale, messages } = await getRequestMessages();
  const copy = messages.toolGuide;
  const translated:
    { steps: string[]; example?: string; result?: string; note: string } | undefined =
    locale === "id" ? localizedGuides[slug] : undefined;
  const example = translated?.example ?? guide.example;
  const toolName = toolCopy(tool, locale).name;
  const related = guide.related
    ? guide.related.flatMap((relatedSlug) => {
        const entry = availableTool(relatedSlug);
        return entry ? [entry] : [];
      })
    : tools
        .filter((entry) => entry.status === "available" && entry.slug !== slug)
        .sort((a, b) => {
          const toolCats = toolCategoriesList(tool);
          const aShared = toolCats.some((cat) => toolHasCategory(a, cat));
          const bShared = toolCats.some((cat) => toolHasCategory(b, cat));
          return Number(bShared) - Number(aShared);
        })
        .slice(0, 3);
  return (
    <section className="page-width" aria-label={copy.using.replace("{tool}", toolName)}>
      <div className={`tool-context ${styles.scope}`}>
        <div className={styles.guide}>
          <h2>{copy.howTo.replace("{tool}", toolName)}</h2>
          <ol>
            {(translated?.steps ?? guide.steps).map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {example && (
            <>
              <h3>{copy.example}</h3>
              <pre className={styles.example}>{example}</pre>
            </>
          )}
          <p>{translated?.result ?? guide.result}</p>
        </div>
        <div className={styles.details}>
          <div>
            <h2>{copy.limitations.replace("{tool}", toolName)}</h2>
            <p>{translated?.note ?? seo.note}</p>
          </div>
          <nav aria-label={copy.related}>
            <h3>{copy.related}</h3>
            <div>
              {related.map((entry) => (
                <Link key={entry.slug} href={`/tools/${entry.slug}`}>
                  <span>{toolCopy(entry, locale).name}</span>
                  <span className="related-tool-arrow" aria-hidden="true">
                    <ArrowRight size={14} strokeWidth={1.7} />
                  </span>
                </Link>
              ))}
            </div>
          </nav>
        </div>
      </div>
    </section>
  );
}
