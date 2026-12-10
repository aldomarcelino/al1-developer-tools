"use client";

import { useRef, useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { TimePicker } from "@/components/ui/time-picker";
import shared from "@/styles/shared/toolkit.module.css";
import type { Translate } from "../lib/labels";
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
  t: Translate;
  onUpdate: ChangeWorkspace;
}) {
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
        <h2>{t("Tracking preferences", "Preferensi pencatatan")}</h2>
        <div className={styles.fields}>
          <label className={shared.field}>
            {t("Display name", "Nama tampilan")}
            <input
              value={data.prefs.name}
              maxLength={70}
              onChange={(e) => preference("name", e.target.value)}
            />
          </label>
          <label className={shared.field}>
            {t("Daily intention", "Niat harian")}
            <input
              value={data.prefs.intention}
              maxLength={180}
              onChange={(e) => preference("intention", e.target.value)}
            />
          </label>
          <CustomSelect
            layout="stacked"
            label={t("Week begins on", "Awal minggu")}
            value={String(data.prefs.weekStart)}
            options={Array.from({ length: 7 }, (_, i) => ({
              value: String(i),
              label: new Intl.DateTimeFormat(t("en", "id"), {
                weekday: "long",
                timeZone: "UTC",
              }).format(new Date(Date.UTC(2026, 0, i + 4))),
            }))}
            onChange={(value) => preference("weekStart", Number(value))}
          />
          <CustomSelect
            layout="stacked"
            label={t("Group Today by", "Kelompokkan Hari Ini menurut")}
            value={data.prefs.grouping}
            options={[
              { value: "time", label: t("Time of day", "Waktu") },
              { value: "category", label: t("Category", "Kategori") },
              { value: "routine", label: t("Routine", "Rutinitas") },
              { value: "custom", label: t("Custom order", "Urutan khusus") },
            ]}
            onChange={(value) =>
              preference("grouping", value as Workspace["prefs"]["grouping"])
            }
          />
          <label className={shared.field}>
            {t("Tracking timezone", "Zona waktu pencatatan")}
            <input
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              maxLength={80}
              placeholder="Asia/Jakarta"
            />
          </label>
          <div className={styles.actions}>
            <ActionButton
              disabled={!validZone(zone.trim())}
              onClick={() => preference("zone", zone.trim())}
            >
              {t("Apply timezone", "Terapkan zona waktu")}
            </ActionButton>
            <ActionButton
              onClick={() => {
                setZone("");
                preference("zone", "");
              }}
            >
              {t("Use device timezone", "Pakai zona waktu perangkat")}
            </ActionButton>
          </div>
        </div>
        {zone && !validZone(zone.trim()) && (
          <p role="alert">
            {t(
              "Enter a timezone such as Asia/Jakarta.",
              "Masukkan zona waktu seperti Asia/Jakarta."
            )}
          </p>
        )}
        <p className={shared.hint}>
          {t(
            "Timezone changes apply to new check-ins. Saved dates stay the same. Existing weekly goals retain their original week start. Theme and language follow Ramupod settings.",
            "Perubahan zona waktu berlaku untuk check-in baru. Tanggal tersimpan tetap sama. Target mingguan yang sudah ada memakai awal minggu awalnya. Tema dan bahasa mengikuti pengaturan Ramupod."
          )}
        </p>
        <label className={styles.inlineLabel}>
          <input
            type="checkbox"
            checked={data.prefs.celebrations}
            onChange={(e) => preference("celebrations", e.target.checked)}
          />
          {t("Show milestone badges", "Tampilkan lencana pencapaian")}
        </label>
      </section>
      <section className={shared.panel}>
        <h2>{t("Reminders", "Pengingat")}</h2>
        <div className={styles.fields}>
          <TimePicker
            label={t("Daily check-in", "Check-in harian")}
            value={data.prefs.dailyReminder}
            onChange={(v) => preference("dailyReminder", v)}
          />
          <TimePicker
            label={t("Weekly review", "Tinjauan mingguan")}
            value={data.prefs.weeklyReminder}
            onChange={(v) => preference("weeklyReminder", v)}
          />
        </div>
        <p className={shared.hint}>
          {t(
            "Reminders appear here while Habit Tracker is open. Clearing a time disables that reminder. Weekly review runs on the first day of your week.",
            "Pengingat muncul di sini saat Habit Tracker terbuka. Kosongkan jam untuk menonaktifkannya. Tinjauan mingguan muncul pada awal minggu pilihanmu."
          )}
        </p>
      </section>
      <section className={shared.panel}>
        <h2>{t("Rest periods", "Masa istirahat")}</h2>
        <div className={styles.fields}>
          <DatePicker
            label={t("Rest from", "Istirahat mulai")}
            value={from}
            min={firstDay}
            max={lastDay}
            onChange={setFrom}
          />
          <DatePicker
            label={t("Rest through", "Istirahat hingga")}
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
          {t("Add rest period", "Tambah masa istirahat")}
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
                {t("Remove", "Hapus")}
              </ActionButton>
            </li>
          ))}
        </ul>
      </section>
      <section className={shared.panel}>
        <h2>{t("Your data", "Data kamu")}</h2>
        <p>
          {t(
            "Habits are saved in this browser. Export a backup before clearing browser data or switching devices.",
            "Kebiasaan disimpan di browser ini. Unduh cadangan sebelum menghapus data browser atau berganti perangkat."
          )}
        </p>
        <div className={styles.actions}>
          <ActionButton
            onClick={() =>
              void import("../lib/exports")
                .then((e) => e.backup(data))
                .catch(() => setError(t("Export failed.", "Ekspor gagal.")))
            }
          >
            {t("Download JSON backup", "Unduh cadangan JSON")}
          </ActionButton>
          <ActionButton
            onClick={() =>
              void import("../lib/exports")
                .then((e) => e.csv(data))
                .catch(() => setError(t("Export failed.", "Ekspor gagal.")))
            }
          >
            {t("Export CSV", "Ekspor CSV")}
          </ActionButton>
          <ActionButton loading={reading} onClick={() => fileInput.current?.click()}>
            {t("Restore backup", "Pulihkan cadangan")}
          </ActionButton>
          <ActionButton variant="danger" onClick={() => setErase(true)}>
            {t("Delete all data", "Hapus semua data")}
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
                setError(
                  t(
                    "This backup could not be read. Your current data is still here.",
                    "Cadangan tidak dapat dibaca. Data saat ini tetap tersimpan."
                  )
                );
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
        title={t("Replace local habit data?", "Ganti data kebiasaan lokal?")}
        confirmLabel={t("Restore backup", "Pulihkan cadangan")}
        description={t(
          "The backup replaces the current workspace. Download a copy first if you want to keep it.",
          "Cadangan menggantikan workspace saat ini. Unduh salinan dulu jika ingin menyimpannya."
        )}
      />
      <ConfirmDialog
        open={erase}
        onClose={() => setErase(false)}
        onConfirm={() => {
          onUpdate(() => emptyWorkspace, true);
          setErase(false);
        }}
        title={t("Delete all habit data?", "Hapus semua data kebiasaan?")}
        confirmLabel={t("Delete all data", "Hapus semua data")}
      />
    </div>
  );
}
