"use client";

import { ActionButton } from "@/components/ui/action-button";
import { StatTile } from "@/components/ui/stat-tile";
import { TextField } from "@/components/ui/text-field";
import { useMemo, useState } from "react";
import {
  BarChart3,
  Check,
  CheckSquare,
  Download,
  Headphones,
  Plus,
  Square,
  Trash2,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { RangeInput } from "@/components/ui/range-input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import { useTimeTools } from "../context/time-tools-context";
import {
  setAmbientVolume,
  startAmbientSound,
  stopAmbientSound,
  type AmbientSoundId,
} from "../services/ambient-sound";
import styles from "../styles.module.css";

function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function PomodoroTasksStats() {
  const { locale } = useI18n();
  const isIndonesian = locale === "id";
  const {
    state,
    addPomodoroTask,
    togglePomodoroTask,
    deletePomodoroTask,
    selectPomodoroTask,
    clearCompletedPomodoroTasks,
    clearFocusHistory,
    updateSettings,
  } = useTimeTools();

  const [tab, setTab] = useState<"tasks" | "stats" | "ambient">("tasks");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskEst, setTaskEst] = useState("2");
  const [confirmClearStats, setConfirmClearStats] = useState(false);

  const todayKey = localDateKey(new Date());

  const stats = useMemo(() => {
    let todayMinutes = 0;
    let todaySessions = 0;
    const byDate = new Map<string, number>();

    for (const rec of state.focusHistory) {
      const mins = Math.round(rec.durationMs / 60_000);
      byDate.set(rec.dateKey, (byDate.get(rec.dateKey) ?? 0) + mins);
      if (rec.dateKey === todayKey) {
        todayMinutes += mins;
        todaySessions += 1;
      }
    }

    const weekDays: Array<{ key: string; label: string; minutes: number }> = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      const key = localDateKey(d);
      const label = d.toLocaleDateString(isIndonesian ? "id-ID" : "en-US", {
        weekday: "short",
      });
      weekDays.push({ key, label, minutes: byDate.get(key) ?? 0 });
    }
    const maxMin = Math.max(25, ...weekDays.map((w) => w.minutes));
    const completedTasks = state.pomodoroTasks.filter((t) => t.completed).length;

    return { todayMinutes, todaySessions, completedTasks, weekDays, maxMin };
  }, [state.focusHistory, state.pomodoroTasks, todayKey, isIndonesian]);

  function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    addPomodoroTask(taskTitle, Number(taskEst) || 1);
    setTaskTitle("");
    setTaskEst("2");
  }

  function exportHistoryCsv() {
    const header = "Date,CompletedAt,DurationMinutes,Task\n";
    const rows = state.focusHistory
      .map(
        (r) =>
          `${r.dateKey},${new Date(r.completedAt).toISOString()},${Math.round(
            r.durationMs / 60_000
          )},"${(r.taskTitle || "").replace(/"/g, '""')}"`
      )
      .join("\n");
    downloadBlob(
      new Blob([header + rows], { type: "text/csv;charset=utf-8" }),
      "pomodoro-focus-history.csv"
    );
  }

  function handleAmbientSelect(kind: AmbientSoundId) {
    updateSettings({ ambientSound: kind });
    if (kind === "none") {
      stopAmbientSound();
    } else {
      startAmbientSound(kind, state.settings.ambientVolume);
    }
  }

  return (
    <section
      className={styles.supportCard}
      aria-label={isIndonesian ? "Tugas & Statistik" : "Tasks & Statistics"}
    >
      <div className={styles.supportHead}>
        <SegmentedTabs
          size="sm"
          value={tab}
          onChange={setTab}
          ariaLabel={isIndonesian ? "Tugas & Statistik" : "Tasks & Statistics"}
          options={[
            {
              value: "tasks",
              label: `${isIndonesian ? "Tugas" : "Tasks"} (${state.pomodoroTasks.length})`,
            },
            {
              value: "stats",
              label: (
                <span className={styles.inlineIconLabel}>
                  <BarChart3 size={13} /> {isIndonesian ? "Statistik" : "Stats"}
                </span>
              ),
            },
            {
              value: "ambient",
              label: (
                <span className={styles.inlineIconLabel}>
                  <Headphones size={13} /> {isIndonesian ? "Suara Fokus" : "Ambient"}
                </span>
              ),
            },
          ]}
        />
      </div>

      {tab === "tasks" && (
        <div className={styles.stackGap}>
          <form className={styles.taskForm} onSubmit={handleAddTask}>
            <TextField
              type="text"
              variant="basic"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              aria-label={isIndonesian ? "Nama tugas" : "Task name"}
              placeholder={
                isIndonesian ? "Tugas yang ingin dikerjakan…" : "What are you working on?"
              }
              fieldClassName={styles.taskNameField}
            />
            <NumberInput
              min={1}
              max={20}
              value={taskEst}
              onChange={(e) => setTaskEst(e.target.value)}
              aria-label={isIndonesian ? "Estimasi sesi" : "Estimated sessions"}
              className={styles.taskEstInput}
            />
            <ActionButton type="submit" size="sm">
              <Plus size={14} /> {isIndonesian ? "Tambah" : "Add"}
            </ActionButton>
          </form>

          {state.pomodoroTasks.length === 0 ? (
            <p className={styles.mutedText}>
              {isIndonesian
                ? "Tambahkan tugas untuk melacak berapa sesi fokus yang sudah diselesaikan."
                : "Add a task to link your focus sessions and track progress."}
            </p>
          ) : (
            <>
              <ul className={styles.taskList}>
                {state.pomodoroTasks.map((task) => {
                  const isActive = state.pomodoro.activeTaskId === task.id;
                  return (
                    <li
                      key={task.id}
                      className={`${styles.taskRow} ${isActive ? styles.taskRowActive : ""}`}
                    >
                      <button
                        type="button"
                        className={styles.taskCheckBtn}
                        onClick={() => togglePomodoroTask(task.id)}
                        aria-label={task.completed ? "Mark incomplete" : "Mark complete"}
                      >
                        {task.completed ? (
                          <CheckSquare size={16} />
                        ) : (
                          <Square size={16} />
                        )}
                      </button>
                      <button
                        type="button"
                        className={styles.taskSelectBtn}
                        onClick={() => selectPomodoroTask(isActive ? null : task.id)}
                      >
                        <span className={task.completed ? styles.taskDoneText : ""}>
                          {task.title}
                        </span>
                        <small>
                          {task.completedSessions} / {task.estimatedSessions}{" "}
                          {isIndonesian ? "sesi" : "sessions"}
                        </small>
                      </button>
                      <button
                        type="button"
                        className={styles.globalIconBtn}
                        onClick={() => deletePomodoroTask(task.id)}
                        aria-label="Delete task"
                      >
                        <Trash2 size={13} />
                      </button>
                    </li>
                  );
                })}
              </ul>
              {state.pomodoroTasks.some((t) => t.completed) && (
                <div className={styles.rightRow}>
                  <ActionButton size="sm" onClick={clearCompletedPomodoroTasks}>
                    <Check size={13} />{" "}
                    {isIndonesian ? "Bersihkan yang selesai" : "Clear completed"}
                  </ActionButton>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {tab === "stats" && (
        <div className={styles.stackGap}>
          <div className={styles.statsSummaryGrid}>
            <StatTile
              tone="orange"
              label={isIndonesian ? "Fokus hari ini" : "Focus today"}
              value={`${stats.todayMinutes} ${isIndonesian ? "mnt" : "min"}`}
            />
            <StatTile
              tone="lilac"
              label={isIndonesian ? "Sesi selesai" : "Completed today"}
              value={stats.todaySessions}
            />
            <StatTile
              tone="mint"
              label={isIndonesian ? "Tugas selesai" : "Tasks done"}
              value={stats.completedTasks}
            />
          </div>

          <div
            className={styles.weekChart}
            aria-label={isIndonesian ? "Grafik fokus mingguan" : "Weekly focus chart"}
          >
            {stats.weekDays.map((day) => {
              const pct = Math.round((day.minutes / stats.maxMin) * 100);
              return (
                <div key={day.key} className={styles.weekBarCol}>
                  <div className={styles.weekBarTrack}>
                    <div
                      className={styles.weekBarFill}
                      style={{ height: `${Math.max(day.minutes > 0 ? 8 : 0, pct)}%` }}
                      title={`${day.label}: ${day.minutes} min`}
                    />
                  </div>
                  <span>{day.label}</span>
                </div>
              );
            })}
          </div>

          <div className={styles.rightRow}>
            <ActionButton size="sm" onClick={exportHistoryCsv}>
              <Download size={13} /> CSV
            </ActionButton>
            {state.focusHistory.length > 0 && (
              <ActionButton size="sm" onClick={() => setConfirmClearStats(true)}>
                <Trash2 size={13} /> {isIndonesian ? "Reset statistik" : "Reset stats"}
              </ActionButton>
            )}
          </div>
        </div>
      )}

      {tab === "ambient" && (
        <div className={styles.stackGap}>
          <div className={styles.presetGrid}>
            {(
              [
                ["none", isIndonesian ? "Mati" : "Off"],
                ["rain", isIndonesian ? "Hujan" : "Rain"],
                ["brown", "Brown Noise"],
                ["white", "White Noise"],
                ["ocean", isIndonesian ? "Ombak Laut" : "Ocean Waves"],
              ] as const
            ).map(([id, label]) => (
              <ActionButton
                key={id}
                className={styles.presetCard}
                aria-pressed={state.settings.ambientSound === id}
                onClick={() => handleAmbientSelect(id)}
              >
                <strong>{label}</strong>
              </ActionButton>
            ))}
          </div>
          <label className={styles.fieldCol}>
            <span>
              {isIndonesian ? "Volume suara latar" : "Ambient volume"} ·{" "}
              {Math.round(state.settings.ambientVolume * 100)}%
            </span>
            <RangeInput
              min={0}
              max={1}
              step={0.05}
              value={state.settings.ambientVolume}
              onChange={(e) => {
                const v = Number(e.target.value);
                updateSettings({ ambientVolume: v });
                setAmbientVolume(v);
              }}
            />
          </label>
          <label className={styles.checkRow}>
            <Checkbox
              checked={state.settings.ambientContinueInBreaks}
              onChange={(e) =>
                updateSettings({ ambientContinueInBreaks: e.target.checked })
              }
            />
            <span>
              {isIndonesian
                ? "Tetap putar saat waktu istirahat"
                : "Continue playing during breaks"}
            </span>
          </label>
        </div>
      )}

      <ConfirmDialog
        open={confirmClearStats}
        onClose={() => setConfirmClearStats(false)}
        onConfirm={() => {
          clearFocusHistory();
          setConfirmClearStats(false);
        }}
        eyebrow="Pomodoro"
        title={
          isIndonesian ? "Hapus riwayat statistik fokus?" : "Reset focus statistics?"
        }
        description={
          isIndonesian
            ? "Semua catatan riwayat sesi fokus yang tersimpan akan dihapus."
            : "All recorded focus session history will be cleared from this browser."
        }
        confirmLabel={isIndonesian ? "Hapus" : "Reset"}
        tone="danger"
      />
    </section>
  );
}
