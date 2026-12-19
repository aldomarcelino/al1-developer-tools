"use client";

import Link from "next/link";
import { ArrowUpRight, Feather, ShieldCheck, Zap } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

import styles from "../discovery.module.css";

const localTools = [
  { href: "/tools/pdf-editor", label: "PDF Editor" },
  { href: "/tools/image-compressor", label: "Image Compressor & Converter" },
  { href: "/tools/json-formatter", label: "JSON Formatter" },
] as const;

export function PrinciplesSection() {
  const { t } = useI18n();
  return (
    <section
      className="principles page-width"
      id="principles"
      data-mascot-zone="principles-section"
      aria-labelledby="principles-title"
    >
      <div className="principles-intro">
        <h2 id="principles-title">
          {t.home.principles.titleLine1}
          <br />
          {t.home.principles.titleLine2}
        </h2>
        <p>{t.home.principles.intro}</p>
        <Link href="/tools/json-formatter" className="button lime-button button-sweep">
          {t.home.principles.cta} <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <div className="principles-list">
        <div>
          <span className="principle-icon" data-mascot-icon="0" aria-hidden="true">
            <ShieldCheck size={21} />
          </span>
          <h3>{t.home.principles.privacyTitle}</h3>
          <p>{t.home.principles.privacyDesc}</p>
          <div className={styles.privacyDetails}>
            <h4>{t.home.principles.localHeading}</h4>
            <p>{t.home.principles.localDesc}</p>
            <ul
              className={styles.privacyTools}
              aria-label={t.home.principles.localHeading}
            >
              {localTools.map(({ href, label }) => (
                <li key={href}>
                  <Link href={href} prefetch={false}>
                    {label} <ArrowUpRight size={13} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
            <p>
              {t.home.principles.privacyLinkPrefix}{" "}
              <Link href="/privacy">{t.home.principles.privacyLinkLabel}</Link>{" "}
              {t.home.principles.privacyLinkSuffix}
            </p>
          </div>
        </div>
        <div>
          <span className="principle-icon" data-mascot-icon="1" aria-hidden="true">
            <Zap size={21} />
          </span>
          <h3>{t.home.principles.speedTitle}</h3>
          <p>{t.home.principles.speedDesc}</p>
        </div>
        <div>
          <span className="principle-icon" data-mascot-icon="2" aria-hidden="true">
            <Feather size={21} />
          </span>
          <h3>{t.home.principles.calmTitle}</h3>
          <p>{t.home.principles.calmDesc}</p>
        </div>
      </div>
    </section>
  );
}
