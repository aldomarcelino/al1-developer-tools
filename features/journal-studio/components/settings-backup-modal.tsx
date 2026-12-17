"use client";

import { useRef, useState } from "react";
import {
  Archive,
  Download,
  FileDown,
  FolderPlus,
  KeyRound,
  LockKeyhole,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { TextField } from "@/components/ui/text-field";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useI18n } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/format-message";
import {
  BRAND_ACCENTS,
  type BackupPreviewSummary,
  type BrandAccent,
  type EncryptionMetadata,
  type ExportMetadataOptions,
  type JournalCollection,
  type JournalPreferences,
  type JournalWorkspaceData,
} from "../types";
import { getActiveEntries } from "../lib/analytics";
import { downloadEntriesPdf, exportJournalBackupJson } from "../lib/exports";
import { createId } from "../lib/model";
import styles from "../styles.module.css";

export type SettingsTab = "privacy" | "backup" | "export" | "preferences";

interface SettingsBackupModalProps {
  open: boolean;
  initialTab: SettingsTab;
  onClose: () => void;
  workspace: JournalWorkspaceData;
  encryptionMeta: EncryptionMetadata | null;
  webCryptoSupported: boolean;
  exportOptions: ExportMetadataOptions;
  onChangeExportOptions: (next: ExportMetadataOptions) => void;
  onUpdatePreferences: (patch: Partial<JournalPreferences>) => void;
  onUpsertCollection: (collection: JournalCollection) => void;
  onArchiveCollection: (id: string, archived: boolean) => void;
  onEnableVault: (passphrase: string) => Promise<{ ok: boolean; error?: string }>;
  onDisableVault: (currentPassphrase: string) => Promise<{ ok: boolean; error?: string }>;
  onChangeVaultPassphrase: (
    currentPassphrase: string,
    newPassphrase: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onLockVault: () => void;
  getActiveVaultKey: () => CryptoKey | null;
  onInspectBackup: (rawText: string) => BackupPreviewSummary;
  onDecryptBackupPreview: (
    rawBackup: BackupPreviewSummary["rawBackup"],
    passphrase: string
  ) => Promise<BackupPreviewSummary | null>;
  onApplyRestore: (
    data: JournalWorkspaceData,
    mode: "merge" | "replace"
  ) => Promise<boolean>;
  onNotify: (message: string, variant?: "success" | "error" | "info") => void;
}

export function SettingsBackupModal({
  open,
  initialTab,
  onClose,
  workspace,
  encryptionMeta,
  webCryptoSupported,
  exportOptions,
  onChangeExportOptions,
  onUpdatePreferences,
  onUpsertCollection,
  onArchiveCollection,
  onEnableVault,
  onDisableVault,
  onChangeVaultPassphrase,
  onLockVault,
  getActiveVaultKey,
  onInspectBackup,
  onDecryptBackupPreview,
  onApplyRestore,
  onNotify,
}: SettingsBackupModalProps) {
  const { locale, t } = useI18n();
  const c = t.journalStudio;
  const sc = c.settings;
  const colCopy = c.collections;

  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [prevInitialTab, setPrevInitialTab] = useState(initialTab);
  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    setTab(initialTab);
  }

