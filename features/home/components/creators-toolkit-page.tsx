import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Clapperboard,
  Image as ImageIcon,
  Megaphone,
  Mic,
  Palette,
} from "lucide-react";
import { ToolIcon } from "@/components/cummon/tool-icon";
import {
  audienceToolkits,
  creatorToolGroups,
  type AudienceToolkit,
} from "@/config/audiences";
import { toolCopy, tools, type Tool } from "@/config/tools";
import type { Locale } from "@/lib/i18n/config";
import { applyAudienceCopy, type AudienceDictionary } from "../lib/audience-mapper";
import { MobilePersonaSwitcher, MobileToolkitGroupFilter } from "./mobile-toolkit-nav";
import styles from "../creators-toolkit.module.css";

const copy = {
  id: {
    allToolkits: "Semua paket alat",
    primaryCta: "Rekam Layar",
    secondaryCta: "Kompres Gambar",
    dock: [
      {
        title: "Visual & Grafik",
        icon: Palette,
        section: "visuals",
      },
      {
        title: "Sosial & Kampanye",
        icon: Megaphone,
        section: "social",
      },
      {
        title: "Video & Suara",
        icon: Mic,
        section: "media",
      },
    ],
    bentoTitle: "Studio kreator dalam satu halaman",
    toolsLabel: "alat",
    visuals: {
      title: "Studio Visual & Aset Gambar",
      desc: "Optimalkan gambar untuk web, beri anotasi screenshot, hapus EXIF, dan buat QR.",
      slugs: creatorToolGroups.visuals,
    },
    social: {
      title: "Sosial & Link Kampanye",
      desc: "Buat carousel LinkedIn, rapikan caption, dan siapkan tautan UTM kampanye.",
      slugs: creatorToolGroups.social,
    },
    media: {
      title: "Rekam Layar & Audio",
      desc: "Rekam demo produk, ubah rekaman suara jadi teks, atau buat narasi suara.",
      slugs: creatorToolGroups.media,
    },
    recipesTitle: "Alur produksi konten",
    other: "Paket alat lainnya",
  },
  en: {
    allToolkits: "All toolkits",
    primaryCta: "Record Screen",
    secondaryCta: "Compress Images",
    dock: [
      {
        title: "Visuals & Graphics",
        icon: Palette,
        section: "visuals",
      },
      {
        title: "Social & Campaigns",
        icon: Megaphone,
        section: "social",
      },
      {
        title: "Video & Voice",
        icon: Mic,
        section: "media",
      },
    ],
    bentoTitle: "Your browser-based creator studio",
    toolsLabel: "tools",
    visuals: {
      title: "Visual & Image Studio",
      desc: "Optimize web images, frame screenshots, strip EXIF metadata, and generate QR codes.",
      slugs: creatorToolGroups.visuals,
    },
    social: {
      title: "Social & Campaign Links",
      desc: "Design LinkedIn carousels, format captions, and tag URLs with UTM parameters.",
      slugs: creatorToolGroups.social,
    },
    media: {
      title: "Screen, Speech & Audio",
      desc: "Record product demos, transcribe voice memos, and turn scripts into speech.",
      slugs: creatorToolGroups.media,
    },
    recipesTitle: "Content production workflows",
    other: "Other toolkits",
  },
} as const;

