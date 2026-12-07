"use client";
import styles from "../styles.module.css";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Mail, ShieldCheck, FileText } from "lucide-react";
import { creator } from "@/config/creator";
import type { LegalDocument } from "@/features/legal/data/policies";
import { privacyPolicyId, termsOfUseId } from "../data/policies-id";
import { useI18n } from "@/lib/i18n/context";
export function LegalPage({ document: source }: { document: LegalDocument }) {
  const { locale, t } = useI18n();
  const privacy = source.path === "/privacy";
  const document = locale === "id" ? (privacy ? privacyPolicyId : termsOfUseId) : source;
  const Icon = privacy ? ShieldCheck : FileText;
  return (
    <div className={`legal-page page-width ${styles.scope}`}>
      <Link href="/" className="text-button legal-back">
        <ArrowLeft size={15} /> {t.legal.backToToolkit}
      </Link>
      <header className="legal-intro">
        <span className="legal-eyebrow">
          <Icon size={16} /> {t.legal.eyebrow}
        </span>
        <h1>{privacy ? t.legal.privacyTitle : t.legal.termsTitle}</h1>
        <p>{document.summary}</p>
        <div className="legal-meta">
          {t.legal.lastUpdated}{" "}
          <time dateTime={document.updated}>
            {new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-GB", {
              dateStyle: "long",
              timeZone: "UTC",
            }).format(new Date(document.updated))}
          </time>
          <span aria-hidden="true">·</span>
          <Link href={privacy ? "/terms" : "/privacy"}>
            {privacy ? t.legal.termsTitle : t.legal.privacyTitle}
            <ArrowUpRight size={13} />
          </Link>
        </div>
      </header>
      <nav className="legal-contents" aria-label={t.legal.onThisPage}>
        <span>{t.legal.onThisPage}</span>
        <div>
          {document.sections.map((section) => (
            <a key={section.id} href={`#${section.id}`}>
              {section.title}
            </a>
          ))}
        </div>
      </nav>
      <div className="legal-body">
        {document.sections.map((section, index) => (
          <section
            key={section.id}
            id={section.id}
            aria-labelledby={`${section.id}-title`}
          >
            <span className="legal-section-number" aria-hidden="true">
              {String(index + 1).padStart(2, "0")}
            </span>
            <div>
              <h2 id={`${section.id}-title`}>{section.title}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              {section.id === "hosting" && (
                <a
                  className="legal-inline-link"
                  href="https://www.cloudflare.com/privacypolicy/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t.legal.cloudflarePolicy} <ArrowUpRight size={13} />
                </a>
              )}
              {section.id === "privacy" && (
                <Link className="legal-inline-link" href="/privacy">
                  {t.legal.readPrivacyPolicy} <ArrowUpRight size={13} />
                </Link>
              )}
            </div>
          </section>
        ))}
      </div>
      <div className="legal-contact">
        <div>
          <h2>{t.legal.haveQuestion}</h2>
          <p>{t.legal.haveQuestionDesc}</p>
        </div>
        <a className="button" href={`mailto:${creator.email}`}>
          <Mail size={15} /> {t.legal.contactUs}
        </a>
      </div>
    </div>
  );
}
