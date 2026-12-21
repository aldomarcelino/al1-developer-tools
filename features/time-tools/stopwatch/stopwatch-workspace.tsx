"use client";

import { useMemo, useState } from "react";
import {
  BookmarkPlus,
  Copy,
  Download,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Accordion } from "@/components/ui/accordion";
import { TextField } from "@/components/ui/text-field";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import { useDisplayNow, useTimeTools } from "../context/time-tools-context";
import { getLapStats, getStopwatchElapsedMs } from "../core/time-engine";
import { formatStopwatchMs } from "../core/time-formatting";
import { TimeWorkspaceShell } from "../components/time-workspace-shell";
import styles from "../styles.module.css";

export function StopwatchWorkspace() {
  const { locale } = useI18n();
  const isIndonesian = locale === "id";
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const {
    state,
    stopwatchStartPause,
    stopwatchReset,
    stopwatchLap,
    stopwatchRenameLap,
    saveStopwatchSession,
    renameStopwatchSession,
    deleteStopwatchSession,
    clearStopwatchHistory,
    updateSettings,
  } = useTimeTools();

  const { stopwatch, settings } = state;
  const now = useDisplayNow(
    stopwatch.status === "running",
    settings.stopwatchCentiseconds
  );
  const elapsedMs = getStopwatchElapsedMs(stopwatch, now);
  const [elapsedTime, centiseconds] = formatStopwatchMs(
    elapsedMs,
    settings.stopwatchCentiseconds
  ).split(".");
  const [confirmReset, setConfirmReset] = useState(false);

  const lapStats = useMemo(() => getLapStats(stopwatch.laps), [stopwatch.laps]);

  const orderedLaps = useMemo(() => {
    return settings.stopwatchLapOrder === "latest-first"
      ? [...stopwatch.laps].reverse()
      : stopwatch.laps;
  }, [stopwatch.laps, settings.stopwatchLapOrder]);

  function handleResetClick() {
    if (stopwatch.status !== "idle" || stopwatch.laps.length > 0) {
      setConfirmReset(true);
    } else {
      stopwatchReset();
    }
  }

  const [editingLap, setEditingLap] = useState<string | null>(null);

  function defaultLapLabel(number: number) {
    return isIndonesian ? `Putaran ${number}` : `Lap ${number}`;
  }

  function exportLapsCsv() {
    const header = "Lap,Label,Split,Total\n";
    const rows = stopwatch.laps
      .map(
        (l) =>
          `${l.lapNumber},"${(l.label?.trim() || defaultLapLabel(l.lapNumber)).replace(/"/g, '""')}",${formatStopwatchMs(
            l.splitMs,
            true
          )},${formatStopwatchMs(l.totalMs, true)}`
      )
      .join("\n");
    downloadBlob(
      new Blob([header + rows], { type: "text/csv;charset=utf-8" }),
      "stopwatch-laps.csv"
    );
  }

  async function copyLaps() {
    const text = stopwatch.laps
      .map(
        (l) =>
          `${defaultLapLabel(l.lapNumber)}${l.label?.trim() ? ` (${l.label})` : ""}: ${formatStopwatchMs(
            l.splitMs,
            settings.stopwatchCentiseconds
          )} (Total ${formatStopwatchMs(l.totalMs, settings.stopwatchCentiseconds)})`
      )
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      showSnackbar(isIndonesian ? "Putaran disalin." : "Laps copied.", "success");
    } catch {
      showSnackbar(isIndonesian ? "Gagal menyalin." : "Copy failed.", "error");
    }
  }

  return (
    <TimeWorkspaceShell
      activeTool="stopwatch"
      title="Stopwatch"
      onShortcutStartPause={stopwatchStartPause}
      onShortcutReset={handleResetClick}
      onShortcutLap={stopwatchLap}
    >
      <div className={styles.centerStage}>
        <div className={styles.stopwatchCard}>
          <span
            className={styles.phasePill}
            data-accent={stopwatch.status === "running" ? "lime" : "mint"}
          >
            {stopwatch.status === "running"
              ? isIndonesian
                ? "Berjalan"
                : "Running"
              : stopwatch.status === "paused"
                ? isIndonesian
                  ? "Dijeda"
                  : "Paused"
                : isIndonesian
                  ? "Siap"
                  : "Ready"}
          </span>

          <div
            className={`${styles.stopwatchDigits} ${elapsedTime.length > 5 ? styles.stopwatchDigitsWithHours : ""}`}
            aria-live="off"
          >
            {elapsedTime}
            {centiseconds !== undefined && (
              <span className={styles.stopwatchFraction}>.{centiseconds}</span>
            )}
          </div>

          <div className={styles.primaryControls}>
            <ActionButton
              variant="primary"
              onClick={stopwatchStartPause}
              className={styles.mainCtaBtn}
            >
              {stopwatch.status === "running" ? (
                <>
                  <Pause size={17} /> {isIndonesian ? "Jeda" : "Pause"}
                </>
              ) : stopwatch.status === "paused" ? (
                <>
                  <Play size={17} /> {isIndonesian ? "Lanjutkan" : "Resume"}
                </>
              ) : (
                <>
                  <Play size={17} /> {isIndonesian ? "Mulai" : "Start"}
                </>
              )}
            </ActionButton>

            <ActionButton
              variant="secondary"
              disabled={stopwatch.status !== "running"}
              onClick={stopwatchLap}
            >
              <Flag size={15} /> {isIndonesian ? "Putaran" : "Lap"}
            </ActionButton>

            <ActionButton
              variant="ghost"
              disabled={stopwatch.status === "idle" && stopwatch.laps.length === 0}
              onClick={handleResetClick}
            >
              <RotateCcw size={15} /> {isIndonesian ? "Reset" : "Reset"}
            </ActionButton>

            <ActionButton
              variant="secondary"
              disabled={elapsedMs <= 0}
              onClick={() => {
                saveStopwatchSession();
                showSnackbar(
                  isIndonesian ? "Sesi disimpan." : "Session saved.",
                  "success"
                );
              }}
            >
              <BookmarkPlus size={15} /> {isIndonesian ? "Simpan" : "Save"}
            </ActionButton>
          </div>
        </div>

        {/* Laps & Splits */}
        {stopwatch.laps.length > 0 && (
          <section
            className={styles.supportCard}
            aria-label={isIndonesian ? "Catatan putaran" : "Lap records"}
          >
            <div className={styles.supportHead}>
              <div>
                <h2>
                  {isIndonesian ? "Putaran" : "Laps"} ({stopwatch.laps.length})
                </h2>
                <span className={styles.mutedText}>
                  {isIndonesian ? "Rata-rata:" : "Average:"}{" "}
                  {formatStopwatchMs(lapStats.avgMs, settings.stopwatchCentiseconds)}
                </span>
              </div>
              <div className={styles.lapHeadActions}>
                <ActionButton
                  size="sm"
                  onClick={() =>
                    updateSettings({
                      stopwatchLapOrder:
                        settings.stopwatchLapOrder === "latest-first"
                          ? "oldest-first"
                          : "latest-first",
                    })
                  }
                >
                  {settings.stopwatchLapOrder === "latest-first"
                    ? isIndonesian
                      ? "Terbaru dulu"
                      : "Latest first"
                    : isIndonesian
                      ? "Terlama dulu"
                      : "Oldest first"}
                </ActionButton>
                <ActionButton size="sm" onClick={() => void copyLaps()}>
                  <Copy size={13} /> {isIndonesian ? "Salin" : "Copy"}
                </ActionButton>
                <ActionButton size="sm" onClick={exportLapsCsv}>
                  <Download size={13} /> CSV
                </ActionButton>
              </div>
            </div>

            <div className={styles.lapTableWrap}>
              <table className={styles.lapTable}>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{isIndonesian ? "Label" : "Label"}</th>
                    <th>{isIndonesian ? "Waktu Split" : "Split"}</th>
                    <th>{isIndonesian ? "Total" : "Total"}</th>
                  </tr>
                </thead>
                <tbody>
                  {orderedLaps.map((lap) => {
                    const isFastest = lap.splitMs === lapStats.fastestMs;
                    const isSlowest = lap.splitMs === lapStats.slowestMs;
                    return (
                      <tr key={lap.id}>
                        <td>
                          <strong>{lap.lapNumber}</strong>
                          {isFastest && (
                            <span className={styles.lapFastBadge}>
                              {isIndonesian ? "Tercepat" : "Fastest"}
                            </span>
                          )}
                          {isSlowest && (
                            <span className={styles.lapSlowBadge}>
                              {isIndonesian ? "Terlambat" : "Slowest"}
                            </span>
                          )}
                        </td>
                        <td>
                          <TextField
                            type="text"
                            variant="inline"
                            aria-label={
                              isIndonesian
                                ? `Catatan putaran ${lap.lapNumber}`
                                : `Lap ${lap.lapNumber} label`
                            }
                            value={
                              editingLap === lap.id
                                ? (lap.label ?? "")
                                : lap.label?.trim() || defaultLapLabel(lap.lapNumber)
                            }
                            placeholder={defaultLapLabel(lap.lapNumber)}
                            onFocus={() => setEditingLap(lap.id)}
                            onBlur={() => setEditingLap(null)}
                            onChange={(e) => stopwatchRenameLap(lap.id, e.target.value)}
                            className={styles.lapLabelInput}
                          />
                        </td>
                        <td>
                          {formatStopwatchMs(lap.splitMs, settings.stopwatchCentiseconds)}
                        </td>
                        <td>
                          {formatStopwatchMs(lap.totalMs, settings.stopwatchCentiseconds)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Saved Stopwatch Sessions */}
        {state.stopwatchHistory.length > 0 && (
          <section
            className={styles.supportCard}
            aria-label={
              isIndonesian ? "Riwayat sesi stopwatch" : "Saved stopwatch sessions"
            }
          >
            <div className={styles.supportHead}>
              <h2>
                {isIndonesian ? "Riwayat Sesi" : "Saved Sessions"} (
                {state.stopwatchHistory.length})
              </h2>
              <ActionButton size="sm" onClick={clearStopwatchHistory}>
                <Trash2 size={13} /> {isIndonesian ? "Hapus semua" : "Clear all"}
              </ActionButton>
            </div>
            <ul className={styles.taskList}>
              {state.stopwatchHistory.map((sess) => (
                <li key={sess.id} className={`${styles.taskRow} ${styles.savedSession}`}>
                  <TextField
                    type="text"
                    variant="inline"
                    aria-label={isIndonesian ? "Nama sesi" : "Session name"}
                    fieldClassName={styles.sessionNameField}
                    value={sess.name}
                    onChange={(e) => renameStopwatchSession(sess.id, e.target.value)}
                    className={styles.lapLabelInput}
                  />
                  <span className={styles.sessionMeta}>
                    {formatStopwatchMs(sess.totalMs, settings.stopwatchCentiseconds)} ·{" "}
                    {sess.laps.length} {isIndonesian ? "putaran" : "laps"}
                  </span>
                  <button
                    type="button"
                    className={styles.globalIconBtn}
                    onClick={() => deleteStopwatchSession(sess.id)}
                    aria-label="Delete session"
                  >
                    <Trash2 size={13} />
                  </button>
                  {sess.laps.length > 0 && (
                    <Accordion
                      className={styles.savedLaps}
                      variant="inline"
                      title={isIndonesian ? "Detail putaran" : "Lap details"}
                    >
                      <div className={styles.lapTableWrap}>
                        <table className={styles.lapTable} aria-label={sess.name}>
                          <thead>
                            <tr>
                              <th>#</th>
                              <th>Label</th>
                              <th>{isIndonesian ? "Waktu split" : "Split"}</th>
                              <th>Total</th>
                            </tr>
                          </thead>
                          <tbody>
                            {sess.laps.map((lap) => (
                              <tr key={lap.id}>
                                <th scope="row">{lap.lapNumber}</th>
                                <td>
                                  {lap.label?.trim() || defaultLapLabel(lap.lapNumber)}
                                </td>
                                <td>
                                  {formatStopwatchMs(
                                    lap.splitMs,
                                    settings.stopwatchCentiseconds
                                  )}
                                </td>
                                <td>
                                  {formatStopwatchMs(
                                    lap.totalMs,
                                    settings.stopwatchCentiseconds
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </Accordion>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          stopwatchReset();
          setConfirmReset(false);
        }}
        eyebrow="Stopwatch"
        title={isIndonesian ? "Reset stopwatch?" : "Reset stopwatch?"}
        description={
          isIndonesian
            ? "Waktu dan putaran sesi ini akan dihapus. Riwayat tersimpan tetap tersedia."
            : "This clears the current time and laps. Saved sessions are kept."
        }
        confirmLabel={isIndonesian ? "Reset" : "Reset"}
        tone="danger"
      />

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </TimeWorkspaceShell>
  );
}
