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
  Upload,
  FileVideo,
  Puzzle,
} from "lucide-react";
import { Accordion } from "@/components/ui/accordion";
import { Alert } from "@/components/ui/alert";
import { DropArea } from "@/components/ui/drop-area";
import styles from "../studio.module.css";

interface ScreenRecorderGuideProps {
  onFileProcess: (file: File) => void;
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
      <div className={styles.entryGrid}>
        <section className={styles.guideHero} aria-labelledby="capture-heading">
          <div className={styles.guideHeroContent}>
            <span className={styles.heroIcon} aria-hidden="true">
              <Video size={24} />
            </span>
            <div>
              <h2 id="capture-heading">{copy.title}</h2>
              <p>{copy.summary}</p>
            </div>
            <div className={styles.heroBadges}>
              <span className={styles.badgeItem}>
                <Puzzle size={14} aria-hidden="true" /> {copy.chrome}
              </span>
              <span className={styles.badgeItem}>
                <ShieldCheck size={14} aria-hidden="true" /> {copy.private}
              </span>
            </div>
            <div className={styles.heroActions}>
              <a
                className="action-button action-button--primary"
                href="/ramupod-companion.zip"
                download="ramupod-companion.zip"
              >
                <Download size={15} aria-hidden="true" />
                {copy.download}
              </a>
              <a className={styles.installLink} href="#steps-heading">
                {copy.install}
              </a>
            </div>
          </div>
        </section>

        <DropArea
          variant="centered"
          className={styles.importPanel}
          inputRef={fileInputRef}
          icon={<FileVideo size={24} />}
          iconTone="lilac"
          label={copy.inspect}
          title={copy.dropTitle}
          description={copy.dropFormats}
          hint={copy.dropHint}
          accept=".webm,.mp4,video/webm,video/mp4,video/*"
          buttonLabel={copy.browse}
          buttonIcon={<Upload size={14} />}
          buttonVariant="secondary"
          privacyLabel={false}
          onFiles={(files) => {
            if (files[0]) onFileProcess(files[0]);
          }}
        />
      </div>

      {/* Step by step workflow */}
      <section className={styles.guideSection} aria-labelledby="steps-heading">
        <div className={styles.sectionHeader}>
          <h2 id="steps-heading" tabIndex={-1}>
            {copy.howTo}
          </h2>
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
          <h2 id="features-heading">{copy.capabilities}</h2>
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
          <h2 id="shortcuts-heading">{copy.shortcuts}</h2>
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

      <Alert size="sm" title={copy.privacy}>
        {copy.privacyDesc}
      </Alert>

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
    </div>
  );
}
