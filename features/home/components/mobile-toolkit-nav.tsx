"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Briefcase, Clapperboard, Code2, GraduationCap } from "lucide-react";
import { audienceToolkits, type AudienceToolkit } from "@/config/audiences";
import type { Locale } from "@/lib/i18n/config";
import type { AudienceDictionary } from "../lib/audience-mapper";
import styles from "../mobile-toolkit-nav.module.css";

const PERSONA_ICONS: Record<AudienceToolkit["slug"], typeof GraduationCap> = {
  students: GraduationCap,
  "job-seekers": Briefcase,
  creators: Clapperboard,
  developers: Code2,
};

export function MobilePersonaSwitcher({
  currentSlug,
  audiences,
  locale,
}: {
  currentSlug: AudienceToolkit["slug"];
  audiences: AudienceDictionary;
  locale: Locale;
}) {
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const activeEl = nav.querySelector<HTMLElement>('[aria-current="page"]');
    if (!activeEl) return;
    const targetLeft =
      activeEl.offsetLeft - nav.clientWidth / 2 + activeEl.clientWidth / 2;
    nav.scrollTo({ left: Math.max(0, targetLeft), behavior: "instant" });
  }, [currentSlug]);

  return (
    <nav
      ref={navRef}
      className={styles.personaBar}
      aria-label={locale === "id" ? "Ganti paket alat" : "Switch toolkit"}
    >
      {audienceToolkits.map((item) => {
        const Icon = PERSONA_ICONS[item.slug];
        const active = item.slug === currentSlug;
        return (
          <Link
            key={item.slug}
            href={`/for/${item.slug}`}
            prefetch={false}
            aria-current={active ? "page" : undefined}
            data-accent={item.accent}
            className={styles.personaPill}
          >
            <Icon size={14} aria-hidden="true" />
            <span>{audiences[item.slug].shortLabel || audiences[item.slug].name}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export interface MobileGroupTabOption {
  slot: string;
  label: string;
  anchorId?: string;
  count?: number;
}

export function MobileToolkitGroupFilter({
  groups,
  accent,
  locale,
  ariaLabel,
  children,
}: {
  groups: readonly MobileGroupTabOption[];
  accent: AudienceToolkit["accent"];
  locale: Locale;
  ariaLabel: string;
  children: ReactNode;
}) {
  const [activeSlot, setActiveSlot] = useState<string>(groups[0]?.slot ?? "all");

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace(/^#/, "");
      if (!hash) return;
      const match = groups.find((group) => group.anchorId === hash);
      if (match) {
        setActiveSlot(match.slot);
      }
    };

    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, [groups]);

  return (
    <div className={styles.groupScope} data-active-slot={activeSlot} data-accent={accent}>
      <div className={styles.groupTabs} role="tablist" aria-label={ariaLabel}>
        {groups.map((group) => {
          const selected = activeSlot === group.slot;
          return (
            <button
              key={group.slot}
              type="button"
              role="tab"
              aria-selected={selected}
              className={styles.groupTab}
              onClick={() => setActiveSlot(group.slot)}
            >
              <span>{group.label}</span>
              {typeof group.count === "number" ? (
                <span className={styles.groupCount}>{group.count}</span>
              ) : null}
            </button>
          );
        })}
        <button
          type="button"
          role="tab"
          aria-selected={activeSlot === "all"}
          className={styles.groupTab}
          onClick={() => setActiveSlot("all")}
        >
          <span>{locale === "id" ? "Semua" : "All"}</span>
        </button>
      </div>
      {children}
    </div>
  );
}
