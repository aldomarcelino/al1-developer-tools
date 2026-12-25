"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, ChevronDown, Feather, ShieldCheck, Zap } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

import styles from "../discovery.module.css";

const localTools = [
  { href: "/tools/pdf-editor", label: "PDF Editor" },
  { href: "/tools/image-compressor", label: "Image Compressor & Converter" },
  { href: "/tools/json-formatter", label: "JSON Formatter" },
] as const;

export function PrinciplesSection() {
  const { locale, t } = useI18n();
  const [privacyExpanded, setPrivacyExpanded] = useState(false);

  return (
    <section
      className="principles page-width"
      id="principles"
      data-mascot-zone="principles-section"
      aria-labelledby="principles-title"
    >
      <div className="principles-intro">
        <div className="principles-heading-block">
          <h2 id="principles-title">
            {t.home.principles.titleLine1}
            <br />
            {t.home.principles.titleLine2}
          </h2>
          <p>{t.home.principles.intro}</p>
        </div>
        <Link href="/tools/json-formatter" className="button lime-button button-sweep">
          {t.home.principles.cta} <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <div className="principles-list">
        <div>
          <span className="principle-icon" data-mascot-icon="0" aria-hidden="true">
            <ShieldCheck size={20} />
          </span>
          <h3>{t.home.principles.privacyTitle}</h3>
          <p>{t.home.principles.privacyDesc}</p>
          <button
            type="button"
            className={styles.mobilePrivacyToggle}
            aria-expanded={privacyExpanded}
            aria-controls="principles-privacy-details"
            onClick={() => setPrivacyExpanded((prev) => !prev)}
          >
            <span>
              {privacyExpanded
                ? locale === "id"
                  ? "Sembunyikan detail lokal"
                  : "Hide local details"
                : locale === "id"
                  ? "Alat lokal & privasi"
                  : "Local tools & privacy"}
            </span>
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={styles.mobilePrivacyChevron}
            />
          </button>
          <div
            id="principles-privacy-details"
            className={styles.privacyDetails}
            data-mobile-open={privacyExpanded ? "true" : "false"}
          >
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
            <Zap size={20} />
          </span>
          <h3>{t.home.principles.speedTitle}</h3>
          <p>{t.home.principles.speedDesc}</p>
        </div>
        <div>
          <span className="principle-icon" data-mascot-icon="2" aria-hidden="true">
            <Feather size={20} />
          </span>
          <h3>{t.home.principles.calmTitle}</h3>
          <p>{t.home.principles.calmDesc}</p>
        </div>
      </div>
    </section>
  );
}