  // Vault forms
  const [currentPass, setCurrentPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [vaultBusy, setVaultBusy] = useState(false);

  // Restore flow
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupPreview, setBackupPreview] = useState<BackupPreviewSummary | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [backupPassphrase, setBackupPassphrase] = useState("");
  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);

  // Collections manager
  const [newColName, setNewColName] = useState("");
  const [newColAccent, setNewColAccent] = useState<BrandAccent>("orange");
  const [renamingColId, setRenamingColId] = useState<string | null>(null);
  const [renamingColName, setRenamingColName] = useState("");

  const vaultEnabled = Boolean(encryptionMeta?.enabled);
  const activeEntries = getActiveEntries(workspace.entries);
  const attachmentCount = activeEntries.reduce((sum, e) => sum + e.attachments.length, 0);
  const approxKb = Math.max(
    1,
    Math.round(new Blob([JSON.stringify(workspace)]).size / 1024)
  );
  const approxSizeLabel =
    approxKb >= 1024 ? `${(approxKb / 1024).toFixed(2)} MB` : `${approxKb} KB`;

  const handleEnableOrUpdateVault = async () => {
    setVaultError(null);
    if (newPass.length < 6) {
      setVaultError(sc.vaultTooShort);
      return;
    }
    if (newPass !== confirmPass) {
      setVaultError(sc.vaultMismatch);
      return;
    }
    setVaultBusy(true);
    const res = vaultEnabled
      ? await onChangeVaultPassphrase(currentPass, newPass)
      : await onEnableVault(newPass);
    setVaultBusy(false);

    if (!res.ok) {
      setVaultError(res.error ?? "Vault update failed.");
      return;
    }
    setCurrentPass("");
    setNewPass("");
    setConfirmPass("");
    onNotify(vaultEnabled ? sc.vaultUpdatedToast : sc.vaultEnabledToast, "success");
  };

  const handleDisableVault = async () => {
    setVaultError(null);
    if (!currentPass) {
      setVaultError(sc.vaultCurrentLabel);
      return;
    }
    setVaultBusy(true);
    const res = await onDisableVault(currentPass);
    setVaultBusy(false);
    if (!res.ok) {
      setVaultError(res.error ?? "Could not disable vault.");
      return;
    }
    setCurrentPass("");
    onNotify(sc.vaultDisabledToast, "info");
  };

  const handleDownloadBackup = async (encrypted: boolean) => {
    await exportJournalBackupJson({
      data: workspace,
      vaultKey: getActiveVaultKey(),
      encryptionMeta,
      encryptBackup: encrypted,
    });
    onUpdatePreferences({ lastBackupAt: new Date().toISOString() });
  };

  const handleFilePick = async (file: File | null) => {
    if (!file) return;
    setBackupError(null);
    setBackupPreview(null);
    setBackupPassphrase("");
    try {
      const text = await file.text();
      const summary = onInspectBackup(text);
      setBackupPreview(summary);
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : "Invalid backup file.");
    }
  };

  const handleDecryptBackup = async () => {
    if (!backupPreview) return;
    setBackupError(null);
    const decrypted = await onDecryptBackupPreview(
      backupPreview.rawBackup,
      backupPassphrase
    );
    if (!decrypted) {
      setBackupError(sc.decryptFailed);
      return;
    }
    setBackupPreview(decrypted);
  };

  const handleRestore = async (mode: "merge" | "replace") => {
    if (!backupPreview?.data) return;
    const ok = await onApplyRestore(backupPreview.data, mode);
    if (ok) {
      setBackupPreview(null);
      setConfirmReplaceOpen(false);
      onNotify(sc.restoreSuccessToast, "success");
    }
  };

  const handleCreateCollection = () => {
    const clean = newColName.trim();
    if (!clean) return;
    const nowIso = new Date().toISOString();
    onUpsertCollection({
      id: createId("col"),
      name: clean,
      icon: "folder",
      accent: newColAccent,
      archived: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    setNewColName("");
  };

  const handleSaveRenameCollection = (col: JournalCollection) => {
    const clean = renamingColName.trim();
    if (clean) {
      onUpsertCollection({ ...col, name: clean, updatedAt: new Date().toISOString() });
    }
    setRenamingColId(null);
    setRenamingColName("");
  };

  const activeCollections = workspace.collections.filter((col) => !col.archived);
  const archivedCollections = workspace.collections.filter((col) => col.archived);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={sc.modalTitle}
      eyebrow={sc.modalEyebrow}
      maxWidth={780}
    >
      <div className={styles.settingsModalStack}>
        <div className={styles.subTabsRow} role="tablist">
          {(
            [
              ["privacy", sc.tabPrivacy],
              ["backup", sc.tabBackup],
              ["export", sc.tabExport],
              ["preferences", sc.tabPreferences],
            ] as Array<[SettingsTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`${styles.subTabBtn} ${tab === id ? styles.subTabActive : ""}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {/* TAB 1: Privacy & Encrypted Vault */}
        {tab === "privacy" && (
          <div className={styles.settingsSectionStack}>
            <div className={styles.infoPanel}>
              <div className={styles.infoPanelHead}>
                <ShieldCheck size={18} aria-hidden="true" />
                <strong>{sc.localStorageTitle}</strong>
              </div>
              <p className={styles.sectionSub}>{sc.localStorageBody}</p>
              <div className={styles.storageStatsBar}>
                <span>
                  {formatMessage(sc.previewSummary, {
                    entries: workspace.entries.length,
                    checkIns: workspace.moodCheckIns.length,
                    templates: workspace.customTemplates.length,
                    collections: workspace.collections.length,
                  })}
                </span>
                <strong>
                  {attachmentCount > 0 ? `${attachmentCount} img · ` : ""}~
                  {approxSizeLabel}
                </strong>
              </div>
              <p className={styles.warningNote}>
                <ShieldAlert size={14} aria-hidden="true" />
                <span>{sc.clearBrowserWarning}</span>
              </p>
            </div>

            {webCryptoSupported && (
              <div className={styles.infoPanel}>
                <div className={styles.sectionHeader}>
                  <div className={styles.infoPanelHead}>
                    <LockKeyhole size={18} aria-hidden="true" />
                    <strong>{sc.vaultTitle}</strong>
                  </div>
                  <span
                    className={`${styles.statusPill} ${
                      vaultEnabled ? styles.statusComplete : styles.statusDraft
                    }`}
                  >
                    {vaultEnabled ? sc.vaultStatusEnabled : sc.vaultStatusDisabled}
                  </span>
                </div>

                <p className={styles.sectionSub}>{sc.vaultSubtitle}</p>
                <p className={styles.warningNote}>
                  <KeyRound size={14} aria-hidden="true" />
                  <span>{sc.vaultWarning}</span>
                </p>

                {vaultEnabled && (
                  <div className={styles.vaultControlsRow}>
                    <CustomSelect
                      label={sc.autoLockLabel}
                      value={String(workspace.preferences.autoLockMinutes)}
                      onChange={(value) =>
                        onUpdatePreferences({ autoLockMinutes: Number(value) })
                      }
                      options={[
                        { value: "0", label: sc.autoLockOff },
                        ...[5, 15, 30].map((minutes) => ({
                          value: String(minutes),
                          label: formatMessage(sc.autoLockMins, { minutes }),
                        })),
                      ]}
                      layout="stacked"
                    />
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        onClose();
                        onLockVault();
                      }}
                    >
                      <LockKeyhole size={14} aria-hidden="true" />
                      {sc.vaultLockNow}
                    </ActionButton>
                  </div>
                )}

                <div className={styles.vaultFormGrid}>
                  {vaultEnabled && (
                    <TextField
                      label={sc.vaultCurrentLabel}
                      type="password"
                      autoComplete="current-password"
                      value={currentPass}
                      onChange={(e) => setCurrentPass(e.target.value)}
                    />
                  )}
                  <TextField
                    label={sc.vaultPassphraseLabel}
                    type="password"
                    autoComplete="new-password"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                  />
                  <TextField
                    label={sc.vaultConfirmLabel}
                    type="password"
                    autoComplete="new-password"
                    value={confirmPass}
                    onChange={(e) => setConfirmPass(e.target.value)}
                  />
                </div>

                {vaultError && (
                  <p className={styles.inlineError} role="alert">
                    {vaultError}
                  </p>
                )}

                <div className={styles.rowActions}>
                  <ActionButton
                    variant="primary"
                    loading={vaultBusy}
                    onClick={() => void handleEnableOrUpdateVault()}
                  >
                    {vaultEnabled ? sc.vaultChangeBtn : sc.vaultEnableBtn}
                  </ActionButton>
                  {vaultEnabled && (
                    <ActionButton
                      variant="danger"
                      loading={vaultBusy}
                      onClick={() => void handleDisableVault()}
                    >
                      {sc.vaultDisableBtn}
                    </ActionButton>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Backup & Restore */}
        {tab === "backup" && (
          <div className={styles.settingsSectionStack}>
            <div className={styles.infoPanel}>
              <strong>{sc.backupTitle}</strong>
              <p className={styles.sectionSub}>
                {workspace.preferences.lastBackupAt
                  ? formatMessage(sc.lastBackupLabel, {
                      date: workspace.preferences.lastBackupAt.slice(0, 10),
                    })
                  : sc.lastBackupNever}
              </p>

              <div className={styles.rowActions}>
                <ActionButton
                  variant="primary"
                  onClick={() => void handleDownloadBackup(false)}
                >
                  <Download size={14} aria-hidden="true" />
                  {sc.downloadJson}
                </ActionButton>
                {vaultEnabled && (
                  <ActionButton
                    variant="secondary"
                    onClick={() => void handleDownloadBackup(true)}
                  >
                    <LockKeyhole size={14} aria-hidden="true" />
                    {sc.downloadEncryptedJson}
                  </ActionButton>
                )}
              </div>

              <CustomSelect
                label={sc.backupReminderLabel}
                value={String(workspace.preferences.backupReminderDays)}
                onChange={(value) =>
                  onUpdatePreferences({ backupReminderDays: Number(value) })
                }
                options={[
                  { value: "0", label: sc.reminderOff },
                  ...[7, 14, 30].map((days) => ({
                    value: String(days),
                    label: formatMessage(sc.reminderDays, { days }),
                  })),
                ]}
                layout="stacked"
              />
            </div>

            <div className={styles.infoPanel}>
              <strong>{sc.restoreTitle}</strong>
              <p className={styles.sectionSub}>{sc.restoreDesc}</p>

              <div>
                <ActionButton
                  variant="secondary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} aria-hidden="true" />
                  {sc.chooseBackupFile}
                </ActionButton>
                <TextField
                  standalone
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    void handleFilePick(f);
                    e.target.value = "";
                  }}
                />
              </div>

              {backupError && (
                <p className={styles.inlineError} role="alert">
                  {backupError}
                </p>
              )}

              {backupPreview && (
                <div className={styles.restorePreviewCard}>
                  {backupPreview.encrypted && !backupPreview.data ? (
                    <div className={styles.settingsSectionStack}>
                      <p className={styles.sectionSub}>{sc.encryptedBackupPrompt}</p>
                      <div className={styles.rowActions}>
                        <TextField
                          standalone
                          aria-label={c.vault.placeholder}
                          variant="compact"
                          type="password"
                          value={backupPassphrase}
                          onChange={(e) => setBackupPassphrase(e.target.value)}
                          placeholder={c.vault.placeholder}
                        />
                        <ActionButton
                          variant="primary"
                          onClick={() => void handleDecryptBackup()}
                        >
                          {sc.decryptBackupBtn}
                        </ActionButton>
                      </div>
                    </div>
                  ) : (
                    <div className={styles.settingsSectionStack}>
                      <p className={styles.restoreSummaryLine}>
                        {formatMessage(sc.previewSummary, {
                          entries: backupPreview.entryCount,
                          checkIns: backupPreview.checkInCount,
                          templates: backupPreview.customTemplateCount,
                          collections: backupPreview.collectionCount,
                        })}
                      </p>
                      {backupPreview.duplicateEntryIds.length > 0 && (
                        <p className={styles.gentleNote}>
                          {formatMessage(sc.duplicatesFound, {
                            count: backupPreview.duplicateEntryIds.length,
                          })}
                        </p>
                      )}
                      <div className={styles.rowActions}>
                        <ActionButton
                          variant="primary"
                          onClick={() => void handleRestore("merge")}
                        >
                          {sc.mergeRestore}
                        </ActionButton>
                        <ActionButton
                          variant="danger"
                          onClick={() => setConfirmReplaceOpen(true)}
                        >
                          {sc.replaceRestore}
                        </ActionButton>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Export Options */}
        {tab === "export" && (
          <div className={styles.settingsSectionStack}>
            <div className={styles.infoPanel}>
              <strong>{sc.exportMetaTitle}</strong>
              <p className={styles.sectionSub}>{sc.exportMetaDesc}</p>

              <label className={styles.toggleRow}>
                <Checkbox
                  checked={exportOptions.includeDate}
                  onChange={(e) =>
                    onChangeExportOptions({
                      ...exportOptions,
                      includeDate: e.target.checked,
                    })
                  }
                />
                <span>{sc.metaDate}</span>
              </label>

              <label className={styles.toggleRow}>
                <Checkbox
                  checked={exportOptions.includeMood}
                  onChange={(e) =>
                    onChangeExportOptions({
                      ...exportOptions,
                      includeMood: e.target.checked,
                    })
                  }
                />
                <span>{sc.metaMood}</span>
              </label>

              <label className={styles.toggleRow}>
                <Checkbox
                  checked={exportOptions.includeSecondaryEmotions}
                  onChange={(e) =>
                    onChangeExportOptions({
                      ...exportOptions,
                      includeSecondaryEmotions: e.target.checked,
                    })
                  }
                />
                <span>{sc.metaEmotions}</span>
              </label>

              <label className={styles.toggleRow}>
                <Checkbox
                  checked={exportOptions.includeTags}
                  onChange={(e) =>
                    onChangeExportOptions({
                      ...exportOptions,
                      includeTags: e.target.checked,
                    })
                  }
                />
                <span>{sc.metaTags}</span>
              </label>

              <label className={styles.toggleRow}>
                <Checkbox
                  checked={exportOptions.includeCollection}
                  onChange={(e) =>
                    onChangeExportOptions({
                      ...exportOptions,
                      includeCollection: e.target.checked,
                    })
                  }
                />
                <span>{sc.metaCollection}</span>
              </label>

              <div className={styles.rowActions}>
                <ActionButton
                  variant="primary"
                  disabled={activeEntries.length === 0}
                  onClick={() =>
                    void downloadEntriesPdf({
                      entries: activeEntries,
                      locale,
                      options: exportOptions,
                      moodLabels: c.moods,
                      emotionLabels: c.emotions,
                      collections: workspace.collections,
                      untitledLabel: c.entries.untitled,
                      documentTitle: c.toolTitle,
                    })
                  }
                >
                  <FileDown size={15} aria-hidden="true" />
                  {sc.exportAllPdf} ({activeEntries.length})
                </ActionButton>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: Preferences & Collections Manager */}
        {tab === "preferences" && (
          <div className={styles.settingsSectionStack}>
            <div className={styles.infoPanel}>
              <label className={styles.toggleRow}>
                <Checkbox
                  checked={workspace.preferences.hideContentPreviews}
                  onChange={(e) =>
                    onUpdatePreferences({ hideContentPreviews: e.target.checked })
                  }
                />
                <span>{sc.prefHidePreviews}</span>
              </label>
              <label className={styles.toggleRow}>
                <Checkbox
                  checked={workspace.preferences.showMascot}
                  onChange={(e) => onUpdatePreferences({ showMascot: e.target.checked })}
                />
                <span>{sc.prefShowMascot}</span>
              </label>
              <label className={styles.toggleRow}>
                <Checkbox
                  checked={workspace.preferences.skipMoodTracking}
                  onChange={(e) =>
                    onUpdatePreferences({ skipMoodTracking: e.target.checked })
                  }
                />
                <span>{sc.prefSkipMood}</span>
              </label>

              <div className={styles.builderGridTwo}>
                <CustomSelect
                  label={sc.prefWeekStart}
                  value={String(workspace.preferences.weekStartsOn)}
                  onChange={(value) =>
                    onUpdatePreferences({ weekStartsOn: value === "0" ? 0 : 1 })
                  }
                  options={[
                    { value: "1", label: sc.weekMon },
                    { value: "0", label: sc.weekSun },
                  ]}
                  layout="stacked"
                />

                <CustomSelect
                  label={sc.prefEditorWidth}
                  value={workspace.preferences.editorWidth}
                  onChange={(value) =>
                    onUpdatePreferences({
                      editorWidth: value === "wide" ? "wide" : "comfortable",
                    })
                  }
                  options={[
                    { value: "comfortable", label: sc.widthComfortable },
                    { value: "wide", label: sc.widthWide },
                  ]}
                  layout="stacked"
                />
              </div>
            </div>

            {/* Collections Manager */}
            <div className={styles.infoPanel}>
              <strong>{colCopy.title}</strong>
              <p className={styles.sectionSub}>{colCopy.subtitle}</p>

              <div className={styles.collectionCreateRow}>
                <TextField
                  standalone
                  aria-label={colCopy.namePlaceholder}
                  variant="compact"
                  type="text"
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder={colCopy.namePlaceholder}
                  maxLength={50}
                />
                <div className={styles.accentSwatchRow}>
                  {BRAND_ACCENTS.map((ac) => (
                    <button
                      key={ac}
                      type="button"
                      aria-pressed={newColAccent === ac}
                      className={`${styles.accentSwatch} ${
                        newColAccent === ac ? styles.accentSwatchActive : ""
                      }`}
                      data-accent={ac}
                      onClick={() => setNewColAccent(ac)}
                      aria-label={ac}
                    />
                  ))}
                </div>
                <ActionButton
                  variant="primary"
                  size="sm"
                  disabled={!newColName.trim()}
                  onClick={handleCreateCollection}
                >
                  <FolderPlus size={14} aria-hidden="true" />
                  {colCopy.createNew}
                </ActionButton>
              </div>

              <div className={styles.collectionManageList}>
                {activeCollections.map((col) => {
                  const count = activeEntries.filter(
                    (e) => e.collectionId === col.id
                  ).length;
                  const isRenaming = renamingColId === col.id;
                  return (
                    <div key={col.id} className={styles.collectionManageRow}>
                      <span className={styles.collectionDot} data-accent={col.accent} />
                      {isRenaming ? (
                        <TextField
                          standalone
                          aria-label={colCopy.rename}
                          variant="compact"
                          type="text"
                          value={renamingColName}
                          onChange={(e) => setRenamingColName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleSaveRenameCollection(col);
                          }}
                          autoFocus
                        />
                      ) : (
                        <span className={styles.collectionRowName}>
                          {col.name}
                          <small> · {formatMessage(colCopy.entryCount, { count })}</small>
                        </span>
                      )}
                      <div className={styles.rowActions}>
                        {isRenaming ? (
                          <button
                            type="button"
                            className={styles.textLinkBtn}
                            onClick={() => handleSaveRenameCollection(col)}
                          >
                            {colCopy.save}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={styles.textLinkBtn}
                            onClick={() => {
                              setRenamingColId(col.id);
                              setRenamingColName(col.name);
                            }}
                          >
                            {colCopy.rename}
                          </button>
                        )}
                        <button
                          type="button"
                          className={styles.iconGhostBtn}
                          onClick={() => onArchiveCollection(col.id, true)}
                          title={colCopy.archive}
                          aria-label={colCopy.archive}
                        >
                          <Archive size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {archivedCollections.length > 0 && (
                <div className={styles.archivedCollectionsWrap}>
                  <span className={styles.microLabel}>{colCopy.archivedHeading}</span>
                  {archivedCollections.map((col) => (
                    <div key={col.id} className={styles.collectionManageRow}>
                      <span className={styles.collectionDot} data-accent={col.accent} />
                      <span className={styles.collectionRowName}>{col.name}</span>
                      <button
                        type="button"
                        className={styles.textLinkBtn}
                        onClick={() => onArchiveCollection(col.id, false)}
                      >
                        <RotateCcw size={12} aria-hidden="true" /> {colCopy.unarchive}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmReplaceOpen}
        onClose={() => setConfirmReplaceOpen(false)}
        onConfirm={() => void handleRestore("replace")}
        title={sc.replaceConfirmTitle}
        description={sc.replaceConfirmDesc}
        confirmLabel={sc.replaceRestore}
        tone="danger"
      />
    </ModalDialog>
  );
}