export function CreatorsToolkitPage({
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

  const renderStudio = (
    section: (typeof c.dock)[number]["section"],
    slotIndex: number
  ) => {
    const studio = c[section];
    const channel = c.dock.find((item) => item.section === section);
    const StudioIcon = channel?.icon ?? Clapperboard;
    const studioTools = studio.slugs.flatMap((slug) => {
      const tool = toolMap.get(slug);
      return tool ? [toolCopy(tool, locale)] : [];
    });

    return (
      <article
        id={`studio-${section}`}
        data-group-slot={String(slotIndex)}
        className={styles.bentoCard}
        data-studio={section}
        aria-labelledby={`studio-heading-${section}`}
      >
        <header className={styles.bentoHeader}>
          <div className={styles.bentoTopline}>
            <span className={styles.studioIcon} aria-hidden="true">
              <StudioIcon size={22} />
            </span>
            <span className={styles.bentoBadge}>
              {studioTools.length} {c.toolsLabel}
            </span>
          </div>
          <h3 id={`studio-heading-${section}`} className={styles.bentoTitle}>
            {studio.title}
          </h3>
          <p className={styles.studioDescription}>{studio.desc}</p>
        </header>
        <ul className={styles.toolGrid}>
          {studioTools.map((tool, index) => (
            <li key={tool.slug} className={index === 0 ? styles.featuredTool : undefined}>
              <Link href={`/tools/${tool.slug}`} className={styles.toolTile}>
                <span className={styles.toolTileIcon} aria-hidden="true">
                  <ToolIcon name={tool.icon} size={index === 0 ? 22 : 17} />
                </span>
                <span className={styles.toolCopy}>
                  <strong>{tool.name}</strong>
                  {index === 0 && <small>{tool.description}</small>}
                </span>
                <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </article>
    );
  };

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

      <section className={styles.studioHero} aria-labelledby="creator-title">
        <div className={styles.heroTop}>
          <span className={styles.kicker}>
            <Clapperboard size={15} aria-hidden="true" />
            {localizedAudience.shortLabel}
          </span>
          <h1 id="creator-title" className={styles.heroTitle}>
            {localizedAudience.name}
          </h1>
          <p className={styles.heroLead}>{localizedAudience.description}</p>
          <div className={styles.heroActions}>
            <Link href="/tools/screen-recorder" className={styles.primaryBtn}>
              {c.primaryCta}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/tools/image-compressor" className={styles.secondaryBtn}>
              <ImageIcon size={16} aria-hidden="true" />
              {c.secondaryCta}
            </Link>
          </div>
        </div>

        <nav className={styles.dockGrid} aria-label={c.bentoTitle}>
          {c.dock.map(({ icon: Icon, section, title }) => (
            <a key={section} href={`#studio-${section}`} className={styles.dockItem}>
              <span className={styles.dockIcon} aria-hidden="true">
                <Icon size={22} />
              </span>
              <strong>{title}</strong>
              <ArrowDown className={styles.dockArrow} size={17} aria-hidden="true" />
            </a>
          ))}
        </nav>
      </section>

      <section aria-labelledby="creator-studio-title">
        <div className={styles.sectionHead}>
          <h2 id="creator-studio-title" className={styles.sectionTitle}>
            {c.bentoTitle}
          </h2>
        </div>
        <MobileToolkitGroupFilter
          accent="lilac"
          locale={locale}
          ariaLabel={c.bentoTitle}
          groups={c.dock.map((item, index) => ({
            slot: String(index),
            label: item.title,
            anchorId: `studio-${item.section}`,
            count: c[item.section].slugs.filter((slug) => toolMap.has(slug)).length,
          }))}
        >
          <div className={styles.bentoGrid}>
            {renderStudio("visuals", 0)}
            <div className={styles.bentoStack}>
              {renderStudio("social", 1)}
              {renderStudio("media", 2)}
            </div>
          </div>
        </MobileToolkitGroupFilter>
      </section>

      {/* Content Production Workflows */}
      <section>
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>{c.recipesTitle}</h2>
        </div>

        <div className={styles.recipesGrid}>
          {localizedAudience.workflows.map((wf) => (
            <article key={wf.title} className={styles.recipeCard}>
              <div>
                <h3>{wf.title}</h3>
                <p className={styles.bentoDesc}>{wf.description}</p>
              </div>
              <div className={styles.recipeSteps}>
                {wf.steps.map((step, idx) => (
                  <span
                    key={step.slug}
                    style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
                  >
                    <Link href={`/tools/${step.slug}`} className={styles.recipePill}>
                      <span className={styles.recipeNum}>{idx + 1}</span>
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
