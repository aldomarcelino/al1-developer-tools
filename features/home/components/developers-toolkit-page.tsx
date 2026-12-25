import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bug,
  Braces,
  KeyRound,
  Terminal,
} from "lucide-react";
import { ToolIcon } from "@/components/cummon/tool-icon";
import {
  audienceToolkits,
  developerToolGroups,
  type AudienceToolkit,
} from "@/config/audiences";
import { toolCopy, tools, type Tool } from "@/config/tools";
import type { Locale } from "@/lib/i18n/config";
import { applyAudienceCopy, type AudienceDictionary } from "../lib/audience-mapper";
import { MobilePersonaSwitcher, MobileToolkitGroupFilter } from "./mobile-toolkit-nav";
import styles from "../developers-toolkit.module.css";

const copy = {
  id: {
    allToolkits: "Semua paket alat",
    primaryCta: "Rapikan JSON",
    secondaryCta: "Decode JWT",
    terminalLabel: "workbench.local",
    commands: [
      {
        slug: "json-formatter",
        cmd: "$ json.format()",
        label: "Rapikan & validasi JSON",
      },
      { slug: "jwt-decoder", cmd: "$ jwt.inspect()", label: "Baca header & klaim JWT" },
      { slug: "regex-tester", cmd: "$ regex.test()", label: "Uji pola & tangkapan" },
      { slug: "qa-bug-report", cmd: "$ qa.capture()", label: "Buat laporan bug lengkap" },
    ],
    matrixTitle: "Alat berdasarkan alur kerja teknis",
    columns: [
      {
        tag: "data",
        title: "Data & Payload",
        desc: "Rapikan JSON & SQL, buat tipe TypeScript, konversi YAML/CSV, dan data mock.",
        icon: Braces,
        slugs: developerToolGroups.data,
      },
      {
        tag: "security",
        title: "Token, Hash & Encoding",
        desc: "Periksa JWT, encode Base64/URL, hitung hash SHA, buat key acak, dan timestamp.",
        icon: KeyRound,
        slugs: developerToolGroups.security,
      },
      {
        tag: "qa",
        title: "Uji Pola, Kode & QA",
        desc: "Uji regex, buat laporan bug, bandingkan diff, cron, cURL, dan inspeksi IP.",
        icon: Bug,
        slugs: developerToolGroups.qa,
      },
    ],
    pipelinesTitle: "Alur debugging cepat",
    other: "Paket alat lainnya",
  },
  en: {
    allToolkits: "All toolkits",
    primaryCta: "Format JSON",
    secondaryCta: "Decode JWT",
    terminalLabel: "workbench.local",
    commands: [
      { slug: "json-formatter", cmd: "$ json.format()", label: "Format & validate JSON" },
      { slug: "jwt-decoder", cmd: "$ jwt.inspect()", label: "Inspect JWT claims" },
      { slug: "regex-tester", cmd: "$ regex.test()", label: "Test regex & matches" },
      { slug: "qa-bug-report", cmd: "$ qa.capture()", label: "Build QA bug report" },
    ],
    matrixTitle: "Tools by engineering workflow",
    columns: [
      {
        tag: "data",
        title: "Data & Payloads",
        desc: "Format JSON & SQL, generate TypeScript types, convert YAML/CSV, and mock data.",
        icon: Braces,
        slugs: developerToolGroups.data,
      },
      {
        tag: "security",
        title: "Tokens, Hash & Encoding",
        desc: "Decode JWTs, encode Base64/URL, compute hashes, generate keys, and timestamps.",
        icon: KeyRound,
        slugs: developerToolGroups.security,
      },
      {
        tag: "qa",
        title: "Regex, Code & QA",
        desc: "Test regex, file bug reports, compare diffs, build cron, cURL, and inspect IP.",
        icon: Bug,
        slugs: developerToolGroups.qa,
      },
    ],
    pipelinesTitle: "Fast debugging pipelines",
    other: "Other toolkits",
  },
} as const;

