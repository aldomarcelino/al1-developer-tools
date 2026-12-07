"use client";

import styles from "../styles.module.css";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CornerDownRight, Search, Terminal } from "lucide-react";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { useI18n } from "@/lib/i18n/context";
import { toolCategoryLabel, toolCopy, tools } from "@/config/tools";

const suggestions = ["json-formatter", "json-to-typescript", "timestamp-converter"];

export function NotFoundPage() {
  const { t, locale } = useI18n();
  const copy = t.notFound;
  const suggestedTools = suggestions.flatMap((slug) => {
    const tool = tools.find(
      (entry) => entry.slug === slug && entry.status === "available"
    );
    return tool ? [toolCopy(tool, locale)] : [];
  });

  return (
    <div className={`not-found-page page-width ${styles.scope}`}>
      <section className="not-found-main" aria-labelledby="not-found-title">
        <div className="not-found-copy">
          <span className="not-found-label">
            <span />
            404 · {copy.label.toLocaleUpperCase(locale)}
          </span>
          <h1 id="not-found-title">
            {copy.lead}
            <br />
            <span>{copy.closing}</span>
          </h1>
          <p>{copy.summary}</p>
          <div className="not-found-actions">
            <Link href="/" className="button primary">
              <ArrowLeft size={16} />
              {copy.home}
            </Link>
            <Link href="/#tools" className="button">
              <Search size={16} />
              {copy.browse}
            </Link>
          </div>
        </div>
        <div className="not-found-terminal" aria-hidden="true">
          <div className="not-found-terminal-bar">
            <span>
              <i />
              <i />
              <i />
            </span>
            <span>
              <Terminal size={13} />
              route.resolve()
            </span>
            <span>ramupod</span>
          </div>
          <div className="not-found-terminal-body">
            <span className="not-found-comment">{copy.comment}</span>
            <span className="not-found-number">
              404<span>_</span>
            </span>
            <span className="not-found-terminal-message">
              <CornerDownRight size={16} />
              {copy.terminalMessage}
            </span>
          </div>
          <div className="not-found-terminal-footer">
            <span className="not-found-terminal-dot" />
            {copy.terminalFooter}
            <ArrowRight size={15} />
          </div>
        </div>
      </section>
      <nav className="not-found-suggestions" aria-label={copy.suggested}>
        <div className="not-found-suggestions-heading">
          <h2>{copy.suggestedIntro}</h2>
          <span>{copy.suggestedTagline}</span>
        </div>
        <div className="not-found-tools">
          {suggestedTools.map((tool) => (
            <Link href={`/tools/${tool.slug}`} key={tool.slug}>
              <span className="not-found-tool-icon">
                <ToolIcon name={tool.icon} size={21} />
              </span>
              <span>
                {tool.name}
                <small>{toolCategoryLabel(tool.category, locale)}</small>
              </span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
