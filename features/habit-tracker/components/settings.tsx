"use client";

import { TextField } from "@/components/ui/text-field";
import { Checkbox } from "@/components/ui/checkbox";
import { useRef, useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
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
  data,
  today,
  t,
  onUpdate,
}: {
  data: Workspace;
  today: string;
  t: HabitMessages;
  onUpdate: ChangeWorkspace;
}) {
  const { locale } = useI18n();
  const fileInput = useRef<HTMLInputElement>(null);
  const [zone, setZone] = useState(data.prefs.zone);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [error, setError] = useState("");
  const [restore, setRestore] = useState<Workspace | null>(null);
  const [erase, setErase] = useState(false);
  const [reading, setReading] = useState(false);
  function preference<K extends keyof Workspace["prefs"]>(
    key: K,
    value: Workspace["prefs"][K]
  ) {
    onUpdate((previous) => ({ ...previous, prefs: { ...previous.prefs, [key]: value } }));
  }
  return (
    <div className={styles.main}>
      <section className={shared.panel}>
        <h2>{t.trackingPreferences}</h2>
        <div className={styles.fields}>
          <TextField
            value={data.prefs.name}
            maxLength={70}
            onChange={(e) => preference("name", e.target.value)}
            label={t.displayName}
            fieldClassName={shared.field}
          />
          <TextField
            value={data.prefs.intention}
            maxLength={180}
            onChange={(e) => preference("intention", e.target.value)}
            label={t.dailyIntention}
            fieldClassName={shared.field}
          />
          <CustomSelect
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
          <TextField
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            maxLength={80}
            placeholder="Asia/Jakarta"
            label={t.trackingTimezone}
            fieldClassName={shared.field}
          />
          <div className={styles.actions}>
            <ActionButton
              disabled={!validZone(zone.trim())}
              onClick={() => preference("zone", zone.trim())}
            >
              {t.applyTimezone}
            </ActionButton>
            <ActionButton
              onClick={() => {
                setZone("");
                preference("zone", "");
              }}
            >
              {t.useDeviceTimezone}
            </ActionButton>
          </div>
        </div>
        {zone && !validZone(zone.trim()) && <p role="alert">{t.enterATimezoneSuchAs}</p>}
        <p className={shared.hint}>{t.timezoneChangesApplyToNew}</p>
        <label className={styles.inlineLabel}>
          <Checkbox
            checked={data.prefs.celebrations}
            onChange={(e) => preference("celebrations", e.target.checked)}
          />
          {t.showMilestoneBadges}
        </label>
      </section>
      <section className={shared.panel}>
        <h2>{t.reminders}</h2>
        <div className={styles.fields}>
          <TimePicker
            label={t.dailyCheckIn}
            value={data.prefs.dailyReminder}
            onChange={(v) => preference("dailyReminder", v)}
          />
          <TimePicker
            label={t.weeklyReview}
            value={data.prefs.weeklyReminder}
            onChange={(v) => preference("weeklyReminder", v)}
          />
        </div>
        <p className={shared.hint}>{t.remindersAppearHereWhileHabit}</p>
      </section>
      <section className={shared.panel}>
        <h2>{t.restPeriods}</h2>
        <div className={styles.fields}>
          <DatePicker
            label={t.restFrom}
            value={from}
            min={firstDay}
            max={lastDay}
            onChange={setFrom}
          />
          <DatePicker
            label={t.restThrough}
            value={to}
            min={from || firstDay}
            max={lastDay}
            onChange={setTo}
          />
        </div>
        <ActionButton
          disabled={
            !validDay(from) || !validDay(to) || from > to || data.vacations.length >= 100
          }
          onClick={() =>
            onUpdate((p) => ({ ...p, vacations: [...p.vacations, { from, to }] }))
          }
        >
          {t.addRestPeriod}
        </ActionButton>
        <ul className={styles.plainList}>
          {data.vacations.map((v, i) => (
            <li key={v.from + v.to + i}>
              {v.from} – {v.to}
              <ActionButton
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
      </section>
      <section className={shared.panel}>
        <h2>{t.yourData}</h2>
        <p>{t.habitsAreSavedInThis}</p>
        <div className={styles.actions}>
          <ActionButton
            onClick={() =>
              void import("../lib/exports")
                .then((e) => e.backup(data))
                .catch(() => setError(t.exportFailed))
            }
          >
            {t.downloadJsonBackup}
          </ActionButton>
          <ActionButton
            onClick={() =>
              void import("../lib/exports")
                .then((e) => e.csv(data))
                .catch(() => setError(t.exportFailed))
            }
          >
            {t.exportCsv}
          </ActionButton>
          <ActionButton loading={reading} onClick={() => fileInput.current?.click()}>
            {t.restoreBackup}
          </ActionButton>
          <ActionButton variant="danger" onClick={() => setErase(true)}>
            {t.deleteAllData}
          </ActionButton>
          <input
            hidden
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const input = e.currentTarget,
                file = input.files?.[0];
              input.value = "";
              if (!file) return;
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
            }}
          />
        </div>
        {error && (
          <p role="alert" className={shared.error}>
            {error}
          </p>
        )}
      </section>
      <ConfirmDialog
        open={!!restore}
        onClose={() => setRestore(null)}
        onConfirm={() => {
          if (restore) onUpdate(() => restore, true);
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
          setErase(false);
        }}
        title={t.deleteAllHabitData}
        confirmLabel={t.deleteAllData}
      />
    </div>
  );
}
