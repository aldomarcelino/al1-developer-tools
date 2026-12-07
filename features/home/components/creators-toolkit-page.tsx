import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Clapperboard,
  Image as ImageIcon,
  Megaphone,
  Mic,
  Palette,
} from "lucide-react";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { audienceToolkits, type AudienceToolkit } from "@/config/audiences";
import { toolCopy, tools, type Tool } from "@/config/tools";
import type { Locale } from "@/lib/i18n/config";
import { audienceCopy } from "../lib/audience-copy";
import styles from "../creators-toolkit.module.css";

const copy = {
  id: {
    allToolkits: "Semua paket alat",
    primaryCta: "Rekam Layar",
    secondaryCta: "Kompres Gambar",
    dock: [
      {
        title: "Visual & Grafik",
        desc: "Kompres, ubah ukuran, tangkapan layar, kode ke gambar, dan SVG.",
        icon: Palette,
      },
      {
        title: "Sosial & Kampanye",
        desc: "Rapikan caption media sosial dan buat tautan UTM yang rapi.",
        icon: Megaphone,
      },
      {
        title: "Video & Suara",
        desc: "Rekam demo layar, transkripsi ucapan, dan ubah teks ke suara.",
        icon: Mic,
      },
    ],
    bentoTitle: "Studio kreator dalam satu halaman",
    visuals: {
      badge: "6 alat",
      title: "Studio Visual & Aset Gambar",
      desc: "Optimalkan gambar untuk web, buat cuplikan kode, dan rapikan palet warna.",
      slugs: [
        "image-compressor",
        "image-resizer",
        "screenshot-studio",
        "code-to-image",
        "svg-optimizer",
        "color-tools",
      ],
    },
    social: {
      badge: "2 alat",
      title: "Sosial & Link Kampanye",
      desc: "Siapkan caption siap unggah dan parameter UTM untuk newsletter atau postingan.",
      slugs: ["caption-formatter", "utm-link-builder"],
    },
    media: {
      badge: "3 alat",
      title: "Rekam Layar & Audio",
      desc: "Rekam demo produk, ubah rekaman suara jadi teks, atau buat narasi suara.",
      slugs: ["screen-recorder", "speech-to-text", "text-to-speech"],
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
        desc: "Compress, resize, frame screenshots, turn code to images, and optimize SVGs.",
        icon: Palette,
      },
      {
        title: "Social & Campaigns",
        desc: "Clean social captions and generate tagged UTM campaign URLs.",
        icon: Megaphone,
      },
      {
        title: "Video & Voice",
        desc: "Capture screen demos, transcribe speech, and generate voiceovers.",
        icon: Mic,
      },
    ],
    bentoTitle: "Your browser-based creator studio",
    visuals: {
      badge: "6 tools",
      title: "Visual & Image Studio",
      desc: "Optimize web images, frame product screenshots, style code snippets, and pick colors.",
      slugs: [
        "image-compressor",
        "image-resizer",
        "screenshot-studio",
        "code-to-image",
        "svg-optimizer",
        "color-tools",
      ],
    },
    social: {
      badge: "2 tools",
      title: "Social & Campaign Links",
      desc: "Format clean social captions and tag URLs with UTM parameters.",
      slugs: ["caption-formatter", "utm-link-builder"],
    },
    media: {
      badge: "3 tools",
      title: "Screen, Speech & Audio",
      desc: "Record product demos, transcribe voice memos, and turn scripts into speech.",
      slugs: ["screen-recorder", "speech-to-text", "text-to-speech"],
    },
    recipesTitle: "Content production workflows",
    other: "Other toolkits",
  },
} as const;

export function CreatorsToolkitPage({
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

  const renderTools = (slugs: readonly string[]) =>
    slugs.flatMap((slug) => {
      const tool = toolMap.get(slug);
      if (!tool) return [];
      const localized = toolCopy(tool, locale);
      return [
        <Link key={tool.slug} href={`/tools/${tool.slug}`} className={styles.toolTile}>
          <div className={styles.toolTileLeft}>
            <span className={styles.toolTileIcon}>
              <ToolIcon name={tool.icon} size={16} />
            </span>
            <span style={{ fontSize: 13, fontWeight: 700 }}>{localized.name}</span>
          </div>
          <ArrowRight size={14} />
        </Link>,
      ];
    });

  return (
    <main className={`page-width ${styles.page}`}>
      <Link href="/#toolkits" className={styles.back}>
        <ArrowLeft size={15} />
        {c.allToolkits}
      </Link>

      {/* Studio Banner Hero */}
      <section className={styles.studioHero}>
        <div className={styles.heroTop}>
          <div>
            <span className={styles.kicker}>
              <Clapperboard size={14} />
              {localizedAudience.shortLabel}
            </span>
            <h1 className={styles.heroTitle}>{localizedAudience.headline}</h1>
            <p className={styles.heroLead}>{localizedAudience.description}</p>
          </div>

          <div className={styles.heroActions}>
            <Link href="/tools/screen-recorder" className={styles.primaryBtn}>
              {c.primaryCta}
              <ArrowRight size={16} />
            </Link>
            <Link href="/tools/image-compressor" className={styles.secondaryBtn}>
              <ImageIcon size={15} />
              {c.secondaryCta}
            </Link>
          </div>
        </div>

        <div className={styles.dockGrid}>
          {c.dock.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className={styles.dockItem}>
                <span className={styles.dockIcon}>
                  <Icon size={17} />
                </span>
                <div>
                  <strong style={{ fontSize: 14, display: "block" }}>{item.title}</strong>
                  <span style={{ fontSize: 12, color: "var(--muted)", lineHeight: 1.45 }}>
                    {item.desc}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Asymmetric Creator Studio Bento */}
      <section>
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>{c.bentoTitle}</h2>
        </div>

        <div className={styles.bentoGrid}>
          <article className={`${styles.bentoCard} ${styles.bentoCardLilac}`}>
            <div className={styles.bentoHeader}>
              <h3 className={styles.bentoTitle}>{c.visuals.title}</h3>
              <span className={styles.bentoBadge}>{c.visuals.badge}</span>
            </div>
            <p className={styles.bentoDesc}>{c.visuals.desc}</p>
            <div className={styles.toolGrid}>{renderTools(c.visuals.slugs)}</div>
          </article>

          <div className={styles.bentoStack}>
            <article className={styles.bentoCard}>
              <div className={styles.bentoHeader}>
                <h3 className={styles.bentoTitle}>{c.social.title}</h3>
                <span className={styles.bentoBadge}>{c.social.badge}</span>
              </div>
              <p className={styles.bentoDesc}>{c.social.desc}</p>
              <div className={`${styles.toolGrid} ${styles.toolGridSingle}`}>
                {renderTools(c.social.slugs)}
              </div>
            </article>

            <article className={styles.bentoCard}>
              <div className={styles.bentoHeader}>
                <h3 className={styles.bentoTitle}>{c.media.title}</h3>
                <span className={styles.bentoBadge}>{c.media.badge}</span>
              </div>
              <p className={styles.bentoDesc}>{c.media.desc}</p>
              <div className={`${styles.toolGrid} ${styles.toolGridSingle}`}>
                {renderTools(c.media.slugs)}
              </div>
            </article>
          </div>
        </div>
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
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>{wf.title}</h3>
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
              {audienceCopy(item, locale).name}
              <ArrowRight size={13} />
            </Link>
          ))}
        </div>
      </nav>
    </main>
  );
}
