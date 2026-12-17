"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { Award, BellRing, Briefcase, Layers, MessageSquare } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type TrackerCopy = Dictionary["jobApplicationTracker"];
import type { OverviewStats, StatFilterKey } from "../types";
import styles from "../tracker.module.css";

interface OverviewStatsProps {
  stats: OverviewStats;
  activeFilter?: StatFilterKey;
  onSelectFilter: (key: StatFilterKey) => void;
  copy: TrackerCopy;
}

export function OverviewStatsBar({
  stats,
  activeFilter,
  onSelectFilter,
  copy,
}: OverviewStatsProps) {
  const cards: Array<{
    key: StatFilterKey;
    label: string;
    value: number;
    bg: string;
    icon: React.ReactNode;
  }> = [
    {
      key: "all",
      label: copy.stats.total,
      value: stats.total,
      bg: BRAND_COLORS.lilac,
      icon: <Layers size={15} />,
    },
    {
      key: "active",
      label: copy.stats.active,
      value: stats.active,
      bg: BRAND_COLORS.orange,
      icon: <Briefcase size={15} />,
    },
    {
      key: "interviews",
      label: copy.stats.interviews,
      value: stats.interviews,
      bg: BRAND_COLORS.lime,
      icon: <MessageSquare size={15} />,
    },
    {
      key: "offers",
      label: copy.stats.offers,
      value: stats.offers,
      bg: BRAND_COLORS.green,
      icon: <Award size={15} />,
    },
    {
      key: "attention",
      label: copy.stats.attention,
      value: stats.attention,
      bg: BRAND_COLORS.error,
      icon: <BellRing size={15} />,
    },
  ];

  return (
    <section className={styles.statsGrid} aria-label={copy.stats.ariaLabel}>
      {cards.map((card) => {
        const isActive = activeFilter === card.key;
        return (
          <button
            key={card.key}
            type="button"
            className={`${styles.statCard} ${isActive ? styles.statCardActive : ""}`}
            aria-pressed={isActive}
            onClick={() => onSelectFilter(card.key)}
          >
            <div className={styles.statTop}>
              <span className={styles.statLabel}>{card.label}</span>
              <span className={styles.statShape} style={{ background: card.bg }}>
                {card.icon}
              </span>
            </div>
            <span className={styles.statValue}>{card.value}</span>
          </button>
        );
      })}
    </section>
  );
}
