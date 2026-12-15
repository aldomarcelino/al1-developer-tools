"use client";

import { useState } from "react";
import { ArrowRight, FolderKanban, MousePointer2, Upload, Zap } from "lucide-react";
import { ToolFaq } from "@/components/cummon/tool-faq";
import { InlineTitleInput } from "@/components/ui/inline-title-input";
import { BRAND_COLORS } from "@/lib/brand-colors";
import { useI18n } from "@/lib/i18n/context";
import type { AssignmentWorkspace, TrackerTab } from "../types/index";
import styles from "../styles.module.css";

interface AssignmentLandingProps {
  hasWorkspaces: boolean;
  activeWorkspace: AssignmentWorkspace | null;
  onEnterWorkspace: (tab?: TrackerTab) => void;
  onQuickCaptureFromHero: (title: string) => void;
  onTrySampleSemester: () => void;
  onOpenWorkspaceSetup: () => void;
  onTriggerImport: () => void;
}

const TRACK_ICONS = [Zap, FolderKanban, Upload] as const;

export function AssignmentLanding({
  hasWorkspaces,
  activeWorkspace,
  onEnterWorkspace,
  onQuickCaptureFromHero,
  onTrySampleSemester,
  onOpenWorkspaceSetup,
  onTriggerImport,
}: AssignmentLandingProps) {
  const { t } = useI18n();
  const dict = t.assignmentTracker;

  const [quickTitle, setQuickTitle] = useState("");
  const [pillActive, setPillActive] = useState(false);

  const isExpandedInput = pillActive || quickTitle.trim().length > 0;
  const showContinue = hasWorkspaces && Boolean(activeWorkspace) && !quickTitle.trim();

  const faqItems = dict.hero.faqs.map((faq, idx) => ({
    id: `at-faq-${idx}`,
    question: faq.q,
    answer: faq.a,
  }));

  const jumpToModule = (tab: TrackerTab) => {
    if (hasWorkspaces) {
      onEnterWorkspace(tab);
    } else {
      onTrySampleSemester();
    }
  };

  return (
    <div className={styles.root}>
      {/* Asymmetric Creative Bento Hero */}
      <section className={styles.bentoHero} aria-label={dict.hero.title}>
        {/* Left Main Bento Surface */}
        <div className={styles.bentoMainCard}>
          <div className={styles.bentoMainTop}>
            <button
              type="button"
              className={styles.sampleAlertPill}
              onClick={onTrySampleSemester}
            >
              <span>{dict.hero.samplePill}</span>
              <span className={styles.sampleAlertArrow} aria-hidden="true">
                <ArrowRight size={12} />
              </span>
            </button>

            <h1 className={styles.heroTitle}>{dict.hero.title}</h1>
            <p className={styles.heroLead}>{dict.hero.lead}</p>

            <form
              className={`${styles.heroPillBar} ${
                isExpandedInput ? styles.heroPillBarFocused : ""
              }`}
              onSubmit={(e) => {
                e.preventDefault();
                if (quickTitle.trim()) {
                  onQuickCaptureFromHero(quickTitle.trim());
                  return;
                }
                if (hasWorkspaces) {
                  onEnterWorkspace("overview");
                } else {
                  onQuickCaptureFromHero("");
                }
              }}
            >
              <InlineTitleInput
                size="sm"
                data-field-variant="inline"
                className={styles.heroPillInput}
                value={quickTitle}
                onFocus={() => setPillActive(true)}
                onBlur={(e) => {
                  if (!e.currentTarget.form?.contains(e.relatedTarget as Node)) {
                    setPillActive(false);
                  }
                }}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder={dict.hero.quickPlaceholder}
                aria-label={dict.hero.quickPlaceholder}
              />
              <button type="submit" className={styles.bentoBlackBtn}>
                {showContinue && activeWorkspace ? (
                  <span className={styles.bentoBtnLabel}>
                    <span>{dict.hero.continueCta}</span>
                    <span
                      className={`${styles.bentoBtnSuffix} ${
                        isExpandedInput ? styles.bentoBtnSuffixCollapsed : ""
                      }`}
                    >
                      : {activeWorkspace.name}
                    </span>
                  </span>
                ) : (
                  dict.hero.quickBtn
                )}
              </button>
            </form>

            <p className={styles.heroNote}>{dict.hero.privacyNote}</p>
          </div>

          {/* Crisp Monochrome Isometric Keycap & Deadline Deck Vector Illustration */}
          <div className={styles.bentoArtworkWrap} aria-hidden="true">
            <svg viewBox="0 0 380 220" fill="none" width="100%" height="auto">
              {/* Angled Isometric Desk Deck Base */}
              <polygon
                points="68,140 218,74 342,138 192,208"
                fill="var(--surface-inset)"
                stroke="var(--text)"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <polygon
                points="68,140 192,208 192,216 68,148"
                fill="var(--border)"
                stroke="var(--text)"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <polygon
                points="192,208 342,138 342,146 192,216"
                fill="var(--border-strong)"
                stroke="var(--text)"
                strokeWidth="2"
                strokeLinejoin="round"
              />

              {/* Striped Academic Deadline Pass Slot Card on bottom-left */}
              <polygon
                points="94,140 162,110 224,142 156,174"
                fill="var(--ink)"
                stroke="var(--text)"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <line
                x1="126"
                y1="126"
                x2="188"
                y2="158"
                stroke="var(--palette-orange)"
                strokeWidth="6"
              />
              <line
                x1="142"
                y1="119"
                x2="204"
                y2="151"
                stroke="var(--palette-lime)"
                strokeWidth="4"
              />
              <rect
                x="146"
                y="151"
                width="14"
                height="9"
                rx="2"
                transform="rotate(-24 146 151)"
                fill="var(--palette-lime)"
              />

              {/* Isometric Keycaps (Checkmark, Clock, Enter Submit) */}
              {/* Key 1: Priority Star/Bolt */}
              <g>
                <polygon
                  points="132,96 170,79 200,95 162,112"
                  fill="var(--surface)"
                  stroke="var(--text)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <polygon
                  points="132,96 162,112 162,126 132,110"
                  fill="var(--surface-inset)"
                  stroke="var(--text)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <polygon
                  points="162,112 200,95 200,109 162,126"
                  fill="var(--border)"
                  stroke="var(--text)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M161 95 L171 91 M166 90 L166 97"
                  stroke="var(--text)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </g>

              {/* Key 2: Study Timer */}
              <g>
                <polygon
                  points="178,76 216,59 246,75 208,92"
                  fill="var(--palette-lime)"
                  stroke="var(--text)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <polygon
                  points="178,76 208,92 208,106 178,90"
                  fill="var(--surface-inset)"
                  stroke="var(--text)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <polygon
                  points="208,92 246,75 246,89 208,106"
                  fill="var(--border)"
                  stroke="var(--text)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <circle cx="212" cy="75" r="6" stroke="var(--ink)" strokeWidth="1.8" />
              </g>

              {/* Key 3: Submit Enter Keycap */}
              <g>
                <polygon
                  points="220,104 268,82 308,103 260,125"
                  fill="var(--surface)"
                  stroke="var(--text)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <polygon
                  points="220,104 260,125 260,145 220,124"
                  fill="var(--surface-inset)"
                  stroke="var(--text)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <polygon
                  points="260,125 308,103 308,123 260,145"
                  fill="var(--border)"
                  stroke="var(--text)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M270 101 V107 H256 M260 103 L256 107 L260 111"
                  stroke="var(--text)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>

              {/* Crisp Wireframe Hand Reaching from Top-Right */}
              <path
                d="M376 18 C326 10, 294 12, 268 24 L222 50 C216 54, 219 63, 227 60 L258 46 M246 52 L222 80 C217 86, 224 94, 231 87 L256 62 M259 64 L250 96 C248 104, 258 106, 261 98 L272 68 M275 72 L274 96 C274 103, 283 103, 285 95 L290 66 C306 58, 342 54, 376 62"
                fill="var(--surface)"
                stroke="var(--text)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        {/* Right Stacked Bento Cards */}
        <div className={styles.bentoSideStack}>
          {/* Top Orange Trend / Crunch Forecast Card */}
          <button
            type="button"
            className={styles.bentoOrangeCard}
            onClick={() => jumpToModule("planner")}
          >
            <h2 className={styles.bentoOrangeHeading}>{dict.hero.orangeCardTitle}</h2>

            <div className={styles.bentoChartWrap}>
              <span className={styles.bentoSlackBadge}>{dict.hero.orangeBadge}</span>
              <svg
                viewBox="0 0 320 140"
                fill="none"
                width="100%"
                height="135"
                aria-hidden="true"
              >
                <line
                  x1="78"
                  y1="74"
                  x2="78"
                  y2="136"
                  stroke={BRAND_COLORS.surface}
                  strokeWidth="1.5"
                  opacity="0.7"
                />
                <line
                  x1="158"
                  y1="88"
                  x2="158"
                  y2="136"
                  stroke={BRAND_COLORS.surface}
                  strokeWidth="1.5"
                  opacity="0.7"
                />
                <line
                  x1="286"
                  y1="28"
                  x2="286"
                  y2="136"
                  stroke={BRAND_COLORS.surface}
                  strokeWidth="1.8"
                  opacity="0.9"
                />
                <path
                  d="M8 118 L78 74 L158 88 L286 28"
                  stroke={BRAND_COLORS.surface}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="78" cy="74" r="4.5" fill={BRAND_COLORS.surface} />
                <circle cx="158" cy="88" r="4.5" fill={BRAND_COLORS.surface} />
                <circle
                  cx="286"
                  cy="28"
                  r="7"
                  fill="var(--palette-lime)"
                  stroke="var(--ink)"
                  strokeWidth="2"
                />
              </svg>
            </div>
          </button>

          {/* Bottom Ink / Dark Action Card */}
          <button
            type="button"
            className={styles.bentoDarkCard}
            onClick={() => jumpToModule("subjects")}
          >
            <div className={styles.bentoDarkTop}>
              <h2 className={styles.bentoDarkHeading}>{dict.hero.darkCardTitle}</h2>
              <MousePointer2
                size={22}
                strokeWidth={1.6}
                color={BRAND_COLORS.surface}
                aria-hidden="true"
              />
            </div>

            <div className={styles.bentoSubjectChips}>
              <div className={styles.bentoAvatarStack} aria-hidden="true">
                <span
                  className={styles.bentoAvatarBadge}
                  style={{ background: "var(--palette-lime)" }}
                >
                  CS
                </span>
                <span
                  className={styles.bentoAvatarBadge}
                  style={{ background: "var(--palette-green)" }}
                >
                  UX
                </span>
                <span
                  className={styles.bentoAvatarBadge}
                  style={{ background: "var(--palette-lilac)" }}
                >
                  DB
                </span>
              </div>
              <span className={styles.bentoOutlinePill}>{dict.hero.darkPill}</span>
            </div>
          </button>
        </div>
      </section>

      {/* Three Start Paths styled as crisp matching Bento Cards */}
      <section className={styles.presetsSection} aria-labelledby="at-tracks-title">
        <div className={styles.sectionHeader}>
          <div>
            <h2 id="at-tracks-title" className={styles.sectionTitle}>
              {dict.hero.modesHeading}
            </h2>
            <p className={styles.sectionSub}>{dict.hero.modesSub}</p>
          </div>
        </div>

        <div className={styles.bentoTracksGrid}>
          {dict.hero.tracks.map((tr, idx) => {
            const TrackIcon = TRACK_ICONS[idx % TRACK_ICONS.length];
            const cardToneClass =
              idx === 1
                ? styles.bentoTrack_lime
                : idx === 2
                  ? styles.bentoTrack_dark
                  : styles.bentoTrack_surface;
            const trigger = () => {
              if (tr.action === "quick") onQuickCaptureFromHero(quickTitle.trim());
              else if (tr.action === "setup") onOpenWorkspaceSetup();
              else onTriggerImport();
            };

            return (
              <button
                key={tr.tag}
                type="button"
                className={`${styles.bentoTrackCard} ${cardToneClass}`}
                onClick={trigger}
              >
                <div>
                  <div className={styles.bentoTrackTop}>
                    <span className={styles.bentoTrackTag}>
                      <TrackIcon size={12} aria-hidden="true" />
                      {tr.tag}
                    </span>
                    <span className={styles.bentoTrackNum}>
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h3 className={styles.bentoTrackTitle} style={{ marginTop: "14px" }}>
                    {tr.title}
                  </h3>
                  <p className={styles.bentoTrackDesc}>{tr.desc}</p>
                </div>

                <div className={styles.bentoTrackFooter}>
                  <span className={styles.bentoTrackCta}>
                    {tr.action === "quick"
                      ? dict.hero.quickBtn
                      : tr.action === "setup"
                        ? dict.hero.setupCta
                        : dict.hero.importCta}
                  </span>
                  <ArrowRight size={16} aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Unwrapped FAQ */}
      <div className={styles.faqSection}>
        <ToolFaq title={dict.hero.faqTitle} items={faqItems} />
      </div>
    </div>
  );
}