export function DevelopersToolkitPage({
  audience,
  locale,
  audiences,
}: {
  audience: AudienceToolkit;
  locale: Locale;
  audiences: AudienceDictionary;
}) {
  const c = copy[locale];
  const localizedAudience = applyAudienceCopy(audience, audiences);
  const toolMap = new Map<string, Tool>(
    tools.filter((t) => t.status === "available").map((t) => [t.slug, t])
  );
  const others = audienceToolkits.filter((item) => item.slug !== audience.slug);

  return (
    <div className={`page-width ${styles.page}`}>
      <MobilePersonaSwitcher
        currentSlug={audience.slug}
        audiences={audiences}
        locale={locale}
      />
      <Link href="/#toolkits" className={styles.back}>
        <ArrowLeft size={15} />
        {c.allToolkits}
      </Link>

      {/* Dark-Surface Developer Workbench Hero */}
      <section className={styles.workbenchHero}>
        <div>
          <span className={styles.kicker}>
            <Terminal size={14} />
            {localizedAudience.shortLabel}
          </span>
          <h1 className={styles.heroTitle}>{localizedAudience.headline}</h1>
          <p className={styles.heroLead}>{localizedAudience.description}</p>
          <div className={styles.heroActions}>
            <Link href="/tools/json-formatter" className={styles.primaryBtn}>
              {c.primaryCta}
              <ArrowRight size={16} />
            </Link>
            <Link href="/tools/jwt-decoder" className={styles.secondaryBtn}>
              {c.secondaryCta}
            </Link>
          </div>
        </div>

        <aside className={styles.terminalCard} aria-label={c.terminalLabel}>
          <div className={styles.terminalDots}>
            <div className={styles.dotsRow} aria-hidden="true">
              <span className={styles.dot} />
              <span className={styles.dot} />
              <span className={styles.dot} />
            </div>
            <span className={styles.terminalName}>{c.terminalLabel}</span>
          </div>

          <div className={styles.terminalCmdList}>
            {c.commands.map((item) => (
              <Link
                key={item.slug}
                href={`/tools/${item.slug}`}
                className={styles.terminalCmd}
              >
                <div>
                  <code className={styles.cmdPrompt}>{item.cmd}</code>
                  <span className={styles.cmdDescription}>{item.label}</span>
                </div>
                <ArrowUpRight size={14} />
              </Link>
            ))}
          </div>
        </aside>
      </section>

      {/* 3-Column Modular Tool Matrix */}
      <section aria-labelledby="developer-directory-title">
        <div className={styles.sectionHead}>
          <h2 id="developer-directory-title" className={styles.sectionTitle}>
            {c.matrixTitle}
          </h2>
          <nav className={styles.groupNav} aria-label={c.matrixTitle}>
            {c.columns.map((col) => (
              <a key={col.tag} href={`#dev-${col.tag}`}>
                {col.title}
              </a>
            ))}
          </nav>
        </div>

        <MobileToolkitGroupFilter
          accent="green"
          locale={locale}
          ariaLabel={c.matrixTitle}
          groups={c.columns.map((col, index) => ({
            slot: String(index),
            label: col.title,
            anchorId: `dev-${col.tag}`,
            count: col.slugs.filter((slug) => toolMap.has(slug)).length,
          }))}
        >
          <div className={styles.matrixGrid}>
            {c.columns.map((col, index) => {
              const colTools = col.slugs.flatMap((slug) => {
                const found = toolMap.get(slug);
                return found ? [found] : [];
              });
              return (
                <article
                  key={col.tag}
                  id={`dev-${col.tag}`}
                  data-group-slot={String(index)}
                  className={styles.matrixCol}
                >
                  <div className={styles.colHeader}>
                    <span className={styles.colTag}>
                      <col.icon size={16} aria-hidden="true" />
                      {col.tag}
                    </span>
                    <h3 className={styles.colTitle}>{col.title}</h3>
                    <p className={styles.colDesc}>{col.desc}</p>
                  </div>

                  <div className={styles.toolList}>
                    {colTools.map((tool) => {
                      const localized = toolCopy(tool, locale);
                      return (
                        <Link
                          key={tool.slug}
                          href={`/tools/${tool.slug}`}
                          className={styles.toolRow}
                        >
                          <div className={styles.toolRowLeft}>
                            <span className={styles.toolRowIcon}>
                              <ToolIcon name={tool.icon} size={15} />
                            </span>
                            <span style={{ fontSize: 13, fontWeight: 700 }}>
                              {localized.name}
                            </span>
                          </div>
                          <ArrowRight size={14} />
                        </Link>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        </MobileToolkitGroupFilter>
      </section>

      {/* Debugging Pipelines */}
      <section>
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>{c.pipelinesTitle}</h2>
        </div>

        <div className={styles.pipelinesGrid}>
          {localizedAudience.workflows.map((wf) => (
            <article key={wf.title} className={styles.pipelineCard}>
              <div>
                <h3>{wf.title}</h3>
                <p className={styles.colDesc}>{wf.description}</p>
              </div>
              <div className={styles.pipelineSteps}>
                {wf.steps.map((step, idx) => (
                  <span
                    key={step.slug}
                    style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
                  >
                    <Link href={`/tools/${step.slug}`} className={styles.pipelinePill}>
                      {step.label}
                    </Link>
                    {idx < wf.steps.length - 1 && <ArrowRight size={13} />}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Other Toolkits */}
      <nav className={styles.other} aria-label={c.other}>
        <strong style={{ fontSize: 14 }}>{c.other}</strong>
        <div className={styles.otherLinks}>
          {others.map((item) => (
            <Link
              key={item.slug}
              href={`/for/${item.slug}`}
              className={styles.otherLinkPill}
            >
              {audiences[item.slug].name}
              <ArrowRight size={13} />
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
