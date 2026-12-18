"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { featuredToolSlugs } from "@/config/tool-presentation";
import { availableTools, toolCategoryLabel, toolCopy } from "@/config/tools";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

const suggestedTools = featuredToolSlugs.flatMap((slug) => {
  const tool = availableTools.find((entry) => entry.slug === slug);
  return tool ? [tool] : [];
});

export function NotFoundPage() {
  const { t, locale } = useI18n();
  const copy = t.notFound;
  return (
    <div className={`page-width ${styles.page}`}>
      <section className={styles.hero} aria-labelledby="not-found-title">
        <div className={styles.copy}>
          <span className={styles.status}>404</span>
          <h1 id="not-found-title">
            {copy.label}. <span>{copy.closing}</span>
          </h1>
          <p>{copy.summary}</p>
          <div className={styles.actions}>
            <Link href="/#tools" className="button primary">
              <Search size={16} aria-hidden="true" />
              {copy.browse}
            </Link>
            <Link href="/" className="button">
              <ArrowLeft size={16} aria-hidden="true" />
              {copy.home}
            </Link>
          </div>
        </div>
        <figure className={styles.mascot}>
          <span className={styles.artNumber} aria-hidden="true">
            404
          </span>
          <Image
            className={styles.mascotImage}
            src="/mascot/ramu-tool-master.webp"
            alt={copy.mascotAlt}
            width={1728}
            height={2304}
            loading="eager"
            unoptimized
          />
          <figcaption>{copy.mascotName}</figcaption>
        </figure>
      </section>
      <nav aria-labelledby="not-found-suggestions">
        <h2 className={styles.suggestionsTitle} id="not-found-suggestions">
          {copy.suggested}
        </h2>
        <ul className={styles.tools}>
          {suggestedTools.map((entry) => {
            const tool = toolCopy(entry, locale);
            return (
              <li key={tool.slug}>
                <Link href={`/tools/${tool.slug}`} prefetch={false}>
                  <span className={styles.toolIcon} aria-hidden="true">
                    <ToolIcon name={tool.icon} size={20} />
                  </span>
                  <span className={styles.toolCopy}>
                    <strong>{tool.name}</strong>
                    <small>{toolCategoryLabel(tool.category, locale)}</small>
                  </span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
