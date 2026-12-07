"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { isFeaturedTool, toolCategoryLabel, toolCopy, type Tool } from "@/config/tools";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { useI18n } from "@/lib/i18n/context";

export function ToolCard({ tool }: { tool: Tool }) {
  const { locale, t } = useI18n();
  const copy = toolCopy(tool, locale);
  return (
    <Link
      href={`/tools/${tool.slug}`}
      className={`tool-card ${tool.status === "available" ? "available" : ""}`}
    >
      <div className="card-top">
        <span className={`tool-icon icon-${tool.icon}`} aria-hidden="true">
          <ToolIcon name={tool.icon} size={23} />
        </span>
        {isFeaturedTool(tool.slug) ? (
          <span className="featured">
            <span />
            {t.categories.featured}
          </span>
        ) : (
          <ArrowUpRight className="card-arrow" size={17} aria-hidden="true" />
        )}
      </div>
      <h3>{copy.name}</h3>
      <p>{copy.description}</p>
      {copy.highlights && copy.highlights.length > 0 && (
        <div className="card-highlights" aria-label={t.categories.keyFeatures}>
          {copy.highlights.slice(0, 3).map((item) => (
            <span key={item} className="card-highlight-chip">
              {item}
            </span>
          ))}
        </div>
      )}
      <div className="card-bottom">
        <span>{toolCategoryLabel(tool.category, locale)}</span>
        {tool.status === "available" ? (
          <span className="ready">
            {t.categories.openTool} <ArrowRight size={13} aria-hidden="true" />
          </span>
        ) : (
          <span className="coming-soon">{t.categories.comingSoon}</span>
        )}
      </div>
    </Link>
  );
}
