import Link from "next/link";
import { ArrowRight, Briefcase, Clapperboard, Code2, GraduationCap } from "lucide-react";
import { audienceToolkits, type AudienceToolkit } from "@/config/audiences";
import { ToolIcon } from "@/components/cummon/tool-icon";
import styles from "../audiences.module.css";

const AUDIENCE_ICONS: Record<AudienceToolkit["slug"], typeof GraduationCap> = {
  students: GraduationCap,
  "job-seekers": Briefcase,
  creators: Clapperboard,
  developers: Code2,
};

export function AudienceToolkits() {
  return (
    <section
      id="toolkits"
      className={`page-width ${styles.section}`}
      aria-labelledby="audiences-title"
    >
      <div className={styles.header}>
        <h2 id="audiences-title" className={styles.title}>
          Pick a toolkit for what you&apos;re doing
        </h2>
        <p className={styles.subtitle}>
          Find tools for studying, job hunting, creating content, or writing code.
        </p>
      </div>

      <div className={styles.grid}>
        {audienceToolkits.map((audience) => {
          const Icon = AUDIENCE_ICONS[audience.slug];
          return (
            <article
              key={audience.slug}
              className={styles.card}
              data-accent={audience.accent}
            >
              <div className={styles.cardBanner}>
                <span className={styles.bannerLeft}>
                  <span className={styles.bannerIcon} aria-hidden="true">
                    <Icon size={15} />
                  </span>
                  {audience.shortLabel}
                </span>
                <span className={styles.bannerCount}>{audience.tools.length} tools</span>
              </div>

              <div className={styles.cardBody}>
                <h3 className={styles.cardTitle}>{audience.name}</h3>
                <p className={styles.cardDesc}>{audience.description}</p>

                <ul
                  className={styles.toolLinks}
                  aria-label={`${audience.name} shortcuts`}
                >
                  {audience.tools.slice(0, 4).map((tool) => (
                    <li key={tool.slug}>
                      <Link
                        href={`/tools/${tool.slug}`}
                        prefetch={false}
                        className={styles.toolLink}
                      >
                        <ToolIcon name={tool.icon} size={13} />
                        {tool.name}
                      </Link>
                    </li>
                  ))}
                </ul>

                <div className={styles.cardFooter}>
                  <Link href={`/for/${audience.slug}`} className={styles.exploreLink}>
                    <span>Open {audience.name}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
