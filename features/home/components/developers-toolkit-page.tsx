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
import { audienceToolkits, type AudienceToolkit } from "@/config/audiences";
import { toolCopy, tools, type Tool } from "@/config/tools";
import type { Locale } from "@/lib/i18n/config";
import { audienceCopy } from "../lib/audience-copy";
import styles from "../developers-toolkit.module.css";

const copy = {
  id: {
    allToolkits: "Semua paket alat",
    primaryCta: "Rapikan JSON",
    secondaryCta: "Decode JWT",
    terminalLabel: "workbench.local",
    commands: [
      { slug: "json-formatter", cmd: "$ json.format()", label: "Rapikan & validasi JSON" },
      { slug: "jwt-decoder", cmd: "$ jwt.inspect()", label: "Baca header & klaim JWT" },
      { slug: "regex-tester", cmd: "$ regex.test()", label: "Uji pola & tangkapan" },
      { slug: "qa-bug-report", cmd: "$ qa.capture()", label: "Buat laporan bug lengkap" },
    ],
    matrixTitle: "Alat berdasarkan alur kerja teknis",
    columns: [
      {
        tag: "data",
        title: "Data & Payload",
        desc: "Rapikan JSON, konversi ke TypeScript, format SQL, dan encode Base64/URL.",
        icon: Braces,
        slugs: ["json-formatter", "json-to-typescript", "sql-formatter", "base64-url"],
      },
      {
        tag: "inspect",
        title: "Token, Pola & Diff",
        desc: "Periksa JWT, uji regex, bandingkan perubahan kode, dan susun jadwal cron.",
        icon: KeyRound,
        slugs: ["jwt-decoder", "regex-tester", "diff-viewer", "cron-builder"],
      },
      {
        tag: "qa",
        title: "QA & Reproduksi Bug",
        desc: "Rekam reproduksi, ambil tangkapan layar rapi, dan susun laporan bug.",
        icon: Bug,
        slugs: ["qa-bug-report", "screen-recorder", "screenshot-studio"],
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
        desc: "Format JSON, generate TypeScript types, tidy SQL, and encode Base64/URL.",
        icon: Braces,
        slugs: ["json-formatter", "json-to-typescript", "sql-formatter", "base64-url"],
      },
      {
        tag: "inspect",
        title: "Tokens, Regex & Diffs",
        desc: "Decode JWTs, test regular expressions, compare code diffs, and build cron.",
        icon: KeyRound,
        slugs: ["jwt-decoder", "regex-tester", "diff-viewer", "cron-builder"],
      },
      {
        tag: "qa",
        title: "QA & Reproduction",
        desc: "Record screen reproductions, frame screenshots, and file clean bug reports.",
        icon: Bug,
        slugs: ["qa-bug-report", "screen-recorder", "screenshot-studio"],
      },
    ],
    pipelinesTitle: "Fast debugging pipelines",
    other: "Other toolkits",
  },
} as const;

export function DevelopersToolkitPage({
  audience,
  locale,
}: {
  audience: AudienceToolkit;
  locale: Locale;
}) {
  const c = copy[locale];
  const localizedAudience = audienceCopy(audience, locale);
  const toolMap = new Map<string, Tool>(
    tools.filter((t) => t.status === "available").map((t) => [t.slug, t])
  );
  const others = audienceToolkits.filter((item) => item.slug !== audience.slug);

  return (
    <main className={`page-width ${styles.page}`}>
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
              <span className={styles.dot} style={{ background: "#FFB9AE" }} />
              <span className={styles.dot} style={{ background: "#FAFF91" }} />
              <span className={styles.dot} style={{ background: "#26D88D" }} />
            </div>
            <span style={{ fontFamily: "var(--font-code)", fontSize: 11, color: "#9ca3af" }}>
              {c.terminalLabel}
            </span>
          </div>

          <div className={styles.terminalCmdList}>
            {c.commands.map((item) => (
              <Link
                key={item.slug}
                href={`/tools/${item.slug}`}
                className={styles.terminalCmd}
              >
                <div>
                  <span className={styles.cmdPrompt}>{item.cmd}</span>{" "}
                  <span style={{ color: "#bcbcbc" }}>— {item.label}</span>
                </div>
                <ArrowUpRight size={14} />
              </Link>
            ))}
          </div>
        </aside>
      </section>

      {/* 3-Column Modular Tool Matrix */}
      <section>
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>{c.matrixTitle}</h2>
        </div>

        <div className={styles.matrixGrid}>
          {c.columns.map((col) => {
            const colTools = col.slugs.flatMap((slug) => {
              const found = toolMap.get(slug);
              return found ? [found] : [];
            });
            return (
              <article key={col.tag} className={styles.matrixCol}>
                <div className={styles.colHeader}>
                  <h3 className={styles.colTitle}>{col.title}</h3>
                  <span className={styles.colTag}>{col.tag}</span>
                </div>
                <p className={styles.colDesc}>{col.desc}</p>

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
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>{wf.title}</h3>
                <p className={styles.colDesc} style={{ marginTop: 4 }}>
                  {wf.description}
                </p>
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
              {audienceCopy(item, locale).name}
              <ArrowRight size={13} />
            </Link>
          ))}
        </div>
      </nav>
    </main>
  );
}
