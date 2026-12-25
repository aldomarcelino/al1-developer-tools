import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Files,
  GraduationCap,
} from "lucide-react";
import {
  audienceToolkits,
  studentToolGroups,
  type AudienceToolkit,
} from "@/config/audiences";
import { toolCopy, type Tool } from "@/config/tools";
import { ToolIcon } from "@/components/cummon/tool-icon";
import type { Locale } from "@/lib/i18n/config";
import { applyAudienceCopy, type AudienceDictionary } from "../lib/audience-mapper";
import { MobilePersonaSwitcher, MobileToolkitGroupFilter } from "./mobile-toolkit-nav";
import styles from "../student-toolkit.module.css";

const groups = [
  { id: "study", icon: BookOpen },
  { id: "writing", icon: Files },
  { id: "planning", icon: GraduationCap },
] as const;

const workflow = [
  { slug: "latex-editor", icon: "latex" },
  { slug: "citation-generator", icon: "quote" },
  { slug: "pdf-compare", icon: "pdfcompare" },
] as const;

const copy = {
  id: {
    allToolkits: "Semua paket alat",
    studentToolkit: "Alat untuk mahasiswa",
    compress: "Buka Dashboard Mahasiswa",
    browse: "Lihat semua alat",
    workflow: "Siapkan laporan & sitasi",
    steps: [
      "Tulis persamaan di Editor LaTeX",
      "Buat sitasi APA, IEEE, atau MLA",
      "Bandingkan revisi PDF akhir",
    ],
    directory: "Alat sesuai kebutuhan",
    groups: {
      study: {
        shortLabel: "Belajar",
        title: "Belajar, sains & riset",
        description: "Tulis laporan LaTeX, buat sitasi, plot grafik, dan hitung cepat.",
      },
      writing: {
        shortLabel: "Tulisan",
        title: "Catatan, tulisan & dokumen",
        description: "Susun catatan Markdown, konversi dokumen, dan periksa jumlah kata.",
      },
      planning: {
        shortLabel: "Jadwal",
        title: "Jadwal, skripsi & fokus",
        description: "Susun rencana SKS, jadwal kuliah, dan sesi belajar fokus.",
      },
    },
    other: "Paket alat lainnya",
    workflowsTitle: "Alur populer mahasiswa",
  },
  en: {
    allToolkits: "All toolkits",
    studentToolkit: "Student toolkit",
    compress: "Open Student Dashboard",
    browse: "Browse student tools",
    workflow: "Write and cite a lab report",
    steps: [
      "Write equations in LaTeX Editor",
      "Format APA, IEEE, or MLA citations",
      "Compare final PDF revisions",
    ],
    directory: "Find tools by task",
    groups: {
      study: {
        shortLabel: "Study",
        title: "Study, math & research",
        description:
          "Write LaTeX reports, format citations, plot graphs, and run calculations.",
      },
      writing: {
        shortLabel: "Writing",
        title: "Writing, notes & docs",
        description: "Draft in Markdown, convert study documents, and review drafts.",
      },
      planning: {
        shortLabel: "Schedule",
        title: "Schedule, thesis & focus",
        description:
          "Plan credits, build class schedules, and time focused study sessions.",
      },
    },
    other: "Other toolkits",
    workflowsTitle: "Popular student workflows",
  },
} as const;

