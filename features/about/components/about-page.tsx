"use client";

import styles from "../styles.module.css";
import { useI18n } from "@/lib/i18n/context";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Code2,
  Globe,
  Heart,
  Mail,
  MessageCircle,
  Wrench,
} from "lucide-react";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { creator } from "@/config/creator";
import { availableTools, toolCopy } from "@/config/tools";
import { MakerCard } from "@/features/about/components/maker-card";

const recentToolSlugs = [
  "assignment-tracker",
  "content-planner",
  "interview-preparation-studio",
];

export function AboutPage() {
  const { locale, t } = useI18n();
  return (
    <div className={`maker-page page-width ${styles.scope}`}>
      <Link className="text-button maker-back" href="/">
        <ArrowLeft size={15} /> {t.about.backToToolkit}
      </Link>
      <section className="maker-intro" aria-labelledby="maker-title">
        <div>
          <h1 id="maker-title">
            {t.about.titlePrefix} <span>Ramupod</span>
          </h1>
          <p className="maker-lead">{t.about.lead}</p>
          <div className={styles.description}>
            <p>{t.about.p1}</p>
            <p>
              <Image
                className={styles.mascot}
                src="/mascot/ramu-developer-v2.webp"
                alt=""
                width={144}
                height={192}
              />
              {t.about.p2Prefix} {creator.fullName}
              {t.about.p2Suffix}
            </p>
          </div>
          <div className="maker-links">
            <Link
              href="/#tools"
              className={`${styles.primaryLink} button-sweep button-sweep-green`}
            >
              {t.about.exploreTools} <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <a
              className="button-sweep"
              href={creator.portfolio}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Globe size={17} /> {t.about.viewPortfolio}
            </a>
            <a className="button-sweep" href={`mailto:${creator.email}`}>
              <Mail size={17} /> {t.about.getInTouch}
            </a>
            <Link
              href="/support"
              className={`${styles.supportLink} button-sweep button-sweep-green`}
            >
              <Heart size={17} aria-hidden="true" /> {t.support.title}
            </Link>
          </div>
        </div>
        <MakerCard />
      </section>
      <section className="maker-principles" aria-label={t.about.principlesLabel}>
        <article>
          <span aria-hidden="true">
            <Wrench size={21} />
          </span>
          <h2>{t.about.p1Title}</h2>
          <p>{t.about.p1Desc}</p>
        </article>
        <article>
          <span aria-hidden="true">
            <Code2 size={21} />
          </span>
          <h2>{t.about.p2Title}</h2>
          <p>{t.about.p2Desc}</p>
          <Link href="/privacy" className={styles.privacyLink}>
            {t.about.privacyPolicy}
          </Link>
        </article>
        <article>
          <span aria-hidden="true">
            <MessageCircle size={21} />
          </span>
          <h2>{t.about.p3Title}</h2>
          <p>{t.about.p3Desc}</p>
        </article>
      </section>
      <section
        className={styles.updates}
        id="whats-new"
        aria-labelledby="whats-new-title"
      >
        <div className={styles.updatesHeader}>
          <span className={styles.updatesDot} aria-hidden="true" />
          <h2 id="whats-new-title">{t.nav.footer.whatsNew}</h2>
        </div>
        <ul className={styles.updatesGrid}>
          {recentToolSlugs.map((slug) => {
            const tool = availableTools.find((entry) => entry.slug === slug);
            if (!tool) return null;
            const { name, description } = toolCopy(tool, locale);
            return (
              <li key={slug}>
                <Link href={`/tools/${slug}`} className={styles.updateCard}>
                  <div className={styles.updateCardTop}>
                    <span className={styles.updateIcon} aria-hidden="true">
                      <ToolIcon name={tool.icon} size={18} />
                    </span>
                    <ArrowUpRight
                      size={15}
                      className={styles.updateArrow}
                      aria-hidden="true"
                    />
                  </div>
                  <strong className={styles.updateName}>{name}</strong>
                  <p className={styles.updateDesc}>{description}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="maker-contact" aria-labelledby="maker-contact-title">
        <div>
          <h2 id="maker-contact-title">{t.about.contactTitle}</h2>
          <a className="maker-email" href={`mailto:${creator.email}`}>
            {creator.email}
          </a>
        </div>
        <a
          href={creator.github}
          className={`${styles.contactButton} button-sweep`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Code2 size={18} /> {t.about.exploreGithub}
        </a>
      </section>
    </div>
  );
}
