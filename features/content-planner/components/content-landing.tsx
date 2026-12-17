"use client";

import { useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  CalendarDays,
  Check,
  GitBranch,
  Layers,
  PenTool,
  Play,
  Plus,
  Video,
} from "lucide-react";
import { ToolFaq } from "@/components/cummon/tool-faq";
import { ActionButton } from "@/components/ui/action-button";
import { InlineTitleInput } from "@/components/ui/inline-title-input";
import { useI18n } from "@/lib/i18n/context";
import { PLATFORM_SPECS } from "../data/platform-specs";
import { WORKSPACE_PRESETS, type WorkspacePresetId } from "../data/presets";
import type { ContentWorkspace, PlannerTab } from "../types";
import styles from "../styles.module.css";

interface ContentLandingProps {
  hasExistingWorkspaces: boolean;
  activeWorkspace: ContentWorkspace | null;
  onEnterWorkspace: (tab?: PlannerTab) => void;
  onTrySampleWorkspace: () => void;
  onOpenNewWorkspaceModal: (presetId?: WorkspacePresetId, initialName?: string) => void;
}

const TRACK_ICONS = [PenTool, Video, Briefcase] as const;

export function ContentLanding({
  hasExistingWorkspaces,
  activeWorkspace,
  onEnterWorkspace,
  onTrySampleWorkspace,
  onOpenNewWorkspaceModal,
}: ContentLandingProps) {
  const { t, locale } = useI18n();
  const dict = t.contentPlanner;
  const lang = locale === "id" ? "id" : "en";

  const [quickStudioName, setQuickStudioName] = useState("");

  const faqItems = dict.hero.faqs.map((faq, idx) => ({
    id: `cp-faq-${idx}`,
    question: faq.q,
    answer: faq.a,
  }));

  const jumpToModule = (targetTab: PlannerTab) => {
    if (hasExistingWorkspaces) {
      onEnterWorkspace(targetTab);
    } else {
      onTrySampleWorkspace();
    }
  };

  return (
    <div className={styles.root}>
      {/* Editorial Hero inspired by crisp wireframe + layered workspace diagram */}
      <section className={styles.heroSplit} aria-label={dict.hero.title}>
        <div className={styles.heroCopy}>
          <h1 className={styles.heroTitle}>
            {dict.hero.titlePrefix}
            <span className={styles.heroHighlight}>
              {dict.hero.titleHighlight}
              <svg
                className={styles.heroUnderline}
                viewBox="0 0 220 22"
                fill="none"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M3 13 C58 5, 146 3, 217 11"
                  stroke="currentColor"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
                <path
                  d="M28 19 C88 14, 152 13, 198 18"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  opacity="0.78"
                />
              </svg>
            </span>
            {dict.hero.titleSuffix}
          </h1>

          <p className={styles.heroLead}>{dict.hero.lead}</p>

          {/* Integrated Pill Studio Bar */}
          <form
            className={styles.heroPillBar}
            onSubmit={(e) => {
              e.preventDefault();
              if (hasExistingWorkspaces && !quickStudioName.trim()) {
                onEnterWorkspace("overview");
                return;
              }
              onOpenNewWorkspaceModal("personal_branding", quickStudioName.trim());
            }}
          >
            <InlineTitleInput
              size="sm"
              data-field-variant="inline"
              className={styles.heroPillInput}
              value={quickStudioName}
              onChange={(e) => setQuickStudioName(e.target.value)}
              placeholder={dict.hero.namePlaceholder}
              aria-label={dict.hero.namePlaceholder}
            />
            {hasExistingWorkspaces && activeWorkspace && !quickStudioName.trim() ? (
              <ActionButton type="submit" variant="primary" size="sm">
                {dict.hero.continueCta}: {activeWorkspace.name}
                <ArrowRight size={15} aria-hidden="true" />
              </ActionButton>
            ) : (
              <ActionButton type="submit" variant="primary" size="sm">
                <Plus size={15} aria-hidden="true" />
                {dict.hero.createPillCta}
              </ActionButton>
            )}
          </form>

          <div className={styles.heroActions}>
            <ActionButton variant="secondary" size="sm" onClick={onTrySampleWorkspace}>
              <Play size={14} aria-hidden="true" />
              {dict.hero.sampleCta}
            </ActionButton>
            {hasExistingWorkspaces && (
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => onOpenNewWorkspaceModal("blank")}
              >
                <Plus size={14} aria-hidden="true" />
                {dict.hero.quickSetupCta}
              </ActionButton>
            )}
          </div>

          <div className={styles.heroMetrics}>
            <div className={styles.heroMetricItem}>
              <span className={styles.heroMetricValue}>{dict.hero.metric1Value}</span>
              <span className={styles.heroMetricLabel}>{dict.hero.metric1Label}</span>
            </div>
            <div className={styles.heroMetricItem}>
              <span className={styles.heroMetricValue}>{dict.hero.metric2Value}</span>
              <span className={styles.heroMetricLabel}>{dict.hero.metric2Label}</span>
            </div>
          </div>

          <p className={styles.heroNote}>{dict.hero.privacyNote}</p>
        </div>

        {/* Right Interactive Layered Wireframe Diagram */}
        <aside className={styles.isoStage} aria-label={dict.hero.checklistTitle}>
          <svg
            className={styles.isoWireframeBg}
            viewBox="0 0 520 400"
            fill="none"
            aria-hidden="true"
          >
            <rect
              x="36"
              y="26"
              width="448"
              height="340"
              rx="22"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="6 6"
            />
            <path
              d="M90 120 L220 120 L280 185 M200 280 L320 280 L385 215"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <circle cx="220" cy="120" r="4" fill="currentColor" />
            <circle cx="320" cy="280" r="4" fill="currentColor" />
          </svg>

          <div className={styles.isoDeck}>
            {/* Card 1: Calendar Slots */}
            <button
              type="button"
              className={`${styles.isoCard} ${styles.isoCardCalendar}`}
              onClick={() => jumpToModule("calendar")}
            >
              <span className={`${styles.isoChip} ${styles.tone_lime}`}>
                <CalendarDays size={12} aria-hidden="true" />
                {dict.tabs.calendar}
              </span>
              <span className={styles.isoCardTitle}>
                {dict.hero.previewCards.cadenceTitle}
              </span>
              <div className={styles.isoLineRows}>
                <div className={styles.isoMiniRow}>
                  <span>{dict.hero.previewCards.monTime}</span>
                  <strong>LinkedIn</strong>
                </div>
                <div className={styles.isoMiniRow}>
                  <span>{dict.hero.previewCards.wedTime}</span>
                  <strong>TikTok</strong>
                </div>
              </div>
            </button>

            {/* Card 2: Script & Repurpose Tree */}
            <button
              type="button"
              className={`${styles.isoCard} ${styles.isoCardStudio}`}
              onClick={() => jumpToModule("library")}
            >
              <span className={`${styles.isoChip} ${styles.tone_orange}`}>
                <GitBranch size={12} aria-hidden="true" />
                {dict.tabs.library}
              </span>
              <span className={styles.isoCardTitle}>
                {dict.hero.previewCards.sampleTopic}
              </span>
              <div className={styles.isoMiniRow}>
                <span>{dict.hero.previewCards.sampleLinked}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </div>
            </button>

            {/* Card 3: Production Board Checklist */}
            <button
              type="button"
              className={`${styles.isoCard} ${styles.isoCardBoard}`}
              onClick={() => jumpToModule("board")}
            >
              <span className={`${styles.isoChip} ${styles.tone_green}`}>
                <Check size={12} aria-hidden="true" />
                {dict.tabs.board}
              </span>
              <span className={styles.isoCardTitle}>
                {dict.hero.previewCards.productionReady}
              </span>
              <div className={styles.isoMiniRow}>
                <span>{dict.hero.previewCards.hookVerified}</span>
                <strong>5/5</strong>
              </div>
            </button>

            {/* Card 4: Snapshots & Export */}
            <button
              type="button"
              className={`${styles.isoCard} ${styles.isoCardAnalytics}`}
              onClick={() => jumpToModule("analytics")}
            >
              <span className={`${styles.isoChip} ${styles.tone_lilac}`}>
                <BarChart3 size={12} aria-hidden="true" />
                {dict.tabs.analytics}
              </span>
              <div className={styles.isoBars} aria-hidden="true">
                <span className={styles.isoBar} style={{ height: "42%" }} />
                <span className={styles.isoBar} style={{ height: "64%" }} />
                <span className={styles.isoBar} style={{ height: "54%" }} />
                <span
                  className={styles.isoBar}
                  style={{ height: "90%", background: "var(--palette-lime)" }}
                />
                <span className={styles.isoBar} style={{ height: "75%" }} />
              </div>
              <div className={styles.isoMiniRow}>
                <span>{dict.hero.previewCards.snapshotLogs}</span>
                <strong>CSV · ICS</strong>
              </div>
            </button>
          </div>

          <div className={styles.isoQuickDock}>
            {dict.hero.packetItems.map((item) => (
              <button
                key={item.tab}
                type="button"
                className={styles.isoDockBtn}
                onClick={() => jumpToModule(item.tab as PlannerTab)}
              >
                <Layers size={12} aria-hidden="true" />
                {dict.tabs[item.tab as PlannerTab]}
              </button>
            ))}
          </div>
        </aside>
      </section>

      {/* Preset Workflows Section styled after /for/developers matrix rows */}
      <section className={styles.presetsSection} aria-labelledby="content-presets-title">
        <div className={styles.sectionHead}>
          <h2 id="content-presets-title" className={styles.sectionTitle}>
            {dict.presetTracks.heading}
          </h2>
          <nav className={styles.groupNav} aria-label={dict.presetTracks.heading}>
            {dict.presetTracks.tracks.map((track) => (
              <a key={track.tag} href={`#preset-${track.tag}`}>
                {track.title}
              </a>
            ))}
          </nav>
        </div>

        <div className={styles.presetMatrix}>
          {dict.presetTracks.tracks.map((track, idx) => {
            const TrackIcon = TRACK_ICONS[idx % TRACK_ICONS.length];
            const trackPresets = track.presetIds.flatMap((id) => {
              const found = WORKSPACE_PRESETS.find((p) => p.id === id);
              return found ? [found] : [];
            });

            return (
              <article
                key={track.tag}
                id={`preset-${track.tag}`}
                className={styles.presetMatrixRow}
              >
                <div className={styles.colHeader}>
                  <span className={styles.colTag}>
                    <TrackIcon size={14} aria-hidden="true" />
                    {track.tag}
                  </span>
                  <h3 className={styles.colTitle}>{track.title}</h3>
                  <p className={styles.colDesc}>{track.desc}</p>
                </div>

                <div className={styles.presetRowList}>
                  {trackPresets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className={styles.presetRow}
                      onClick={() =>
                        onOpenNewWorkspaceModal(preset.id, quickStudioName.trim())
                      }
                    >
                      <div className={styles.presetRowLeft}>
                        <span className={styles.presetRowIcon} aria-hidden="true">
                          <TrackIcon size={15} />
                        </span>
                        <span>
                          <span className={styles.presetTitle}>{preset.name[lang]}</span>
                          <span className={styles.presetMeta}>
                            {preset.platforms
                              .map((p) => PLATFORM_SPECS[p].name)
                              .join(" · ")}{" "}
                            ({preset.frequencyPerWeek}x / wk)
                          </span>
                        </span>
                      </div>
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Unwrapped FAQ section matching repo standard */}
      <div className={styles.faqSection}>
        <ToolFaq title={dict.hero.faqTitle} items={faqItems} />
      </div>
    </div>
  );
}
