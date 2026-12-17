"use client";

import { useId, useState } from "react";
import Image from "next/image";
import {
  ArrowRight,
  ArrowUpRight,
  BookHeart,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  Clock,
  Compass,
  Download,
  Eye,
  LibraryBig,
  LockKeyhole,
  Feather,
  ShieldCheck,
  PenTool,
  Sun,
} from "lucide-react";
import { ToolFaq } from "@/components/cummon/tool-faq";
import { TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/format-message";
import { MOOD_IDS, type JournalTemplate, type JournalView, type MoodId } from "../types";
import { MoodIcon, TemplateArtwork } from "./mood-icon";
import styles from "../styles.module.css";

const SAMPLE_PIXEL_PATTERN: readonly (MoodId | null)[] = [
  "calm",
  "happy",
  "amazing",
  "calm",
  "neutral",
  "happy",
  "calm",
  "anxious",
  "calm",
  "happy",
  "amazing",
  "happy",
  null,
  "calm",
  "sad",
  "neutral",
  "calm",
  "happy",
  "amazing",
  "calm",
  "happy",
  "calm",
  "frustrated",
  "neutral",
  "calm",
  "happy",
  "amazing",
  "calm",
];

const TRACK_ICONS = [Sun, Compass, PenTool] as const;
const TRACK_ACCENTS = ["orange", "green", "lilac"] as const;
const STUDIO_LINKS = {
  write: { icon: Feather, accent: "lime" },
  calendar: { icon: CalendarDays, accent: "green" },
  entries: { icon: LibraryBig, accent: "lilac" },
  insights: { icon: ChartNoAxesColumnIncreasing, accent: "orange" },
} as const satisfies Partial<
  Record<JournalView, { icon: typeof Feather; accent: string }>
>;
const TRUST_ICONS = [ShieldCheck, LockKeyhole, Download] as const;

interface JournalLandingProps {
  ready: boolean;
  hasExistingData: boolean;
  entryCount: number;
  moodCount: number;
  isLocked: boolean;
  builtInTemplates: readonly JournalTemplate[];
  onEnterStudio: (view?: JournalView, options?: { startNew?: boolean }) => void;
  onLaunchTemplate: (templateId: string) => void;
  onEnterPreview: () => void;
}

export function JournalLanding({
  ready,
  hasExistingData,
  entryCount,
  moodCount,
  isLocked,
  builtInTemplates,
  onEnterStudio,
  onLaunchTemplate,
  onEnterPreview,
}: JournalLandingProps) {
  const { t } = useI18n();
  const c = t.journalStudio;
  const lc = c.landing;

  const moodGroupName = useId();
  const [demoMood, setDemoMood] = useState<MoodId>("calm");

  const templateMap = new Map(builtInTemplates.map((tpl) => [tpl.id, tpl]));

  const faqItems = lc.faqs.map((item, idx) => ({
    id: `journal-faq-${idx}`,
    question: item.question,
    answer: item.answer,
  }));

  return (
    <div className={styles.landingRoot}>
      <header className={styles.heroSplit} aria-labelledby="journal-landing-title">
        <div className={styles.heroBrandPanel}>
          <span className={styles.heroKicker}>
            <BookHeart size={15} aria-hidden="true" />
            <span>{lc.eyebrow}</span>
          </span>

          <div>
            <h1 id="journal-landing-title" className={styles.heroDisplayTitle}>
              {lc.headline}
            </h1>

            <p className={styles.heroDisplayLead}>{lc.description}</p>

            {ready && hasExistingData && !isLocked && (
              <p className={styles.heroSavedTag}>
                <ShieldCheck size={14} aria-hidden="true" />
                <span>
                  {formatMessage(lc.savedSummary, {
                    entries: entryCount,
                    moods: moodCount,
                  })}
                </span>
              </p>
            )}
          </div>

          <div className={styles.heroBtnRow}>
            <button
              type="button"
              className={styles.heroPrimaryInkBtn}
              disabled={!ready}
              onClick={() => onEnterStudio("overview")}
            >
              <span>
                {hasExistingData || isLocked ? lc.continueStudio : lc.openStudio}
              </span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>

            {!isLocked && (
              <button
                type="button"
                className={styles.heroSecondaryOutlineBtn}
                disabled={!ready}
                onClick={() => onEnterStudio("write", { startNew: true })}
              >
                <Feather size={15} aria-hidden="true" />
                <span>{lc.writeNow}</span>
              </button>
            )}

            <button
              type="button"
              className={styles.heroGhostTextBtn}
              disabled={!ready}
              onClick={onEnterPreview}
            >
              <Eye size={15} aria-hidden="true" />
              <span>{lc.previewStudio}</span>
            </button>
          </div>
        </div>

        <div className={styles.heroSide}>
          <div className={styles.heroArtwork}>
            <Image
              src="/journal-studio/ramu-journaling.webp"
              alt={lc.artworkAlt}
              fill
              unoptimized
            />
          </div>

          <section className={styles.moodPanel} aria-labelledby="journal-mood-title">
            <div className={styles.moodPanelHead}>
              <h2 id="journal-mood-title">{lc.previewPixelsLabel}</h2>
              <span className={styles.landingSelectedMoodTag} aria-hidden="true">
                <MoodIcon mood={demoMood} size={22} showSymbol={false} />
                {c.moods[demoMood]}
              </span>
            </div>
            <p className={styles.moodHint}>{lc.previewSubtitle}</p>

            <fieldset className={styles.landingMoodRow} aria-label={lc.previewTitle}>
              {MOOD_IDS.map((mood) => (
                <label
                  key={mood}
                  className={styles.landingMoodOption}
                  title={c.moods[mood]}
                >
                  <TextField
                    standalone
                    type="radio"
                    name={moodGroupName}
                    value={mood}
                    aria-label={c.moods[mood]}
                    checked={demoMood === mood}
                    onChange={() => setDemoMood(mood)}
                  />
                  <span className={styles.landingMoodBtn} data-mood={mood}>
                    <MoodIcon mood={mood} size={34} />
                  </span>
                </label>
              ))}
            </fieldset>

            <div className={styles.landingPixelsGrid} aria-hidden="true">
              {SAMPLE_PIXEL_PATTERN.map((cellMood, idx) => {
                const isSelected = idx === SAMPLE_PIXEL_PATTERN.length - 1;
                return (
                  <span
                    key={idx}
                    className={isSelected ? styles.landingPixelToday : undefined}
                    data-mood={isSelected ? demoMood : (cellMood ?? "none")}
                  />
                );
              })}
            </div>
          </section>
        </div>
      </header>

      <nav className={styles.studioLinks} aria-label={lc.packetTitle}>
        {lc.packetItems.map((item) => {
          const tab = item.tab as keyof typeof STUDIO_LINKS;
          const { icon: Icon, accent } = STUDIO_LINKS[tab];
          return (
            <button
              key={tab}
              type="button"
              className={styles.studioLink}
              data-accent={accent}
              disabled={!ready}
              onClick={() => onEnterStudio(tab)}
            >
              <span className={styles.studioLinkIcon}>
                <Icon size={20} aria-hidden="true" />
              </span>
              <ArrowUpRight
                className={styles.studioLinkArrow}
                size={18}
                aria-hidden="true"
              />
              <strong>{item.title}</strong>
              <small>{item.sub}</small>
            </button>
          );
        })}
      </nav>

      <section className={styles.ritualSection} aria-labelledby="journal-rituals-heading">
        <div>
          <h2 id="journal-rituals-heading" className={styles.ritualSectionTitle}>
            {lc.ritualsTitle}
          </h2>
          <p className={styles.sectionSub}>{lc.ritualsSub}</p>
        </div>

        <div className={styles.ritualGrid}>
          {lc.ritualTracks.map((track, idx) => {
            const TrackIcon = TRACK_ICONS[idx % TRACK_ICONS.length];
            const accent = TRACK_ACCENTS[idx % TRACK_ACCENTS.length];
            const trackTemplates = track.templateIds
              .map((id) => templateMap.get(id))
              .filter((tpl): tpl is JournalTemplate => Boolean(tpl));

            return (
              <article
                key={track.id}
                id={`ritual-${track.id}`}
                className={styles.ritualTrackCard}
              >
                <div className={styles.ritualTrackBanner} data-accent={accent}>
                  <span className={styles.ritualTrackIcon}>
                    <TrackIcon size={20} aria-hidden="true" />
                  </span>
                  <h3 className={styles.ritualTrackTitle}>{track.title}</h3>
                </div>

                <div className={styles.ritualTrackBody}>
                  <p className={styles.sectionSub}>{track.desc}</p>

                  <ul className={styles.ritualTemplateList}>
                    {trackTemplates.map((tpl) => (
                      <li key={tpl.id}>
                        <button
                          type="button"
                          className={styles.ritualTemplateRow}
                          disabled={!ready}
                          onClick={() => onLaunchTemplate(tpl.id)}
                        >
                          <span className={styles.ritualTplArt} aria-hidden="true">
                            <TemplateArtwork icon={tpl.icon} accent={tpl.accent} />
                          </span>
                          <span className={styles.ritualTplCopy}>
                            <strong>{tpl.name}</strong>
                            <small>
                              <Clock size={11} aria-hidden="true" />{" "}
                              {formatMessage(c.templates.estimatedTime, {
                                minutes: tpl.estimatedMinutes,
                              })}
                            </small>
                          </span>
                          <ArrowRight size={15} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className={styles.trustStripGrid} aria-label={lc.privacyTitle}>
        {lc.trustRow.map((item, idx) => {
          const Icon = TRUST_ICONS[idx % TRUST_ICONS.length];
          return (
            <article key={item.title} className={styles.trustStripCard}>
              <span className={styles.trustStripIcon} aria-hidden="true">
                <Icon size={18} />
              </span>
              <h3 className={styles.trustStripTitle}>{item.title}</h3>
              <p className={styles.sectionSub}>{item.body}</p>
            </article>
          );
        })}
      </section>

      <ToolFaq title={lc.faqTitle} items={faqItems} />
    </div>
  );
}
