"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUp, ArrowUpRight, GitFork, Mail, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/cummon/brand-logo";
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
    { href: "/about#whats-new", label: f.whatsNew },
    {
      href: `${email}?subject=${encodeURIComponent(`Ramupod — ${f.suggestTool}`)}`,
      label: f.suggestTool,
    },
    {
      href: `${email}?subject=${encodeURIComponent(`Ramupod — ${f.reportIssue}`)}`,
      label: f.reportIssue,
    },
    { href: "/settings", label: f.settings },
  ];
  const formatCount = new Intl.NumberFormat(locale);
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
                <Link href="/settings">{f.settings}</Link>
              </nav>
              {socialNav}
            </div>
          </div>
        ) : (
          <div className="footer-bento-grid">
            <div className="footer-brand-card">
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
                <span className="footer-col-dot footer-dot-green" aria-hidden="true" />
                {f.exploreHeading}
              </h2>
              <ul className="footer-link-list" role="list">
                {footerCategories.map((category) => (
                  <li key={category.slug}>
                    <Link href={`/categories/${category.slug}`} prefetch={false}>
                      {categoryCopy(category, locale).filterLabel}
                      <span className="footer-count-tag">
                        {formatCount.format(category.tools.length)}
                      </span>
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
                <span className="footer-col-dot footer-dot-lime" aria-hidden="true" />
                {f.toolkitsHeading}
              </h2>
              <ul className="footer-link-list" role="list">
                {audienceToolkits.map(({ slug, accent }) => (
                  <li key={slug}>
                    <Link href={`/for/${slug}`} data-accent={accent} prefetch={false}>
                      <span className="footer-toolkit-dot" aria-hidden="true" />
                      {toolkitLabels[slug]}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav className="footer-nav-col" aria-labelledby="footer-community">
              <h2 className="footer-col-heading" id="footer-community">
                <span className="footer-col-dot footer-dot-lilac" aria-hidden="true" />
                <span translate="no">{brand.name}</span>
              </h2>
              <ul className="footer-link-list" role="list">
                {communityLinks.map(({ href, label }) => (
                  <li key={href}>
                    {href.startsWith("mailto:") ? (
                      <a href={href}>{label}</a>
                    ) : (
                      <Link href={href} prefetch={false}>
                        {label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        )}

        <div className="footer-bottom">
          <div className="footer-meta-left">
            <span className="footer-copyright" translate="no">
              © {new Date().getFullYear()} {brand.name} · v{version}
            </span>
            <p className="footer-maker">
              {f.designedBy}{" "}
              <a
                href={creator.portfolio}
                target="_blank"
                rel="noopener noreferrer author"
                translate="no"
              >
                {creator.name}
                <ArrowUpRight size={12} aria-hidden="true" />
              </a>
            </p>
          </div>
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
    </footer>
  );
}
