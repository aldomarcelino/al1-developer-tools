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
import { audienceCopy } from "../lib/audience-copy";
import styles from "../student-toolkit.module.css";

const groups = [
  { id: "assignments", icon: Files },
  { id: "coursework", icon: BookOpen },
  { id: "graduation", icon: GraduationCap },
] as const;

const workflow = [
  { slug: "image-to-pdf", icon: "imagepdf" },
  { slug: "pdf-merge-split", icon: "pdf" },
  { slug: "pdf-compressor", icon: "pdfcompress" },
] as const;

const copy = {
  id: {
    allToolkits: "Semua paket alat",
    studentToolkit: "Alat untuk mahasiswa",
    compress: "Kompres PDF",
    browse: "Lihat semua alat",
    workflow: "Siapkan PDF tugas",
    steps: [
      "Ubah foto menjadi PDF",
      "Gabung dan urutkan halaman",
      "Cek batas ukuran setelah kompres",
    ],
    directory: "Alat sesuai kebutuhan",
    groups: {
      assignments: {
        title: "Berkas tugas",
        description: "Siapkan dan cek dokumen sebelum diunggah.",
      },
      coursework: {
        title: "Belajar & praktikum",
        description: "Tulis laporan, cek perhitungan, dan atur waktu belajar.",
      },
      graduation: {
        title: "Skripsi & kelulusan",
        description: "Susun target SKS, tinjau revisi, dan rapikan naskah.",
      },
    },
    other: "Paket alat lainnya",
    workflowsTitle: "Alur populer mahasiswa",
  },
  en: {
    allToolkits: "All toolkits",
    studentToolkit: "Student toolkit",
    compress: "Compress a PDF",
    browse: "Browse student tools",
    workflow: "Get a PDF ready to submit",
    steps: [
      "Turn photos into a PDF",
      "Merge and reorder pages",
      "Compress and check the size limit",
    ],
    directory: "Find tools by task",
    groups: {
      assignments: {
        title: "Assignment files",
        description: "Prepare and check documents before uploading them.",
      },
      coursework: {
        title: "Study & lab work",
        description: "Write reports, check calculations, and plan study sessions.",
      },
      graduation: {
        title: "Thesis & graduation",
        description: "Plan your credits, review revisions, and format your draft.",
      },
    },
    other: "Other toolkits",
    workflowsTitle: "Popular student workflows",
  },
} as const;

export function StudentToolkitPage({
  audience,
  locale,
}: {
  audience: AudienceToolkit & { tools: Tool[] };
  locale: Locale;
}) {
  const labels = copy[locale];
  const intro = audienceCopy(audience, locale);
  const tools = new Map(
    audience.tools.map((tool) => [tool.slug, toolCopy(tool, locale)])
  );

  return (
    <div className={`page-width ${styles.page}`}>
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
            <Link href="/tools/pdf-compressor" className={styles.primary}>
              {labels.compress} <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <a href="#student-tools" className={styles.secondary}>
              {labels.browse} <ArrowDown size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
        <section className={styles.workflow} aria-labelledby="student-workflow">
          <h2 id="student-workflow">{labels.workflow}</h2>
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
        <div className={styles.groups}>
          {groups.map(({ id, icon: Icon }) => {
            const group = labels.groups[id];
            return (
              <section
                key={id}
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
                {audienceCopy(toolkit, locale).name}
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            ))}
        </div>
      </nav>
    </div>
  );
}
