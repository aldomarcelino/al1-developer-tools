"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Clock,
  Copy,
  FileClock,
  Globe,
  Heart,
  Monitor,
  Moon,
  Palette,
  Sun,
  Trash2,
} from "lucide-react";
import { AnalyticsPreferences } from "@/components/layout/analytics-preferences";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { LOCALE_OPTIONS, type Locale } from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/context";
import { loadNamespace } from "@/lib/i18n/dictionaries";
import {
  KEEP_FILE_COPIES_KEY,
  RECENT_FILES_ENABLED_KEY,
  SETTINGS_CHANGE_EVENT,
  ThemePreference,
  clearRecentFiles,
  clearRecentTools,
  getBooleanSetting,
  getRecentFilesCount,
  getRecentTools,
  getStoredThemePreference,
  setBooleanSetting,
  setThemePreference,
} from "@/lib/browser/settings";
import styles from "../styles.module.css";
import { LocalDataManager } from "./local-data-manager";

export function SettingsPage({ analyticsAvailable }: { analyticsAvailable: boolean }) {
  const router = useRouter();
  const { locale, isAutoDetected, setLocale, t } = useI18n();
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const [theme, setTheme] = useState<ThemePreference>("light");
  const [recentFilesEnabled, setRecentFilesEnabled] = useState(true);
  const [keepFileCopies, setKeepFileCopies] = useState(false);
  const [recentFilesCount, setRecentFilesCount] = useState(0);
  const [recentToolsCount, setRecentToolsCount] = useState(0);
  const [isChangingLanguage, setIsChangingLanguage] = useState(false);
  const [statusNotice, setStatusNotice] = useState<keyof typeof t.settings.notices>();
  const [confirmClearTools, setConfirmClearTools] = useState(false);

  const refreshState = () => {
    setTheme(getStoredThemePreference());
    setRecentFilesEnabled(getBooleanSetting(RECENT_FILES_ENABLED_KEY, true));
    setKeepFileCopies(getBooleanSetting(KEEP_FILE_COPIES_KEY, false));
    setRecentFilesCount(getRecentFilesCount());
    setRecentToolsCount(getRecentTools().length);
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
    if (nextLocale === locale && !isAutoDetected) return;
    setIsChangingLanguage(true);
    setStatusNotice(undefined);
    dismissSnackbar();
    try {
      const nextSettings = await loadNamespace(nextLocale, "settings");
      if (await setLocale(nextLocale)) {
        showSnackbar(nextSettings.notices.languageUpdated);
      }
    } catch {
      showSnackbar(t.settings.notices.languageUpdateFailed, "error");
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

  const handleClearRecentTools = () => {
    clearRecentTools();
    setStatusNotice("toolHistoryCleared");
    setConfirmClearTools(false);
    refreshState();
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/");
  };

  const isId = locale === "id";
  const groupLabels = {
    preferences: isId ? "Tampilan & Bahasa" : "Appearance & Language",
    historyData: isId ? "Riwayat & Data Lokal" : "History & Local Data",
    privacySupport: isId ? "Privasi & Dukungan" : "Privacy & Support",
  };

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
        <p className={styles.mobileGroupHeading} aria-hidden="true">
          {groupLabels.preferences}
        </p>
        <div className={styles.mobileGroupCard}>
          {/* Language */}
          <section className={styles.row} aria-labelledby="setting-language-label">
            <div className={styles.info}>
              <h2 id="setting-language-label" className={styles.label}>
                <span
                  className={styles.mobileRowIcon}
                  data-tone="green"
                  aria-hidden="true"
                >
                  <Globe size={16} />
                </span>
                <span>{t.settings.languageLabel}</span>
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
                <span
                  className={styles.mobileRowIcon}
                  data-tone="lilac"
                  aria-hidden="true"
                >
                  <Palette size={16} />
                </span>
                <span>{t.settings.themeLabel}</span>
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
        </div>

        <p className={styles.mobileGroupHeading} aria-hidden="true">
          {groupLabels.historyData}
        </p>
        <div className={styles.mobileGroupCard}>
          {/* Recent Files */}
          <section
            className={`${styles.row} ${styles.rowInlineSwitch}`}
            aria-labelledby="setting-recent-files-label"
          >
            <div className={styles.info}>
              <h2 id="setting-recent-files-label" className={styles.label}>
                <span
                  className={styles.mobileRowIcon}
                  data-tone="lime"
                  aria-hidden="true"
                >
                  <FileClock size={16} />
                </span>
                <span>{t.settings.recentFilesLabel}</span>
              </h2>
              <p className={styles.description}>{t.settings.recentFilesDescription}</p>
            </div>
            <div className={`${styles.controlGroup} ${styles.inlineActionControls}`}>
              <button
                type="button"
                className={`${styles.actionButton} ${styles.mobileInlinePill} ${
                  recentFilesCount === 0 ? styles.mobileHideEmpty : ""
                }`}
                disabled={recentFilesCount === 0}
                onClick={handleClearRecentFiles}
              >
                <Trash2 size={14} aria-hidden="true" />
                <span>
                  {t.common.clear}
                  {recentFilesCount > 0 ? ` (${recentFilesCount})` : ""}
                </span>
              </button>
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
            </div>
          </section>

          {/* Keep Copies of Recent Files */}
          <section
            className={`${styles.row} ${styles.rowInlineSwitch}`}
            aria-labelledby="setting-keep-copies-label"
          >
            <div className={styles.info}>
              <h2 id="setting-keep-copies-label" className={styles.label}>
                <span
                  className={styles.mobileRowIcon}
                  data-tone="orange"
                  aria-hidden="true"
                >
                  <Copy size={16} />
                </span>
                <span>{t.settings.keepCopiesLabel}</span>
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
          <section
            className={`${styles.row} ${styles.rowInlineAction}`}
            aria-labelledby="setting-recent-tools-label"
          >
            <div className={styles.info}>
              <h2 id="setting-recent-tools-label" className={styles.label}>
                <span
                  className={styles.mobileRowIcon}
                  data-tone="green"
                  aria-hidden="true"
                >
                  <Clock size={16} />
                </span>
                <span>{t.settings.recentToolsLabel}</span>
              </h2>
              <p className={styles.description}>{t.settings.recentToolsDescription}</p>
            </div>
            <div className={styles.controlGroup}>
              <button
                type="button"
                className={`${styles.actionButton} ${styles.mobileInlinePill}`}
                disabled={recentToolsCount === 0}
                onClick={() => setConfirmClearTools(true)}
              >
                <Trash2 size={14} aria-hidden="true" />
                <span className={styles.desktopBtnLabel}>
                  {t.settings.clearToolHistory}
                </span>
                <span className={styles.mobileBtnLabel}>{t.common.clear}</span>
                {recentToolsCount > 0 ? ` (${recentToolsCount})` : ""}
              </button>
            </div>
          </section>

          <LocalDataManager />
        </div>

        <p className={styles.mobileGroupHeading} aria-hidden="true">
          {groupLabels.privacySupport}
        </p>
        <div className={styles.mobileGroupCard}>
          {analyticsAvailable && <AnalyticsPreferences />}

          {/* Support */}
          <section
            className={`${styles.row} ${styles.rowInlineAction}`}
            aria-labelledby="setting-support-label"
          >
            <div className={styles.info}>
              <h2 id="setting-support-label" className={styles.label}>
                <span>{t.support.title}</span>
              </h2>
              <p className={styles.description}>{t.settings.supportDescription}</p>
            </div>
            <div className={styles.controlGroup}>
              <Link
                href="/support"
                className={`${styles.supportButton} ${styles.mobileInlinePill} ${styles.mobileSupportPill}`}
              >
                <Heart size={14} aria-hidden="true" />
                <span className={styles.desktopBtnLabel}>{t.settings.supportAction}</span>
                <span className={styles.mobileBtnLabel}>
                  {isId ? "Dukung" : "Support"}
                </span>
              </Link>
            </div>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClearTools}
        onClose={() => setConfirmClearTools(false)}
        onConfirm={handleClearRecentTools}
        eyebrow={t.settings.confirmDialogs.clearToolsEyebrow}
        title={t.settings.confirmDialogs.clearToolsTitle}
        description={t.settings.confirmDialogs.clearToolsBody}
        confirmLabel={t.settings.confirmDialogs.clearToolsConfirm}
        cancelLabel={t.common.cancel}
        tone="danger"
      />
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
