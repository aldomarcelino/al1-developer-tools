import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  CheckCircle2,
  FileStack,
  Kanban,
  ShieldCheck,
  UserSquare2,
} from "lucide-react";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { audienceToolkits, type AudienceToolkit } from "@/config/audiences";
import { toolCopy, tools, type Tool } from "@/config/tools";
import type { Locale } from "@/lib/i18n/config";
import { audienceCopy } from "../lib/audience-copy";
import styles from "../job-seekers-toolkit.module.css";

const copy = {
  id: {
    allToolkits: "Semua paket alat",
    packetTitle: "Paket Siap Lamar",
    packetBadge: "4 langkah cepat",
    packetItems: [
      {
        slug: "pas-foto-studio",
        title: "Pas Foto Studio",
        sub: "Ukuran 2×3, 3×4, 4×6 & ganti background",
      },
      {
        slug: "watermark-ktp-kk",
        title: "Watermark KTP & KK",
        sub: "Lindungi dokumen identitas sebelum dikirim",
      },
      {
        slug: "cv-builder",
        title: "Pembuat CV",
        sub: "Susun CV rapi & ekspor Word / PDF",
      },
      {
        slug: "job-application-tracker",
        title: "Tracker Lamaran Kerja",
        sub: "Catat lamaran, interview & follow-up",
      },
    ],
    primaryCta: "Buka Tracker Lamaran",
    secondaryCta: "Buat Pas Foto",
    journeyTitle: "Alat berdasarkan tahap melamar",
    stages: [
      {
        step: "Tahap 01",
        title: "Foto & CV profesional",
        description: "Siapkan pas foto formal dan CV yang bersih dalam hitungan menit.",
        icon: UserSquare2,
        slugs: ["pas-foto-studio", "cv-builder", "heic-to-jpg"],
      },
      {
        step: "Tahap 02",
        title: "Lindungi & sesuaikan dokumen",
        description: "Beri watermark pada KTP/KK dan atur ukuran file agar lolos portal.",
        icon: ShieldCheck,
        slugs: ["watermark-ktp-kk", "image-resizer", "image-compressor"],
      },
      {
        step: "Tahap 03",
        title: "Satukan berkas PDF lamaran",
        description: "Konversi Word atau scan sertifikat, gabung, tanda tangani, dan kompres.",
        icon: FileStack,
        slugs: ["word-to-pdf", "image-to-pdf", "pdf-merge-split", "pdf-compressor", "pdf-editor"],
      },
      {
        step: "Tahap 04",
        title: "Pantau progres pencarian kerja",
        description: "Kelola pipeline lamaran, jadwal tes teknis, interview, dan penawaran.",
        icon: Kanban,
        featured: true,
        slugs: ["job-application-tracker"],
      },
    ],
    workflowsTitle: "Alur populer pelamar kerja",
    workflowsSub: "Ikuti urutan alat berikut agar berkas siap unggah ke portal rekrutmen.",
    other: "Paket alat lainnya",
  },
  en: {
    allToolkits: "All toolkits",
    packetTitle: "Application Readiness Packet",
    packetBadge: "4 quick steps",
    packetItems: [
      {
        slug: "pas-foto-studio",
        title: "Pas Foto Studio",
        sub: "2×3, 3×4, 4×6 cm & background replacement",
      },
      {
        slug: "watermark-ktp-kk",
        title: "KTP & KK Watermark",
        sub: "Protect ID & family documents before sharing",
      },
      {
        slug: "cv-builder",
        title: "CV Builder",
        sub: "Draft a clean résumé & export Word / PDF",
      },
      {
        slug: "job-application-tracker",
        title: "Job Application Tracker",
        sub: "Organize applications, interviews & follow-ups",
      },
    ],
    primaryCta: "Open Job Tracker",
    secondaryCta: "Create ID Photo",
    journeyTitle: "Tools by application stage",
    stages: [
      {
        step: "Stage 01",
        title: "ID photos & résumé",
        description: "Prepare formal portrait photos and a clean résumé in minutes.",
        icon: UserSquare2,
        slugs: ["pas-foto-studio", "cv-builder", "heic-to-jpg"],
      },
      {
        step: "Stage 02",
        title: "Protect & resize files",
        description: "Watermark sensitive IDs and optimize image dimensions for portals.",
        icon: ShieldCheck,
        slugs: ["watermark-ktp-kk", "image-resizer", "image-compressor"],
      },
      {
        step: "Stage 03",
        title: "Package application PDFs",
        description: "Convert Word or scans, merge certificates, annotate, and shrink PDFs.",
        icon: FileStack,
        slugs: ["word-to-pdf", "image-to-pdf", "pdf-merge-split", "pdf-compressor", "pdf-editor"],
      },
      {
        step: "Stage 04",
        title: "Track your job search",
        description: "Manage your pipeline, interview schedules, assessments, and offers.",
        icon: Kanban,
        featured: true,
        slugs: ["job-application-tracker"],
      },
    ],
    workflowsTitle: "Popular application workflows",
    workflowsSub: "Follow these tool sequences to get portal-ready documents fast.",
    other: "Other toolkits",
  },
} as const;

