"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUp, ArrowUpRight, GitFork, Mail, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { BrandLogo } from "@/components/cummon/brand-logo";
import { FeedbackDialogs, type FeedbackKind } from "./feedback-dialogs";
import { FooterCreatorMascot } from "./footer-golem-mascot";
import { audienceToolkits } from "@/config/audiences";
import { brand } from "@/config/brand";
import { creator } from "@/config/creator";
import { findToolCategory } from "@/config/tool-categories";
import { categoryCopy } from "@/config/tools";
import { useI18n } from "@/lib/i18n/context";
import { version } from "@/package.json";

const footerCategories = ["image", "documents", "developer", "data", "media", "utilities"]
  .map(findToolCategory)
  .filter((category) => category !== undefined);

function scrollToTop() {
  document.getElementById("main")?.focus({ preventScroll: true });
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reducedMotion ? "instant" : "smooth" });
}

export function SiteFooter() {
  const { locale, t } = useI18n();
  const f = t.nav.footer;
  const pathname = usePathname();
  const [feedbackKind, setFeedbackKind] = useState<FeedbackKind | null>(null);
  const isToolPage = pathname?.startsWith("/tools/");
  const toolkitLabels = {
    students: f.students,
    "job-seekers": f.jobSeekers,
    creators: f.creators,
    developers: f.developers,
  };
  const email = `mailto:${creator.email}`;
  const communityLinks = [
    { href: "/about", label: f.about },
    { href: "/support", label: t.support.title },
    { href: "/about#whats-new", label: f.whatsNew },
  ];
  const logo = (
    <Link href="/" className="brand footer-logo" translate="no">
      <BrandLogo size={isToolPage ? 30 : 36} />
      <span>{brand.wordmark}</span>
    </Link>
  );
  const socialNav = (
    <nav className="footer-social-links" aria-label={f.socialLabel}>
      <a
        href={creator.github}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="GitHub"
        title="GitHub"
      >
        <GitFork size={16} aria-hidden="true" />
      </a>
      <a
        href={creator.linkedin}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="LinkedIn"
        title="LinkedIn"
      >
        <span className="footer-linkedin-mark" aria-hidden="true">
          in
        </span>
      </a>
      <a href={email} aria-label={f.emailCreator} title={f.emailCreator}>
        <Mail size={16} aria-hidden="true" />
      </a>
    </nav>
  );

  return (
    <footer
      className={
        isToolPage
          ? "site-footer site-footer--compact"
          : "site-footer site-footer--directory"
      }
    >
      <div className="page-width footer-shell">
        {!isToolPage && (
          <section className="footer-suggest" aria-labelledby="footer-suggest-title">
            <div>
              <h2 id="footer-suggest-title">{f.suggestHeading}</h2>
              <p>{f.suggestDescription}</p>
            </div>
            <Image
              className="footer-suggest-mascot"
              src="/mascot/ramu-tool-master.webp"
              alt=""
              width={1728}
              height={2304}
              unoptimized
            />
            <button
              className={`footer-suggest-button${pathname === "/" ? " button-sweep" : ""}`}
              type="button"
              aria-haspopup="dialog"
              onClick={() => setFeedbackKind("suggestion")}
            >
              {f.suggestTool}
              <ArrowUpRight size={17} aria-hidden="true" />
            </button>
          </section>
        )}
        {isToolPage ? (
          <div className="footer-compact-row">
            <div className="footer-compact-brand">
              {logo}
              <Link href="/about" className="footer-about-spotlight">
                {f.aboutCta}
                <ArrowUpRight size={13} aria-hidden="true" />
              </Link>
            </div>
            <div className="footer-navigation">
              <nav className="footer-tool-links" aria-label={f.exploreHeading}>
                <Link href="/#tools">{f.allTools}</Link>
                <Link href="/tools/notes">{f.notes}</Link>
                <Link href="/support">{t.support.title}</Link>
                <Link href="/settings">{f.settings}</Link>
              </nav>
              {socialNav}
            </div>
          </div>
        ) : (
          <div className="footer-directory">
            <div className="footer-brand">
              {logo}
              <p className="footer-brand-tagline">{f.tagline}</p>
              <p className="footer-summary">{f.summary}</p>
              <Link href="/privacy" className="footer-trust">
                <ShieldCheck size={16} aria-hidden="true" />
                {f.privacyReassurance}
              </Link>
              {socialNav}
            </div>

            <nav className="footer-nav-col" aria-labelledby="footer-explore">
              <h2 className="footer-col-heading" id="footer-explore">
                {f.exploreHeading}
              </h2>
              <ul className="footer-link-list" role="list">
                {footerCategories.map((category) => (
                  <li key={category.slug}>
                    <Link href={`/categories/${category.slug}`} prefetch={false}>
                      {categoryCopy(category, locale).filterLabel}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/#tools">{f.allTools}</Link>
                </li>
              </ul>
            </nav>

            <nav className="footer-nav-col" aria-labelledby="footer-toolkits">
              <h2 className="footer-col-heading" id="footer-toolkits">
                {f.toolkitsHeading}
              </h2>
              <ul className="footer-link-list" role="list">
                {audienceToolkits.map(({ slug }) => (
                  <li key={slug}>
                    <Link href={`/for/${slug}`} prefetch={false}>
                      {toolkitLabels[slug]}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav className="footer-nav-col" aria-labelledby="footer-community">
              <h2 className="footer-col-heading" id="footer-community">
                <span translate="no">{brand.name}</span>
              </h2>
              <ul className="footer-link-list" role="list">
                {communityLinks.map(({ href, label }) => (
                  <li key={href}>
                    <Link href={href} prefetch={false}>
                      {label}
                    </Link>
                  </li>
                ))}
                <li>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => setFeedbackKind("issue")}
                  >
                    {f.reportIssue}
                  </button>
                </li>
                <li>
                  <Link href="/settings" prefetch={false}>
                    {f.settings}
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
        )}

        {!isToolPage && (
          <div className="footer-signature" aria-hidden="true" translate="no">
            <span>
              {brand.wordmark}
              <span className="footer-signature-period">.</span>
            </span>
          </div>
        )}

        <div className="footer-bottom">
          <span className="footer-border-line" aria-hidden="true" />
          <span className="footer-copyright" translate="no">
            © {new Date().getFullYear()} {brand.name} · v{version}
          </span>
          <FooterCreatorMascot
            designedBy={f.designedBy}
            creatorName={creator.name}
            creatorPortfolio={creator.portfolio}
          />
          <div className="footer-bottom-right">
            <nav className="footer-policy-links" aria-label={f.legalLabel}>
              <Link href="/privacy">{f.privacyPolicy}</Link>
              <Link href="/terms">{f.termsOfUse}</Link>
            </nav>
            <button type="button" className="footer-top-btn" onClick={scrollToTop}>
              {f.backToTop}
              <span className="footer-top-icon" aria-hidden="true">
                <ArrowUp size={14} strokeWidth={2.4} />
              </span>
            </button>
          </div>
        </div>
      </div>
      {!isToolPage && (
        <FeedbackDialogs
          activeKind={feedbackKind}
          onDismiss={(kind) =>
            setFeedbackKind((current) => (current === kind ? null : current))
          }
        />
      )}
    </footer>
  );
}
