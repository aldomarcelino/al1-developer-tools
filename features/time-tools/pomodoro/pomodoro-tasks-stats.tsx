"use client";

import { ActionButton } from "@/components/ui/action-button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  localDateKey,
  periodStart,
  focusStats,
  type StatsPeriod,
} from "../core/pomodoro-stats";
import { ActionMenu } from "@/components/ui/action-menu";
import type { ReportFormat } from "./pomodoro-export";
import { StatTile } from "@/components/ui/stat-tile";
import { TextField } from "@/components/ui/text-field";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  BarChart3,
  CloudRain,
  Waves,
  Flame,
  Fan,
  AudioLines,
  Radio,
  Music2,
  Wind,
  Play,
  Pause,
  Minus,
  Clock3,
  Target,
  ListChecks,
  Check,
  CheckSquare,
  Download,
  FileSpreadsheet,
  FileText,
  ImageIcon,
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
import { formatFocusDuration } from "../core/time-formatting";
import { useI18n } from "@/lib/i18n/context";
import { phaseDurationMs } from "../core/time-engine";
import { useTimeTools } from "../context/time-tools-context";
import {
  getPlayingAmbient,
  isAmbientPaused,
  subscribeAmbient,
  startAmbientSound,
  stopAmbientSound,
  type AmbientSoundId,
} from "../services/ambient-sound";
import styles from "../styles.module.css";