export function JobSeekersToolkitPage({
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

      {/* Asymmetric Career Command Header */}
      <section className={styles.heroSplit}>
        <div className={styles.heroCopy}>
          <span className={styles.kicker}>
            <BriefcaseBusiness size={14} />
            {localizedAudience.shortLabel}
          </span>
          <h1 className={styles.heroTitle}>{localizedAudience.headline}</h1>
          <p className={styles.heroLead}>{localizedAudience.description}</p>
          <div className={styles.actions}>
            <Link href="/tools/job-application-tracker" className={styles.primaryBtn}>
              {c.primaryCta}
              <ArrowRight size={16} />
            </Link>
            <Link href="/tools/pas-foto-studio" className={styles.secondaryBtn}>
              {c.secondaryCta}
            </Link>
          </div>
        </div>

        <aside className={styles.packetCard} aria-label={c.packetTitle}>
          <div className={styles.packetHeader}>
            <h2 className={styles.packetTitle}>{c.packetTitle}</h2>
            <span className={styles.packetBadge}>{c.packetBadge}</span>
          </div>

          <div className={styles.packetList}>
            {c.packetItems.map((item, idx) => (
              <Link
                key={item.slug}
                href={`/tools/${item.slug}`}
                className={styles.packetItem}
              >
                <div className={styles.packetItemLeft}>
                  <span className={styles.packetNum}>{idx + 1}</span>
                  <div>
                    <span className={styles.packetName}>{item.title}</span>
                    <span className={styles.packetSub}>{item.sub}</span>
                  </div>
                </div>
                <ArrowUpRight size={16} />
              </Link>
            ))}
          </div>
        </aside>
      </section>

      {/* 4-Stage Career Journey */}
      <section>
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>{c.journeyTitle}</h2>
        </div>

        <div className={styles.stagesGrid}>
          {c.stages.map((stage) => {
            const StageIcon = stage.icon;
            const stageTools = stage.slugs.flatMap((slug) => {
              const found = toolMap.get(slug);
              return found ? [found] : [];
            });
            return (
              <article
                key={stage.step}
                className={`${styles.stageCard} ${
                  "featured" in stage && stage.featured ? styles.stageCardFeatured : ""
                }`}
              >
                <div className={styles.stageTop}>
                  <span className={styles.stageStepPill}>{stage.step}</span>
                  <StageIcon size={20} />
                </div>
                <div>
                  <h3 className={styles.stageTitle}>{stage.title}</h3>
                  <p className={styles.stageDesc}>{stage.description}</p>
                </div>
                <div className={styles.toolLinkList}>
                  {stageTools.map((tool) => {
                    const localized = toolCopy(tool, locale);
                    return (
                      <Link
                        key={tool.slug}
                        href={`/tools/${tool.slug}`}
                        className={styles.toolRowLink}
                      >
                        <div className={styles.toolRowLeft}>
                          <span className={styles.toolRowIcon}>
                            <ToolIcon name={tool.icon} size={16} />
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

      {/* Dark Contrast Guided Workflows */}
      <section className={styles.workflowsBand} aria-label={c.workflowsTitle}>
        <div>
          <h2 className={styles.sectionTitle}>{c.workflowsTitle}</h2>
          <p style={{ margin: "6px 0 0", color: "#bcbcbc", fontSize: 14 }}>
            {c.workflowsSub}
          </p>
        </div>

        <div className={styles.workflowsGrid}>
          {localizedAudience.workflows.map((wf) => (
            <div key={wf.title} className={styles.workflowBox}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>{wf.title}</h3>
                <p style={{ margin: "4px 0 0", color: "#bcbcbc", fontSize: 13 }}>
                  {wf.description}
                </p>
              </div>
              <div className={styles.workflowSteps}>
                {wf.steps.map((step, i) => (
                  <span
                    key={step.slug}
                    style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
                  >
                    <Link href={`/tools/${step.slug}`} className={styles.workflowPill}>
                      <CheckCircle2 size={13} />
                      {step.label}
                    </Link>
                    {i < wf.steps.length - 1 && <ArrowRight size={13} />}
                  </span>
                ))}
              </div>
            </div>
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
