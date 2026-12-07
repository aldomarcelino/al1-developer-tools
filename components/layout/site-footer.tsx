"use client";

import Link from "next/link";
import { ArrowUpRight, GitFork, Mail } from "lucide-react";
import { BrandLogo } from "@/components/cummon/brand-logo";
import { brand } from "@/config/brand";
import { creator } from "@/config/creator";
import { useI18n } from "@/lib/i18n/context";
import { version } from "@/package.json";

export function SiteFooter() {
  const { t } = useI18n();
  return (
    <footer className="site-footer">
      <div className="page-width footer-shell">
        <div className="footer-main">
          <div className="footer-identity">
            <Link href="/" className="brand footer-logo">
              <BrandLogo size={32} />
              <span>{brand.wordmark}</span>
            </Link>
            <p className="footer-tagline">{t.nav.footer.tagline}</p>
          </div>
          <div className="footer-navigation">
            <nav className="footer-tool-links" aria-label="Explore the toolkit">
              <Link href="/#tools">{t.nav.footer.allTools}</Link>
              <Link href="/tools/notes">{t.nav.footer.notes}</Link>
              <Link href="/about">{t.nav.footer.about}</Link>
            </nav>
            <span className="footer-nav-divider" aria-hidden="true" />
            <nav className="footer-social-links" aria-label="Connect with the creator">
              <a
                href={creator.github}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub"
                title="GitHub"
              >
                <GitFork size={16} />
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
              <a
                href={`mailto:${creator.email}`}
                aria-label="Email Aldo"
                title="Email Aldo"
              >
                <Mail size={16} />
              </a>
            </nav>
          </div>
        </div>
        <div className="footer-bottom">
          <span className="footer-copyright">
            © {new Date().getFullYear()} {brand.name} | {t.nav.footer.version} {version}
          </span>
          <p className="footer-maker">
            {t.nav.footer.designedBy}{" "}
            <a
              href={creator.portfolio}
              target="_blank"
              rel="noopener noreferrer author"
            >
              {creator.name}
              <ArrowUpRight size={11} />
            </a>
          </p>
          <nav className="footer-policy-links" aria-label="Legal information">
            <Link href="/privacy">{t.nav.footer.privacyPolicy}</Link>
            <Link href="/terms">{t.nav.footer.termsOfUse}</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