const SOUNDS = [
  ["lofi", Music2, "Lo-fi", "Lo-fi"],
  ["rain", CloudRain, "Hujan", "Rain"],
  ["ocean", Waves, "Ombak laut", "Ocean waves"],
  ["fire", Flame, "Perapian", "Fireplace"],
  ["fan", Fan, "Kipas angin", "Fan"],
  ["pink", AudioLines, "Pink noise", "Pink noise"],
  ["brown", Wind, "Brown noise", "Brown noise"],
  ["white", Radio, "White noise", "White noise"],
] as const;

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
    updateSettings,
  } = useTimeTools();

  const [tab, setTab] = useState<"tasks" | "stats" | "ambient">("tasks");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskEst, setTaskEst] = useState("2");

  const [pendingDelete, setPendingDelete] = useState<{
    kind: "task" | "completed";
    id: string;
    label: string;
  } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const [period, setPeriod] = useState<StatsPeriod>("week");
  const [today, setToday] = useState(() => localDateKey(new Date()));
  const [customStart, setCustomStart] = useState(() => periodStart(today, "week"));
  const [customEnd, setCustomEnd] = useState(today);
  const [barIndex, setBarIndex] = useState<number>();
  useEffect(() => {
    if (tab !== "stats") return;
    const refresh = () => setToday(localDateKey(new Date()));
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [tab]);
  const playing = useSyncExternalStore(
    subscribeAmbient,
    getPlayingAmbient,
    () => "none" as const
  );
  const ambientPaused = useSyncExternalStore(
    subscribeAmbient,
    isAmbientPaused,
    () => false
  );
  const [audioError, setAudioError] = useState(false);
  const sessionMs = phaseDurationMs("focus", state.pomodoroConfig);
  const estimate = Math.min(20, Math.max(1, Math.trunc(Number(taskEst)) || 1));
  const formatTime = (ms: number) => formatFocusDuration(ms, isIndonesian);
  const start = period === "custom" ? customStart : periodStart(today, period);
  const end = period === "custom" ? customEnd : today;
  const dateLocale = isIndonesian ? "id-ID" : "en-GB";
  const stats = useMemo(
    () =>
      focusStats(state.focusHistory, state.completedTaskHistory, start, end, dateLocale),
    [state.focusHistory, state.completedTaskHistory, start, end, dateLocale]
  );
  const selected =
    stats &&
    (stats.bars[barIndex ?? -1] ??
      stats.bars.findLast((bar) => bar.sessions > 0) ??
      stats.bars[stats.bars.length - 1]);
  const dateText = (date: string) =>
    new Date(date + "T12:00:00").toLocaleDateString(dateLocale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  const stamp = (timestamp: number) =>
    new Date(timestamp).toLocaleString(dateLocale, {
      ...(start !== end
        ? ({ day: "numeric", month: "short", year: "numeric" } as const)
        : {}),
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
  const rangeLabel = stats
    ? start === end
      ? dateText(start)
      : `${dateText(start)} – ${dateText(end)}`
    : "";
  const periods: { value: StatsPeriod; label: string }[] = [
    { value: "today", label: isIndonesian ? "Hari ini" : "Today" },
    { value: "week", label: isIndonesian ? "7 hari" : "7 days" },
    { value: "month", label: isIndonesian ? "30 hari" : "30 days" },
    { value: "custom", label: isIndonesian ? "Kustom" : "Custom" },
  ];

  function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    addPomodoroTask(taskTitle, estimate);
    setTaskTitle("");
    setTaskEst("2");
  }

  async function exportStats(format: ReportFormat) {
    if (!stats) return;
    setExporting(true);
    setExportError(false);
    try {
      const { exportPomodoro } = await import("./pomodoro-export");
      await exportPomodoro(format, stats, isIndonesian);
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  }

  function handleAmbientSelect(kind: AmbientSoundId) {
    setAudioError(false);
    if (playing === kind) {
      stopAmbientSound();
      updateSettings({ ambientSound: "none" });
    } else if (
      startAmbientSound(kind, state.settings.muted ? 0 : state.settings.ambientVolume)
    ) {
      updateSettings({ ambientSound: kind });
    } else {
      setAudioError(true);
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
          mobileSize="xs"
          value={tab}
          onChange={(next) => {
            setToday(localDateKey(new Date()));
            setTab(next);
          }}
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
          <form className={styles.focusTaskForm} onSubmit={handleAddTask}>
            <TextField
              type="text"
              label={isIndonesian ? "Nama tugas" : "Task name"}
              maxLength={120}
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder={
                isIndonesian ? "Tugas yang ingin dikerjakan…" : "What are you working on?"
              }
              fieldClassName={styles.taskNameField}
            />
            <div className={styles.estimate}>
              <label htmlFor="focus-estimate">
                {isIndonesian ? "Estimasi sesi fokus" : "Estimated focus sessions"}
              </label>
              <div className={styles.stepper}>
                <ActionButton
                  size="sm"
                  iconOnly
                  disabled={estimate <= 1}
                  aria-label={isIndonesian ? "Kurangi sesi" : "Decrease sessions"}
                  onClick={() => setTaskEst(String(estimate - 1))}
                >
                  <Minus size={15} />
                </ActionButton>
                <NumberInput
                  id="focus-estimate"
                  min={1}
                  max={20}
                  required
                  inputMode="numeric"
                  value={taskEst}
                  onChange={(e) => setTaskEst(e.target.value)}
                  onBlur={() => setTaskEst(String(estimate))}
                  aria-describedby="focus-estimate-time"
                  className={styles.taskEstInput}
                />
                <ActionButton
                  size="sm"
                  iconOnly
                  disabled={estimate >= 20}
                  aria-label={isIndonesian ? "Tambah sesi" : "Increase sessions"}
                  onClick={() => setTaskEst(String(estimate + 1))}
                >
                  <Plus size={15} />
                </ActionButton>
              </div>
            </div>
            <output id="focus-estimate-time" className={styles.estimateTime}>
              <Clock3 size={14} /> {estimate} × {formatTime(sessionMs)} ={" "}
              {formatTime(estimate * sessionMs)} {isIndonesian ? "fokus" : "focus"}
            </output>
            <ActionButton type="submit" variant="primary" disabled={!taskTitle.trim()}>
              <Plus size={15} /> {isIndonesian ? "Tambah tugas" : "Add task"}
            </ActionButton>
          </form>

          {state.pomodoroTasks.length === 0 ? (
            <p className={styles.mutedText}>
              {isIndonesian
                ? "Tugas pertama otomatis aktif. Setiap sesi fokus yang selesai menambah progresnya."
                : "Your first task is selected automatically. Each completed focus session counts toward it."}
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
                        aria-label={
                          task.completed
                            ? isIndonesian
                              ? "Buka kembali tugas"
                              : "Mark incomplete"
                            : isIndonesian
                              ? "Tandai tugas selesai"
                              : "Mark complete"
                        }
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
                        disabled={task.completed}
                        aria-pressed={isActive}
                        onClick={() => selectPomodoroTask(isActive ? null : task.id)}
                      >
                        <span className={task.completed ? styles.taskDoneText : ""}>
                          {task.title}
                          {isActive && (
                            <span className={styles.activeTask}>
                              {isIndonesian ? "Aktif" : "Active"}
                            </span>
                          )}
                        </span>
                        <small>
                          <span className={styles.taskDots} aria-hidden="true">
                            {Array.from(
                              { length: Math.min(20, task.estimatedSessions) },
                              (_, index) => (
                                <span
                                  key={index}
                                  className={`${styles.cycleDot} ${index < task.completedSessions ? styles.cycleDotFilled : ""}`}
                                />
                              )
                            )}
                          </span>
                          {task.completedSessions} / {task.estimatedSessions}{" "}
                          {isIndonesian ? "sesi" : "sessions"}
                        </small>
                      </button>
                      <button
                        type="button"
                        className={styles.globalIconBtn}
                        onClick={() =>
                          setPendingDelete({
                            kind: "task",
                            id: task.id,
                            label: task.title,
                          })
                        }
                        aria-label={
                          isIndonesian ? `Hapus ${task.title}` : `Delete ${task.title}`
                        }
                      >
                        <Trash2 size={13} />
                      </button>
                    </li>
                  );
                })}
              </ul>
              {state.pomodoroTasks.some((t) => t.completed) && (
                <div className={styles.rightRow}>
                  <ActionButton
                    size="sm"
                    onClick={() =>
                      setPendingDelete({ kind: "completed", id: "", label: "" })
                    }
                  >
                    <Check size={13} />{" "}
                    {isIndonesian ? "Bersihkan tugas selesai" : "Clear completed"}
                  </ActionButton>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {tab === "stats" && (
        <div className={styles.stackGap}>
          <div className={styles.supportHead}>
            <SegmentedTabs<StatsPeriod>
              size="sm"
              mobileSize="xs"
              ariaLabel={isIndonesian ? "Rentang statistik" : "Statistics period"}
              options={periods}
              value={period}
              onChange={(next) => {
                setPeriod(next);
                setBarIndex(undefined);
                setExportError(false);
              }}
            />
          </div>
          {period === "custom" && (
            <div className={styles.statsDates}>
              <DatePicker
                locale={isIndonesian ? "id" : "en"}
                label={isIndonesian ? "Tanggal awal" : "Start date"}
                value={customStart}
                onChange={(value) => {
                  setCustomStart(value);
                  setBarIndex(undefined);
                }}
              />
              <DatePicker
                locale={isIndonesian ? "id" : "en"}
                label={isIndonesian ? "Tanggal akhir" : "End date"}
                value={customEnd}
                onChange={(value) => {
                  setCustomEnd(value);
                  setBarIndex(undefined);
                }}
              />
            </div>
          )}
          <div className={styles.rangeActions}>
            <strong className={styles.rangeLabel}>{rangeLabel}</strong>
            <ActionMenu
              label={isIndonesian ? "Ekspor" : "Export"}
              icon={<Download size={15} />}
              loading={exporting}
              disabled={!stats || (!stats.sessions.length && !stats.tasks.length)}
              items={[
                {
                  id: "csv",
                  label: "CSV · Data",
                  icon: <FileSpreadsheet size={15} />,
                  onSelect: () => void exportStats("csv"),
                },
                {
                  id: "pdf",
                  label: isIndonesian ? "PDF · Laporan" : "PDF · Report",
                  icon: <FileText size={15} />,
                  onSelect: () => void exportStats("pdf"),
                },
                {
                  id: "png",
                  label: isIndonesian ? "Gambar PNG" : "PNG image",
                  icon: <ImageIcon size={15} />,
                  onSelect: () => void exportStats("png"),
                },
              ]}
            />
          </div>
          {!stats || !selected ? (
            <p className={styles.mutedText} role="alert">
              {!start || !end
                ? isIndonesian
                  ? "Pilih tanggal awal dan akhir."
                  : "Choose both dates."
                : isIndonesian
                  ? "Tanggal akhir tidak boleh sebelum tanggal awal."
                  : "The end date cannot be before the start date."}
            </p>
          ) : (
            <>
              {exportError && (
                <p role="alert">
                  {isIndonesian
                    ? "Ekspor gagal. Coba lagi."
                    : "Export failed. Try again."}
                </p>
              )}
              <div className={styles.statsSummaryGrid}>
                <StatTile
                  tone="orange"
                  className={styles.focusTotal}
                  label={
                    <span className={styles.inlineIconLabel}>
                      <Clock3 size={14} />
                      {isIndonesian ? "Waktu fokus" : "Focus time"}
                    </span>
                  }
                  value={formatTime(stats.durationMs)}
                />
                <StatTile
                  tone="lilac"
                  label={
                    <span className={styles.inlineIconLabel}>
                      <Target size={14} />
                      {isIndonesian ? "Sesi fokus" : "Focus sessions"}
                    </span>
                  }
                  value={stats.sessions.length}
                />
                <StatTile
                  tone="mint"
                  label={
                    <span className={styles.inlineIconLabel}>
                      <ListChecks size={14} />
                      {isIndonesian ? "Tugas selesai" : "Tasks done"}
                    </span>
                  }
                  value={stats.tasks.length}
                />
              </div>

              <section className={styles.weekPanel}>
                <div className={styles.weekHeading}>
                  <div>
                    <h3>
                      {stats.count === 1
                        ? isIndonesian
                          ? "Sesi berdasarkan jam selesai"
                          : "Sessions by completion time"
                        : stats.step === 1
                          ? isIndonesian
                            ? "Fokus harian"
                            : "Daily focus"
                          : isIndonesian
                            ? `Fokus per ${stats.step} hari`
                            : `Focus per ${stats.step} days`}
                    </h3>
                  </div>
                  {stats.count > 1 && (
                    <span>
                      {stats.activeDays}/{stats.count}{" "}
                      {isIndonesian ? "hari aktif" : "active days"}
                    </span>
                  )}
                </div>
                <div
                  className={styles.weekChart}
                  role="group"
                  aria-label={isIndonesian ? "Detail grafik" : "Chart details"}
                >
                  {stats.bars.map((day, index) => {
                    const info = `${day.detail} · ${formatTime(day.durationMs)}`;
                    return (
                      <button
                        type="button"
                        key={index}
                        className={styles.weekBarCol}
                        aria-label={info}
                        title={info}
                        aria-pressed={selected === day}
                        onClick={() => setBarIndex(index)}
                      >
                        <span className={styles.weekBarTrack}>
                          <span
                            className={styles.weekBarFill}
                            style={{
                              height: `${(day.durationMs / stats.maxMs) * 100}%`,
                              minHeight: day.durationMs ? 3 : 0,
                            }}
                          />
                        </span>
                        <span>{day.label}</span>
                      </button>
                    );
                  })}
                </div>
                {stats.durationMs === 0 ? (
                  <p className={styles.mutedText}>
                    {isIndonesian
                      ? "Tidak ada sesi fokus dalam rentang ini."
                      : "No focus sessions in this period."}
                  </p>
                ) : (
                  <div className={styles.daySummary} aria-live="polite">
                    <strong>{selected.detail}</strong>
                    <span>
                      {formatTime(selected.durationMs)} · {selected.sessions}{" "}
                      {isIndonesian
                        ? "sesi"
                        : selected.sessions === 1
                          ? "session"
                          : "sessions"}
                    </span>
                  </div>
                )}
              </section>
              {stats.sessions.length > 0 && (
                <section className={styles.statsDetails}>
                  <h3>
                    {isIndonesian ? "Detail sesi" : "Session details"} ·{" "}
                    {stats.sessions.length}
                  </h3>
                  <ul>
                    {stats.sessions.map((record) => {
                      const title =
                        record.taskTitle || (isIndonesian ? "Tanpa tugas" : "No task");
                      const time = stamp(record.completedAt);
                      return (
                        <li key={record.id}>
                          <div>
                            <strong>{title}</strong>
                            <small>
                              {isIndonesian ? "Selesai" : "Finished"} {time}
                            </small>
                          </div>
                          <span>{formatTime(record.durationMs)}</span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
              {stats.tasks.length > 0 && (
                <section className={styles.statsDetails}>
                  <h3>
                    {isIndonesian ? "Tugas selesai" : "Completed tasks"} ·{" "}
                    {stats.tasks.length}
                  </h3>
                  <ul>
                    {stats.tasks.map((task) => (
                      <li key={task.id}>
                        <CheckSquare size={16} />
                        <div>
                          <strong>{task.title}</strong>
                          <small>
                            {task.completedSessions} / {task.estimatedSessions}{" "}
                            {isIndonesian ? "sesi" : "sessions"}
                          </small>
                        </div>
                        {task.completedAt && <span>{stamp(task.completedAt)}</span>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {state.completedTaskHistory.some((task) => !task.completedAt) && (
                <p className={styles.mutedText}>
                  {isIndonesian
                    ? "Tugas tanpa tanggal tidak disertakan dalam statistik dan ekspor."
                    : "Undated tasks are excluded from statistics and exports."}
                </p>
              )}
            </>
          )}
        </div>
      )}

      {tab === "ambient" && (
        <div className={styles.stackGap}>
          <p className={styles.mutedText} role="status">
            {audioError
              ? isIndonesian
                ? "Suara tidak dapat diputar."
                : "Audio playback unavailable."
              : state.settings.muted
                ? isIndonesian
                  ? "Suara dibisukan. Aktifkan suara di bagian atas timer."
                  : "Unmute the timer to hear ambient sounds."
                : ambientPaused
                  ? isIndonesian
                    ? "Suara dijeda hingga sesi fokus dimulai. Ketuk pilihan aktif untuk membatalkan."
                    : "Audio will resume when focus starts. Tap the selected sound to cancel."
                  : isIndonesian
                    ? "Ketuk untuk mendengarkan. Ketuk lagi untuk berhenti."
                    : "Tap to listen. Tap again to stop."}
          </p>
          <div className={styles.soundGrid}>
            {SOUNDS.map(([id, Icon, idLabel, enLabel]) => {
              const active = playing === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={styles.soundChoice}
                  aria-pressed={active}
                  onClick={() => handleAmbientSelect(id)}
                >
                  <Icon size={18} aria-hidden="true" />
                  {isIndonesian ? idLabel : enLabel}
                  {active ? <Pause size={14} fill="currentColor" /> : <Play size={14} />}
                </button>
              );
            })}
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
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          if (pendingDelete.kind === "task") deletePomodoroTask(pendingDelete.id);
          else clearCompletedPomodoroTasks();
          setPendingDelete(null);
        }}
        eyebrow="Pomodoro"
        title={
          pendingDelete?.kind === "completed"
            ? isIndonesian
              ? "Bersihkan tugas selesai dari daftar?"
              : "Clear all completed tasks?"
            : isIndonesian
              ? "Hapus tugas?"
              : "Delete task?"
        }
        description={
          <>
            {pendingDelete?.label && (
              <strong className={styles.deleteLabel}>{pendingDelete.label}</strong>
            )}
            {isIndonesian
              ? "Tugas akan dihapus dari daftar saja. Riwayat sesi fokus dan tugas selesai tetap ada di Statistik."
              : "This only removes tasks from the list. Focus sessions and completed tasks remain in Stats."}
          </>
        }
        confirmLabel={isIndonesian ? "Hapus" : "Delete"}
        tone="danger"
      />
    </section>
  );
}
