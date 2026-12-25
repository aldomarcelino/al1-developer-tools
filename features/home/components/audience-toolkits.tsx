"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Briefcase, Clapperboard, Code2, GraduationCap } from "lucide-react";
import { audienceToolkits, type AudienceToolkit } from "@/config/audiences";
import { toolCopy } from "@/config/tools";
import { applyAudienceCopy } from "../lib/audience-mapper";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { useI18n } from "@/lib/i18n/context";
import styles from "../audiences.module.css";

const AUDIENCE_ICONS: Record<AudienceToolkit["slug"], typeof GraduationCap> = {
  students: GraduationCap,
  "job-seekers": Briefcase,
  creators: Clapperboard,
  developers: Code2,
};

export function AudienceToolkits() {
  const { locale, t } = useI18n();
  const trackRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const syncActiveCard = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const cards = Array.from(track.children) as HTMLElement[];
    if (!cards.length) return;
    const scrollLeft = track.scrollLeft;
    let closest = 0;
    let minDist = Infinity;
    cards.forEach((card, idx) => {
      const dist = Math.abs(card.offsetLeft - scrollLeft - 12);
      if (dist < minDist) {
        minDist = dist;
        closest = idx;
      }
    });
    setActiveIndex((prev) => (prev === closest ? prev : closest));
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleScroll = () => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      syncActiveCard();
    });
  };

  const scrollToRole = (index: number) => {
    const track = trackRef.current;
    const card = track?.children[index] as HTMLElement | undefined;
    if (!track || !card) return;
    setActiveIndex(index);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({
      left: Math.max(0, card.offsetLeft - 12),
      behavior: reduced ? "instant" : "smooth",
    });
  };

  return (
    <section
      id="toolkits"
      className={`page-width ${styles.section}`}
      data-mascot-zone="toolkits-section"
      aria-labelledby="audiences-title"
    >
      <div className={styles.header}>
        <h2 id="audiences-title" className={styles.title}>
          {t.home.toolkits.title}
        </h2>
        <p className={styles.subtitle}>{t.home.toolkits.subtitle}</p>
      </div>

      <div
        className={styles.mobileRolePills}
        role="tablist"
        aria-label={t.home.toolkits.title}
      >
        {audienceToolkits.map((entry, index) => {
          const audience = applyAudienceCopy(entry, t.home.audiences);
          const Icon = AUDIENCE_ICONS[audience.slug];
          return (
            <button
              key={audience.slug}
              type="button"
              role="tab"
              aria-selected={activeIndex === index}
              data-accent={audience.accent}
              className={styles.mobileRolePill}
              onClick={() => scrollToRole(index)}
            >
              <Icon size={14} aria-hidden="true" />
              <span>{audience.shortLabel}</span>
            </button>
          );
        })}
      </div>

      <div ref={trackRef} className={styles.grid} onScroll={handleScroll}>
        {audienceToolkits.map((entry) => {
          const audience = applyAudienceCopy(entry, t.home.audiences);
          const Icon = AUDIENCE_ICONS[audience.slug];
          return (
            <article
              key={audience.slug}
              className={styles.card}
              data-accent={audience.accent}
              data-mascot-zone="toolkit-card"
            >
              <div className={styles.cardBanner}>
                <span className={styles.bannerLeft}>
                  <span className={styles.bannerIcon} aria-hidden="true">
                    <Icon size={15} />
                  </span>
                  {audience.shortLabel}
                </span>
                <span className={styles.bannerCount}>
                  {audience.tools.length} {t.common.tools}
                </span>
              </div>

              <div className={styles.cardBody}>
                <h3 className={styles.cardTitle}>{audience.name}</h3>
                <p className={styles.cardDesc}>{audience.description}</p>

                <ul
                  className={styles.toolLinks}
                  aria-label={`${t.home.toolkits.shortcuts} · ${audience.name}`}
                >
                  {audience.tools.slice(0, 5).map((tool) => (
                    <li key={tool.slug}>
                      <Link
                        href={`/tools/${tool.slug}`}
                        prefetch={false}
                        className={styles.toolLink}
                      >
                        <ToolIcon name={tool.icon} size={13} />
                        {toolCopy(tool, locale).name}
                      </Link>
                    </li>
                  ))}
                </ul>

                <div className={styles.cardFooter}>
                  <Link
                    href={`/for/${audience.slug}`}
                    className={`${styles.exploreLink} button-sweep`}
                  >
                    <span>
                      {t.home.toolkits.openPrefix} {audience.name}
                    </span>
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
