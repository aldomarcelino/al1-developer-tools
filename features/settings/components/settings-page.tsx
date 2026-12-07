"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Coffee, Globe, Monitor, Moon, Sun, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { LOCALE_OPTIONS, type Locale } from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/context";
import { brand } from "@/config/brand";
import { creator } from "@/config/creator";
import {
  KEEP_FILE_COPIES_KEY,
  RECENT_FILES_ENABLED_KEY,
  SETTINGS_CHANGE_EVENT,
  ThemePreference,
  clearRecentFiles,
  clearRecentTools,
  eraseAllLocalData,
  formatStorageBytes,
  getBooleanSetting,
  getLocalStorageBytes,
  getRecentFilesCount,
  getRecentTools,
  getStoredThemePreference,
  setBooleanSetting,
  setThemePreference,
} from "@/lib/browser/settings";
import styles from "../styles.module.css";

type ConfirmAction = "clear-tools" | "erase-all";

export function SettingsPage() {
  const router = useRouter();
  const { locale, isAutoDetected, setLocale, t } = useI18n();
  const [theme, setTheme] = useState<ThemePreference>("light");
  const [recentFilesEnabled, setRecentFilesEnabled] = useState(true);
  const [keepFileCopies, setKeepFileCopies] = useState(false);
  const [recentFilesCount, setRecentFilesCount] = useState(0);
  const [recentToolsCount, setRecentToolsCount] = useState(0);
  const [storageBytes, setStorageBytes] = useState(0);
  const [isChangingLanguage, setIsChangingLanguage] = useState(false);
  const [statusNotice, setStatusNotice] = useState<keyof typeof t.settings.notices>();
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);

  const refreshState = () => {
    setTheme(getStoredThemePreference());
    setRecentFilesEnabled(getBooleanSetting(RECENT_FILES_ENABLED_KEY, true));
    setKeepFileCopies(getBooleanSetting(KEEP_FILE_COPIES_KEY, false));
    setRecentFilesCount(getRecentFilesCount());
    setRecentToolsCount(getRecentTools().length);
    setStorageBytes(getLocalStorageBytes());
  };

  useEffect(() => {
    refreshState();

    const handleSync = () => refreshState();
    window.addEventListener("storage", handleSync);
    window.addEventListener(SETTINGS_CHANGE_EVENT, handleSync);
    return () => {
      window.removeEventListener("storage", handleSync);
      window.removeEventListener(SETTINGS_CHANGE_EVENT, handleSync);
    };
  }, []);

  const themeOptions: Array<{
    value: ThemePreference;
    label: string;
    Icon: typeof Sun;
  }> = [
    { value: "light", label: t.settings.themeLight, Icon: Sun },
    { value: "dark", label: t.settings.themeDark, Icon: Moon },
    { value: "system", label: t.settings.themeSystem, Icon: Monitor },
  ];

  const handleLanguageSelect = async (nextLocale: Locale) => {
    setIsChangingLanguage(true);
    setStatusNotice(undefined);
    try {
      if (await setLocale(nextLocale)) setStatusNotice("languageUpdated");
    } catch {
      setStatusNotice("languageUpdateFailed");
    } finally {
      setIsChangingLanguage(false);
    }
  };

  const handleThemeSelect = (nextTheme: ThemePreference) => {
    setTheme(nextTheme);
    setThemePreference(nextTheme);
  };

  const handleRecentFilesToggle = () => {
    const next = !recentFilesEnabled;
    setRecentFilesEnabled(next);
    setBooleanSetting(RECENT_FILES_ENABLED_KEY, next);
  };

  const handleKeepCopiesToggle = () => {
    const next = !keepFileCopies;
    setKeepFileCopies(next);
    setBooleanSetting(KEEP_FILE_COPIES_KEY, next);
  };

  const handleClearRecentFiles = () => {
    clearRecentFiles();
    refreshState();
    setStatusNotice("recentFilesCleared");
  };

  const handleConfirmAction = () => {
    if (!confirmAction) return;
    if (confirmAction === "clear-tools") {
      clearRecentTools();
      setStatusNotice("toolHistoryCleared");
    } else {
      eraseAllLocalData();
      setStatusNotice("allDataErased");
    }
    setConfirmAction(null);
    refreshState();
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/");
  };

  const confirmCopy =
    confirmAction === "clear-tools"
      ? {
          eyebrow: t.settings.confirmDialogs.clearToolsEyebrow,
          title: t.settings.confirmDialogs.clearToolsTitle,
          body: t.settings.confirmDialogs.clearToolsBody,
          confirmLabel: t.settings.confirmDialogs.clearToolsConfirm,
        }
      : confirmAction === "erase-all"
        ? {
            eyebrow: t.settings.confirmDialogs.eraseAllEyebrow,
            title: t.settings.confirmDialogs.eraseAllTitle,
            body: t.settings.confirmDialogs.eraseAllBody,
            confirmLabel: t.settings.confirmDialogs.eraseAllConfirm,
          }
        : null;

  return (
    <div className={`page-width ${styles.page}`}>
      <button
        type="button"
        onClick={handleBack}
        className={`text-button ${styles.backButton}`}
      >
        <ArrowLeft size={15} aria-hidden="true" />
        {t.common.back}
      </button>
      <header className={styles.header}>
        <h1 className={styles.title}>{t.settings.title}</h1>
        <p className={styles.subtitle}>{t.settings.subtitle}</p>
        {statusNotice && (
          <p className={styles.statusMessage} role="status" aria-live="polite">
            {t.settings.notices[statusNotice]}
          </p>
        )}
      </header>

      <div className={styles.list}>
        {/* Language */}
        <section className={styles.row} aria-labelledby="setting-language-label">
          <div className={styles.info}>
            <h2 id="setting-language-label" className={styles.label}>
              {t.settings.languageLabel}
            </h2>
            <p className={styles.description}>
              {t.settings.languageDescription}
              {isAutoDetected && (
                <span className={styles.autoDetectedNote}>
                  {" "}
                  ({t.settings.languageAutoNote})
                </span>
              )}
            </p>
          </div>
          <div
            className={styles.languageGrid}
            role="radiogroup"
            aria-labelledby="setting-language-label"
          >
            {LOCALE_OPTIONS.map(({ value, nativeLabel, shortCode }) => {
              const active = locale === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={isChangingLanguage}
                  onClick={() => handleLanguageSelect(value)}
                  className={`${styles.languagePill} ${active ? styles.languagePillActive : ""}`}
                >
                  <Globe size={14} aria-hidden="true" />
                  <span lang={value}>{nativeLabel}</span>
                  <span className={styles.languageCode}>{shortCode}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Theme */}
        <section className={styles.row} aria-labelledby="setting-theme-label">
          <div className={styles.info}>
            <h2 id="setting-theme-label" className={styles.label}>
              {t.settings.themeLabel}
            </h2>
            <p className={styles.description}>{t.settings.themeDescription}</p>
          </div>
          <div
            className={styles.themeGrid}
            role="radiogroup"
            aria-labelledby="setting-theme-label"
          >
            {themeOptions.map(({ value, label, Icon }) => {
              const active = theme === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleThemeSelect(value)}
                  className={`${styles.themeCard} ${active ? styles.themeCardActive : ""}`}
                >
                  <span className={styles.themeSwatch} aria-hidden="true">
                    {value === "dark" ? (
                      <>
                        <span className={styles.swatchDarkHalf} />
                        <span className={styles.swatchLightHalf} />
                      </>
                    ) : (
                      <>
                        <span className={styles.swatchLightHalf} />
                        <span className={styles.swatchDarkHalf} />
                      </>
                    )}
                  </span>
                  <span className={styles.themeCardLabel}>
                    <Icon size={13} aria-hidden="true" />
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Recent Files */}
        <section className={styles.row} aria-labelledby="setting-recent-files-label">
          <div className={styles.info}>
            <h2 id="setting-recent-files-label" className={styles.label}>
              {t.settings.recentFilesLabel}
            </h2>
            <p className={styles.description}>{t.settings.recentFilesDescription}</p>
          </div>
          <div className={styles.controlGroup}>
            <div className={styles.switchWrap}>
              <span className={styles.switchState} aria-hidden="true">
                {recentFilesEnabled ? t.common.on : t.common.off}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={recentFilesEnabled}
                aria-labelledby="setting-recent-files-label"
                className={styles.switchButton}
                onClick={handleRecentFilesToggle}
              >
                <span className={styles.switchThumb} aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              className={styles.actionButton}
              disabled={recentFilesCount === 0}
              onClick={handleClearRecentFiles}
            >
              <Trash2 size={14} aria-hidden="true" />
              {t.common.clear}
            </button>
          </div>
        </section>

        {/* Keep Copies of Recent Files */}
        <section className={styles.row} aria-labelledby="setting-keep-copies-label">
          <div className={styles.info}>
            <h2 id="setting-keep-copies-label" className={styles.label}>
              {t.settings.keepCopiesLabel}
            </h2>
            <p className={styles.description}>{t.settings.keepCopiesDescription}</p>
          </div>
          <div className={styles.controlGroup}>
            <div className={styles.switchWrap}>
              <span className={styles.switchState} aria-hidden="true">
                {keepFileCopies ? t.common.on : t.common.off}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={keepFileCopies}
                aria-labelledby="setting-keep-copies-label"
                className={styles.switchButton}
                onClick={handleKeepCopiesToggle}
              >
                <span className={styles.switchThumb} aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* Recently Used Tools */}
        <section className={styles.row} aria-labelledby="setting-recent-tools-label">
          <div className={styles.info}>
            <h2 id="setting-recent-tools-label" className={styles.label}>
              {t.settings.recentToolsLabel}
            </h2>
            <p className={styles.description}>{t.settings.recentToolsDescription}</p>
          </div>
          <div className={styles.controlGroup}>
            <button
              type="button"
              className={styles.actionButton}
              disabled={recentToolsCount === 0}
              onClick={() => setConfirmAction("clear-tools")}
            >
              <Trash2 size={14} aria-hidden="true" />
              {t.settings.clearToolHistory}
            </button>
          </div>
        </section>

        {/* Local Data */}
        <section className={styles.row} aria-labelledby="setting-local-data-label">
          <div className={styles.info}>
            <h2 id="setting-local-data-label" className={styles.label}>
              {t.settings.localDataLabel}
            </h2>
            <p className={styles.description}>
              {formatStorageBytes(storageBytes)}{" "}
              {t.settings.localDataDescriptionPrefix}
              <Link href="/privacy" className={styles.inlineLink}>
                {t.settings.localDataPrivacyLink}
              </Link>
            </p>
          </div>
          <div className={styles.controlGroup}>
            <button
              type="button"
              className={`${styles.actionButton} ${styles.dangerButton}`}
              onClick={() => setConfirmAction("erase-all")}
            >
              <Trash2 size={14} aria-hidden="true" />
              {t.settings.eraseAllData}
            </button>
          </div>
        </section>

        {/* Support */}
        <section className={styles.row} aria-labelledby="setting-support-label">
          <div className={styles.info}>
            <h2 id="setting-support-label" className={styles.label}>
              {t.settings.supportLabel} {brand.name}
            </h2>
            <p className={styles.description}>
              {brand.name} {t.settings.supportDescription}
            </p>
          </div>
          <div className={styles.controlGroup}>
            <a
              href={creator.portfolio}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.supportButton}
            >
              <Coffee size={15} aria-hidden="true" />
              {t.settings.buyCoffee}
            </a>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={confirmCopy !== null}
        onClose={() => setConfirmAction(null)}
        onConfirm={handleConfirmAction}
        eyebrow={confirmCopy?.eyebrow}
        title={confirmCopy?.title ?? ""}
        description={confirmCopy?.body ?? ""}
        confirmLabel={confirmCopy?.confirmLabel ?? ""}
        cancelLabel={t.common.cancel}
        tone="danger"
      />
    </div>
  );
}
