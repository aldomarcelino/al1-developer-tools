"use client";
import { Camera, Download, Info } from "lucide-react";
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import { limits } from "../lib/model";
import styles from "../styles.module.css";

export function CaptureGuide() {
  const { t } = useI18n();
  const c = t.qaBugReport.captureGuide;

  return (
    <div className={styles.captureGuide}>
      <div className={styles.captureDownload}>
        <div>
          <h3>{c.heroTitle}</h3>
          <p>{c.heroMeta}</p>
        </div>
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
          {c.downloadBtn}
        </ActionButton>
      </div>

      <ol className={styles.captureSteps}>
        <li>
          <span className={styles.captureStepNumber} aria-hidden="true">
            01
          </span>
          <h3>{c.step1Title}</h3>
          <p>{c.step1Body}</p>
        </li>
        <li>
          <span className={styles.captureStepNumber} aria-hidden="true">
            02
          </span>
          <h3>{c.step2Title}</h3>
          <p>{c.step2Body}</p>
        </li>
        <li>
          <span className={styles.captureStepNumber} aria-hidden="true">
            03
          </span>
          <h3>{c.step3Title}</h3>
          <p>{c.step3Body}</p>
        </li>
      </ol>

      <div className={styles.captureTip}>
        <Info size={17} aria-hidden="true" />
        <p>
          <strong>{c.tipTitle}</strong> {c.tipBody}
        </p>
      </div>
      <div className={styles.captureScreenshotTip}>
        <Camera size={16} aria-hidden="true" />
        <p>
          <strong>{c.screenshotTipTitle}</strong> {c.screenshotTipBody}
        </p>
      </div>

      <Accordion variant="inline" title={c.accordionTitle}>
        <div className={styles.captureDetails}>
          <div>
            <h4>{c.limitsTitle}</h4>
            <p>
              {c.limitsBody
                .replace("{requests}", String(limits.requests))
                .replace("{durationMinutes}", String(limits.durationMs / 60000))
                .replace("{bodyKiB}", String(limits.bodyBytes / 1024))
                .replace("{sessionMiB}", String(limits.sessionBytes / 1024 / 1024))
                .replace("{screenshots}", String(limits.screenshots))}
            </p>
          </div>
          <div>
            <h4>{c.permissionsTitle}</h4>
            <p>{c.permissionsBody}</p>
          </div>
          <div>
            <h4>{c.wrongViewerTitle}</h4>
            <p>{c.wrongViewerBody}</p>
          </div>
          <div>
            <h4>{c.manualTitle}</h4>
            <p>{c.manualBody}</p>
          </div>
        </div>
      </Accordion>
    </div>
  );
}