export function StudentToolkitPage({
  audience,
  locale,
  audiences,
}: {
  audience: AudienceToolkit & { tools: Tool[] };
  locale: Locale;
  audiences: AudienceDictionary;
}) {
  const labels = copy[locale];
  const intro = applyAudienceCopy(audience, audiences);
  const tools = new Map(
    audience.tools.map((tool) => [tool.slug, toolCopy(tool, locale)])
  );

  return (
    <div className={`page-width ${styles.page}`}>
      <MobilePersonaSwitcher
        currentSlug={audience.slug}
        audiences={audiences}
        locale={locale}
      />
      <Link href="/#toolkits" className={styles.back}>
        <ArrowLeft size={16} aria-hidden="true" /> {labels.allToolkits}
      </Link>
      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>
            <GraduationCap size={19} aria-hidden="true" /> {labels.studentToolkit}
          </p>
          <h1>{intro.headline}</h1>
          <p className={styles.lead}>{intro.description}</p>
          <div className={styles.actions}>
            <Link href="/student-dashboard" className={styles.primary}>
              {labels.compress} <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <a href="#student-tools" className={styles.secondary}>
              {labels.browse} <ArrowDown size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
        <section className={styles.workflow} aria-labelledby="student-workflow">
          <div className={styles.workflowHeading}>
            <h2 id="student-workflow">{labels.workflow}</h2>
            <Image
              className={styles.mascot}
              src="/mascot/ramu-mahasiswa-v2.webp"
              alt=""
              width={1728}
              height={2304}
              unoptimized
            />
          </div>
          <ol>
            {workflow.map(({ slug, icon }, index) => (
              <li key={slug}>
                <Link href={`/tools/${slug}`} prefetch={false}>
                  <span className={styles.stepIcon} aria-hidden="true">
                    <ToolIcon name={icon} size={19} />
                  </span>
                  <span>{labels.steps[index]}</span>
                  <ArrowUpRight size={17} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ol>
        </section>
      </header>

      <section
        id="student-tools"
        className={styles.directory}
        aria-labelledby="student-tools-title"
      >
        <h2 id="student-tools-title">{labels.directory}</h2>
        <MobileToolkitGroupFilter
          accent="lime"
          locale={locale}
          ariaLabel={labels.directory}
          groups={groups.map(({ id }, index) => ({
            slot: String(index),
            label: labels.groups[id].shortLabel,
            anchorId: `student-group-${id}`,
            count: studentToolGroups[id].filter((slug) => tools.has(slug)).length,
          }))}
        >
          <div className={styles.groups}>
            {groups.map(({ id, icon: Icon }, index) => {
              const group = labels.groups[id];
              return (
                <section
                  key={id}
                  id={`student-group-card-${id}`}
                  data-group-slot={String(index)}
                  className={styles.group}
                  data-group={id}
                  aria-labelledby={`student-group-${id}`}
                >
                  <div className={styles.groupHeader}>
                    <span className={styles.groupIcon}>
                      <Icon size={23} aria-hidden="true" />
                    </span>
                    <h3 id={`student-group-${id}`}>{group.title}</h3>
                    <p>{group.description}</p>
                  </div>
                  <ul className={styles.toolList}>
                    {studentToolGroups[id].map((slug) => {
                      const tool = tools.get(slug);
                      if (!tool) return null;
                      return (
                        <li key={slug}>
                          <Link href={`/tools/${slug}`} prefetch={false}>
                            <span>{tool.name}</span>
                            <ArrowUpRight size={16} aria-hidden="true" />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        </MobileToolkitGroupFilter>
      </section>

      <section className={styles.workflows} aria-labelledby="student-workflows-title">
        <h2 id="student-workflows-title">{labels.workflowsTitle}</h2>
        <div className={styles.workflowGrid}>
          {intro.workflows.map((wf) => (
            <article key={wf.title} className={styles.workflowCard}>
              <div>
                <h3>{wf.title}</h3>
                <p>{wf.description}</p>
              </div>
              <div className={styles.workflowSteps}>
                {wf.steps.map((step, idx) => (
                  <span key={step.slug} className={styles.workflowStepItem}>
                    <Link
                      href={`/tools/${step.slug}`}
                      prefetch={false}
                      className={styles.workflowPill}
                    >
                      <span className={styles.workflowNum}>{idx + 1}</span>
                      {step.label}
                    </Link>
                    {idx < wf.steps.length - 1 && (
                      <ArrowRight size={13} aria-hidden="true" />
                    )}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <nav className={styles.other} aria-labelledby="student-other-title">
        <h2 id="student-other-title">{labels.other}</h2>
        <div className={styles.otherLinks}>
          {audienceToolkits
            .filter((toolkit) => toolkit.slug !== audience.slug)
            .map((toolkit) => (
              <Link
                key={toolkit.slug}
                href={`/for/${toolkit.slug}`}
                prefetch={false}
                className={styles.otherPill}
              >
                {audiences[toolkit.slug].name}
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            ))}
        </div>
      </nav>
    </div>
  );
}
