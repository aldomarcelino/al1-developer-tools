"use client";

import {
  Archive,
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  Check,
  ClipboardPaste,
  FilePlus2,
  GraduationCap,
  Landmark,
  Laptop,
  ListChecks,
  Lock,
  School,
  Wrench,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { formatMessage } from "@/lib/i18n/format-message";
import { SUBMISSION_TEMPLATES, type SubmissionTemplateDef } from "../lib/templates";
import type { SubmissionProject } from "../lib/types";
import styles from "../styles.module.css";

type SubmissionCopy = Dictionary["documentSubmission"];

function templateIcon(id: string) {
  switch (id) {
    case "job_application":
      return <BriefcaseBusiness size={17} aria-hidden="true" />;
    case "scholarship":
      return <GraduationCap size={17} aria-hidden="true" />;
    case "cpns":
      return <Landmark size={17} aria-hidden="true" />;
    case "university_admission":
      return <School size={17} aria-hidden="true" />;
    case "internship":
      return <Laptop size={17} aria-hidden="true" />;
    default:
      return <FilePlus2 size={17} aria-hidden="true" />;
  }
}

interface StarterLandingProps {
  locale: "en" | "id";
  copy: SubmissionCopy;
  savedProject: SubmissionProject | null;
  onSelectTemplate: (tpl: SubmissionTemplateDef) => void;
  onPasteRequirements: () => void;
  onResumeSaved: () => void;
}

export function StarterLanding({
  locale,
  copy,
  savedProject,
  onSelectTemplate,
  onPasteRequirements,
  onResumeSaved,
}: StarterLandingProps) {
  return (
    <div className={styles.landingGrid}>
      <div className={styles.landingIntro}>
        <header className={styles.landingHero}>
          <div className={styles.landingHeroCopy}>
            <h1>{copy.documentSubmissionAssistant}</h1>
            <p>{copy.landingSubtitle}</p>
          </div>
          <div className={styles.landingHeroArt} aria-hidden="true">
            <div className={styles.artBundle}>
              <div className={styles.artFolderTab} />
              <div className={styles.artFolderBack} />
              <div className={`${styles.artSheet} ${styles.artSheetLeft}`}>
                <span className={styles.artSheetTag}>PDF</span>
                <span className={styles.artSheetBar} />
              </div>
              <div className={`${styles.artSheet} ${styles.artSheetMid}`}>
                <span className={styles.artSheetTag}>CV</span>
                <span className={styles.artSheetBar} />
              </div>
              <div className={`${styles.artSheet} ${styles.artSheetRight}`}>
                <span className={styles.artSheetTag}>JPG</span>
                <span className={styles.artSheetBar} />
              </div>
              <div className={styles.artFolderFront}>
                <span className={styles.artZipBadge}>Submission.zip</span>
                <span className={styles.artReadyCircle}>
                  <Check size={14} strokeWidth={3} />
                </span>
              </div>
            </div>
          </div>
        </header>

        <ActionButton className={styles.pasteShortcutBtn} onClick={onPasteRequirements}>
          <span className={styles.pasteShortcutIcon} aria-hidden="true">
            <ClipboardPaste size={16} />
          </span>
          <span>{copy.orPasteRequirements}</span>
          <ArrowUpRight size={17} aria-hidden="true" />
        </ActionButton>
      </div>

      <section className={styles.starterCard} aria-labelledby="sub-starter-heading">
        {savedProject && (
          <div className={styles.resumeBanner}>
            <div className={styles.resumeBannerText}>
              <small>{copy.continuePreviousProject}</small>
              <strong>{savedProject.title}</strong>
            </div>
            <ActionButton size="sm" variant="primary" onClick={onResumeSaved}>
              {copy.openWorkspace} <ArrowRight size={14} aria-hidden="true" />
            </ActionButton>
          </div>
        )}

        <div className={styles.stepHeading}>
          <div>
            <h2 id="sub-starter-heading">{copy.chooseGoalHeading}</h2>
            <p>{copy.chooseGoalHelp}</p>
          </div>
        </div>

        <div className={styles.starterGrid}>
          {SUBMISSION_TEMPLATES.map((tpl) => {
            const reqCount = tpl.buildRequirements().length;
            const rawTitle = locale === "id" ? tpl.nameId : tpl.name;
            const shortTitle =
              tpl.id === "custom" ? rawTitle : rawTitle.replace(/\s*\([^)]*\)/, "");
            return (
              <button
                key={tpl.id}
                type="button"
                className={styles.starterOption}
                onClick={() => onSelectTemplate(tpl)}
              >
                <div className={styles.starterOptionHead}>
                  <span className={styles.starterIcon}>{templateIcon(tpl.id)}</span>
                  <span className={styles.starterCount}>
                    {reqCount > 0
                      ? formatMessage(copy.docsCountTemplate, { count: reqCount })
                      : copy.customEmptyHint}
                  </span>
                </div>
                <strong className={styles.starterTitle}>{shortTitle}</strong>
                <span className={styles.starterDesc}>
                  {locale === "id" ? tpl.descriptionId : tpl.description}
                </span>
              </button>
            );
          })}
        </div>

        <p className={styles.privacyNote}>
          <Lock size={14} aria-hidden="true" />
          <span>{copy.yourDocumentsStayOnYour}</span>
        </p>
      </section>

      <section className={styles.howCard} aria-labelledby="sub-how-heading">
        <h2 id="sub-how-heading">{copy.howItWorksTitle}</h2>
        <dl className={styles.howList}>
          <div className={styles.howItem}>
            <dt>
              <span className={styles.howIcon} aria-hidden="true">
                <ListChecks size={17} />
              </span>
              {copy.howStep1Title}
            </dt>
            <dd>{copy.howStep1Desc}</dd>
          </div>
          <div className={styles.howItem}>
            <dt>
              <span className={styles.howIcon} aria-hidden="true">
                <Wrench size={17} />
              </span>
              {copy.howStep2Title}
            </dt>
            <dd>{copy.howStep2Desc}</dd>
          </div>
          <div className={styles.howItem}>
            <dt>
              <span className={styles.howIcon} aria-hidden="true">
                <Archive size={17} />
              </span>
              {copy.howStep3Title}
            </dt>
            <dd>{copy.howStep3Desc}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
