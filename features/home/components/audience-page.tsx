"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Clapperboard,
  Code2,
  GraduationCap,
} from "lucide-react";
import { audienceToolkits, type AudienceToolkit } from "@/config/audiences";
import type { Tool } from "@/config/tools";
import { useI18n } from "@/lib/i18n/context";
import { applyAudienceCopy } from "../lib/audience-mapper";
import { ToolCard } from "./tool-card";
import homeStyles from "../styles.module.css";
import styles from "../audiences-page.module.css";

const AUDIENCE_ICONS: Record<AudienceToolkit["slug"], typeof GraduationCap> = {
  students: GraduationCap,
  "job-seekers": Briefcase,
  creators: Clapperboard,
  developers: Code2,
};

export function AudiencePage({
  audience: entry,
}: {
  audience: AudienceToolkit & { tools: Tool[] };
}) {
  const { t } = useI18n();
  const audience = applyAudienceCopy(entry, t.home.audiences);
  const Icon = AUDIENCE_ICONS[audience.slug];

  return (
    <div className={`${homeStyles.scope} ${styles.page}`}>
      <header className={`page-width ${styles.hero}`}>
        <Link href="/#toolkits" className={styles.backLink}>
          <ArrowLeft size={15} aria-hidden="true" /> {t.home.toolkits.allToolkits}
        </Link>

        <div className={styles.heroCard} data-accent={audience.accent}>
          <div className={styles.badgeRow}>
            <span className={styles.badge}>
              <Icon size={14} aria-hidden="true" />
              {audience.shortLabel}
            </span>
            <span className={styles.countPill}>
              {audience.tools.length} {t.nav.availableToolsCount}
            </span>
          </div>

          <h1 className={styles.title}>{audience.headline}</h1>
          <p className={styles.description}>{audience.description}</p>

          <nav className={styles.switcher} aria-label={t.home.toolkits.switchToolkit}>
            {audienceToolkits.map((item) => {
              const active = item.slug === audience.slug;
              return (
                <Link
                  key={item.slug}
                  href={`/for/${item.slug}`}
                  aria-current={active ? "page" : undefined}
                  className={`${styles.switcherPill} ${active ? styles.switcherPillActive : ""}`}
                >
                  {t.home.audiences[item.slug].name}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <section
        className={`page-width ${styles.workflowsSection}`}
        aria-labelledby="workflows-title"
      >
        <h2 id="workflows-title" className={styles.sectionHeading}>
          {t.home.toolkits.workflows}
        </h2>
        <div className={styles.workflowsGrid}>
          {audience.workflows.map((workflow) => (
            <article key={workflow.title} className={styles.workflowCard}>
              <h3 className={styles.workflowTitle}>{workflow.title}</h3>
              <p className={styles.workflowDesc}>{workflow.description}</p>
              <div className={styles.workflowSteps}>
                {workflow.steps.map((step, index) => (
                  <span key={step.slug} className={styles.workflowSteps}>
                    {index > 0 && (
                      <ArrowRight
                        size={13}
                        className={styles.workflowArrow}
                        aria-hidden="true"
                      />
                    )}
                    <Link
                      href={`/tools/${step.slug}`}
                      prefetch={false}
                      className={styles.workflowStepLink}
                    >
                      {step.label}
                    </Link>
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section
        className={`page-width ${styles.toolsSection}`}
        aria-labelledby="audience-tools-title"
      >
        <h2 id="audience-tools-title" className={styles.sectionHeading}>
          {t.home.toolkits.availableTools}
        </h2>
        <div className={`tool-grid ${styles.toolsGrid}`}>
          {audience.tools.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>
      </section>
    </div>
  );
}
