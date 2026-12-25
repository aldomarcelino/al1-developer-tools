import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  FileStack,
  Kanban,
  ListChecks,
  ShieldCheck,
  UserSquare2,
} from "lucide-react";
import { ToolIcon } from "@/components/cummon/tool-icon";
import {
  audienceToolkits,
  jobSeekerToolGroups,
  type AudienceToolkit,
} from "@/config/audiences";
import { toolCopy, tools, type Tool } from "@/config/tools";
import type { Locale } from "@/lib/i18n/config";
import { applyAudienceCopy, type AudienceDictionary } from "../lib/audience-mapper";
import { MobilePersonaSwitcher, MobileToolkitGroupFilter } from "./mobile-toolkit-nav";
import styles from "../job-seekers-toolkit.module.css";

const copy = {
  id: {
    allToolkits: "Semua paket alat",
    packetTitle: "Checklist lamaran",
    packetItems: [
      {
        slug: "cv-builder",
        title: "Pembuat CV",
        sub: "Susun CV rapi & ekspor Word / PDF",
      },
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
        slug: "job-application-tracker",
        title: "Tracker Lamaran Kerja",
        sub: "Catat lamaran, interview & follow-up",
      },
    ],
    primaryCta: "Buat CV",
    secondaryCta: "Buka Tracker Lamaran",
    journeyTitle: "Alat berdasarkan tahap melamar",
    stagesLabel: "Tahap lamaran",
    stages: [
      {
        step: "Tahap 01",
        title: "Foto & CV profesional",
        description: "Siapkan pas foto formal dan CV yang bersih dalam hitungan menit.",
        icon: UserSquare2,
        slugs: jobSeekerToolGroups.identity,
      },
      {
        step: "Tahap 02",
        title: "Lindungi & sesuaikan dokumen",
        description: "Beri watermark pada KTP/KK dan atur ukuran file agar lolos portal.",
        icon: ShieldCheck,
        slugs: jobSeekerToolGroups.protect,
      },
      {
        step: "Tahap 03",
        title: "Satukan berkas PDF lamaran",
        description:
          "Gabungkan sertifikat, konversi Word/gambar ke PDF, dan tanda tangani.",
        icon: FileStack,
        slugs: jobSeekerToolGroups.documents,
      },
      {
        step: "Tahap 04",
        title: "Pantau progres pencarian kerja",
        description:
          "Kelola pipeline lamaran, jadwal interview lintas zona waktu, dan tenggat.",
        icon: Kanban,
        featured: true,
        slugs: jobSeekerToolGroups.tracking,
      },
    ],
    workflowsTitle: "Alur populer pelamar kerja",
    workflowsSub:
      "Ikuti urutan alat berikut agar berkas siap unggah ke portal rekrutmen.",
    other: "Paket alat lainnya",
  },
  en: {
    allToolkits: "All toolkits",
    packetTitle: "Application checklist",
    packetItems: [
      {
        slug: "cv-builder",
        title: "CV Builder",
        sub: "Draft a clean résumé & export Word / PDF",
      },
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
        slug: "job-application-tracker",
        title: "Job Application Tracker",
        sub: "Organize applications, interviews & follow-ups",
      },
    ],
    primaryCta: "Build your CV",
    secondaryCta: "Open Job Tracker",
    journeyTitle: "Tools by application stage",
    stagesLabel: "Application stages",
    stages: [
      {
        step: "Stage 01",
        title: "ID photos & résumé",
        description: "Prepare formal portrait photos and a clean résumé in minutes.",
        icon: UserSquare2,
        slugs: jobSeekerToolGroups.identity,
      },
      {
        step: "Stage 02",
        title: "Protect & size files",
        description:
          "Watermark sensitive IDs, compress PDFs, and resize images for portals.",
        icon: ShieldCheck,
        slugs: jobSeekerToolGroups.protect,
      },
      {
        step: "Stage 03",
        title: "Package application PDFs",
        description:
          "Merge certificates, convert Word or scans to PDF, and annotate forms.",
        icon: FileStack,
        slugs: jobSeekerToolGroups.documents,
      },
      {
        step: "Stage 04",
        title: "Track your job search",
        description: "Manage your pipeline, interview timezones, and follow-up dates.",
        icon: Kanban,
        featured: true,
        slugs: jobSeekerToolGroups.tracking,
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

      <section className={styles.heroSplit} aria-labelledby="job-toolkit-title">
        <div className={styles.heroCopy}>
          <span className={styles.kicker}>
            <BriefcaseBusiness size={16} aria-hidden="true" />
            {localizedAudience.shortLabel}
          </span>
          <h1 id="job-toolkit-title" className={styles.heroTitle}>
            {localizedAudience.headline}
          </h1>
          <p className={styles.heroLead}>{localizedAudience.description}</p>
          <div className={styles.actions}>
            <Link href="/tools/cv-builder" className={styles.primaryBtn}>
              {c.primaryCta}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/tools/job-application-tracker" className={styles.secondaryBtn}>
              {c.secondaryCta}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <aside className={styles.packetCard} aria-labelledby="application-checklist">
          <header className={styles.packetHeader}>
            <ListChecks size={20} aria-hidden="true" />
            <h2 id="application-checklist" className={styles.packetTitle}>
              {c.packetTitle}
            </h2>
          </header>
          <ol className={styles.packetList}>
            {c.packetItems.map((item, idx) => (
              <li key={item.slug}>
                <Link href={`/tools/${item.slug}`} className={styles.packetItem}>
                  <span className={styles.packetNum} aria-hidden="true">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span className={styles.packetItemCopy}>
                    <strong>{item.title}</strong>
                    <small>{item.sub}</small>
                  </span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ol>
        </aside>
      </section>

      <section
        id="application-stages"
        className={styles.journey}
        aria-labelledby="application-stages-title"
      >
        <div className={styles.journeyHeader}>
          <h2 id="application-stages-title" className={styles.sectionTitle}>
            {c.journeyTitle}
          </h2>
          <Image
            className={styles.mascot}
            src="/mascot/ramu-jobseeker.webp"
            alt=""
            width={768}
            height={737}
            unoptimized
          />
          <nav className={styles.stageNavigation} aria-label={c.stagesLabel}>
            {c.stages.map((stage, index) => (
              <a key={stage.step} href={`#application-stage-${index + 1}`}>
                <span>{stage.step}</span>
                <strong>{stage.title}</strong>
                <ArrowDown size={14} aria-hidden="true" />
              </a>
            ))}
          </nav>
        </div>

        <MobileToolkitGroupFilter
          accent="orange"
          locale={locale}
          ariaLabel={c.stagesLabel}
          groups={c.stages.map((stage, index) => ({
            slot: String(index),
            label: stage.step,
            anchorId: `application-stage-${index + 1}`,
            count: stage.slugs.filter((slug) => toolMap.has(slug)).length,
          }))}
        >
          <div className={styles.stagesGrid}>
            {c.stages.map((stage, index) => {
              const StageIcon = stage.icon;
              const stageId = `application-stage-${index + 1}`;
              const stageTools = stage.slugs.flatMap((slug) => {
                const found = toolMap.get(slug);
                return found ? [toolCopy(found, locale)] : [];
              });
              return (
                <article
                  key={stageId}
                  id={stageId}
                  data-group-slot={String(index)}
                  aria-labelledby={`${stageId}-title`}
                  className={styles.stageCard}
                  data-featured={
                    "featured" in stage && stage.featured ? "true" : undefined
                  }
                >
                  <div className={styles.stageTop}>
                    <div>
                      <span className={styles.stageStep}>{stage.step}</span>
                      <h3 id={`${stageId}-title`} className={styles.stageTitle}>
                        {stage.title}
                      </h3>
                      <p className={styles.stageDesc}>{stage.description}</p>
                    </div>
                    <span className={styles.stageIcon} aria-hidden="true">
                      <StageIcon size={23} />
                    </span>
                  </div>
                  <ul className={styles.toolLinkList}>
                    {stageTools.map((tool, toolIndex) => (
                      <li
                        key={tool.slug}
                        className={toolIndex === 0 ? styles.featuredTool : undefined}
                      >
                        <Link href={`/tools/${tool.slug}`} className={styles.toolRowLink}>
                          <span className={styles.toolRowIcon} aria-hidden="true">
                            <ToolIcon name={tool.icon} size={toolIndex === 0 ? 20 : 16} />
                          </span>
                          <span className={styles.toolRowCopy}>
                            <strong>{tool.name}</strong>
                            {toolIndex === 0 && <small>{tool.description}</small>}
                          </span>
                          <ArrowUpRight size={15} aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </MobileToolkitGroupFilter>
      </section>

      <section className={styles.workflowsBand} aria-labelledby="application-workflows">
        <div>
          <h2 id="application-workflows" className={styles.sectionTitle}>
            {c.workflowsTitle}
          </h2>
          <p className={styles.sectionSub}>{c.workflowsSub}</p>
        </div>
        <div className={styles.workflowsGrid}>
          {localizedAudience.workflows.map((wf) => (
            <article key={wf.title} className={styles.workflowBox}>
              <h3>{wf.title}</h3>
              <p className={styles.workflowDescription}>{wf.description}</p>
              <ol className={styles.workflowSteps}>
                {wf.steps.map((step, index) => (
                  <li key={step.slug}>
                    <Link href={`/tools/${step.slug}`} className={styles.workflowLink}>
                      <span className={styles.workflowNumber} aria-hidden="true">
                        {index + 1}
                      </span>
                      <strong>{step.label}</strong>
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ol>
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
