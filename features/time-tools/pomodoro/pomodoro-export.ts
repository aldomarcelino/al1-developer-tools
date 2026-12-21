import { localDateKey, type FocusStats } from "../core/pomodoro-stats";
import { downloadBlob } from "@/lib/browser/download";
import { formatFocusDuration } from "../core/time-formatting";
import type { FocusSessionRecord, PomodoroTask } from "../types";

export type ReportFormat = "csv" | "pdf" | "png";
function csvTitle(value: string) {
  const safe = /^[\s]*[=+@-]/.test(value) ? "'" + value : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function taskDate(task: PomodoroTask) {
  return task.completedAt ? localDateKey(new Date(task.completedAt)) : "";
}

function sessionCsv(history: FocusSessionRecord[], tasks: PomodoroTask[]) {
  const lines = history.map((r) =>
    [
      r.dateKey,
      new Date(r.completedAt).toISOString(),
      r.durationMs / 60000,
      csvTitle(r.taskTitle ?? ""),
      "focus",
    ].join(",")
  );
  for (const task of tasks) {
    lines.push(
      [
        taskDate(task),
        task.completedAt ? new Date(task.completedAt).toISOString() : "",
        "",
        csvTitle(task.title),
        "task",
      ].join(",")
    );
  }
  return new Blob(
    ["\uFEFF", ["Date,CompletedAt,DurationMinutes,Task,Type", ...lines].join("\r\n")],
    { type: "text/csv;charset=utf-8" }
  );
}

function png(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("PNG export failed"))),
      "image/png"
    )
  );
}

export async function exportPomodoro(
  format: ReportFormat,
  stats: FocusStats,
  id: boolean
) {
  const { sessions: history, tasks, start, end, bars } = stats;
  const range = start === end ? start : `${start} — ${end}`;
  const filename = `pomodoro-${start === end ? start : start + "_" + end}.${format}`;
  if (format === "csv") {
    downloadBlob(sessionCsv(history, tasks), filename);
    return;
  }

  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = format === "pdf" ? 1697 : 880;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const ink = "#252120",
    muted = "#615b59";
  const duration = (ms: number) => formatFocusDuration(ms, id);
  const text = (
    value: string,
    x: number,
    y: number,
    size = 26,
    bold = false,
    color = ink,
    maxWidth = 1060
  ) => {
    ctx.fillStyle = color;
    ctx.font = `${bold ? 700 : 400} ${size}px system-ui, sans-serif`;
    ctx.fillText(value, x, y, maxWidth);
  };
  const rect = (
    x: number,
    y: number,
    width: number,
    height: number,
    color: string,
    r = 0
  ) => {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, r);
    ctx.fillStyle = color;
    ctx.fill();
  };
  function header(page: number) {
    rect(0, 0, 1200, canvas.height, "#fffbf6");
    rect(64, 48, 34, 34, "#ff8725", 17);
    text("Ramupod   /   Pomodoro", 114, 76, 28, true);
    text(format === "pdf" ? `#${page}` : end, 900, 76, 24, false, muted);
  }
  header(1);
  const heading =
    stats.count === 1
      ? id
        ? "Fokus harian"
        : "Daily focus"
      : id
        ? `Fokus selama ${stats.count} hari`
        : `Focus over ${stats.count} days`;
  text(heading, 64, 164, 52, true, ink, 710);
  text(range, 798, 160, 24, false, muted, 335);
  const cards = [
    [id ? "Waktu fokus" : "Focus time", duration(stats.durationMs), "#ffe4cd"],
    [id ? "Sesi selesai" : "Sessions completed", String(history.length), "#f3dafa"],
    [id ? "Tugas selesai" : "Completed tasks", String(tasks.length), "#d4f5e9"],
  ];
  cards.forEach(([label, value, color], i) => {
    const x = 64 + i * 364;
    rect(x, 215, 344, 153, color, 22);
    text(label, x + 22, 264, 24, false, muted);
    text(value, x + 22, 329, 40, true, ink, 300);
  });
  rect(64, 401, 1072, 411, "#f4efe9", 24);
  const span = 1036 / bars.length;
  bars.forEach((day, i) => {
    const x = 82 + (i + 0.5) * span;
    const height = day.durationMs ? Math.max(5, (222 * day.durationMs) / stats.maxMs) : 0;
    ctx.textAlign = "center";
    if (height)
      rect(
        x - 35,
        692 - height,
        70,
        height,
        i === bars.length - 1 ? "#ff8725" : "#ba92e3",
        Math.min(12, height / 2)
      );
    text(duration(day.durationMs), x, 672 - height, 22, true, ink, 136);
    if (stats.count > 1 && stats.step === 1) {
      text(day.label, x, 740, 24, true);
      text(day.detail, x, 777, 21, false, muted, span - 8);
    } else {
      text(day.detail, x, 750, 22, true, ink, span - 10);
    }
    ctx.textAlign = "left";
  });
  if (format === "png") {
    downloadBlob(await png(canvas), filename);
    return;
  }

  const { PDFDocument, PageSizes } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  pdf.setTitle(id ? "Riwayat fokus Pomodoro" : "Pomodoro focus history");
  async function finishPage() {
    const page = pdf.addPage(PageSizes.A4);
    const image = await pdf.embedPng(await (await png(canvas)).arrayBuffer());
    page.drawImage(image, { x: 0, y: 0, ...page.getSize() });
  }
  function tableHead(y: number) {
    text(id ? "Riwayat sesi dan tugas" : "Session and task history", 64, y, 34, true);
    rect(64, y + 28, 1072, 58, "#ece6df", 10);
    text(id ? "Selesai" : "Completed", 80, y + 66, 23, true);
    text(id ? "Durasi / status" : "Duration / status", 400, y + 66, 23, true);
    text(id ? "Tugas" : "Task", 659, y + 66, 23, true);
    return y + 93;
  }
  let y = tableHead(902);
  const rows = [
    ...history.map((r) => ({
      dateKey: r.dateKey,
      completedAt: r.completedAt,
      taskTitle: r.taskTitle,
      detail: duration(r.durationMs),
    })),
    ...tasks.map((t) => ({
      dateKey: taskDate(t),
      completedAt: t.completedAt,
      taskTitle: t.title,
      detail: id ? "Tugas selesai" : "Task done",
    })),
  ].sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0));
  for (const record of rows) {
    // Wrap by measured width so long titles and non-Latin characters survive export.
    ctx.font = "400 23px system-ui, sans-serif";
    const lines = [""];
    for (const char of record.taskTitle || "—") {
      const i = lines.length - 1;
      if (ctx.measureText(lines[i] + char).width > 450) lines.push(char);
      else lines[i] += char;
    }
    const height = 30 * lines.length + 32;
    if (y + height > 1635) {
      await finishPage();
      header(pdf.getPageCount() + 1);
      y = tableHead(160);
    }
    const time = record.completedAt
      ? new Date(record.completedAt).toLocaleTimeString(id ? "id-ID" : "en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      : "—";
    text(`${record.dateKey}  ${time}`, 80, y + 39, 23, false, ink, 305);
    text(record.detail, 400, y + 39, 23, false, ink, 242);
    lines.forEach((line, i) => text(line, 659, y + 39 + 30 * i, 23));
    y += height;
    rect(64, y, 1072, 1, "#cec8c3");
  }
  await finishPage();
  downloadBlob(
    new Blob([new Uint8Array(await pdf.save())], { type: "application/pdf" }),
    filename
  );
}
