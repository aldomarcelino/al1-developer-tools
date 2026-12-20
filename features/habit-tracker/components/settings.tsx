"use client";

import { useStagedToolFile, type StagedToolFile } from "@/hooks/use-tool-file";
import { useState } from "react";
import { Download, FileSpreadsheet, Trash2 } from "lucide-react";
import { TextField } from "@/components/ui/text-field";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert } from "@/components/ui/alert";
import { ActionButton } from "@/components/ui/action-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { DropArea } from "@/components/ui/drop-area";
import { DatePicker } from "@/components/ui/date-picker";
import { TimePicker } from "@/components/ui/time-picker";
import { useI18n } from "@/lib/i18n/context";
import shared from "@/styles/shared/toolkit.module.css";
import type { HabitMessages } from "../lib/labels";
import { firstDay, lastDay, validDay, validZone } from "../lib/dates";
import { emptyWorkspace, restoreWorkspace, type Workspace } from "../lib/model";
import styles from "../styles.module.css";

export type ChangeWorkspace = (
  change: (previous: Workspace) => Workspace,
  recover?: boolean
) => void;

export default function Settings({
  stagedFile,
  data,
  today,
  t,
  onUpdate,
  onNotify,
}: {
  stagedFile?: StagedToolFile;
  data: Workspace;
  today: string;
  t: HabitMessages;
  onUpdate: ChangeWorkspace;
  onNotify: (message: string, variant?: "success" | "error" | "info") => void;
}) {
  const { locale } = useI18n();
  const [zone, setZone] = useState(data.prefs.zone);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [error, setError] = useState("");
  const [restore, setRestore] = useState<Workspace | null>(null);
  const [erase, setErase] = useState(false);
  const [reading, setReading] = useState(false);
  async function loadBackup(file: File) {
    setReading(true);
    setError("");
    try {
      if (file.size > 120 * 1024 * 1024) throw new Error();
      setRestore(restoreWorkspace(JSON.parse(await file.text())));
    } catch {
      setError(t.thisBackupCouldNotBe);
    } finally {
      setReading(false);
    }
  }

  useStagedToolFile(stagedFile, (file) => void loadBackup(file));

  function preference<K extends keyof Workspace["prefs"]>(
    key: K,
    value: Workspace["prefs"][K]
  ) {
    onUpdate((previous) => ({ ...previous, prefs: { ...previous.prefs, [key]: value } }));
  }
  return (
    <div className={`${styles.main} ${styles.settingsStack}`}>
      <section className={`${shared.panel} ${styles.sectionStack}`}>
        <h2>{t.trackingPreferences}</h2>
        <div className={styles.fields}>
          <TextField
            variant="basic"
            value={data.prefs.name}
            maxLength={70}
            onChange={(e) => preference("name", e.target.value)}
            label={t.displayName}
            fieldClassName={shared.field}
          />
          <TextField
            variant="basic"
            value={data.prefs.intention}
            maxLength={180}
            onChange={(e) => preference("intention", e.target.value)}
            label={t.dailyIntention}
            fieldClassName={shared.field}
          />
          <CustomSelect
            variant="basic"
            layout="stacked"
            label={t.weekBeginsOn}
            value={String(data.prefs.weekStart)}
            options={Array.from({ length: 7 }, (_, i) => ({
              value: String(i),
              label: new Intl.DateTimeFormat(locale, {
                weekday: "long",
                timeZone: "UTC",
              }).format(new Date(Date.UTC(2026, 0, i + 4))),
            }))}
            onChange={(value) => preference("weekStart", Number(value))}
          />
          <CustomSelect
            variant="basic"
            layout="stacked"
            label={t.groupTodayBy}
            value={data.prefs.grouping}
            options={[
              { value: "time", label: t.timeColumn },
              { value: "category", label: t.category },
              { value: "routine", label: t.routine },
              { value: "custom", label: t.customOrder },
            ]}
            onChange={(value) =>
              preference("grouping", value as Workspace["prefs"]["grouping"])
            }
          />
        </div>
        <div className={styles.inlineFieldRow}>
          <TextField
            variant="basic"
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            maxLength={80}
            placeholder="Asia/Jakarta"
            label={t.trackingTimezone}
            fieldClassName={`${shared.field} ${styles.inlineFieldGrow}`}
          />
          <div className={styles.actions}>
            <ActionButton
              disabled={!validZone(zone.trim())}
              onClick={() => preference("zone", zone.trim())}
            >
              {t.applyTimezone}
            </ActionButton>
            <ActionButton
              variant="ghost"
              onClick={() => {
                setZone("");
                preference("zone", "");
              }}
            >
              {t.useDeviceTimezone}
            </ActionButton>
          </div>
        </div>
        {zone && !validZone(zone.trim()) && (
          <Alert variant="error">{t.enterATimezoneSuchAs}</Alert>
        )}
        <p className={shared.hint}>{t.timezoneChangesApplyToNew}</p>
        <label className={styles.inlineLabel}>
          <Checkbox
            checked={data.prefs.celebrations}
            onChange={(e) => preference("celebrations", e.target.checked)}
          />
          {t.showMilestoneBadges}
        </label>
      </section>
      <section className={`${shared.panel} ${styles.sectionStack}`}>
        <h2>{t.reminders}</h2>
        <div className={styles.fields}>
          <TimePicker
            variant="basic"
            label={t.dailyCheckIn}
            value={data.prefs.dailyReminder}
            onChange={(v) => preference("dailyReminder", v)}
          />
          <TimePicker
            variant="basic"
            label={t.weeklyReview}
            value={data.prefs.weeklyReminder}
            onChange={(v) => preference("weeklyReminder", v)}
          />
        </div>
        <p className={shared.hint}>{t.remindersAppearHereWhileHabit}</p>
      </section>
      <section className={`${shared.panel} ${styles.sectionStack}`}>
        <h2>{t.restPeriods}</h2>
        <div className={styles.restPeriodRow}>
          <DatePicker
            variant="basic"
            label={t.restFrom}
            value={from}
            min={firstDay}
            max={lastDay}
            onChange={setFrom}
          />
          <DatePicker
            variant="basic"
            label={t.restThrough}
            value={to}
            min={from || firstDay}
            max={lastDay}
            onChange={setTo}
          />
          <ActionButton
            disabled={
              !validDay(from) ||
              !validDay(to) ||
              from > to ||
              data.vacations.length >= 100
            }
            onClick={() =>
              onUpdate((p) => ({ ...p, vacations: [...p.vacations, { from, to }] }))
            }
          >
            {t.addRestPeriod}
          </ActionButton>
        </div>
        {data.vacations.length > 0 && (
          <ul className={styles.plainList}>
            {data.vacations.map((v, i) => (
              <li key={v.from + v.to + i}>
                {v.from} – {v.to}
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    onUpdate((p) => ({
                      ...p,
                      vacations: p.vacations.filter((_, j) => i !== j),
                    }))
                  }
                >
                  {t.remove}
                </ActionButton>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className={`${shared.panel} ${styles.sectionStack}`}>
        <h2>{t.yourData}</h2>
        <p className={shared.hint}>{t.habitsAreSavedInThis}</p>
        <div className={styles.actions}>
          <ActionButton
            onClick={() =>
              void import("../lib/exports")
                .then((e) => e.backup(data))
                .then(() => onNotify(t.landing.backupDownloaded))
                .catch(() => setError(t.exportFailed))
            }
          >
            <Download size={15} aria-hidden="true" />
            {t.downloadJsonBackup}
          </ActionButton>
          <ActionButton
            onClick={() =>
              void import("../lib/exports")
                .then((e) => e.csv(data))
                .then(() => onNotify(t.landing.csvDownloaded))
                .catch(() => setError(t.exportFailed))
            }
          >
            <FileSpreadsheet size={15} aria-hidden="true" />
            {t.exportCsv}
          </ActionButton>
        </div>
        <DropArea
          variant="compact"
          showBackgroundShapes={false}
          className={styles.settingsDropArea}
          title={t.restoreBackup}
          accept=".json,application/json"
          loading={reading}
          onFiles={([file]) => (file ? loadBackup(file) : undefined)}
        />
        {error && <Alert variant="error">{error}</Alert>}
        <div className={styles.dangerActions}>
          <ActionButton variant="danger" onClick={() => setErase(true)}>
            <Trash2 size={15} aria-hidden="true" />
            {t.deleteAllData}
          </ActionButton>
        </div>
      </section>
      <ConfirmDialog
        open={!!restore}
        onClose={() => setRestore(null)}
        onConfirm={() => {
          if (restore) {
            onUpdate(() => restore, true);
            onNotify(t.landing.backupRestored);
          }
          setRestore(null);
        }}
        title={t.replaceLocalHabitData}
        confirmLabel={t.restoreBackup}
        description={t.theBackupReplacesTheCurrent}
      />
      <ConfirmDialog
        open={erase}
        onClose={() => setErase(false)}
        onConfirm={() => {
          onUpdate(() => emptyWorkspace, true);
          onNotify(t.landing.dataCleared, "info");
          setErase(false);
        }}
        title={t.deleteAllHabitData}
        confirmLabel={t.deleteAllData}
      />
    </div>
  );
}
