"use client";

import { useI18n } from "@/lib/i18n/context";
import React from "react";
import {
  Download,
  Video,
  Camera,
  Mic,
  Pencil,
  ZoomIn,
  ShieldCheck,
  Sparkles,
  Info,
  Upload,
  FileVideo,
  Puzzle,
} from "lucide-react";
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import { DropArea } from "@/components/ui/drop-area";
import styles from "../studio.module.css";

interface ScreenRecorderGuideProps {
  onFileProcess?: (file: File) => void;
  fileInputRef?: React.RefObject<HTMLInputElement | null>;
}

export function ScreenRecorderGuide({
  onFileProcess,
  fileInputRef,
}: ScreenRecorderGuideProps) {
  const { t } = useI18n();
  const copy = t.recorderGuide;
  return (
    <div className={styles.captureGuide}>
      {/* Hero Download Card */}
      <div className={styles.guideHero}>
        <div className={styles.guideHeroContent}>
          <div className={styles.heroBadges}>
            <span className={styles.heroBadge}>
              <Sparkles size={12} /> {copy.brand}
            </span>
            <span className={styles.badgeItem}>
              <ShieldCheck size={12} /> {copy.private}
            </span>
            <span className={styles.badgeItem}>
              <Video size={12} /> {copy.quality}
            </span>
            <span className={styles.badgeItem}>
              <Puzzle size={12} /> {copy.chrome}
            </span>
          </div>

          <h2>{copy.title}</h2>
          <p>{copy.summary}</p>

          <div className={styles.heroActions}>
            <ActionButton
              variant="primary"
              onClick={() => {
                const link = document.createElement("a");
                link.href = "/ramupod-companion.zip";
                link.download = "ramupod-companion.zip";
                link.click();
              }}
            >
              <Download size={15} />
              {copy.download}
            </ActionButton>
            <span className={styles.heroInstallNote}>
              {copy.installVia} <code>chrome://extensions</code>
            </span>
          </div>
        </div>
      </div>

      {/* Step by step workflow */}
      <section className={styles.guideSection} aria-labelledby="steps-heading">
        <div className={styles.sectionHeader}>
          <span className={styles.eyebrow}>{copy.workflow}</span>
          <h3 id="steps-heading">{copy.howTo}</h3>
          <p>{copy.stepsIntro}</p>
        </div>

        <ol className={styles.captureSteps}>
          <li>
            <span className={styles.captureStepNumber} aria-hidden="true">
              01
            </span>
            <h3>{copy.install}</h3>
            <p>{copy.installSteps}</p>
          </li>
          <li>
            <span className={styles.captureStepNumber} aria-hidden="true">
              02
            </span>
            <h3>{copy.devices}</h3>
            <p>{copy.devicesSteps}</p>
          </li>
          <li>
            <span className={styles.captureStepNumber} aria-hidden="true">
              03
            </span>
            <h3>{copy.finish}</h3>
            <p>{copy.finishSteps}</p>
          </li>
        </ol>
      </section>

      {/* Features Grid */}
      <section className={styles.guideSection} aria-labelledby="features-heading">
        <div className={styles.sectionHeader}>
          <span className={styles.eyebrow}>{copy.features}</span>
          <h3 id="features-heading">{copy.capabilities}</h3>
          <p>{copy.featuresIntro}</p>
        </div>

        <div className={styles.featureGrid}>
          <div className={styles.featureCard}>
            <div className={styles.featureIconWrap}>
              <Video size={18} />
            </div>
            <h4>{copy.smooth}</h4>
            <p>{copy.smoothDesc}</p>
          </div>

          <div className={styles.featureCard}>
            <div className={styles.featureIconWrap}>
              <Camera size={18} />
            </div>
            <h4>{copy.webcam}</h4>
            <p>{copy.webcamDesc}</p>
          </div>

          <div className={styles.featureCard}>
            <div className={styles.featureIconWrap}>
              <Mic size={18} />
            </div>
            <h4>{copy.mic}</h4>
            <p>{copy.micDesc}</p>
          </div>

          <div className={styles.featureCard}>
            <div className={styles.featureIconWrap}>
              <Pencil size={18} />
            </div>
            <h4>{copy.annotations}</h4>
            <p>{copy.annotationsDesc}</p>
          </div>

          <div className={styles.featureCard}>
            <div className={styles.featureIconWrap}>
              <ZoomIn size={18} />
            </div>
            <h4>{copy.zoom}</h4>
            <p>{copy.zoomDesc}</p>
          </div>

          <div className={styles.featureCard}>
            <div className={styles.featureIconWrap}>
              <ShieldCheck size={18} />
            </div>
            <h4>{copy.onDevice}</h4>
            <p>{copy.onDeviceDesc}</p>
          </div>
        </div>
      </section>

      {/* Keyboard Shortcuts */}
      <section className={styles.guideSection} aria-labelledby="shortcuts-heading">
        <div className={styles.sectionHeader}>
          <span className={styles.eyebrow}>{copy.shortcutsKicker}</span>
          <h3 id="shortcuts-heading">{copy.shortcuts}</h3>
          <p>{copy.shortcutIntro}</p>
        </div>

        <div className={styles.shortcutsGrid}>
          <div className={styles.shortcutCard}>
            <div className={styles.shortcutKeys}>
              <kbd>Alt</kbd>
              <span>+</span>
              <kbd>Shift</kbd>
              <span>+</span>
              <kbd>H</kbd>
            </div>
            <div className={styles.shortcutInfo}>
              <h4>{copy.toggleDock}</h4>
              <p>{copy.toggleDockDesc}</p>
            </div>
          </div>

          <div className={styles.shortcutCard}>
            <div className={styles.shortcutKeys}>
              <kbd>Alt</kbd>
              <span>+</span>
              <kbd>Shift</kbd>
              <span>+</span>
              <kbd>P</kbd>
            </div>
            <div className={styles.shortcutInfo}>
              <h4>{copy.pauseResume}</h4>
              <p>{copy.pauseResumeDesc}</p>
            </div>
          </div>

          <div className={styles.shortcutCard}>
            <div className={styles.shortcutKeys}>
              <kbd>Alt</kbd>
              <span>+</span>
              <kbd>Shift</kbd>
              <span>+</span>
              <kbd>S</kbd>
            </div>
            <div className={styles.shortcutInfo}>
              <h4>{copy.finishOpen}</h4>
              <p>{copy.finishOpenDesc}</p>
            </div>
          </div>

          <div className={styles.shortcutCard}>
            <div className={styles.shortcutKeys}>
              <kbd>Esc</kbd>
            </div>
            <div className={styles.shortcutInfo}>
              <h4>{copy.cancel}</h4>
              <p>{copy.cancelDesc}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Privacy Tip */}
      <div className={styles.captureTip}>
        <Info size={17} aria-hidden="true" />
        <p>
          <strong>{copy.privacy}</strong> {copy.privacyDesc}
        </p>
      </div>

      {/* Troubleshooting Accordion */}
      <Accordion variant="inline" title={copy.limits}>
        <div className={styles.captureDetails}>
          <div>
            <h4>{copy.permissions}</h4>
            <p>{copy.permissionsDesc}</p>
          </div>
          <div>
            <h4>{copy.troubleshoot}</h4>
            <p>{copy.troubleshootDesc}</p>
          </div>
        </div>
      </Accordion>

      {/* Secondary: Preview an existing recording */}
      {onFileProcess ? (
        <Accordion
          variant="inline"
          title={copy.existing}
          description={copy.existingDesc}
          icon={<FileVideo size={18} />}
        >
          <div className={styles.inspectDropWrap}>
            <DropArea
              variant="compact"
              className={styles.dropSection}
              inputRef={fileInputRef}
              icon={<FileVideo size={24} />}
              label={copy.inspect}
              title={copy.dropTitle}
              description={copy.dropFormats}
              hint={copy.dropHint}
              accept=".webm,.mp4,video/webm,video/mp4,video/*"
              buttonLabel={copy.browse}
              buttonIcon={<Upload size={14} />}
              onFiles={(files) => {
                if (files[0]) onFileProcess(files[0]);
              }}
            />
          </div>
        </Accordion>
      ) : null}
    </div>
  );
}
